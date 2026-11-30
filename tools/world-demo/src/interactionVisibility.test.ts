import { describe, expect, it } from 'vitest';
import { interactionBlocked } from './interactionVisibility';
import { makeObbCollider } from '../../../src/world3d/townTypes';

describe('interaction line of sight',()=>{
 const a={x:0,y:1.2,z:0},b={x:0,y:1.2,z:4};
 it('blocks through a wall, closed door, or glass and permits interaction after it opens',()=>{
  for(const name of ['wall','door','glass']){
   const barrier=makeObbCollider(0,2,2,.1,0,3,name,0,3);
   expect(interactionBlocked(a,b,[barrier]),name).toBe(true);
   barrier.disabled=true;expect(interactionBlocked(a,b,[barrier]),name).toBe(false);
  }
 });
 it('accounts for rotated walls, height, target doors and endpoint contact',()=>{
  const rotated=makeObbCollider(0,2,1,.15,Math.PI/4,3,'room',0,3);
  expect(interactionBlocked(a,b,[rotated])).toBe(true);
  expect(interactionBlocked(a,b,[rotated],[rotated])).toBe(false);
  expect(interactionBlocked({...a,y:4},{...b,y:4},[rotated])).toBe(false);
  const endWall=makeObbCollider(0,4.08,2,.08,0,3,'end',0,3);
  expect(interactionBlocked(a,b,[endWall])).toBe(false);
 });
 it('does not treat a low counter as a wall when its movement bounds span a floor',()=>{
  const counter=makeObbCollider(0,2,2,.2,0,1.05,'counter',-.2,8);
  expect(interactionBlocked(a,b,[counter])).toBe(false);
 });
});
