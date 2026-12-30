import * as THREE from 'three';
import type { TextureLibrary } from '../engine/TextureFactory';
import { CollisionWorld, WORLD_CONFIG, getGroundHeight } from '../engine/WorldMath';

interface BirdAgent {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  radius: number;
  speed: number;
  height: number;
  phase: number;
  center: THREE.Vector3;
}

export class AnuradhapuraWorld {
  public readonly group = new THREE.Group();
  public readonly colliders = new CollisionWorld();

  private readonly gateLeft: THREE.Group;
  private readonly gateRight: THREE.Group;
  private readonly waterMesh: THREE.Mesh;
  private readonly waterTexture: THREE.Texture;
  private readonly palmCrowns: THREE.Group[] = [];
  private readonly grassMesh: THREE.InstancedMesh;
  private readonly grassTotal: number;
  private readonly birds: BirdAgent[] = [];
  private readonly lampFlames: THREE.Mesh[] = [];
  private readonly sluiceStream: THREE.Mesh;

  private gateOpenProgress = 0;
  private gateTargetOpen = 0;

  constructor(textures: TextureLibrary) {
    this.waterTexture = textures.waterRipple;

    this.buildTerrain(textures);
    this.buildStonePathways(textures);
    this.buildMonasteryPavilion(textures);
    const waterParts = this.buildPokuna(textures);
    this.waterMesh = waterParts.waterMesh;
    this.sluiceStream = waterParts.sluiceStream;
    this.buildBoTreeShrine(textures);

    const gateParts = this.buildNorthernGateway(textures);
    this.gateLeft = gateParts.left;
    this.gateRight = gateParts.right;

    this.buildStupaSanctuary(textures);
    this.buildPalmsAndTrees(textures);
    this.buildBouldersAndShrubs(textures);
    const grass = this.buildInstancedGrass();
    this.grassMesh = grass.mesh;
    this.grassTotal = grass.count;
    this.buildAmbientBirds();
    this.buildDecorativeOilLamps(textures);
  }

  public setGateUnlocked(unlocked: boolean, instant = false): void {
    this.gateTargetOpen = unlocked ? 1 : 0;
    this.colliders.setEnabled('north-gate', !unlocked);
    if (instant) {
      this.gateOpenProgress = this.gateTargetOpen;
      this.applyGateTransform();
    }
  }

  public setGrassDensity(density: number): void {
    this.grassMesh.count = Math.floor(this.grassTotal * Math.max(0.2, Math.min(1, density)));
  }

  public getGateProgress(): number {
    return this.gateOpenProgress;
  }

  private applyGateTransform(): void {
    const slide = this.gateOpenProgress * 2.55;
    this.gateLeft.position.x = -1.45 - slide;
    this.gateRight.position.x = 1.45 + slide;
    // Slight downward settle into stone track
    const drop = this.gateOpenProgress * 0.12;
    this.gateLeft.position.y = 0.12 - drop;
    this.gateRight.position.y = 0.12 - drop;
  }

  private buildTerrain(textures: TextureLibrary): void {
    const geo = new THREE.PlaneGeometry(120, 128, 72, 76);
    geo.rotateX(-Math.PI * 0.5);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i) - 14; // Shift center toward stupa
      pos.setZ(i, z);
      const y = getGroundHeight(x, z);
      pos.setY(i, y);

      // Subtle natural vertex tinting for dry-zone ground richness
      const dBo = Math.hypot(x - WORLD_CONFIG.boTreeCenter.x, z - WORLD_CONFIG.boTreeCenter.z);
      const dPok = Math.hypot(x - WORLD_CONFIG.pokunaCenter.x, z - WORLD_CONFIG.pokunaCenter.z);
      if (z < -22) {
        c.set('#dfd4be');
      } else if (dBo < 9.5) {
        c.set('#7e8954');
      } else if (dPok < 11.5 && dPok > 7.5) {
        c.set('#8f9664');
      } else if (Math.abs(x) < 3.6 && z > -22 && z < 28) {
        c.set('#cfb894');
      } else {
        const patch = Math.sin(x * 0.14) * Math.cos(z * 0.16);
        c.set(patch > 0.1 ? '#b8986c' : '#8d8c5a');
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: textures.earth,
      bumpMap: textures.earthBump,
      bumpScale: 0.08,
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  private buildStonePathways(textures: TextureLibrary): void {
    const clonePaving = (rx: number, ry: number): THREE.MeshStandardMaterial => {
      const map = textures.paving.clone();
      map.repeat.set(rx, ry);
      map.needsUpdate = true;
      const bump = textures.pavingBump.clone();
      bump.repeat.set(rx, ry);
      bump.needsUpdate = true;
      return new THREE.MeshStandardMaterial({
        map,
        bumpMap: bump,
        bumpScale: 0.04,
        roughness: 0.88,
        metalness: 0.04,
      });
    };
    const curbMat = new THREE.MeshStandardMaterial({
      map: textures.granite,
      roughness: 0.92,
    });

    // Main south-to-north pilgrimage avenue (square-proportioned granite blocks)
    const mainPath = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.12, 46),
      clonePaving(1.6, 15.5),
    );
    mainPath.position.set(0, 0.05, 5.5);
    mainPath.receiveShadow = true;
    this.group.add(mainPath);

