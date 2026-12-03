import {modelFields} from './character-model-id.js';
import {bodyValues} from './body-proportions.js';
export const KEY='ams-rc9-library';
export function syncCharacters(project,library){for(const c of project.characters){const a=library.find(x=>x.libraryId===c.libraryId);if(a)for(const k of ['name','desc','color','bodyScale'])c[k]=a[k];if(a){c.bodyProportions=bodyValues(a.bodyProportions??c.bodyProportions);Object.assign(c,modelFields(a))}}return project}
export function template(c,id){return {...modelFields(c),libraryId:id,name:c.name||c.id||'Nhân vật',desc:c.desc||'',color:c.color||'#65caff',bodyScale:c.bodyScale||1,bodyProportions:bodyValues(c.bodyProportions)}}
// Existing scene instances retain their actor IDs, keys, root transforms and camera data.
export function linkSceneCharacters(project,library,newId){const next=structuredClone(library),q=structuredClone(project);let changed=false;for(const c of q.characters){if(c.libraryId&&next.some(a=>a.libraryId===c.libraryId))continue;const id=c.libraryId||newId();c.libraryId=id;next.push(template(c,id));changed=true}return {project:q,library:next,changed}}
