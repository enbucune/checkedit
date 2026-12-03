// Memory safety, not a project duration cap. Values are configurable per project.
export const DEFAULT_BUDGET={frames:120000,keys:3000000,actorFrames:24000,clips:120};
export function budget(p,k){let n=p?.studio?.workBudget?.[k];return Number.isSafeInteger(n)&&n>0?n:DEFAULT_BUDGET[k]}
export function checkBudget(p,k,n){let limit=budget(p,k);if(!Number.isSafeInteger(n)||n<0||n>limit)throw Error(`Tác vụ cần ${n.toLocaleString()} ${k}; ngân sách ${limit.toLocaleString()}. Tăng ngân sách trong Studio hoặc chọn đoạn ngắn hơn.`);return n}
export function maxOf(values){let max=0;for(let v of values)if(v>max)max=v;return max}
