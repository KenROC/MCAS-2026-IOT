const $=id=>document.getElementById(id)
const video=document.querySelector('video'), canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d')
const names={rock:'石頭',paper:'布',scissors:'剪刀'}, icons={rock:'✊',paper:'✋',scissors:'✌'}
const map={Closed_Fist:'rock',Open_Palm:'paper',Victory:'scissors'}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
let recognizer,draw,edges,stream,frame,round,manual=false,samples=[],audio,last=-1
let hardware=false
function tone(freq,duration=.12){
 if(!audio||hardware)return
 const osc=audio.createOscillator(),gain=audio.createGain()
 osc.frequency.value=freq
 gain.gain.setValueAtTime(.09,audio.currentTime)
 gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration)
 osc.connect(gain).connect(audio.destination)
 osc.start();osc.stop(audio.currentTime+duration)
}
function score([p,c]){
 $('p').textContent=p;$('c').textContent=c
 return Math.max(p,c)>=2
}
async function api(path,body){
 const r=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 if(!r.ok) throw Error('回合已結束，請重新開始')
 const data=await r.json()
 if(data.hardware)hardware=data.hardware==='BOARD 8'
 $('status').textContent=hardware?'● 蜂鳴器 BOARD 8':'● 已連線　GPIO 模擬'
 return data
}
function stop(){
 cancelAnimationFrame(frame)
 stream?.getTracks().forEach(t=>t.stop())
 video.hidden=canvas.hidden=true
 $('hand').hidden=false
}
function detect(){
 if(video.readyState>=2 && video.currentTime!==last){
  last=video.currentTime
  const t=performance.now(),r=recognizer.recognizeForVideo(video,t)
  ctx.clearRect(0,0,canvas.width,canvas.height)
  for(const points of r.landmarks){
   draw.drawConnectors(points,edges,{color:'#47f8ff',lineWidth:3})
   draw.drawLandmarks(points,{color:'white',radius:3})
  }
  const g=r.gestures[0]?.[0],m=g?.score>=.65?map[g.categoryName]:null
  $('label').textContent=m?names[m]+' '+Math.round(g.score*100)+'%':'請對準單手'
  samples.push({t,m});samples=samples.slice(-5)
 }
 frame=requestAnimationFrame(detect)
}
async function camera(){
 if(!navigator.mediaDevices)throw Error('請使用 localhost 或 HTTPS 開啟')
 stream=await navigator.mediaDevices.getUserMedia({video:true,audio:false})
 video.srcObject=stream;await video.play()
 canvas.width=video.videoWidth;canvas.height=video.videoHeight
 const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14'
 const mp=await import(base+'/vision_bundle.mjs')
 recognizer??=await mp.GestureRecognizer.createFromOptions(await mp.FilesetResolver.forVisionTasks(base+'/wasm'),{
  baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task'},
  runningMode:'VIDEO',numHands:1})
 draw=new mp.DrawingUtils(ctx);edges=mp.GestureRecognizer.HAND_CONNECTIONS
 $('hand').hidden=true;canvas.hidden=video.hidden=false
 detect()
}
function fail(e){
 stop();$('camera').hidden=$('manual').hidden=$('go').hidden=true
 $('moves').hidden=true;$('reset').disabled=false
 $('message').textContent=e.message+'，請重新開始'
}
async function choose(isManual){
 manual=isManual
 $('camera').hidden=$('manual').hidden=true
 $('reset').disabled=true
 audio??=new AudioContext();audio.resume()
 if(!manual){
  $('message').textContent='請允許鏡頭，正在載入 AI 模型…'
  try{await camera()}catch(e){
   stop();$('message').textContent='鏡頭或模型無法載入，請確認權限與網路，或選手動出拳'
   $('camera').hidden=$('manual').hidden=$('reset').disabled=false
   console.warn(e);return
  }
 }
 $('reset').disabled=false
 $('go').hidden=false
 $('message').textContent=manual?'倒數後點選你的拳':'倒數到 1 時出拳，保持手勢直到判定'
}
async function begin(){
 $('go').hidden=true;$('reset').disabled=true
 round=(await api('game/start',{})).round_id
 $('other').textContent='已選好拳'
 $('message').textContent=manual?'準備出拳':'請出拳並保持手勢'
 $('hand').textContent='?'
 for(let i=3;i;i--){
  $('vs').textContent=i;tone(440)
  for(let j=0;j<6;j++){
   $('cpu').textContent=Object.values(icons)[j%3]
   await wait(165)
  }
 }
 $('cpu').textContent='?';$('vs').textContent='VS';tone(880)
 if(manual){$('moves').hidden=false;$('reset').disabled=false;return}
 const valid=samples.filter(s=>performance.now()-s.t<850)
 const m=Object.keys(names).find(k=>valid.filter(s=>s.m===k).length>=4)
 if(!m){
  $('message').textContent='手勢不穩，這回合不計分。請再試一次'
  $('go').hidden=$('reset').disabled=false;return
 }
 await play(m)
}
async function play(m){
 $('moves').hidden=true;$('reset').disabled=true
 if(!manual){cancelAnimationFrame(frame);video.pause()}
 const r=await api('game/play',{round_id:round,gesture:m})
 $('hand').textContent=icons[m];$('label').textContent='你出了'+names[m]
 $('cpu').textContent=icons[r.cpu];$('other').textContent='電腦出了'+names[r.cpu]
 const end=score(r.score)
 $('message').textContent=(end?'比賽結束！':'')+{win:'你贏了！',loss:'電腦獲勝',draw:'平手，再來一次'}[r.result]
 const notes={win:[523,659,784],loss:[392,294,196],draw:[440,440]}[r.result]
 notes.forEach((f,i)=>setTimeout(()=>tone(f,.24),i*155))
 $('reset').disabled=false
 if(end)stream?.getTracks().forEach(t=>t.stop())
 else{$('go').textContent='下一回合';$('go').hidden=false}
}
$('camera').onclick=()=>choose(false)
$('manual').onclick=()=>choose(true)
$('go').onclick=async()=>{
 try{
  if(!manual&&video.paused){samples=[];await video.play();detect()}
  await begin()
 }catch(e){fail(e)}
}
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>play(b.dataset.m).catch(fail))
$('reset').onclick=()=>{stop();api('game/reset',{}).then(()=>location.reload()).catch(fail)}
api('health').then(r=>{
 if(score(r.score)) fail(Error('上一場已結束'))
}).catch(()=>{$('status').textContent='伺服器離線'})

