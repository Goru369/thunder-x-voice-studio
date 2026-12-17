import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import multer from "multer";
import fs from "fs";
import path from "path";
import os from "os";
import { randomUUID } from "crypto";
import { execFile } from "child_process";
import { promisify } from "util";
import ffmpegPath from "ffmpeg-static";

dotenv.config();
const app = express();
const upload = multer({ dest: os.tmpdir(), limits: { fileSize: 500 * 1024 * 1024 } });
const run = promisify(execFile);
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.static("public"));

const apiKey = () => process.env.ELEVENLABS_API_KEY;
async function eleven(pathname, options={}) {
  if (!apiKey()) throw new Error("Server par ELEVENLABS_API_KEY set nahi hai.");
  const response = await fetch(`https://api.elevenlabs.io/v1${pathname}`, {
    ...options, headers: { "xi-api-key": apiKey(), ...(options.headers || {}) }
  });
  if (!response.ok) throw new Error(`Voice service error ${response.status}: ${await response.text()}`);
  return response;
}
app.get("/api/health", (_,res)=>res.json({ok:true, keyConfigured:!!apiKey()}));
app.get("/api/voices", async (_,res)=>{
  try { const r=await eleven("/voices"); const j=await r.json(); res.json({voices:j.voices||[]}); }
  catch(e){res.status(500).json({error:e.message});}
});
app.post("/api/tts", async(req,res)=>{
  try {
    const {text,voiceId,modelId="eleven_multilingual_v2"}=req.body||{};
    if(!text?.trim()||!voiceId) return res.status(400).json({error:"Text aur voice select karein."});
    const r=await eleven(`/text-to-speech/${encodeURIComponent(voiceId)}`,{
      method:"POST",headers:{"Content-Type":"application/json","Accept":"audio/mpeg"},
      body:JSON.stringify({text,model_id:modelId,voice_settings:{stability:0.45,similarity_boost:0.8}})
    });
    res.setHeader("Content-Type","audio/mpeg"); r.body.pipeTo(WritableStreamFrom(res)).catch(()=>{});
  } catch(e){res.status(500).json({error:e.message});}
});
function WritableStreamFrom(res) {
  return new WritableStream({write(chunk){res.write(Buffer.from(chunk));},close(){res.end();},abort(){res.end();}});
}
app.post("/api/clone",upload.array("files",10),async(req,res)=>{
  const temps=(req.files||[]).map(f=>f.path);
  try {
    const name=(req.body.name||"My Voice").trim();
    if(!req.files?.length) return res.status(400).json({error:"Voice sample upload karein."});
    const form=new FormData(); form.append("name",name); form.append("description","User-provided voice sample");
    for(const f of req.files) form.append("files",new Blob([fs.readFileSync(f.path)]),f.originalname||"sample.mp3");
    const r=await eleven("/voices/add", {method:"POST",body:form});
    res.json(await r.json());
  } catch(e){res.status(500).json({error:e.message});}
  finally {temps.forEach(p=>fs.existsSync(p)&&fs.unlinkSync(p));}
});
app.post("/api/render",upload.single("video"),async(req,res)=>{
  const tempDir=fs.mkdtempSync(path.join(os.tmpdir(),"thunderx-"));
  try {
    if(!req.file) return res.status(400).json({error:"Video upload karein."});
    const segments=JSON.parse(req.body.segments||"[]");
    if(!segments.length) return res.status(400).json({error:"Kam se kam ek dialogue likhein."});
    const video=req.file.path, audioFiles=[], srt=[];
    let cursor=0;
    for(let i=0;i<segments.length;i++){
      const seg=segments[i], voiceId=seg.voiceId;
      if(!seg.text?.trim()||!voiceId) continue;
      const r=await eleven(`/text-to-speech/${encodeURIComponent(voiceId)}`,{
        method:"POST",headers:{"Content-Type":"application/json","Accept":"audio/mpeg"},
        body:JSON.stringify({text:seg.text,model_id:"eleven_multilingual_v2",voice_settings:{stability:0.45,similarity_boost:0.8}})
      });
      const buf=Buffer.from(await r.arrayBuffer()), audio=path.join(tempDir,`a${i}.mp3`);
      fs.writeFileSync(audio,buf); audioFiles.push(audio);
      const duration=Math.max(2,seg.text.length/13);
      const stamp=n=>{let ms=Math.round(n*1000),h=Math.floor(ms/3600000);ms%=3600000;let m=Math.floor(ms/60000);ms%=60000;let s=Math.floor(ms/1000);ms%=1000;return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")},${String(ms).padStart(3,"0")}`};
      srt.push(`${srt.length+1}\n${stamp(cursor)} --> ${stamp(cursor+duration)}\n${seg.text}\n`);
      cursor+=duration;
    }
    if(!audioFiles.length) throw new Error("Valid dialogue/voice nahi mila.");
    const list=path.join(tempDir,"list.txt");
    fs.writeFileSync(list,audioFiles.map(f=>`file '${f.replace(/'/g,"'\\''")}'`).join("\n"));
    const joined=path.join(tempDir,"voice.mp3"), subtitle=path.join(tempDir,"subs.srt"), output=path.join(tempDir,"final.mp4");
    fs.writeFileSync(subtitle,srt.join("\n"));
    await run(ffmpegPath,["-y","-f","concat","-safe","0","-i",list,"-c","copy",joined]);
    await run(ffmpegPath,["-y","-i",video,"-i",joined,"-vf",`subtitles=${subtitle.replace(/:/g,"\\:")}`,"-map","0:v:0","-map","1:a:0","-c:v","libx264","-preset","ultrafast","-c:a","aac","-shortest","-movflags","+faststart",output]);
    res.download(output,"THUNDER_X_final.mp4",()=>{fs.rmSync(tempDir,{recursive:true,force:true});if(fs.existsSync(video))fs.unlinkSync(video);});
  } catch(e){fs.rmSync(tempDir,{recursive:true,force:true});res.status(500).json({error:e.message});}
});
const port=process.env.PORT||3000;
app.listen(port,()=>console.log(`THUNDER X server running on ${port}`));
