export const KEY='ams-rc9-library';
export function syncCharacters(project,library){for(const c of project.characters){const a=library.find(x=>x.libraryId===c.libraryId);if(a)for(const k of ['name','desc','color','bodyScale'])c[k]=a[k]}return project}
export function template(c,id){return {libraryId:id,name:c.name||c.id||'Nhân vật',desc:c.desc||'',color:c.color||'#65caff',bodyScale:c.bodyScale||1}}
