export const ASSET_KEY='ams-rc10-assets';
export function readAssets(){try{return JSON.parse(localStorage.getItem(ASSET_KEY)||'[]')}catch{return []}}
export function syncAssets(p,list){for(const o of p.objects||[]){const a=list.find(x=>x.assetId===o.assetId);if(a){for(const k of ['name','desc','color','shape','size'])o[k]=structuredClone(a[k]);if(a.modelAsset)o.modelAsset=a.modelAsset;else delete o.modelAsset;if(a.unit)o.unit=a.unit}}return p}
