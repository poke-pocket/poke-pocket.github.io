import { useEffect, useId, useRef, useState } from 'react';

export interface MapBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface LocalFloorMap {
  key: string;
  bounds: MapBounds;
  currentBounds?: MapBounds;
  image: HTMLCanvasElement;
  currentImage: HTMLCanvasElement;
  labels: { x: number; z: number; text: string }[];
  floors: string[];
  current: number;
  selected: number;
  followPlayer: boolean;
  focusPlayer: boolean;
  select: (index: number, focusPlayer?: boolean) => void;
}

const directFloorLimit = 4;

export function FloorPicker({ map }: { map: LocalFloorMap }) {
  const [expanded, setExpanded] = useState(false);
  const picker = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!expanded) return;
    const dismissOutside = (event: PointerEvent) => {
      if (picker.current && !event.composedPath().includes(picker.current)) setExpanded(false);
    };
    document.addEventListener('pointerdown', dismissOutside, true);
    return () => document.removeEventListener('pointerdown', dismissOutside, true);
  }, [expanded]);

  if (map.floors.length < 2) return null;
  const descending = map.floors.map((_, i) => i).reverse();
  const direct = new Set([map.current, map.selected]);
  // Keep the occupied and previewed floors visible, then fill the rail with nearby floors.
  for (let offset = 1; direct.size < Math.min(directFloorLimit, map.floors.length); offset++) {
    if (map.selected + offset < map.floors.length) direct.add(map.selected + offset);
    if (direct.size < directFloorLimit && map.selected >= offset) direct.add(map.selected - offset);
  }
  const floorButton = (index: number) => (
    <button key={index} type="button" aria-pressed={index === map.selected}
      aria-current={index === map.current ? 'location' : undefined}
      onClick={() => { setExpanded(false); map.select(index); }}>
      {map.floors[index]}{index === map.current && <span aria-label="角色所在楼层"> · 当前</span>}
    </button>
  );
  return <div ref={picker} className="map-floor-picker" role="group" aria-label="查看楼层"
    onKeyDown={event => {
      if (expanded && event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setExpanded(false);
        toggle.current?.focus();
      }
    }}>
    {descending.filter(i => direct.has(i)).map(floorButton)}
    {map.floors.length > directFloorLimit && <>
      <button type="button" ref={toggle} aria-expanded={expanded} aria-controls={menuId}
        onClick={() => setExpanded(open => !open)}>更多楼层</button>
      <div id={menuId} className="map-floor-more" role="group" aria-label="其他楼层" hidden={!expanded}>
        {expanded && descending.filter(i => !direct.has(i)).map(floorButton)}
      </div>
    </>}
  </div>;
}

export function paintFloorMap(ctx: CanvasRenderingContext2D, map: LocalFloorMap, x: number, z: number, unitsPerPx: number, detailed: boolean, image = map.image, bounds = map.bounds) {
  const { minX, maxX, minZ, maxZ } = bounds;
  const { width, height } = ctx.canvas;
  const sx = (wx: number) => width / 2 + (wx - x) / unitsPerPx;
  const sy = (wz: number) => height / 2 + (wz - z) / unitsPerPx;
  ctx.fillStyle = '#e8e4d7';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(image, sx(minX), sy(minZ), (maxX - minX) / unitsPerPx, (maxZ - minZ) / unitsPerPx);
  if (!detailed) return;
  ctx.save();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const placed: {x:number; y:number; half:number}[] = [];
  for (const label of map.labels) {
    const lx = sx(label.x), ly = sy(label.z), half = ctx.measureText(label.text).width / 2 + 4;
    if (lx + half < 0 || lx - half > width || ly < 0 || ly > height ||
        placed.some(p => Math.abs(p.y - ly) < 16 && Math.abs(p.x - lx) < p.half + half)) continue;
    placed.push({ x: lx, y: ly, half });
    ctx.fillStyle = '#fff9e9eb';
    ctx.fillRect(lx - half, ly - 7, half * 2, 14);
    ctx.fillStyle = '#253b3e';
    ctx.fillText(label.text, lx, ly);
  }
  ctx.restore();
}
