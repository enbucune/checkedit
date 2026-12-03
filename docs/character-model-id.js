// A project references immutable model assets. Missing IDs from older projects use Xbot.
export const DEFAULT_MODEL='Xbot';
export function modelId(spec){return typeof spec?.modelId==='string'&&spec.modelId?spec.modelId:DEFAULT_MODEL}
export function modelName(spec){return modelId(spec)===DEFAULT_MODEL?'Xbot':spec.modelName||modelId(spec)}
export function modelFields(spec){return {modelId:modelId(spec),modelName:modelName(spec)}}
