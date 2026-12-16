const fileInput=document.getElementById('videoFile');
const video=document.getElementById('videoPreview');
const videoName=document.getElementById('videoName');
let currentVideoUrl=null;

fileInput.addEventListener('change',()=>{
  const file=fileInput.files && fileInput.files[0];
  if(!file)return;
  if(currentVideoUrl)URL.revokeObjectURL(currentVideoUrl);
  currentVideoUrl=URL.createObjectURL(file);
  video.src=currentVideoUrl;
  video.hidden=false;
  videoName.textContent=file.name;
});

const voiceSelect=document.getElementById('voice');
const speed=document.getElementById('speed');
const speedValue=document.getElementById('speedValue');
function loadVoices(){
  if(!('speechSynthesis' in window))return;
  const voices=speechSynthesis.getVoices();
  const selected=voiceSelect.value;
  voiceSelect.innerHTML='<option value="">Default voice</option>';
  voices.forEach((v,i)=>{
    const option=document.createElement('option');
    option.value=String(i);
    option.textContent=`${v.name} (${v.lang})`;
    voiceSelect.appendChild(option);
  });
  voiceSelect.value=selected;
}
if('speechSynthesis' in window){
  loadVoices();
  speechSynthesis.onvoiceschanged=loadVoices;
}
speed.addEventListener('input',()=>speedValue.textContent=Number(speed.value).toFixed(1)+'x');
document.getElementById('previewVoice').addEventListener('click',()=>{
  const text=document.getElementById('script').value.trim();
  if(!text){alert('Pehle apna dialogue type karein.');return;}
  if(!('speechSynthesis' in window)){alert('Is browser mein speech preview available nahi hai.');return;}
  speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(text);
  utterance.rate=Number(speed.value);
  const voices=speechSynthesis.getVoices();
  if(voiceSelect.value!=='' && voices[Number(voiceSelect.value)])utterance.voice=voices[Number(voiceSelect.value)];
  speechSynthesis.speak(utterance);
});
document.getElementById('stopVoice').addEventListener('click',()=>{
  if('speechSynthesis' in window)speechSynthesis.cancel();
});
