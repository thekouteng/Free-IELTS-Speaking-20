// Playback and microphone share a user-activated audio context on mobile.
let ctx,stream,input,processor,zero,playing,worklet,worker,failed=false,session=0,job=0
const jobs=new Map(),packs=new Map()
function engine(){
 if(!ctx)ctx=new (window.AudioContext||window.webkitAudioContext)()
 return ctx.resume()
}
function quiet(){
 if(playing){playing.stop();playing=null}
 document.querySelectorAll('audio').forEach(a=>a.pause())
 document.body.classList.remove('talking')
}
async function play(keys,after,fail){
 quiet()
 const token=++audioToken
 try{
 await engine()
 const pack=await packs.get(testNo)
 for(const key of keys){
 if(token!==audioToken)return
 const bytes=Uint8Array.from(atob(pack[key]),c=>c.charCodeAt(0))
 const buffer=await ctx.decodeAudioData(bytes.buffer)
 if(token!==audioToken)return
 if(ctx.state!=='running')throw Error()
 playing=ctx.createBufferSource();playing.buffer=buffer;playing.connect(ctx.destination)
 document.body.classList.add('talking')
 await new Promise(resolve=>{playing.onended=resolve;playing.start()})
 }
 }catch(e){if(token===audioToken){quiet();fail?.()}return}
 if(token!==audioToken)return
 playing=null;document.body.classList.remove('talking');after?.()
}
let audioToken=0
function mute(){++audioToken;quiet()}
function startWorker(){
 if(worker)return
 const sid=session
 const breakDown=()=>{
 if(sid!==session)return
 failed=true
 jobs.forEach(obj=>{obj.issue=true;obj.pending=0});jobs.clear()
 refreshText()
 }
 try{
 worker=new Worker('worker.js',{type:'module'})
 worker.onerror=breakDown
 worker.onmessage=({data})=>{
 if(sid!==session)return
 if(data.failed){breakDown();return}
 const obj=jobs.get(data.id)
 if(!obj)return
 jobs.delete(data.id);obj.pending--
 if(data.error)obj.issue=true
 if(data.text&&!obj.edited)obj.text=(obj.text+' '+data.text).trim()
 refreshText()
 }
 }catch(e){breakDown()}
}
function dispatch(a,end){
 // Split long answers at a quiet moment near the end of a 25 s window.
 const n=a.samples.length
 if(n===a.offset||(!end&&n-a.offset<400000))return
 let stop=n
 if(!end){
 let low=Infinity
 for(let k=n-6400;k>n-80000;k-=800){
 let v=0;for(let j=k-800;j<k+800;j++)v+=Math.abs(a.samples[j])
 if(v<low){low=v;stop=k}
 }
 }
 const samples=new Float32Array(a.samples.slice(a.offset,stop));a.offset=stop
 if(failed){a.issue=true;return}
 a.pending++;jobs.set(++job,a);worker.postMessage({id:job,samples},[samples.buffer])
}
function receive(x){
 const a=current
 if(!a)return
 const ratio=ctx.sampleRate/16000
 let peak=0
 for(let i=0;i<x.length;i++){
 a.total+=x[i];a.num++;a.phase++
 if(a.phase>=ratio){
 const val=a.total/a.num
 peak=Math.max(peak,Math.abs(val))
 a.samples.push(val);a.phase-=ratio;a.num=a.total=0
 }
 }
 const m=document.getElementById('level')
 if(m)m.style.width=Math.min(100,peak*310)+'%'
 a.peak=Math.max(a.peak,peak)
 dispatch(a,false)
}
async function microphone(){
 const sid=session
 await engine()
 if(stream?.getAudioTracks()[0]?.readyState==='live')return
 if(!navigator.mediaDevices?.getUserMedia)throw Error('HTTPS')
 const s=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:false,autoGainControl:true}})
 if(sid!==session){s.getTracks().forEach(t=>t.stop());throw Error()}
 stream=s
 try{
 if(ctx.audioWorklet){
 worklet??=ctx.audioWorklet.addModule('mic.js')
 await worklet
 if(sid!==session)return
 processor=new AudioWorkletNode(ctx,'capture');processor.port.onmessage=e=>receive(e.data)
 }else throw Error()
 }catch{
 if(sid!==session)return
 processor=ctx.createScriptProcessor(2048,1,1)
 processor.onaudioprocess=e=>receive(e.inputBuffer.getChannelData(0))
 }
 input=ctx.createMediaStreamSource(s)
 zero=ctx.createGain();zero.gain.value=0
 input.connect(processor);processor.connect(zero);zero.connect(ctx.destination)
 s.getTracks()[0].onended=()=>{if(current)stopRecording(true)}
 startWorker()
}
function closeMic(){
 stream?.getTracks().forEach(t=>t.stop())
 for(const node of [input,processor,zero])node?.disconnect()
 if(processor?.port)processor.port.onmessage=null
 stream=input=processor=zero=null
}
function wav(a){
 const n=a.samples.length,b=new ArrayBuffer(44+n*2),v=new DataView(b)
 const str=(p,t)=>[...t].forEach((c,i)=>v.setUint8(p+i,c.charCodeAt(0)))
 const u32=(p,t)=>v.setUint32(p,t,true),u16=(p,t)=>v.setUint16(p,t,true)
 str(0,'RIFF');u32(4,n*2+36);str(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,1)
 u32(24,16000);u32(28,32000);u16(32,2);u16(34,16);str(36,'data');u32(40,2*n)
 for(let i=0;i<n;i++)v.setInt16(44+2*i,Math.round(Math.min(1,Math.max(-1,a.samples[i]))*32767),true)
 a.seconds=+(n/16000).toFixed(1);a.samples=null
 return URL.createObjectURL(new Blob([b],{type:'audio/wav'}))
}
