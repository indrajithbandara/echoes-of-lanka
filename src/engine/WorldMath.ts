export interface BoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  enabled: boolean;
}

export interface CircleCollider {
  id: string;
  x: number;
  z: number;
  r: number;
  enabled: boolean;
}

// World landmark coordinates shared across World, Mission, Audio, and Collisions
export const WORLD_CONFIG = {
  bounds: { minX: -36, maxX: 36, minZ: -64, maxZ: 34 },
  spawn: { x: 0, y: 0, z: 24 },
  monasteryCenter: { x: -15, z: 4 },
  pokunaCenter: { x: 15, z: 2 },
  pokunaHalfW: 7.2,
  pokunaHalfD: 8.6,
  boTreeCenter: { x: -13, z: -15 },
  inscriptionPos: { x: 0, z: -17.5 },
  gateZ: -21.5,
  gateHalfWidth: 3.1,
  sanctuaryCenter: { x: 0, z: -34 },
  stupaCenter: { x: 0, z: -48 },
  stupaRadius: 12.6,
  symbols: {
    sun: { x: -15, y: 0.62, z: 4 },
    lotus: { x: 6.9, y: 0.14, z: 5.4 },
    wheel: { x: -13, y: 0.42, z: -12.0 },
  },
} as const;

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic height function for terrain, raised stone pathways,
 * monastic plinth, pokuna steps, and northern stupa terrace.
 */
export function getGroundHeight(x: number, z: number): number {
  // Subtle natural rolling earth outside stone pathways
  let h =
    Math.sin(x * 0.08) * Math.cos(z * 0.07) * 0.18 +
    Math.sin(x * 0.17 + z * 0.11) * 0.07;

  // Flatten main central axis & pathway
  const distFromCenterPath = Math.abs(x);
  if (z > -22 && z < 30 && distFromCenterPath < 4.5) {
    const blend = smoothstep(4.5, 2.2, distFromCenterPath);
    h = h * (1 - blend) + 0.08 * blend;
  }

  // Monastery courtyard plateau & stepped granite plinth (West)
  const mx = x - WORLD_CONFIG.monasteryCenter.x;
  const mz = z - WORLD_CONFIG.monasteryCenter.z;
  const mAbsX = Math.abs(mx);
  const mAbsZ = Math.abs(mz);
  if (mAbsX < 9 && mAbsZ < 10) {
    // Broad leveled yard around monastery
    const yard = Math.min(smoothstep(9, 7.2, mAbsX), smoothstep(10, 8.2, mAbsZ));
    h = h * (1 - yard) + 0.06 * yard;
  }
  // Raised plinth of the pillared pavilion
  if (mAbsX < 5.6 && mAbsZ < 6.4) {
    return 0.62;
  }
  // East entrance stairs onto pavilion (moonstone approach)
  if (mx >= 5.6 && mx <= 7.8 && mAbsZ < 2.2) {
    const t = 1 - (mx - 5.6) / 2.2;
    return 0.08 + t * 0.54;
  }

  // Side pathway connecting main path to monastery
  if (z > 2 && z < 6 && x < -2.2 && x > -8.2) {
    return 0.09;
  }

  // Side pathway connecting main path to pokuna
  if (z > 0 && z < 4 && x > 2.2 && x < 9.2) {
    return 0.09;
  }

  // Pokuna terrace (East)
  const px = Math.abs(x - WORLD_CONFIG.pokunaCenter.x);
  const pz = Math.abs(z - WORLD_CONFIG.pokunaCenter.z);
  if (px < 10.6 && pz < 11.8) {
    const deck = Math.min(smoothstep(10.6, 9.0, px), smoothstep(11.8, 10.2, pz));
    h = h * (1 - deck) + 0.1 * deck;
  }
  // Stepped basin interior (water level sits around y = -0.58)
  if (px < WORLD_CONFIG.pokunaHalfW - 0.3 && pz < WORLD_CONFIG.pokunaHalfD - 0.3) {
    const d = Math.max(
      px / (WORLD_CONFIG.pokunaHalfW - 0.3),
      pz / (WORLD_CONFIG.pokunaHalfD - 0.3),
    );
    if (d > 0.72) {
      return -0.22;
    }
    return -0.9;
  }

  // Bo-tree shrine slight mound (North-West)
  const bx = x - WORLD_CONFIG.boTreeCenter.x;
  const bz = z - WORLD_CONFIG.boTreeCenter.z;
  const bDist = Math.hypot(bx, bz);
  if (bDist < 8.5) {
    const mound = smoothstep(8.5, 4.2, bDist) * 0.25;
    h = Math.max(h, mound);
  }
  // Circular stone platform around sacred tree
  if (bDist < 3.4) {
    return 0.42;
  }

  // Gateway & inscription forecourt flat stone paving
  if (Math.abs(x) < 6.5 && z < -12 && z > -22) {
    return 0.12;
  }

  // Transition ramp through the gate into inner Sacred Terrace (salapatala maluwa)
  if (z <= -21.5 && z > -24.5 && Math.abs(x) < 4.5) {
    const t = smoothstep(-21.5, -24.5, z);
    return 0.12 + t * 0.38;
  }

  // Inner Sacred Terrace flat stone pavement
  if (z <= -22.5) {
    return 0.5;
  }

  // Gently rise peripheral hill berm to frame horizon
  const edgeX = Math.max(0, Math.abs(x) - 27);
  const edgeZ = Math.max(0, z - 26);
  const berm = Math.min(3.5, (edgeX * edgeX + edgeZ * edgeZ) * 0.032);
  h += berm;

  return h;
}

