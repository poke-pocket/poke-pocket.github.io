import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCurtain } from './windowCurtains3D';

describe('window curtains',()=>{
 afterEach(()=>vi.unstubAllGlobals());
 it('keeps each window independent and restores its exact opening',()=>{
  const values=new Map<string,string>();
  vi.stubGlobal('localStorage',{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>values.set(key,value)});
  const one=createCurtain('room-one',3.4,2.5),two=createCurtain('room-two',3.4,2.5);
  const left=one.group.children[1],closedWidth=left.scale.x;
  one.setOpen(73);
  expect(one.getOpen()).toBe(73);expect(two.getOpen()).toBe(50);expect(left.scale.x).toBeLessThan(closedWidth);
  expect(createCurtain('room-one',3.4,2.5).getOpen()).toBe(73);
  one.setOpen(150);expect(one.getOpen()).toBe(100);
 });
});
