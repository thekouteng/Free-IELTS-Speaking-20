class Capture extends AudioWorkletProcessor {
 constructor(){super();this.buffer=new Float32Array(2048);this.n=0}
 process(inputs){
 const x=inputs[0][0]
 if(x)for(const sample of x){
 this.buffer[this.n++]=sample
 if(this.n===2048){this.port.postMessage(this.buffer);this.n=0}
 }
 return true
 }
}
registerProcessor('capture',Capture)
