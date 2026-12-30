import * as THREE from 'three';
import type { SymbolId } from '../types/game';
import type { TextureLibrary } from '../engine/TextureFactory';
import { WORLD_CONFIG } from '../engine/WorldMath';

export interface SymbolNode {
  id: SymbolId;
  group: THREE.Group;
  disc: THREE.Group;
  beacon: THREE.Mesh;
  collected: boolean;
  worldPos: THREE.Vector3;
}

export class Collectibles {
  public readonly group = new THREE.Group();
  public readonly symbols: Record<SymbolId, SymbolNode>;
  public readonly inscriptionGroup = new THREE.Group();
  private readonly inscriptionGlow: THREE.Mesh;
  private readonly burstParticles: { mesh: THREE.Sprite; vel: THREE.Vector3; life: number }[] = [];
  private readonly glowSprite: THREE.Texture;

  constructor(textures: TextureLibrary) {
    this.glowSprite = textures.glowSprite;

    this.symbols = {
      sun: this.createSymbolNode('sun', WORLD_CONFIG.symbols.sun, textures),
      lotus: this.createSymbolNode('lotus', WORLD_CONFIG.symbols.lotus, textures),
      wheel: this.createSymbolNode('wheel', WORLD_CONFIG.symbols.wheel, textures),
    };

    // Ancient stone inscription stele (sellipiya)
    this.inscriptionGlow = this.createInscriptionStele(textures);
  }

