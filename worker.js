import {env,pipeline} from './stt/transformers.js'
env.allowRemoteModels=false
env.localModelPath=new URL('./stt/',self.location.href).href
env.useBrowserCache=false
env.backends.onnx.wasm.wasmPaths=env.localModelPath
env.backends.onnx.wasm.numThreads=1
env.backends.onnx.wasm.proxy=false
const original=self.fetch.bind(self)
self.fetch=async (url,...options)=>{
 const path=String(url)
 const partsCount=path.endsWith('decoder_model_merged_quantized.onnx')?8:path.endsWith('encoder_model_quantized.onnx')?2:0
 if(!partsCount)return original(url,...options)
 const parts=await Promise.all(Array.from({length:partsCount},async (_,i)=>{
 const r=await original(path+'.part'+i+'.bin')
 if(!r.ok)throw Error('Missing model chunk '+i)
 return r.blob()
 }))
 const blob=new Blob(parts)
 return new Response(blob,{headers:{'Content-Length':String(blob.size)}})
}
const model=pipeline('automatic-speech-recognition','whisper',{quantized:true})
model.then(()=>postMessage({ready:true})).catch(e=>postMessage({failed:String(e)}))
let queue=Promise.resolve()
onmessage=({data:{id,samples}})=>{
 queue=queue.then(async()=>{
 try{
 const run=await model
 let peak=0,energy=0
 for(const x of samples){peak=Math.max(peak,Math.abs(x));energy+=x*x}
 if(peak<0.005||energy/samples.length<1e-7||samples.length<5600){postMessage({id,text:''});return}
 const result=await run(samples,{max_new_tokens:152,return_timestamps:false,do_sample:false})
 postMessage({id,text:result.text.trim()})
 }catch(e){postMessage({id,error:String(e)})}
 })
}
