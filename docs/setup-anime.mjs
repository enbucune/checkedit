// Run npm install first. Bake only normalized easing values; never give Anime.js ownership of the project clock.
import {writeFile,rename} from 'node:fs/promises';
import {animate,spring} from 'animejs';
import {ANIME_PRESETS} from './anime-curves.js';
const curves={}; const N=2048;
for(const [id] of ANIME_PRESETS){
 const key=id.slice(6),target={value:0};
 const ease=key==='springSoft'?spring({bounce:.15,duration:500}):key==='springFirm'?spring({bounce:.3,duration:500}):key;
 const a=animate(target,{value:[0,1],duration:1000,ease,autoplay:false});
 try{
  const duration=a.duration;if(!Number.isFinite(duration)||duration<=0)throw Error('Invalid Anime.js duration for '+id);
  const samples=[];for(let i=0;i<=N;i++){a.seek(duration*i/N);const v=target.value;if(!Number.isFinite(v))throw Error('Invalid sample '+id+' at '+i);samples.push(+v.toFixed(8))}
  if(Math.abs(samples[0])>.01||Math.abs(samples[N]-1)>.01||samples.every(v=>v===samples[0]))throw Error('Unexpected Anime.js curve '+id);
  samples[0]=0;samples[N]=1;curves[id]=samples;
 } finally {a.cancel()}
}
const output=new URL('./anime-curves.generated.js',import.meta.url),tmp=new URL('./anime-curves.generated.tmp',import.meta.url);
await writeFile(tmp,`// Generated from Anime.js 5.0.0 (MIT). Do not hand-edit.\nexport const ANIME_SOURCE='Anime.js 5.0.0 (sampled curves)';\nexport const ANIME_TABLES=Object.freeze(${JSON.stringify(curves)});\n`);await rename(tmp,output);
console.log('Anime.js 5.0.0: generated '+Object.keys(curves).length+' curves. Reload Studio and rerun tests.');