export function isWaterSurface(x: number, z: number): boolean {
  const px = Math.abs(x - WORLD_CONFIG.pokunaCenter.x);
  const pz = Math.abs(z - WORLD_CONFIG.pokunaCenter.z);
  return px < WORLD_CONFIG.pokunaHalfW - 0.55 && pz < WORLD_CONFIG.pokunaHalfD - 0.55;
}

export function distanceToPokuna(x: number, z: number): number {
  const dx = Math.max(0, Math.abs(x - WORLD_CONFIG.pokunaCenter.x) - WORLD_CONFIG.pokunaHalfW);
  const dz = Math.max(0, Math.abs(z - WORLD_CONFIG.pokunaCenter.z) - WORLD_CONFIG.pokunaHalfD);
  return Math.hypot(dx, dz);
}

export class CollisionWorld {
  public boxes: BoxCollider[] = [];
  public circles: CircleCollider[] = [];

  public addBox(id: string, cx: number, cz: number, w: number, d: number, enabled = true): void {
    this.boxes.push({
      id,
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      enabled,
    });
  }

  public addCircle(id: string, x: number, z: number, r: number, enabled = true): void {
    this.circles.push({ id, x, z, r, enabled });
  }

  public setEnabled(id: string, enabled: boolean): void {
    for (const b of this.boxes) {
      if (b.id === id) b.enabled = enabled;
    }
    for (const c of this.circles) {
      if (c.id === id) c.enabled = enabled;
    }
  }

  public resolve(x: number, z: number, radius: number): { x: number; z: number } {
    let rx = Math.max(WORLD_CONFIG.bounds.minX + radius, Math.min(WORLD_CONFIG.bounds.maxX - radius, x));
    let rz = Math.max(WORLD_CONFIG.bounds.minZ + radius, Math.min(WORLD_CONFIG.bounds.maxZ - radius, z));

    // Two relaxation iterations prevent corner jitter
    for (let iter = 0; iter < 2; iter++) {
      for (const b of this.boxes) {
        if (!b.enabled) continue;
        const closestX = Math.max(b.minX, Math.min(rx, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(rz, b.maxZ));
        const dx = rx - closestX;
        const dz = rz - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
          } else {
            // Inside box: push out nearest edge
            const left = Math.abs(rx - b.minX);
            const right = Math.abs(b.maxX - rx);
            const top = Math.abs(rz - b.minZ);
            const bottom = Math.abs(b.maxZ - rz);
            const m = Math.min(left, right, top, bottom);
            if (m === left) rx = b.minX - radius;
            else if (m === right) rx = b.maxX + radius;
            else if (m === top) rz = b.minZ - radius;
            else rz = b.maxZ + radius;
          }
        }
      }

      for (const c of this.circles) {
        if (!c.enabled) continue;
        const dx = rx - c.x;
        const dz = rz - c.z;
        const minDist = radius + c.r;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(Math.max(distSq, 1e-6));
          const push = minDist - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        }
      }
    }

    return { x: rx, z: rz };
  }
}
