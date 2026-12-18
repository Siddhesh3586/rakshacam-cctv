'use strict';
const $ = id => document.getElementById(id);
const feed = $('feed'), demoCanvas = $('demoCanvas'), overlay = $('overlay');
const state = {
  stream: null, mode: null, armed: true, alarm: true, recording: false,
  prevFrame: null, motion: 0, events: 0, clips: 0, cooldownUntil: 0,
  demoT: 0, raf: null, recorder: null, chunks: [], recTimer: null
};
const work = document.createElement('canvas'); work.width = 96; work.height = 54;
const wctx = work.getContext('2d', { willReadFrequently: true });

function now(){ return new Date(); }
function timeStr(d){ return d.toLocaleTimeString('en-IN',{hour12:false}); }
function stamp(d){ return d.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}) + ' · ' + timeStr(d); }
function toast(msg){ const t=$('toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('show'),3400); }
function log(msg){
  const li=document.createElement('li');
  const time=document.createElement('time'); time.textContent=timeStr(now());
  const span=document.createElement('span'); span.textContent=msg;
  li.append(time,span);
  const list=$('logList'); list.prepend(li);
  while(list.children.length>30) list.lastChild.remove();
}
function setStatus(text, cls){
  const el=$('sysStatus'); el.className='pill status-pill'+(cls?' '+cls:'');
  el.innerHTML='<i></i>'+text;
  $('recLabel').textContent = state.recording ? 'REC ●' : (state.armed && state.mode ? 'ARMED' : 'STANDBY');
  $('feedWrap').classList.toggle('recording', state.recording);
}
setInterval(()=>{ const s=timeStr(now()); $('clock').textContent=s; $('hudClock').textContent=s; },500);

function threshold(){ return Math.round(48 - Number($('sensitivity').value) * 0.42); } // lower = more sensitive
function updateSens(){
  const v=Number($('sensitivity').value);
  $('sensLabel').textContent = v<35?'Low — big movement only':v<70?'Balanced':'High — catches small movement';
  $('thresholdMark').style.left = Math.min(98, threshold()) + '%';
}
$('sensitivity').addEventListener('input', updateSens); updateSens();

function beep(){
  if(!state.alarm) return;
  try{
    const ctx = beep._ctx || (beep._ctx = new (window.AudioContext||window.webkitAudioContext)());
    [880,880,1174].forEach((f,i)=>{
      const o=ctx.createOscillator(), g=ctx.createGain();
      o.frequency.value=f; o.type='sine';
      g.gain.setValueAtTime(.12, ctx.currentTime+i*.16);
      g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime+i*.16+.14);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime+i*.16); o.stop(ctx.currentTime+i*.16+.15);
    });
  }catch(e){/* audio blocked until user gesture */}
}

async function startCamera(){
  stopDemo();
  try{
    state.stream = await navigator.mediaDevices.getUserMedia({
      video:{ facingMode:'environment', width:{ideal:1280}, height:{ideal:720} }, audio:false
    });
    feed.srcObject = state.stream;
    await feed.play();
    state.mode='camera';
    $('feedEmpty').hidden=true; demoCanvas.hidden=true; feed.hidden=false;
    $('hudCam').textContent='CAM 01 · LIVE CAMERA';
    setStatus(state.armed?'Armed':'Camera on', state.armed?'armed':'');
    log('Camera started. '+(state.armed?'System armed — motion will auto-record.':'Arm the system to auto-record.'));
    toast('Camera live hai bhai 🎥 Motion pe clip auto-save hoga');
    startAnalysis();
  }catch(err){
    toast('Camera permission nahi mili. Browser settings mein allow karo, ya demo mode try karo.');
    log('Camera permission denied or unavailable.');
  }
}

