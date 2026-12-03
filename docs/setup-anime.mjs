// Optional developer tooling only; GitHub Pages loads automatically without this.
import {writeFile,rename} from 'node:fs/promises';
import * as anime from 'animejs';
import {sampleAnimeCurves} from './anime-sample.js';
const curves=sampleAnimeCurves(anime);
const output=new URL('./anime-curves.generated.js',import.meta.url),tmp=new URL('./anime-curves.generated.tmp',import.meta.url);
await writeFile(tmp,`// Generated from Anime.js 5.0.0 (MIT). Do not hand-edit.\nexport const ANIME_SOURCE='Anime.js 5.0.0 (sampled curves)';\nexport const ANIME_TABLES=Object.freeze(${JSON.stringify(curves)});\n`);await rename(tmp,output);
console.log('Anime.js 5.0.0: generated '+Object.keys(curves).length+' curves.');
