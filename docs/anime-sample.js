// Shared by the static browser runtime and optional build tooling.
export const CURVE_IDS=Object.freeze(['inOutSine','inQuad','outQuad','inOutQuart','inOutExpo','outBounce','springSoft','springFirm']);
export function sampleAnimeCurves({animate,spring},N=2048){
 if(typeof animate!=='function'||typeof spring!=='function')throw Error('Anime.js API unavailable');
 const curves={};
 for(const key of CURVE_IDS){
  const id='anime:'+key,target={value:0};
  const ease=key==='springSoft'?spring({bounce:.15,duration:500}):key==='springFirm'?spring({bounce:.3,duration:500}):key;
  const a=animate(target,{value:[0,1],duration:1000,ease,autoplay:false});
  try{
   const duration=a.duration;if(!Number.isFinite(duration)||duration<=0)throw Error('Invalid duration '+id);
   const samples=[];for(let i=0;i<=N;i++){a.seek(duration*i/N);const v=target.value;if(!Number.isFinite(v))throw Error('Invalid sample '+id);samples.push(+v.toFixed(8))}
   if(Math.abs(samples[0])>.01||Math.abs(samples[N]-1)>.01||samples.every(v=>v===samples[0]))throw Error('Unexpected curve '+id);
   samples[0]=0;samples[N]=1;curves[id]=Object.freeze(samples);
  }finally{a.cancel()}
 }
 return Object.freeze(curves);
}