    // Side granite curbs along avenue
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 44), curbMat);
      curb.position.set(side * 2.32, 0.08, 6.2);
      curb.receiveShadow = true;
      curb.castShadow = true;
      this.group.add(curb);
    }

    // West branch to Monastery Pavilion
    const westBranch = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.11, 3.2),
      clonePaving(2.6, 1.2),
    );
    westBranch.position.set(-5.6, 0.05, 4);
    westBranch.receiveShadow = true;
    this.group.add(westBranch);

    // East branch to Pokuna Terrace
    const eastBranch = new THREE.Mesh(
      new THREE.BoxGeometry(7.4, 0.11, 3.0),
      clonePaving(2.6, 1.1),
    );
    eastBranch.position.set(5.4, 0.05, 2);
    eastBranch.receiveShadow = true;
    this.group.add(eastBranch);

    // Diagonal path toward Bo-tree shrine
    const nwPath = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.1, 13.5),
      clonePaving(1.0, 4.8),
    );
    nwPath.position.set(-6.4, 0.06, -9.2);
    nwPath.rotation.y = 0.72;
    nwPath.receiveShadow = true;
    this.group.add(nwPath);

    // Inscription forecourt paving
    const forecourt = new THREE.Mesh(
      new THREE.BoxGeometry(11.6, 0.14, 9.4),
      clonePaving(4.0, 3.2),
    );
    forecourt.position.set(0, 0.06, -16.8);
    forecourt.receiveShadow = true;
    this.group.add(forecourt);

    // Subtle stone entrance markers framing the spawn path
    for (const side of [-1, 1]) {
      const marker = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.35, 0.58), curbMat);
      marker.position.set(side * 3.1, 0.68, 20.5);
      marker.castShadow = true;
      marker.receiveShadow = true;
      this.group.add(marker);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.3, 8), curbMat);
      cap.position.set(side * 3.1, 1.48, 20.5);
      cap.castShadow = true;
      this.group.add(cap);
      this.colliders.addCircle(`entry-post-${side}`, side * 3.1, 20.5, 0.42);
    }

    // Add gentle stone paving variation slabs
    const slabGeo = new THREE.BoxGeometry(1.1, 0.024, 0.85);
    const slabCount = 22;
    const slabs = new THREE.InstancedMesh(slabGeo, curbMat, slabCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < slabCount; i++) {
      const x = (i % 2 === 0 ? -1 : 1) * (0.7 + ((i * 7) % 10) * 0.07);
      const z = 23 - i * 1.6;
      dummy.position.set(x, 0.106, z);
      dummy.rotation.y = ((i * 19) % 7 - 3) * 0.04;
      dummy.updateMatrix();
      slabs.setMatrixAt(i, dummy.matrix);
    }
    slabs.receiveShadow = true;
    this.group.add(slabs);
  }

  private buildMonasteryPavilion(textures: TextureLibrary): void {
    const cx = WORLD_CONFIG.monasteryCenter.x;
    const cz = WORLD_CONFIG.monasteryCenter.z;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);

    const graniteMat = new THREE.MeshStandardMaterial({
      map: textures.granite,
      bumpMap: textures.graniteBump,
      bumpScale: 0.04,
      roughness: 0.86,
      metalness: 0.04,
    });
    const lateriteMat = new THREE.MeshStandardMaterial({
      map: textures.lateriteWall,
      roughness: 0.92,
    });

    // Raised stepped granite plinth (pirivena / chapter-house ruin style)
    const lowerBase = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.36, 13.0), lateriteMat);
    lowerBase.position.y = 0.18;
    lowerBase.castShadow = true;
    lowerBase.receiveShadow = true;
    g.add(lowerBase);

    const upperBase = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.3, 12.4), graniteMat);
    upperBase.position.y = 0.47;
    upperBase.castShadow = true;
    upperBase.receiveShadow = true;
    g.add(upperBase);

    // East entrance stairs
    for (let i = 0; i < 4; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.15 * (4 - i), 2.8), graniteMat);
      step.position.set(5.7 + i * 0.52, (0.15 * (4 - i)) * 0.5, 0);
      step.castShadow = true;
      step.receiveShadow = true;
      g.add(step);
    }

    // Sloping korawakgala balustrades flanking stairs
    for (const side of [-1, 1]) {
      const bal = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.65, 0.32), graniteMat);
      bal.position.set(6.5, 0.45, side * 1.56);
      bal.rotation.z = -0.24;
      bal.castShadow = true;
      g.add(bal);
      this.colliders.addBox(`mon-bal-${side}`, cx + 6.5, cz + side * 1.56, 2.2, 0.36);

      // Guard stone (muragala silhouette)
      const mg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.05, 0.28), graniteMat);
      mg.position.set(7.75, 0.52, side * 1.56);
      mg.castShadow = true;
      g.add(mg);
      const mgTop = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.28, 12), graniteMat);
      mgTop.rotation.x = Math.PI * 0.5;
      mgTop.position.set(7.75, 1.04, side * 1.56);
      g.add(mgTop);
    }

    // Carved Moonstone (Sandakada Pahana inspired) at the foot of the stairs
    const moonMat = new THREE.MeshStandardMaterial({
      map: textures.moonstone,
      roughness: 0.78,
      metalness: 0.06,
    });
    const moonstone = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.58, 0.08, 28, 1, false, 0, Math.PI),
      moonMat,
    );
    moonstone.position.set(7.85, 0.08, 0);
    moonstone.rotation.y = Math.PI * 0.5;
    moonstone.receiveShadow = true;
    g.add(moonstone);

    // Monolithic Anuradhapura-style octagonal/square stone pillars (some weathered shorter)
    const pillarCoords: [number, number, number][] = [
      [-4.1, -4.7, 3.8],
      [-1.4, -4.7, 3.8],
      [1.4, -4.7, 3.8],
      [4.1, -4.7, 2.7], // weathered shorter
      [-4.1, -1.6, 3.8],
      [-4.1, 1.6, 3.4],
      [-4.1, 4.7, 3.8],
      [-1.4, 4.7, 2.1],
      [1.4, 4.7, 3.8],
      [4.1, 4.7, 3.8],
      [4.1, -1.9, 3.8],
      [4.1, 1.9, 3.8],
      [-1.6, -1.6, 3.8],
      [-1.6, 1.6, 3.8],
    ];

    for (let i = 0; i < pillarCoords.length; i++) {
      const [px, pz, h] = pillarCoords[i];
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.46, h, 0.46), graniteMat);
      shaft.position.set(px, 0.62 + h * 0.5, pz);
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      g.add(shaft);

      if (h > 3.5) {
        // Flared traditional capital stone
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 0.68), graniteMat);
        cap.position.set(px, 0.62 + h + 0.12, pz);
        cap.castShadow = true;
        g.add(cap);
      }
      this.colliders.addCircle(`mon-pillar-${i}`, cx + px, cz + pz, 0.34);
    }

    // Partial stone lintel beams on the western surviving side
    const lintelW = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 10.1), graniteMat);
    lintelW.position.set(-4.1, 4.82, 0);
    lintelW.castShadow = true;
    g.add(lintelW);

    const lintelN = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.34, 0.58), graniteMat);
    lintelN.position.set(-1.3, 4.82, -4.7);
    lintelN.castShadow = true;
    g.add(lintelN);

    // Subtle weathered low parapet walls along west/north/south edges (open East entry)
    const wallW = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 12.2), lateriteMat);
    wallW.position.set(-5.1, 0.98, 0);
    wallW.castShadow = true;
    wallW.receiveShadow = true;
    g.add(wallW);
    this.colliders.addBox('mon-wall-w', cx - 5.1, cz, 0.52, 12.4);

    // Fallen carved column resting near southern edge for authentic ancient ruin feel
    const fallen = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 2.5), graniteMat);
    fallen.position.set(2.4, 0.22, 8.2);
    fallen.rotation.y = 0.45;
    fallen.castShadow = true;
    fallen.receiveShadow = true;
    g.add(fallen);
    this.colliders.addBox('mon-fallen', cx + 2.4, cz + 8.2, 1.9, 1.4);

    this.group.add(g);
  }

  private buildPokuna(textures: TextureLibrary): {
    waterMesh: THREE.Mesh;
    sluiceStream: THREE.Mesh;
  } {
    const cx = WORLD_CONFIG.pokunaCenter.x;
    const cz = WORLD_CONFIG.pokunaCenter.z;
    const hw = WORLD_CONFIG.pokunaHalfW;
    const hd = WORLD_CONFIG.pokunaHalfD;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);

    const graniteMat = new THREE.MeshStandardMaterial({
      map: textures.granite,
      bumpMap: textures.graniteBump,
      bumpScale: 0.04,
      roughness: 0.84,
      metalness: 0.06,
    });
    const pavingMat = new THREE.MeshStandardMaterial({
      map: textures.paving,
      roughness: 0.88,
    });

    // Outer granite walkway deck framing the stepped bathing pool
    const deckParts: [number, number, number, number][] = [
      [0, -hd - 1.35, hw * 2 + 5.4, 2.7], // North deck
      [0, hd + 1.35, hw * 2 + 5.4, 2.7],  // South deck
      [-hw - 1.35, 0, 2.7, hd * 2],       // West deck
      [hw + 1.35, 0, 2.7, hd * 2],        // East deck
    ];
    for (const [x, z, w, d] of deckParts) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), pavingMat);
      m.position.set(x, 0.02, z);
      m.receiveShadow = true;
      g.add(m);
    }

    // Coping stone rims & descending tiers (inspired by Kuttam Pokuna geometry)
    for (let tier = 0; tier < 3; tier++) {
      const inset = tier * 0.55;
      const y = -0.02 - tier * 0.34;
      const rimThick = 0.52;
      const nw = (hw - inset) * 2 + rimThick;
      const nd = (hd - inset) * 2;

      const bars: [number, number, number, number][] = [
        [0, -(hd - inset), nw, rimThick],
        [0, hd - inset, nw, rimThick],
        [-(hw - inset), 0, rimThick, nd],
        [hw - inset, 0, rimThick, nd],
      ];
      for (const [bx, bz, bw, bd] of bars) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.38, bd), graniteMat);
        b.position.set(bx, y, bz);
        b.receiveShadow = true;
        b.castShadow = tier === 0;
        g.add(b);
      }
    }

    // Keep player safely out of deep central basin (allow walking all around deck!)
    this.colliders.addBox('pokuna-water-barrier', cx, cz, hw * 2 - 1.6, hd * 2 - 1.6);

    // Animated turquoise-jade water surface
    const waterGeo = new THREE.PlaneGeometry(hw * 2 - 0.8, hd * 2 - 0.8, 12, 12);
    waterGeo.rotateX(-Math.PI * 0.5);
    const waterMat = new THREE.MeshStandardMaterial({
      map: textures.waterRipple,
      color: '#4ea29c',
      roughness: 0.14,
      metalness: 0.32,
      transparent: true,
      opacity: 0.88,
    });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = -0.34;
    waterMesh.receiveShadow = true;
    g.add(waterMesh);

    // Carved Makara / stone sluice spout (bisokotuwa-inspired) feeding northern end
    const spoutBase = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.3, 1.4), graniteMat);
    spoutBase.position.set(0, 0.65, -hd - 0.7);
    spoutBase.castShadow = true;
    g.add(spoutBase);
    this.colliders.addBox('pokuna-spout', cx, cz - hd - 0.7, 1.9, 1.5);

    const spoutChute = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.24, 1.25), graniteMat);
    spoutChute.position.set(0, 0.55, -hd + 0.3);
    spoutChute.rotation.x = 0.14;
    spoutChute.castShadow = true;
    g.add(spoutChute);

    const sluiceStream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.1, 0.92, 8),
      new THREE.MeshBasicMaterial({
        color: '#cceee9',
        transparent: true,
        opacity: 0.72,
      }),
    );
    sluiceStream.position.set(0, 0.1, -hd + 0.96);
    sluiceStream.rotation.x = -0.22;
    g.add(sluiceStream);

    // Lotus pads & blossoms floating gently on the pond
    const padMat = new THREE.MeshStandardMaterial({ color: '#4d7c3f', roughness: 0.65 });
    const pinkMat = new THREE.MeshStandardMaterial({
      color: '#e8a2b2',
      emissive: '#592030',
      emissiveIntensity: 0.15,
      roughness: 0.5,
    });
    const ivoryMat = new THREE.MeshStandardMaterial({ color: '#f8f0dc', roughness: 0.45 });
    const padGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.03, 12, 1, false, 0, Math.PI * 1.88);
    const pads = new THREE.InstancedMesh(padGeo, padMat, 26);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 26; i++) {
      const a = i * 2.39996;
      const rx = ((i * 37) % 100) / 100;
      const px = Math.cos(a) * (1.2 + rx * (hw - 2.6));
      const pz = Math.sin(a) * (1.4 + ((i * 53) % 100) / 100 * (hd - 2.8));
      const s = 0.7 + ((i * 19) % 10) * 0.065;
      dummy.position.set(px, -0.32, pz);
      dummy.rotation.y = a;
      dummy.scale.set(s, 1, s);
      dummy.updateMatrix();
      pads.setMatrixAt(i, dummy.matrix);

      if (i % 3 === 0) {
        const flower = new THREE.Group();
        flower.position.set(px + 0.12, -0.28, pz - 0.1);
        const fMat = i % 2 === 0 ? pinkMat : ivoryMat;
        for (let p = 0; p < 6; p++) {
          const pa = (p / 6) * Math.PI * 2;
          const petal = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 5), fMat);
          petal.position.set(Math.cos(pa) * 0.09, 0.06, Math.sin(pa) * 0.09);
          petal.rotation.z = -Math.cos(pa) * 0.65;
          petal.rotation.x = Math.sin(pa) * 0.65;
          flower.add(petal);
        }
        g.add(flower);
      }
    }
    g.add(pads);

    this.group.add(g);
    return { waterMesh, sluiceStream };
  }

  private buildBoTreeShrine(textures: TextureLibrary): void {
    const cx = WORLD_CONFIG.boTreeCenter.x;
    const cz = WORLD_CONFIG.boTreeCenter.z;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);

    const graniteMat = new THREE.MeshStandardMaterial({
      map: textures.granite,
      bumpMap: textures.graniteBump,
      bumpScale: 0.04,
      roughness: 0.86,
    });
    const barkMat = new THREE.MeshStandardMaterial({
      map: textures.bark,
      roughness: 0.94,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      map: textures.leafCluster,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.85,
    });

    // Circular raised terrace wall around the sacred tree
    const terrace = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.8, 0.44, 24), graniteMat);
    terrace.position.y = 0.22;
    terrace.castShadow = true;
    terrace.receiveShadow = true;
    g.add(terrace);

    const innerWall = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.25, 0.82, 20),
      new THREE.MeshStandardMaterial({ map: textures.lateriteWall, roughness: 0.9 }),
    );
    innerWall.position.y = 0.62;
    innerWall.castShadow = true;
    innerWall.receiveShadow = true;
    g.add(innerWall);
    this.colliders.addCircle('bo-tree-trunk', cx, cz, 2.35);

    // Gnarled broad trunk + buttress roots
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.15, 4.6, 10), barkMat);
    trunk.position.y = 2.9;
    trunk.castShadow = true;
    g.add(trunk);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 4.4, 7), barkMat);
      limb.position.set(Math.cos(a) * 1.6, 5.4, Math.sin(a) * 1.6);
      limb.rotation.z = -Math.cos(a) * 0.68;
      limb.rotation.x = Math.sin(a) * 0.68;
      limb.castShadow = true;
      g.add(limb);

      // Aerial hanging root tendril
      if (i % 2 === 0) {
        const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 3.6, 5), barkMat);
        vine.position.set(Math.cos(a) * 2.5, 3.2, Math.sin(a) * 2.5);
        g.add(vine);
      }
    }

    // Lush layered foliage dome (Bo-tree silhouette)
    const canopyClusters: [number, number, number, number][] = [
      [0, 6.8, 0, 5.6],
      [-2.8, 6.1, 1.6, 4.2],
      [2.6, 6.3, -1.4, 4.4],
      [-1.8, 6.2, -2.5, 3.9],
      [2.1, 5.8, 2.3, 3.8],
      [0.4, 7.6, 0.2, 4.4],
    ];
    for (const [x, y, z, s] of canopyClusters) {
      for (let p = 0; p < 3; p++) {
        const card = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.85), leafMat);
        card.position.set(x, y, z);
        card.rotation.set(0.35 * (p - 1), (p * Math.PI) / 3 + x * 0.4, 0);
        card.castShadow = true;
        g.add(card);
      }
    }

    this.group.add(g);
  }

  private buildNorthernGateway(textures: TextureLibrary): {
    left: THREE.Group;
    right: THREE.Group;
  } {
    const z = WORLD_CONFIG.gateZ;
    const graniteMat = new THREE.MeshStandardMaterial({
      map: textures.granite,
      bumpMap: textures.graniteBump,
      bumpScale: 0.05,
      roughness: 0.86,
    });
    const wallTex = textures.lateriteWall.clone();
    wallTex.repeat.set(9, 1.3);
    wallTex.needsUpdate = true;
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.92,
    });
    const friezeMat = new THREE.MeshStandardMaterial({
      map: textures.elephantWall,
      roughness: 0.82,
    });

    // Enclosure walls dividing outer monastic precinct from inner Sacred Stupa Terrace
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(31, 3.6, 1.4), wallMat);
      wall.position.set(side * (WORLD_CONFIG.gateHalfWidth + 15.5), 1.85, z);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.group.add(wall);

      // Decorative elephant frieze band on the north-facing terrace side + coping top
      const coping = new THREE.Mesh(new THREE.BoxGeometry(31.2, 0.35, 1.65), graniteMat);
      coping.position.set(side * (WORLD_CONFIG.gateHalfWidth + 15.5), 3.72, z);
      coping.castShadow = true;
      this.group.add(coping);

      const innerTrim = new THREE.Mesh(new THREE.BoxGeometry(31, 1.4, 0.14), friezeMat);
      innerTrim.position.set(side * (WORLD_CONFIG.gateHalfWidth + 15.5), 1.25, z - 0.74);
      this.group.add(innerTrim);

      this.colliders.addBox(
        `north-wall-${side}`,
        side * (WORLD_CONFIG.gateHalfWidth + 15.5),
        z,
        31.2,
        1.7,
      );

      // Massive gateway jamb piers
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.5, 5.4, 2.0), graniteMat);
      pier.position.set(side * (WORLD_CONFIG.gateHalfWidth + 0.55), 2.7, z);
      pier.castShadow = true;
      pier.receiveShadow = true;
      this.group.add(pier);

      // Flared finial cap atop pier
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.45, 2.4), graniteMat);
      cap.position.set(side * (WORLD_CONFIG.gateHalfWidth + 0.55), 5.5, z);
      cap.castShadow = true;
      this.group.add(cap);
    }

    // Overhead carved stone lintel & stepped ancient Sri Lankan cornice
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.0, 2.1), graniteMat);
    lintel.position.set(0, 5.85, z);
    lintel.castShadow = true;
    lintel.receiveShadow = true;
    this.group.add(lintel);

    const crown = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.7, 1.6), friezeMat);
    crown.position.set(0, 6.7, z);
    crown.castShadow = true;
    this.group.add(crown);

    const apex = new THREE.Mesh(
      new THREE.ConeGeometry(0.9, 1.2, 4),
      new THREE.MeshStandardMaterial({
        color: '#c9a14b',
        roughness: 0.35,
        metalness: 0.72,
      }),
    );
    apex.position.set(0, 7.6, z);
    apex.rotation.y = Math.PI * 0.25;
    this.group.add(apex);

    // Double sliding monolithic stone doors (sealed until puzzle solved)
    const doorMat = new THREE.MeshStandardMaterial({
      map: textures.granite,
      color: '#9c8f78',
      bumpMap: textures.graniteBump,
      bumpScale: 0.06,
      roughness: 0.85,
    });
    const sealGoldMat = new THREE.MeshStandardMaterial({
      color: '#d8b25a',
      emissive: '#755013',
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.78,
    });

    const makeLeaf = (isLeft: boolean): THREE.Group => {
      const leaf = new THREE.Group();
      leaf.position.set(isLeft ? -1.45 : 1.45, 0.12, z);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(2.85, 5.1, 0.56), doorMat);
      slab.position.y = 2.55;
      slab.castShadow = true;
      slab.receiveShadow = true;
      leaf.add(slab);

      // Carved half-medallion seal at the seam
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.85, 0.075, 10, 20, Math.PI),
        sealGoldMat,
      );
      ring.position.set(isLeft ? 1.42 : -1.42, 2.5, 0.31);
      ring.rotation.z = isLeft ? Math.PI * 0.5 : -Math.PI * 0.5;
      leaf.add(ring);

      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.64), sealGoldMat);
      bar.position.y = 2.5;
      leaf.add(bar);
      return leaf;
    };

    const left = makeLeaf(true);
    const right = makeLeaf(false);
    this.group.add(left, right);

    // Closed gate collision box (disabled once unlocked)
    this.colliders.addBox('north-gate', 0, z, WORLD_CONFIG.gateHalfWidth * 2, 1.35, true);

    return { left, right };
  }

  private buildStupaSanctuary(textures: TextureLibrary): void {
    const cz = WORLD_CONFIG.stupaCenter.z;
    const g = new THREE.Group();

    const plasterMat = new THREE.MeshStandardMaterial({
      map: textures.stupaPlaster,
      bumpMap: textures.stupaPlasterBump,
      bumpScale: 0.025,
      roughness: 0.68,
      metalness: 0.02,
    });
    const graniteMat = new THREE.MeshStandardMaterial({
      map: textures.granite,
      roughness: 0.86,
    });
    const elephantMat = new THREE.MeshStandardMaterial({
      map: textures.elephantWall,
      roughness: 0.78,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#e8c264',
      emissive: '#8f6216',
      emissiveIntensity: 0.25,
      roughness: 0.24,
      metalness: 0.85,
    });

    // Paved Sacred Courtyard (salapatala maluwa inspired) — raised slightly above terrain to prevent z-fighting
    const terrTex = textures.paving.clone();
    terrTex.repeat.set(16, 11);
    terrTex.needsUpdate = true;
    const terrPavingMat = new THREE.MeshStandardMaterial({
      map: terrTex,
      color: '#e5dcc8',
      roughness: 0.85,
    });
    const terraceFloor = new THREE.Mesh(new THREE.BoxGeometry(58, 0.52, 38), terrPavingMat);
    terraceFloor.position.set(0, 0.3, -41.5);
    terraceFloor.receiveShadow = true;
    g.add(terraceFloor);

    // Low perimeter elephant-head wall framing the inner terrace
    for (const side of [-1, 1]) {
      const ew = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.8, 36), elephantMat);
      ew.position.set(side * 28, 1.42, -41.5);
      ew.castShadow = true;
      ew.receiveShadow = true;
      g.add(ew);
      this.colliders.addBox(`sanct-wall-${side}`, side * 28, -41.5, 1.2, 36);
    }

    // Moonstone entrance inside the north gate
    const moon = new THREE.Mesh(
      new THREE.CylinderGeometry(2.0, 2.04, 0.06, 28, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ map: textures.moonstone, roughness: 0.76 }),
    );
    moon.position.set(0, 0.57, -24.5);
    moon.rotation.y = Math.PI;
    moon.receiveShadow = true;
    g.add(moon);

    // Monumental Ruwanwelisaya-inspired Stupa
    const stupa = new THREE.Group();
    stupa.position.set(0, 0.5, cz);
    stupa.scale.set(1, 1.16, 1);

    // Square lower elephant-frieze platform
    const squarePlinth = new THREE.Mesh(new THREE.BoxGeometry(27, 2.0, 27), elephantMat);
    squarePlinth.position.y = 1.0;
    squarePlinth.castShadow = true;
    squarePlinth.receiveShadow = true;
    stupa.add(squarePlinth);

    // Three basal terraces (pesawalalu)
    const rings: [number, number, number][] = [
      [12.4, 1.1, 2.55],
      [11.3, 1.0, 3.6],
      [10.2, 0.9, 4.55],
    ];
    for (const [r, h, y] of rings) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.15, r, h, 36), plasterMat);
      ring.position.y = y;
      ring.castShadow = true;
      ring.receiveShadow = true;
      stupa.add(ring);
    }

    // Iconic bubble-shaped dome (bubbulakara garbhaya)
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(9.6, 36, 22, 0, Math.PI * 2, 0, Math.PI * 0.54),
      plasterMat,
    );
    dome.position.y = 4.65;
    dome.scale.set(1, 0.94, 1);
    dome.castShadow = true;
    dome.receiveShadow = true;
    stupa.add(dome);

    // Square reliquary box (hatharas kotuwa)
    const hatharas = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.3, 4.4), plasterMat);
    hatharas.position.y = 14.35;
    hatharas.castShadow = true;
    stupa.add(hatharas);

    const railTrim = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.25, 4.65), goldMat);
    railTrim.position.y = 15.5;
    stupa.add(railTrim);

    // Drum (devatha kotuwa)
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.72, 1.35, 20), plasterMat);
    drum.position.y = 16.2;
    drum.castShadow = true;
    stupa.add(drum);

    // Concentric ringed spire (kot karalla)
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.62, 6.4, 24), plasterMat);
    spire.position.y = 20.0;
    spire.castShadow = true;
    stupa.add(spire);

    for (let i = 0; i < 6; i++) {
      const t = i / 6;
      const r = 1.45 * (1 - t * 0.65);
      const band = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 6, 20), goldMat);
      band.rotation.x = Math.PI * 0.5;
      band.position.y = 17.5 + i * 0.78;
      stupa.add(band);
    }

    // Gilded pinnacle finial (kotha)
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 14), goldMat);
    finial.position.y = 24.0;
    stupa.add(finial);
    const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), goldMat);
    jewel.position.y = 25.15;
    stupa.add(jewel);

    // Southern frontispiece altar (vahalkada-inspired shrine facing the gate)
    const altar = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.4, 2.0), graniteMat);
    altar.position.set(0, 1.2, 14.3);
    altar.castShadow = true;
    altar.receiveShadow = true;
    stupa.add(altar);

    const altarSlab = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.3, 1.3), plasterMat);
    altarSlab.position.set(0, 2.5, 14.3);
    stupa.add(altarSlab);

    // Add stupa base collision
    this.colliders.addBox('stupa-base', 0, cz, 27.6, 27.6);
    this.colliders.addBox('stupa-altar', 0, cz + 14.3, 5.5, 2.4);

    // Stone offering flower table (mal asanaya) in the courtyard
    const table = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.86, 1.4), graniteMat);
    table.position.set(0, 0.92, -31.8);
    table.castShadow = true;
    table.receiveShadow = true;
    g.add(table);
    this.colliders.addBox('offering-table', 0, -31.8, 3.4, 1.6);

    // Tiny white temple flowers placed respectfully on offering table
    const flowerMat = new THREE.MeshBasicMaterial({ color: '#fbf6e8' });
    for (let i = 0; i < 9; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), flowerMat);
      f.position.set(-1.1 + i * 0.28, 1.38, -31.8 + Math.sin(i * 2.1) * 0.32);
      g.add(f);
    }

    g.add(stupa);
    this.group.add(g);
  }

  private buildPalmsAndTrees(textures: TextureLibrary): void {
    const barkMat = new THREE.MeshStandardMaterial({
      map: textures.bark,
      roughness: 0.94,
    });
    const frondMat = new THREE.MeshStandardMaterial({
      color: '#4c7536',
      roughness: 0.78,
      side: THREE.DoubleSide,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      map: textures.leafCluster,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.85,
    });

    // Coconut / Palmyra palms placed to frame the vertical portrait skyline nicely
    const palmPlacements: [number, number, number, number][] = [
      [-8.5, 16, 10.5, 0.14],
      [9.5, 15, 11.4, -0.18],
      [25, 6, 12.2, 0.16],
      [26, -6, 11.0, -0.1],
      [-26, 10, 11.8, 0.12],
      [-27, -6, 12.6, -0.15],
      [-22, -29, 13.0, 0.1],
      [23, -29, 13.2, -0.12],
      [25, -45, 14.0, 0.08],
      [-25, -46, 13.8, -0.09],
      [-6.5, -24.5, 10.2, 0.2],
      [7.5, -24.5, 10.8, -0.18],
    ];

    for (let idx = 0; idx < palmPlacements.length; idx++) {
      const [x, z, h, lean] = palmPlacements[idx];
      const y0 = getGroundHeight(x, z);
      const palm = new THREE.Group();
      palm.position.set(x, y0, z);

      // Gently curved trunk segments
      const segs = 4;
      let topX = 0;
      let topY = 0;
      for (let s = 0; s < segs; s++) {
        const sh = h / segs;
        const rBot = 0.28 * (1 - s * 0.14);
        const rTop = 0.28 * (1 - (s + 1) * 0.14);
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, sh + 0.15, 7), barkMat);
        const tilt = lean * (s + 0.5) * 0.35;
        seg.position.set(topX + Math.sin(tilt) * sh * 0.5, topY + sh * 0.5, 0);
        seg.rotation.z = -tilt;
        seg.castShadow = true;
        palm.add(seg);
        topX += Math.sin(tilt) * sh;
        topY += Math.cos(tilt) * sh;
      }

      const crown = new THREE.Group();
      crown.position.set(topX, topY, 0);
      for (let f = 0; f < 9; f++) {
        const a = (f / 9) * Math.PI * 2 + idx * 0.5;
        const frondGroup = new THREE.Group();
        frondGroup.rotation.y = a;
        const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 3.8, 1, 3), frondMat);
        blade.position.set(0, 0.2, 1.85);
        blade.rotation.x = Math.PI * 0.5 + 0.32 + (f % 2) * 0.16;
        frondGroup.add(blade);
        crown.add(frondGroup);
      }
      palm.add(crown);
      this.palmCrowns.push(crown);
      this.group.add(palm);

      if (Math.abs(x) < 23 && z > -22) {
        this.colliders.addCircle(`palm-${idx}`, x, z, 0.42);
      }
    }

    // Broad dry-zone shade trees around perimeter (framing horizon)
    const treePlacements: [number, number, number][] = [
      [-21, 20, 1.15],
      [20, 21, 1.2],
      [24, 15, 1.0],
      [-25, 0, 1.3],
      [27, -14, 1.25],
      [-28, -19, 1.2],
      [-29, -37, 1.4],
      [29, -36, 1.35],
      [-15, -59, 1.45],
      [16, -59, 1.4],
    ];
    for (const [x, z, scale] of treePlacements) {
      const y0 = getGroundHeight(x, z);
      const t = new THREE.Group();
      t.position.set(x, y0, z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.44 * scale, 3.8 * scale, 7), barkMat);
      trunk.position.y = 1.9 * scale;
      trunk.castShadow = true;
      t.add(trunk);

      for (let p = 0; p < 4; p++) {
        const card = new THREE.Mesh(new THREE.PlaneGeometry(5.2 * scale, 4.4 * scale), leafMat);
        card.position.set(0, 4.5 * scale + (p % 2) * 0.6, 0);
        card.rotation.set(0.25 * (p - 1.5), (p * Math.PI) / 4, 0);
        card.castShadow = true;
        t.add(card);
      }
      this.group.add(t);
    }
  }

  private buildBouldersAndShrubs(textures: TextureLibrary): void {
    const rockMat = new THREE.MeshStandardMaterial({
      map: textures.granite,
      bumpMap: textures.graniteBump,
      bumpScale: 0.05,
      roughness: 0.92,
    });
    const bushMat = new THREE.MeshStandardMaterial({
      color: '#53763b',
      roughness: 0.88,
    });
    const araliyaMat = new THREE.MeshBasicMaterial({ color: '#f8f2e0' });

    const boulders: [number, number, number, number][] = [
      [-6.5, 19, 0.9, 0.6],
      [6.8, 18.5, 1.1, 0.65],
      [-10.2, -7.2, 0.95, 0.62],
      [9.4, -13.5, 1.25, 0.8],
      [-19.5, -14, 1.5, 0.9],
      [21.5, -18, 1.4, 0.85],
    ];
    for (let i = 0; i < boulders.length; i++) {
      const [x, z, r, sy] = boulders[i];
      const y = getGroundHeight(x, z);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), rockMat);
      rock.position.set(x, y + r * sy * 0.35, z);
      rock.scale.set(1.25, sy, 1.0);
      rock.rotation.set(i * 0.3, i * 1.1, 0.1);
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.group.add(rock);
      this.colliders.addCircle(`rock-${i}`, x, z, r * 0.95);
    }

    // Flowering tropical shrubs (frangipani/araliya inspired)
    const shrubs: [number, number][] = [
      [-4.6, 13.5],
      [4.9, 13.0],
      [-7.8, 11.2],
      [7.8, 12.6],
      [6.2, -9.8],
      [-6.2, -19.2],
      [5.8, -19.0],
      [24.2, 6.5],
      [24.4, -2.5],
      [-22.2, 9.0],
    ];
    for (const [x, z] of shrubs) {
      const y = getGroundHeight(x, z);
      const bush = new THREE.Group();
      bush.position.set(x, y, z);
      for (let j = 0; j < 3; j++) {
        const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58 + j * 0.12, 0), bushMat);
        blob.position.set((j - 1) * 0.38, 0.44 + (j === 1 ? 0.18 : 0), (j % 2) * 0.2);
        blob.scale.set(1.1, 0.78, 1.0);
        blob.castShadow = true;
        bush.add(blob);
      }
      for (let f = 0; f < 5; f++) {
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), araliyaMat);
        fl.position.set(
          Math.cos(f * 1.4) * 0.56,
          0.72 + (f % 2) * 0.18,
          Math.sin(f * 1.4) * 0.46,
        );
        bush.add(fl);
      }
      this.group.add(bush);
    }
  }

  private buildInstancedGrass(): { mesh: THREE.InstancedMesh; count: number } {
    const tuftGeo = new THREE.ConeGeometry(0.14, 0.48, 3);
    tuftGeo.translate(0, 0.24, 0);
    const tuftMat = new THREE.MeshStandardMaterial({
      color: '#6e8c45',
      roughness: 0.92,
      flatShading: true,
    });

    const maxCount = 240;
    const inst = new THREE.InstancedMesh(tuftGeo, tuftMat, maxCount);
    const dummy = new THREE.Object3D();
    let placed = 0;

    for (let i = 0; i < 600 && placed < maxCount; i++) {
      const rx = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
      const rz = ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1;
      const x = -28 + rx * 56;
      const z = -20 + rz * 48;

      // Skip stone paths, monastery plinth, and pokuna basin
      if (Math.abs(x) < 3.4) continue;
      if (Math.abs(x - WORLD_CONFIG.monasteryCenter.x) < 7.2 && Math.abs(z - WORLD_CONFIG.monasteryCenter.z) < 8) continue;
      if (Math.abs(x - WORLD_CONFIG.pokunaCenter.x) < 9.8 && Math.abs(z - WORLD_CONFIG.pokunaCenter.z) < 11.2) continue;

      const y = getGroundHeight(x, z);
      const s = 0.7 + (i % 5) * 0.16;
      dummy.position.set(x, y, z);
      dummy.rotation.y = rx * Math.PI * 2;
      dummy.scale.set(s, s * 0.9, s);
      dummy.updateMatrix();
      inst.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    inst.count = placed;
    inst.instanceMatrix.needsUpdate = true;
    this.group.add(inst);
    return { mesh: inst, count: placed };
  }

  private buildAmbientBirds(): void {
    const bodyMat = new THREE.MeshBasicMaterial({ color: '#f8f4ea' });
    const wingMat = new THREE.MeshBasicMaterial({ color: '#f2eadb', side: THREE.DoubleSide });

    for (let i = 0; i < 7; i++) {
      const bird = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.56, 5), bodyMat);
      body.rotation.x = Math.PI * 0.5;
      bird.add(body);

      const leftWing = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.24), wingMat);
      leftWing.rotation.x = Math.PI * 0.5;
      leftWing.position.x = -0.34;
      leftWing.geometry.translate(0.0, 0, 0);
      bird.add(leftWing);

      const rightWing = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.24), wingMat);
      rightWing.rotation.x = Math.PI * 0.5;
      rightWing.position.x = 0.34;
      bird.add(rightWing);

      this.group.add(bird);
      this.birds.push({
        group: bird,
        leftWing,
        rightWing,
        radius: 11 + (i % 4) * 5.5,
        speed: 0.24 + (i % 3) * 0.08,
        height: 15 + (i % 3) * 5.2,
        phase: (i / 7) * Math.PI * 2,
        center: new THREE.Vector3(i % 2 === 0 ? 0 : 12, 0, i % 2 === 0 ? -42 : -4),
      });
    }
  }

  private buildDecorativeOilLamps(textures: TextureLibrary): void {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: textures.granite,
      roughness: 0.85,
    });
    const flameMat = new THREE.MeshBasicMaterial({ color: '#ffd97a' });
    const positions: [number, number][] = [
      [-3.4, -15.8],
      [3.4, -15.8],
      [-3.8, -24.5],
      [3.8, -24.5],
      [-10.4, -12.6],
    ];
    for (const [x, z] of positions) {
      const y = getGroundHeight(x, z);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.05, 7), stoneMat);
      stand.position.set(x, y + 0.52, z);
      stand.castShadow = true;
      this.group.add(stand);

      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.14, 0.14, 8), stoneMat);
      bowl.position.set(x, y + 1.08, z);
      this.group.add(bowl);

      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 6), flameMat);
      flame.position.set(x, y + 1.24, z);
      this.lampFlames.push(flame);
      this.group.add(flame);
    }
  }

  public update(elapsed: number, dt: number): void {
    // Smooth gate opening animation
    if (Math.abs(this.gateTargetOpen - this.gateOpenProgress) > 0.001) {
      this.gateOpenProgress +=
        Math.sign(this.gateTargetOpen - this.gateOpenProgress) *
        Math.min(Math.abs(this.gateTargetOpen - this.gateOpenProgress), dt * 0.42);
      this.applyGateTransform();
    }

    // Gentle scrolling water shimmer
    this.waterTexture.offset.x = (elapsed * 0.025) % 1;
    this.waterTexture.offset.y = (elapsed * 0.015) % 1;
    this.waterMesh.position.y = -0.34 + Math.sin(elapsed * 1.4) * 0.018;
    this.sluiceStream.scale.x = 0.92 + Math.sin(elapsed * 9.0) * 0.12;

    // Gentle tropical breeze swaying palm crowns
    for (let i = 0; i < this.palmCrowns.length; i++) {
      this.palmCrowns[i].rotation.z = Math.sin(elapsed * 0.9 + i * 0.8) * 0.05;
      this.palmCrowns[i].rotation.x = Math.cos(elapsed * 0.7 + i) * 0.04;
    }

    // Soft oil lamp flicker
    for (let i = 0; i < this.lampFlames.length; i++) {
      const f = this.lampFlames[i];
      const s = 0.88 + Math.sin(elapsed * 9.5 + i * 2.3) * 0.16;
      f.scale.set(1, s, 1);
    }

    // Circling white egrets / birds above stupa & pokuna
    for (const b of this.birds) {
      const angle = elapsed * b.speed + b.phase;
      const x = b.center.x + Math.cos(angle) * b.radius;
      const z = b.center.z + Math.sin(angle) * b.radius;
      const y = b.height + Math.sin(elapsed * 0.9 + b.phase) * 0.9;
      b.group.position.set(x, y, z);
      // Tangent heading
      b.group.rotation.y = -angle;
      const flap = Math.sin(elapsed * 5.6 + b.phase * 3.1) * 0.48;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }
  }
}
