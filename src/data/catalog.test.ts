import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DECO_LIST, PET_LIST } from './catalog';
import type { OverallPetState } from '../types/models';

const ALL_STATES: OverallPetState[] = [
  'RADIANT',
  'HEALTHY',
  'FATIGUED',
  'BLOATED',
];

function publicAssetExists(urlPath: string): boolean {
  return existsSync(resolve(process.cwd(), 'public', urlPath.replace(/^\//, '')));
}

describe('Catalog asset integrity', () => {
  it('references only sprite and decoration files that exist on disk', () => {
    const paths: string[] = [];
    for (const pet of PET_LIST) {
      Object.values(pet.sprites).forEach((p) => paths.push(p));
      if (pet.toyExcitedSprite) paths.push(pet.toyExcitedSprite);
      if (pet.animations) {
        for (const state of ALL_STATES) {
          const s = pet.animations[state];
          [s.idle1, s.idle2, s.walk1, s.walk2, s.walk3, s.walk4].forEach((p) =>
            paths.push(p)
          );
        }
      }
    }
    for (const deco of DECO_LIST) paths.push(deco.image);

    for (const p of paths) {
      expect(publicAssetExists(p), `missing asset: ${p}`).toBe(true);
    }
  });

  it('gives every pet a complete 4-frame walk cycle for all 4 health states', () => {
    for (const pet of PET_LIST) {
      expect(pet.comingSoon, `${pet.id} should be playable`).toBeFalsy();
      expect(pet.animations, `${pet.id} needs animations`).toBeTruthy();
      for (const state of ALL_STATES) {
        const s = pet.animations![state];
        expect(s.walk1).toContain('_walk1.webp');
        expect(s.walk2).toContain('_walk2.webp');
        expect(s.walk3).toContain('_walk3.webp');
        expect(s.walk4).toContain('_walk4.webp');
      }
    }
  });
});