function startDemo(){
  stopStream();
  state.mode='demo';
  $('feedEmpty').hidden=true; feed.hidden=true; demoCanvas.hidden=false;
  demoCanvas.width=960; demoCanvas.height=540;
  $('hudCam').textContent='CAM 01 · DEMO FEED';
  setStatus(state.armed?'Armed (demo)':'Demo on', state.armed?'armed':'');
  log('Demo mode started — a visitor walks in every few seconds so you can see auto-clipping.');
  toast('Demo mode on — dekho, movement pe clip khud banega 👀');
  drawDemo(); startAnalysis();
}
function drawDemo(){
  if(state.mode!=='demo') return;
  const c=demoCanvas.getContext('2d'), W=960,H=540;
  state.demoT += 0.008;
  const t=state.demoT;
  // room
  const g=c.createLinearGradient(0,0,0,H); g.addColorStop(0,'#1a2b20'); g.addColorStop(.7,'#101b13'); g.addColorStop(1,'#0a120c');
  c.fillStyle=g; c.fillRect(0,0,W,H);
  c.fillStyle='#22382a'; c.fillRect(0,H*.72,W,H*.28);
  c.strokeStyle='rgba(255,255,255,.06)';
  for(let i=0;i<8;i++){ c.beginPath(); c.moveTo(i*140,H); c.lineTo(420+i*40,H*.72); c.stroke(); }
  // door + window
  c.fillStyle='#2c4a35'; c.fillRect(90,120,150,270);
  c.strokeStyle='#3ddc84'; c.lineWidth=3; c.strokeRect(90,120,150,270);
  c.fillStyle='#ff4d4d'; c.beginPath(); c.arc(222,262,6,0,7); c.fill();
  c.fillStyle='#16281c'; c.fillRect(640,90,230,170);
  c.strokeStyle='rgba(157,179,165,.5)'; c.lineWidth=2; c.strokeRect(640,90,230,170);
  c.beginPath(); c.moveTo(755,90); c.lineTo(755,260); c.stroke();
  c.fillStyle='#9db3a5'; c.font='600 20px system-ui'; c.fillText('SHOP COUNTER',640,300);
  c.fillStyle='#2c4a35'; c.fillRect(620,320,300,90);
  // visitor walks across periodically
  const cycle = t % 1;
  if(cycle > .25 && cycle < .85){
    const p=(cycle-.25)/.6, x=140+p*640, bob=Math.sin(t*40)*4, y=400+bob;
    c.fillStyle='rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x,478,44,10,0,0,7); c.fill();
    c.fillStyle='#0d0d0d';
    c.beginPath(); c.arc(x,y-88,24,0,7); c.fill();                 // head
    c.fillRect(x-20,y-64,40,78);                                   // body
    const swing=Math.sin(t*40)*16;
    c.fillRect(x-18,y+12,14,58); c.fillRect(x+4,y+12,14,58);       // legs
    c.fillRect(x-34,y-58+swing*.4,12,56); c.fillRect(x+22,y-58-swing*.4,12,56); // arms
    c.fillStyle='#ffb020'; c.fillRect(x-24,y-116,48,10);           // cap
  }
  c.fillStyle='rgba(238,246,240,.75)'; c.font='600 17px ui-monospace,monospace';
  c.fillText('DEMO FEED',24,34);
  requestAnimationFrame(drawDemo);
}
function stopStream(){
  if(state.stream){ state.stream.getTracks().forEach(tr=>tr.stop()); state.stream=null; }
  feed.srcObject=null;
}
function stopDemo(){ if(state.mode==='demo') state.mode=null; }
function stopAll(){
  stopRecording(true); stopStream(); state.mode=null;
  cancelAnimationFrame(state.raf);
  feed.hidden=false; demoCanvas.hidden=true; $('feedEmpty').hidden=false;
  $('hudCam').textContent='CAM 01 · FRONT';
  setStatus('Standby',''); log('Camera stopped.');
}

function sourceEl(){ return state.mode==='demo' ? demoCanvas : feed; }
function startAnalysis(){
  cancelAnimationFrame(state.raf);
  state.prevFrame=null;
  const tick=()=>{
    if(!state.mode) return;
    analyse();
    state.raf=requestAnimationFrame(tick);
  };
  tick();
}
function analyse(){
  const src=sourceEl();
  const sw = state.mode==='demo' ? demoCanvas.width : feed.videoWidth;
  const sh = state.mode==='demo' ? demoCanvas.height : feed.videoHeight;
  if(!sw||!sh) return;
  wctx.drawImage(src,0,0,work.width,work.height);
  let img;
  try{ img=wctx.getImageData(0,0,work.width,work.height); }catch(e){ return; }
  const d=img.data;
  if(state.prevFrame){
    let changed=0, total=0;
    for(let i=0;i<d.length;i+=16){ // every 4th pixel
      const diff=Math.abs(d[i]-state.prevFrame[i])+Math.abs(d[i+1]-state.prevFrame[i+1])+Math.abs(d[i+2]-state.prevFrame[i+2]);
      if(diff>45) changed++;
      total++;
    }
    const rawPct=changed/total*100;
    const pct=Math.min(100, Math.round(rawPct*14)); // a person crossing changes few pixels per frame; scale to a readable score
    state.motion = Math.max(pct, Math.round(state.motion*0.88));
  }
  state.prevFrame=new Uint8ClampedArray(d);
  const m=state.motion;
  $('motionBar').style.width=Math.min(100,m)+'%';
  $('motionPct').textContent=m+'%';
  $('hudMotion').textContent='MOTION '+m+'%';
  if(state.armed && !state.recording && m>=threshold() && Date.now()>state.cooldownUntil){
    onMotionEvent(m);
  }
}

