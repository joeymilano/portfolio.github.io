// A bounded, memory-only pre-roll. In a cold start, drop silence before speech,
// replay once after RTC joins, and catch back up at the next quiet gap.
class FirstWords extends AudioWorkletProcessor {
 constructor(){
  super()
  this.data=new Float32Array(sampleRate*9);this.w=0;this.r=0;this.ready=false;this.heard=false;this.tail=0
  this.port.onmessage=e=>{if(e.data==='open'){this.ready=true;if(!this.heard)this.r=this.w}}
 }
 process(inputs,outputs){
  const x=inputs[0]?.[0],y=outputs[0][0]
  if(!x)return true
  let power=0
  for(const s of x)power+=s*s
  const loud=power/x.length>.0004
  this.run=loud?(this.run||0)+x.length:0
  if(this.run>sampleRate*.035){
   if(!this.heard&&!this.ready)this.port.postMessage('first')
   this.heard=true
  }
  if(this.r===this.w&&this.ready){y.set(x);return true}
  const n=this.data.length
  for(const s of x)this.data[this.w++%n]=s
  this.r=Math.max(this.r,this.w-(!this.heard&&!this.ready?Math.round(sampleRate*.27):n))
  if(this.ready){
   for(let i=0;i<y.length;i++){
    const v=this.data[this.r%n]
    this.data[this.r++%n]=0;y[i]=v
    this.tail=Math.abs(v)<.012?this.tail+1:0
   }
   if(this.tail>sampleRate*.32){
    while(this.r<this.w&&Math.abs(this.data[this.r%n])<.012)this.r++
    this.tail=0
   }
  }
  return true
 }
}
registerProcessor('first-words',FirstWords)
