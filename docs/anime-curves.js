// Shared deterministic easing: browser, workers, CLI and exporters all import this module.
// The optional generated tables use the real Anime.js engine; local functions are independently implemented fallbacks.
import {ANIME_SOURCE,ANIME_TABLES} from './anime-curves.generated.js';
export {ANIME_SOURCE};
export const ANIME_PRESETS=Object.freeze([
 ['anime:inOutSine','Sine · nhẹ nhàng'],['anime:inQuad','Quad · tăng tốc'],['anime:outQuad','Quad · giảm tốc'],
 ['anime:inOutQuart','Quart · mạnh hai đầu'],['anime:inOutExpo','Expo · chuyển nhanh'],['anime:outBounce','Bounce · nảy'],
 ['anime:springSoft','Spring · mềm'],['anime:springFirm','Spring · đàn hồi']
]);
const spring=(u,d,w)=>{const f=t=>1-Math.exp(-d*t)*(Math.cos(w*t)+d/w*Math.sin(w*t));return f(u)/f(1)};
function bounce(u){const n=7.5625,d=2.75;if(u<1/d)return n*u*u;if(u<2/d){u-=1.5/d;return n*u*u+.75}if(u<2.5/d){u-=2.25/d;return n*u*u+.9375}u-=2.625/d;return n*u*u+.984375}
const native=Object.freeze({
 'anime:inOutSine':u=>(1-Math.cos(Math.PI*u))/2,
 'anime:inQuad':u=>u*u,'anime:outQuad':u=>1-(1-u)**2,
 'anime:inOutQuart':u=>u<.5?8*u**4:1-8*(1-u)**4,
 'anime:inOutExpo':u=>u<.5?2**(20*u-10)/2:1-2**(-20*u+10)/2,
 'anime:outBounce':bounce,'anime:springSoft':u=>spring(u,8,8),'anime:springFirm':u=>spring(u,6,12)
});
export const isAnimeEase=e=>typeof e==='string'&&Object.hasOwn(native,e);
export function animeEase(u,e){if(!isAnimeEase(e))return undefined;if(u<=0)return 0;if(u>=1)return 1;const table=ANIME_TABLES[e];if(table?.length>1){const x=u*(table.length-1),i=Math.floor(x);return table[i]+(table[i+1]-table[i])*(x-i)}return native[e](u)}