function onMotionEvent(level){
  state.events++; $('statEvents').textContent=state.events;
  $('alertFlash').hidden=false;
  setTimeout(()=>$('alertFlash').hidden=true, 2600);
  beep();
  log('Motion detected ('+level+'%) — auto-recording clip…');
  toast('⚠ Motion detected! Clip auto-record ho raha hai');
  startRecording('Motion event');
}

function recordStream(){
  if(state.mode==='demo') return demoCanvas.captureStream(30);
  if(state.stream) return state.stream;
  return null;
}
function startRecording(reason){
  if(state.recording) return;
  const stream=recordStream();
  if(!stream){ toast('Pehle camera ya demo mode start karo'); return; }
  if(!window.MediaRecorder){ toast('Is browser mein recording support nahi hai'); return; }
  const mime = ['video/webm;codecs=vp9','video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t)) || '';
  state.chunks=[];
  try{ state.recorder=new MediaRecorder(stream, mime?{mimeType:mime}:undefined); }
  catch(e){ state.recorder=new MediaRecorder(stream); }
  const startedAt=now();
  state.recorder.ondataavailable=e=>{ if(e.data.size) state.chunks.push(e.data); };
  state.recorder.onstop=()=>{
    const type=state.recorder.mimeType||'video/webm';
    const blob=new Blob(state.chunks,{type});
    if(blob.size>0) saveClip(blob, reason, startedAt);
    state.recording=false; setStatus(state.armed?'Armed':'Camera on', state.armed?'armed':'');
    state.cooldownUntil=Date.now()+4000;
  };
  state.recorder.start(250);
  state.recording=true;
  setStatus('Recording','rec');
  const secs=Number($('clipLength').value);
  clearTimeout(state.recTimer);
  state.recTimer=setTimeout(()=>stopRecording(), secs*1000);
}
function stopRecording(silent){
  clearTimeout(state.recTimer);
  if(state.recorder && state.recorder.state!=='inactive') state.recorder.stop();
  else if(!silent) toast('Koi recording chal nahi rahi');
}

function saveClip(blob, reason, at){
  state.clips++; $('statClips').textContent=state.clips;
  const url=URL.createObjectURL(blob);
  const ext=blob.type.includes('mp4')?'mp4':'webm';
  const name='rakshacam-'+at.toISOString().replace(/[:.]/g,'-')+'.'+ext;
  addCard({kind:'clip', url, name, title:reason+' clip', at, size:(blob.size/1024).toFixed(0)+' KB'});
  log('Clip saved to evidence library ('+stamp(at)+').');
  toast('✅ Clip save ho gaya — evidence library mein hai');
}
function snapshot(){
  if(!state.mode){ toast('Pehle camera ya demo mode start karo'); return; }
  const src=sourceEl();
  const c=document.createElement('canvas');
  c.width=state.mode==='demo'?demoCanvas.width:(feed.videoWidth||960);
  c.height=state.mode==='demo'?demoCanvas.height:(feed.videoHeight||540);
  c.getContext('2d').drawImage(src,0,0,c.width,c.height);
  const at=now();
  c.toBlob(blob=>{
    if(!blob) return;
    state.clips++; $('statClips').textContent=state.clips;
    addCard({kind:'snap', url:URL.createObjectURL(blob),
      name:'rakshacam-snap-'+at.toISOString().replace(/[:.]/g,'-')+'.jpg',
      title:'Snapshot', at, size:(blob.size/1024).toFixed(0)+' KB'});
    log('Snapshot saved ('+stamp(at)+').');
    toast('📸 Snapshot save ho gaya');
  },'image/jpeg',.9);
}
function addCard(item){
  $('libEmpty').hidden=true;
  const card=document.createElement('article'); card.className='clip';
  const media=document.createElement(item.kind==='clip'?'video':'img');
  media.src=item.url;
  if(item.kind==='clip'){ media.controls=true; media.playsInline=true; media.preload='metadata'; }
  else media.alt='CCTV snapshot '+stamp(item.at);
  const body=document.createElement('div'); body.className='clip-body';
  const badge=document.createElement('span');
  badge.className='badge'+(item.kind==='snap'?' snap':'');
  badge.textContent=item.kind==='clip'?'🎬 AUTO CLIP':'📸 SNAPSHOT';
  const title=document.createElement('strong'); title.textContent=item.title;
  const meta=document.createElement('span'); meta.textContent=stamp(item.at)+' · '+item.size;
  const actions=document.createElement('div'); actions.className='clip-actions';
  const dl=document.createElement('a'); dl.href=item.url; dl.download=item.name; dl.textContent='⬇ Download';
  const del=document.createElement('button'); del.type='button'; del.textContent='Delete';
  del.addEventListener('click',()=>{ card.remove(); URL.revokeObjectURL(item.url);
    if(!$('clipGrid').children.length) $('libEmpty').hidden=false; });
  actions.append(dl,del);
  body.append(badge,title,meta,actions);
  card.append(media,body);
  $('clipGrid').prepend(card);
}

function toggleSwitch(el, get, set){
  el.addEventListener('click',()=>{
    const v=!get(); set(v); el.setAttribute('aria-checked',String(v));
  });
}
toggleSwitch($('alarmToggle'),()=>state.alarm,v=>{state.alarm=v; toast(v?'Alarm sound on 🔊':'Alarm sound off 🔇');});
toggleSwitch($('armToggle'),()=>state.armed,v=>setArmed(v));
function setArmed(v){
  state.armed=v;
  $('armToggle').setAttribute('aria-checked',String(v));
  $('armBtn').textContent=v?'🛡 System armed — tap to disarm':'🛡 Arm system';
  setStatus(state.mode?(v?'Armed':'Camera on'):'Standby', v&&state.mode?'armed':'');
  log(v?'System armed. Motion will auto-record a clip.':'System disarmed. Motion will not record.');
}
$('armBtn').addEventListener('click',()=>{
  if(!state.mode){ toast('Pehle camera ya demo mode start karo, fir arm karo'); return; }
  setArmed(!state.armed);
  toast(state.armed?'🛡 Armed! Ab movement pe clip auto-save hoga':'System disarmed');
});
$('startCamBtn').addEventListener('click',startCamera);
$('demoBtn').addEventListener('click',startDemo);
$('stopBtn').addEventListener('click',stopAll);
$('snapBtn').addEventListener('click',snapshot);
$('manualRecBtn').addEventListener('click',()=>{
  if(state.recording){ stopRecording(); toast('Recording stop — clip save ho raha hai'); }
  else { if(!state.mode){ toast('Pehle camera ya demo mode start karo'); return; }
    log('Manual recording started.'); startRecording('Manual'); }
});
$('clearBtn').addEventListener('click',()=>{
  $('clipGrid').innerHTML=''; $('libEmpty').hidden=false;
  log('Evidence library cleared.');
});
setArmed(true); setStatus('Standby','');

/* ---------- Pro mode: Hikvision / Dahua NVR via go2rtc bridge ---------- */
function rtspUrl(brand, ip, user, pass, ch, sub){
  const cred = user ? encodeURIComponent(user) + (pass ? ':' + encodeURIComponent(pass) : '') + '@' : '';
  if(brand === 'hikvision'){
    // Channel 1 main = 101, sub = 102; channel 2 main = 201 ...
    return 'rtsp://' + cred + ip + ':554/Streaming/Channels/' + ch + (sub ? '02' : '01');
  }
  return 'rtsp://' + cred + ip + ':554/cam/realmonitor?channel=' + ch + '&subtype=' + (sub ? '1' : '0');
}
function nvrValues(){
  return {
    brand: $('nvrBrand').value,
    ip: $('nvrIp').value.trim() || '192.168.1.64',
    user: $('nvrUser').value.trim() || 'admin',
    pass: $('nvrPass').value,
    channels: Math.max(1, Math.min(32, Number($('nvrChannels').value) || 4)),
    bridge: $('bridgeUrl').value.trim().replace(/\/$/, '')
  };
}
let lastConfig = '';
$('nvrForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = nvrValues();
  const lines = [], cfg = ['streams:'];
  for(let ch = 1; ch <= v.channels; ch++){
    lines.push('CAM ' + ch + ' main: ' + rtspUrl(v.brand, v.ip, v.user, v.pass, ch, false));
    lines.push('CAM ' + ch + ' sub : ' + rtspUrl(v.brand, v.ip, v.user, v.pass, ch, true));
    cfg.push('  cam' + ch + ': ' + rtspUrl(v.brand, v.ip, v.user, v.pass, ch, false));
    cfg.push('  cam' + ch + '_sub: ' + rtspUrl(v.brand, v.ip, v.user, v.pass, ch, true));
  }
  cfg.push('', 'api:', '  listen: ":1984"', '  origin: "*"');
  lastConfig = cfg.join('\n');
  $('rtspOut').textContent = lines.join('\n');
  $('go2rtcOut').textContent = lastConfig;
  try{ localStorage.setItem('rakshacam-nvr', JSON.stringify({brand:v.brand, ip:v.ip, user:v.user, channels:v.channels, bridge:v.bridge})); }catch(err){}
  log('NVR setup generated for ' + v.channels + ' ' + v.brand + ' cameras at ' + v.ip + '.');
  toast('Setup ready ✅ Config copy karke PC pe go2rtc chalao');
});
$('copyConfigBtn').addEventListener('click', async () => {
  if(!lastConfig){ toast('Pehle “Generate setup” dabao'); return; }
  try{ await navigator.clipboard.writeText(lastConfig); toast('Config copy ho gaya 📋'); }
  catch(e){ toast('Copy nahi hua — text select karke copy karo'); }
});
$('downloadConfigBtn').addEventListener('click', () => {
  if(!lastConfig){ toast('Pehle “Generate setup” dabao'); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lastConfig], {type:'text/yaml'}));
  a.download = 'go2rtc.yaml'; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
});
$('connectBridgeBtn').addEventListener('click', async () => {
  const v = nvrValues();
  if(!v.bridge){ toast('Bridge address daalo — PC ka IP + :1984'); return; }
  $('bridgeStatus').textContent = 'Connecting to bridge…';
  try{
    const res = await fetch(v.bridge + '/api/streams');
    if(!res.ok) throw new Error('HTTP ' + res.status);
    const streams = await res.json();
    const names = Object.keys(streams).filter(n => !n.endsWith('_sub'));
    if(!names.length) throw new Error('no streams');
    const grid = $('camGrid'); grid.innerHTML = ''; grid.hidden = false;
    names.forEach((name, i) => {
      const card = document.createElement('article'); card.className = 'cam-card';
      const frame = document.createElement('iframe');
      frame.src = v.bridge + '/stream.html?src=' + encodeURIComponent(name) + '&mode=webrtc,mse,hls';
      frame.allow = 'autoplay; fullscreen';
      frame.title = 'Camera ' + (i+1);
      const body = document.createElement('div'); body.className = 'clip-body';
      const title = document.createElement('strong'); title.textContent = 'CAM ' + (i+1) + ' · ' + name;
      const live = document.createElement('span'); live.textContent = '● LIVE via NVR';
      body.append(title, live); card.append(frame, body); grid.append(card);
    });
    $('bridgeStatus').textContent = '✅ Bridge connected — ' + names.length + ' NVR cameras live.';
    log('Bridge connected: ' + names.length + ' NVR cameras streaming.');
    toast('🎥 NVR cameras live ho gaye!');
  }catch(err){
    $('bridgeStatus').textContent = '❌ Bridge se connect nahi hua. Check: PC pe go2rtc chal raha hai? Same Wi-Fi/LAN hai? Address sahi hai? (Browser HTTPS page se local HTTP bridge kabhi-kabhi block hota hai — tab site ko usi PC pe local file se kholo ya bridge pe HTTPS lagao.)';
    log('Bridge connection failed: ' + err.message);
  }
});
try{
  const saved = JSON.parse(localStorage.getItem('rakshacam-nvr') || 'null');
  if(saved){
    $('nvrBrand').value = saved.brand || 'hikvision';
    $('nvrIp').value = saved.ip || ''; $('nvrUser').value = saved.user || '';
    $('nvrChannels').value = saved.channels || 4; $('bridgeUrl').value = saved.bridge || '';
  }
}catch(e){}
