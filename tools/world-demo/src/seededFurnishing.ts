/** Stable named samples let a new accessory vary without reshuffling existing furniture. */
export function furnishingSample(id:string,feature:string,seed=0){
  let hash=2166136261;
  for(const ch of id+'/'+feature)hash=Math.imul(hash^ch.charCodeAt(0),16777619);
  hash^=seed;
  hash=Math.imul(hash^(hash>>>16),0x85ebca6b);
  hash=Math.imul(hash^(hash>>>13),0xc2b2ae35);
  return ((hash^(hash>>>16))>>>0)/4294967296;
}

