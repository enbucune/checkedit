import {modelFields} from './character-model-id.js';
import {bodyValues} from './body-proportions.js?v=1.0.0-rc.20.1';
export const KEY='ams-rc9-library';
export function syncCharacters(project,library){for(const c of project.characters){const a=library.find(x=>x.libraryId===c.libraryId);if(a)for(const k of ['name','desc','color','bodyScale'])c[k]=a[k];if(a){c.bodyProportions=bodyValues(a.bodyProportions??c.bodyProportions);Object.assign(c,modelFields(a))}}return project}
export function template(c,id){return {...modelFields(c),libraryId:id,name:c.name||c.id||'Nhân vật',desc:c.desc||'',color:c.color||'#65caff',bodyScale:c.bodyScale||1,bodyProportions:bodyValues(c.bodyProportions)}}
// Existing scene instances retain their actor IDs, keys, root transforms and camera data.
// An unlinked character reuses the library entry with the same name and model (first unclaimed one):
// reopening the default scene or an older JSON must not add another copy of "A" each time.
export function linkSceneCharacters(project,library,newId){const next=structuredClone(library),q=structuredClone(project);let changed=false,reused=false;const claimed=new Set(q.characters.map(c=>c.libraryId).filter(id=>id&&next.some(a=>a.libraryId===id)));for(const c of q.characters){if(c.libraryId&&next.some(a=>a.libraryId===c.libraryId))continue;const name=c.name||c.id||'Nhân vật',model=modelFields(c).modelId,same=c.libraryId?null:next.find(a=>!claimed.has(a.libraryId)&&a.name===name&&modelFields(a).modelId===model);if(same){c.libraryId=same.libraryId;claimed.add(same.libraryId);changed=reused=true;continue}const id=c.libraryId||newId();c.libraryId=id;claimed.add(id);next.push(template(c,id));changed=true}if(reused)syncCharacters(q,next);return {project:q,library:next,changed}}
