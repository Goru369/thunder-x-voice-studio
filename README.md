THUNDER X VOICE STUDIO V3

This is a full-stack starter, not a hosted service.
Requires Node.js 20+, FFmpeg (ffmpeg-static package), and an ElevenLabs API key.
Run:
1. npm install
2. Copy .env.example to .env and set ELEVENLABS_API_KEY
3. npm start
4. Open http://localhost:3000

Deploy the Node server to a Node host that supports ffmpeg-static and large uploads.
Set ELEVENLABS_API_KEY as a server environment variable. Do not put the key in frontend code.
The frontend can load voices, generate TTS, add multiple character dialogue segments, clone an uploaded voice (provider plan/permission required), and render MP4 with burned-in subtitles.
Rendering currently lays dialogue segments sequentially and estimates subtitle timing from text length; it does not align exact speech timing. Validate on a test video first.
Voice cloning requires that the uploaded voice is yours or you have explicit permission.
