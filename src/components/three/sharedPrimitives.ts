import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const UNIT_BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
export const UNIT_PLANE_GEO = new THREE.PlaneGeometry(1, 1);
export const UNIT_CYLINDER_6_GEO = new THREE.CylinderGeometry(1, 1, 1, 6);
export const UNIT_CYLINDER_8_GEO = new THREE.CylinderGeometry(1, 1, 1, 8);
export const UNIT_CYLINDER_12_GEO = new THREE.CylinderGeometry(1, 1, 1, 12);
export const UNIT_SPHERE_8_GEO = new THREE.SphereGeometry(1, 8, 8);
export const UNIT_CONE_8_GEO = new THREE.ConeGeometry(1, 1, 8);
export const UNIT_RING_32_GEO = new THREE.RingGeometry(0.94, 1.0, 32);

export interface GeometryPart {
  geometry?: THREE.BufferGeometry;
  box?: [number, number, number];
  cylinder?: [number, number, number, number?];
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
}

const _pos = new THREE.Vector3();
const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat = new THREE.Matrix4();

/**
 * Merges static sub-parts into one non-indexed or indexed BufferGeometry so large
 * compound architectural/infrastructure assemblies render in a single draw call.
 * Caller owns the returned BufferGeometry and should dispose it on unmount.
 */
export function mergeStaticParts(parts: GeometryPart[]): THREE.BufferGeometry {
  if (parts.length === 0) {
    return new THREE.BufferGeometry();
  }

  const transformed: THREE.BufferGeometry[] = [];
  for (const part of parts) {
    let base: THREE.BufferGeometry;
    if (part.geometry) {
      base = part.geometry.clone();
    } else if (part.box) {
      base = new THREE.BoxGeometry(part.box[0], part.box[1], part.box[2]);
    } else if (part.cylinder) {
      base = new THREE.CylinderGeometry(
        part.cylinder[0],
        part.cylinder[1],
        part.cylinder[2],
        part.cylinder[3] ?? 8
      );
    } else {
      continue;
    }

    if (base.index) {
      const nonIndexed = base.toNonIndexed();
      base.dispose();
      base = nonIndexed;
    }

    const px = part.position?.[0] ?? 0;
    const py = part.position?.[1] ?? 0;
    const pz = part.position?.[2] ?? 0;
    const rx = part.rotation?.[0] ?? 0;
    const ry = part.rotation?.[1] ?? 0;
    const rz = part.rotation?.[2] ?? 0;
    const sx = part.scale?.[0] ?? 1;
    const sy = part.scale?.[1] ?? 1;
    const sz = part.scale?.[2] ?? 1;

    _pos.set(px, py, pz);
    _euler.set(rx, ry, rz);
    _quat.setFromEuler(_euler);
    _scale.set(sx, sy, sz);
    _mat.compose(_pos, _quat, _scale);
    base.applyMatrix4(_mat);

    // Ensure matching attributes (position + normal + uv) for safe merging
    if (!base.getAttribute('normal')) {
      base.computeVertexNormals();
    }
    if (!base.getAttribute('uv')) {
      const count = base.getAttribute('position').count;
      base.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }

    transformed.push(base);
  }

  if (transformed.length === 0) {
    return new THREE.BufferGeometry();
  }

  const merged = mergeGeometries(transformed, false);
  for (const g of transformed) {
    g.dispose();
  }

  if (!merged) {
    return new THREE.BufferGeometry();
  }
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

const cachedUnitGeometries = new Map<string, THREE.BufferGeometry>();

/**
 * Returns a globally shared static BufferGeometry (never dispose on individual component unmount).
 */
export function getSharedBoxGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
  const key = `box_${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}`;
  const existing = cachedUnitGeometries.get(key);
  if (existing) return existing;
  const created = new THREE.BoxGeometry(w, h, d);
  cachedUnitGeometries.set(key, created);
  return created;
}

export function getSharedCylinderGeometry(
  rTop: number,
  rBot: number,
  h: number,
  radialSegments = 8
): THREE.BufferGeometry {
  const key = `cyl_${rTop.toFixed(3)}_${rBot.toFixed(3)}_${h.toFixed(3)}_${radialSegments}`;
  const existing = cachedUnitGeometries.get(key);
  if (existing) return existing;
  const created = new THREE.CylinderGeometry(rTop, rBot, h, radialSegments);
  cachedUnitGeometries.set(key, created);
  return created;
}
