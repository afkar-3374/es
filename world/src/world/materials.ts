import * as THREE from 'three';

import { useMemo } from 'react';

export type TexName =
  | 'asphalt_02'
  | 'hexagonal_concrete_paving'
  | 'painted_plaster_wall'
  | 'white_stucco'
  | 'painted_metal_shutter'
  | 'red_laterite_soil_stones'
  | 'sparse_grass'
  | 'concrete'
  | 'clay_roof_tiles'
  | 'terrazzo_tiles'
  | 'wood_floor'
  | 'grey_plaster';

// Small, painted repeat patterns keep the same UVs and wet-weather response across the district.
const palette: Partial<Record<TexName, string>> = {
  asphalt_02: '#58678a',
  hexagonal_concrete_paving: '#ffca8a',
  sparse_grass: '#94d759',
  concrete: '#e3d8c9',
  red_laterite_soil_stones: '#de7853',
  terrazzo_tiles: '#fff1d5',
  grey_plaster: '#b9c4d3',
};
export function usePBR(
  name: TexName,
  repeat: [number, number],
  options: { tint?: THREE.ColorRepresentation; roughness?: number; normalScale?: number } = {},
) {
  return useMemo(() => {
    const color = palette[name] ?? '#ffffff';
    const map = canvasTexture(
      128,
      128,
      (g) => {
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, 128, 128);
        g.fillStyle = '#53498722';
        if (name === 'asphalt_02' || name === 'sparse_grass' || name === 'terrazzo_tiles') {
          for (let i = 0; i < 32; i++) g.fillRect((i * 67) % 128, (i * i * 13) % 127, 4, 2);
        } else if (name !== 'white_stucco' && name !== 'painted_plaster_wall' && name !== 'concrete') {
          const rows = name === 'painted_metal_shutter' ? 16 : 4;
          for (let i = 0; i < rows; i++) {
            g.fillRect(0, (128 * i) / rows, 128, 2);
            if (rows === 4) for (let j = 0; j < 2; j++) g.fillRect((i % 2) * 32 + j * 64, 32 * i, 2, 32);
          }
        }
      },
      repeat,
    );
    const material = new THREE.MeshStandardMaterial({
      map,
      roughness: options.roughness ?? 0.94,
      color: options.tint ?? color,
      flatShading: true,
    });
    material.userData.dryRoughness = material.roughness;
    material.userData.baseColor = material.color.clone();
    return material;
  }, [name, repeat[0], repeat[1], options.tint, options.roughness]);
}

/** Outdoor ground gets shinier (wet) in the rain. */
export function applyWetness(materials: THREE.MeshStandardMaterial[], wet: number) {
  for (const m of materials) {
    const dry = (m.userData.dryRoughness as number) ?? 1;
    m.roughness = dry * (1 - wet * 0.6);
    const base = m.userData.baseColor as THREE.Color | undefined;
    if (base) m.color.copy(base).multiplyScalar(1 - wet * 0.18);
  }
}

/** A small repeating texture drawn in code (kerb stripes, road paint, bark…). */
export function canvasTexture(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void, repeat: [number, number] = [1, 1]) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export const glassMaterial = () =>
  new THREE.MeshStandardMaterial({
    color: '#47bcd6',
    roughness: 0.03,
    metalness: 0.35,
    transparent: true,
    opacity: 0.24,
    envMapIntensity: 1.3,
    depthWrite: false,
  });
