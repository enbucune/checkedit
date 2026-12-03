import {ANIME_SOURCE as bakedSource,ANIME_TABLES as bakedTables} from './anime-curves.generated.js';
import {sampleAnimeCurves,CURVE_IDS} from './anime-sample.js';
export const CDN_URL='https://cdn.jsdelivr.net/npm/animejs@5.0.0/+esm';
export async function resolveAnime({source=bakedSource,tables=bakedTables,online=false,load=()=>import(CDN_URL),timeout=6000}={}){
 if(CURVE_IDS.every(k=>Array.isArray(tables['anime:'+k])&&tables['anime:'+k].length>1))return {source,tables};
 const fallback={source:'native fallback (Anime.js unavailable)',tables:Object.freeze({})};
 if(!online)return fallback;
 let timer;
 try{
  const api=await Promise.race([Promise.resolve().then(load),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('CDN timeout')),timeout)})]);
  return {source:'Anime.js 5.0.0 · CDN',tables:sampleAnimeCurves(api)};
 }catch(error){return {...fallback,error:String(error?.message||error)}}finally{clearTimeout(timer)}
}
// Node CLI/test runs are deliberately offline. Browser and module workers use the same pinned package.
const online=typeof location!=='undefined'&&/^https?:$/.test(location.protocol)&&!(typeof process!=='undefined'&&process.versions?.node);
const result=await resolveAnime({online});
export const ANIME_SOURCE=result.source;
export const ANIME_TABLES=result.tables;
