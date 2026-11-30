import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createRestaurantDiningTable } from './restaurantFurniture3D';

describe('restaurant furniture', () => {
  it('provides four- and six-seat tables at a suitable height for the game character', () => {
    for (const seats of [4, 6] as const) {
      const table = createRestaurantDiningTable(seats);
      expect(table.children.filter(child => child instanceof THREE.Group)).toHaveLength(seats);
      const height = new THREE.Box3().setFromObject(table).max.y;
      expect(height).toBeGreaterThan(1.3);
      expect(height).toBeLessThan(2.0);
    }
  });
});
