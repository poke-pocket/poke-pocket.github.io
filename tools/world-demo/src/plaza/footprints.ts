// Axis-aligned footprints in plan metres, ordered west, north, east, south.
export type Footprint = [number, number, number, number];

export function outsideRect(rect: Footprint, cut: Footprint): Footprint[] {
  const [x,z,X,Z] = rect;
  const left=Math.max(x,cut[0]), back=Math.max(z,cut[1]), right=Math.min(X,cut[2]), front=Math.min(Z,cut[3]);
  if (right<=left || front<=back) return [rect];
  const parts:Footprint[]=[[x,z,left,Z],[right,z,X,Z],[left,z,right,back],[left,front,right,Z]];
  return parts.filter(([a,b,c,d])=>c-a>1e-5 && d-b>1e-5);
}