  private createSymbolNode(
    id: SymbolId,
    pos: { x: number; y: number; z: number },
    textures: TextureLibrary,
  ): SymbolNode {
    const group = new THREE.Group();
    group.position.set(pos.x, pos.y, pos.z);

    // Carved miniature stone altar pedestal
    const stoneMat = new THREE.MeshStandardMaterial({
      map: textures.granite,
      bumpMap: textures.graniteBump,
      bumpScale: 0.03,
      roughness: 0.85,
      metalness: 0.05,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.34, 8), stoneMat);
    base.position.y = 0.17;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const disc = new THREE.Group();
    disc.position.y = 1.05;

    const goldMat = new THREE.MeshStandardMaterial({
      color: '#e5bf62',
      emissive: '#b4771d',
      emissiveIntensity: 0.55,
      roughness: 0.28,
      metalness: 0.82,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      color: '#6e5e46',
      roughness: 0.72,
      metalness: 0.18,
    });

    // Backing carved medallion
    const backing = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 24), darkStoneMat);
    backing.rotation.x = Math.PI * 0.5;
    disc.add(backing);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 10, 24), goldMat);
    disc.add(rim);

    if (id === 'sun') {
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), goldMat);
      core.scale.set(1, 1, 0.85);
      disc.add(core);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const ray = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.16, 4), goldMat);
        ray.position.set(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0);
        ray.rotation.z = a - Math.PI * 0.5;
        disc.add(ray);
      }
    } else if (id === 'lotus') {
      const lotusPinkMat = new THREE.MeshStandardMaterial({
        color: '#f2b0be',
        emissive: '#8f3c52',
        emissiveIntensity: 0.48,
        roughness: 0.32,
        metalness: 0.35,
      });
      const basePod = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.12, 12), goldMat);
      basePod.position.set(0, -0.09, 0);
      disc.add(basePod);
      for (const side of [-1, 1]) {
        for (let i = -2; i <= 2; i++) {
          const petal = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), lotusPinkMat);
          petal.scale.set(0.62, 1.55 - Math.abs(i) * 0.12, 0.36);
          petal.position.set(i * 0.082, 0.05 - Math.abs(i) * 0.032, side * 0.055);
          petal.rotation.z = -i * 0.34;
          disc.add(petal);
        }
        const centerPetal = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), goldMat);
        centerPetal.scale.set(0.7, 1.4, 0.42);
        centerPetal.position.set(0, 0.06, side * 0.072);
        disc.add(centerPetal);
      }
    } else {
      const hub = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 8, 16), goldMat);
      hub.position.z = 0;
      disc.add(hub);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.58, 0.11), goldMat);
        spoke.rotation.z = a;
        spoke.position.z = 0;
        disc.add(spoke);
      }
    }

    // Soft glowing sprite behind medallion
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glowSprite,
        color: id === 'lotus' ? '#ffdfa4' : '#ffd875',
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sprite.scale.set(1.5, 1.5, 1);
    disc.add(sprite);
    group.add(disc);

    // Subtle vertical light pillar so players spot relics across courtyard
    const beaconGeo = new THREE.CylinderGeometry(0.06, 0.34, 4.6, 12, 1, true);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: '#f5d073',
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.y = 2.4;
    group.add(beacon);

    this.group.add(group);

    return {
      id,
      group,
      disc,
      beacon,
      collected: false,
      worldPos: new THREE.Vector3(pos.x, pos.y + 0.9, pos.z),
    };
  }

  private createInscriptionStele(textures: TextureLibrary): THREE.Mesh {
    const p = WORLD_CONFIG.inscriptionPos;
    this.inscriptionGroup.position.set(p.x, 0.12, p.z);

    const stoneMat = new THREE.MeshStandardMaterial({
      map: textures.granite,
      bumpMap: textures.graniteBump,
      bumpScale: 0.035,
      roughness: 0.88,
      metalness: 0.04,
    });

    // Stepped stone foundation
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.35, 1.2), stoneMat);
    plinth.position.y = 0.175;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.inscriptionGroup.add(plinth);

    const plinthTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 0.9), stoneMat);
    plinthTop.position.y = 0.45;
    plinthTop.receiveShadow = true;
    this.inscriptionGroup.add(plinthTop);

    // Upright carved slab (sellipiya style with rounded crown)
    const faceMat = new THREE.MeshStandardMaterial({
      map: textures.inscription,
      roughness: 0.78,
      metalness: 0.06,
      emissive: '#3e2d11',
      emissiveIntensity: 0.16,
    });
    const slabMats = [stoneMat, stoneMat, stoneMat, stoneMat, faceMat, stoneMat];
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.05, 0.3), slabMats);
    slab.position.y = 1.56;
    slab.castShadow = true;
    slab.receiveShadow = true;
    this.inscriptionGroup.add(slab);

    // Rounded arch crest on top of slab
    const crest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.68, 0.3, 18, 1, false, 0, Math.PI),
      stoneMat,
    );
    crest.rotation.z = Math.PI * 0.5;
    crest.rotation.y = Math.PI * 0.5;
    crest.position.y = 2.58;
    crest.castShadow = true;
    this.inscriptionGroup.add(crest);

    // Subtle ground highlight ring (pulses brightly once all 3 symbols are collected)
    const glowRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.55, 32),
      new THREE.MeshBasicMaterial({
        color: '#f4ca62',
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    glowRing.rotation.x = -Math.PI * 0.5;
    glowRing.position.y = 0.04;
    this.inscriptionGroup.add(glowRing);

    this.group.add(this.inscriptionGroup);
    return glowRing;
  }

  public setCollected(id: SymbolId, collected: boolean, withBurst = false): void {
    const node = this.symbols[id];
    node.collected = collected;
    node.disc.visible = !collected;
    node.beacon.visible = !collected;

    if (withBurst && collected) {
      this.spawnBurst(node.worldPos, 16);
    }
  }

  public spawnBurst(origin: THREE.Vector3, count: number): void {
    for (let i = 0; i < count; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowSprite,
          color: '#ffe499',
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      sprite.position.copy(origin);
      const s = 0.22 + Math.random() * 0.25;
      sprite.scale.set(s, s, 1);
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.1 + Math.random() * 2.2;
      this.group.add(sprite);
      this.burstParticles.push({
        mesh: sprite,
        vel: new THREE.Vector3(Math.cos(angle) * speed, 1.2 + Math.random() * 2.2, Math.sin(angle) * speed),
        life: 0.9 + Math.random() * 0.45,
      });
    }
  }

  public update(elapsed: number, dt: number, allCollected: boolean, gateUnlocked: boolean): void {
    for (const key of ['sun', 'lotus', 'wheel'] as SymbolId[]) {
      const node = this.symbols[key];
      if (!node.collected) {
        node.disc.rotation.y = elapsed * 1.15;
        node.disc.position.y = 1.05 + Math.sin(elapsed * 2.1) * 0.12;
        const bMat = node.beacon.material as THREE.MeshBasicMaterial;
        bMat.opacity = 0.1 + Math.sin(elapsed * 2.4) * 0.05;
      }
    }

    // Pulse inscription ring harder when ready to solve
    const ringMat = this.inscriptionGlow.material as THREE.MeshBasicMaterial;
    if (gateUnlocked) {
      ringMat.opacity = 0.08;
    } else if (allCollected) {
      ringMat.opacity = 0.36 + Math.sin(elapsed * 4.2) * 0.2;
      const sc = 1 + Math.sin(elapsed * 3.0) * 0.08;
      this.inscriptionGlow.scale.set(sc, sc, 1);
    } else {
      ringMat.opacity = 0.16 + Math.sin(elapsed * 1.6) * 0.06;
    }

    // Update burst sprites
    for (let i = this.burstParticles.length - 1; i >= 0; i--) {
      const p = this.burstParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.burstParticles.splice(i, 1);
        continue;
      }
      p.vel.y -= 2.4 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      (p.mesh.material as THREE.SpriteMaterial).opacity = Math.max(0, p.life);
    }
  }
}
