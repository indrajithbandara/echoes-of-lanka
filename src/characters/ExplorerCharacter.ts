import * as THREE from 'three';
import type { CharacterId } from '../types/game';
import type { TextureLibrary } from '../engine/TextureFactory';

export type AnimState = 'idle' | 'walk' | 'run' | 'jump' | 'interact';

export class ExplorerCharacter {
  public readonly root = new THREE.Group();

  private readonly bodyPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftArm = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly leftLeg = new THREE.Group();
  private readonly rightLeg = new THREE.Group();
  private readonly sashTail: THREE.Mesh;

  private currentCharacter: CharacterId;
  private animTime = 0;
  private stridePhase = 0;
  private smoothedFreq = 0;
  private smoothedAmp = 0;
  private interactTimer = 0;
  private landSquash = 0;
  private lastStepSign = 1;
  private onFootstep?: (running: boolean) => void;

  constructor(
    character: CharacterId,
    textures: TextureLibrary,
    onFootstep?: (running: boolean) => void,
  ) {
    this.currentCharacter = character;
    this.onFootstep = onFootstep;
    this.root.add(this.bodyPivot);
    this.sashTail = new THREE.Mesh();
    this.buildRig(character, textures);
  }

  public triggerLand(impactSpeed = 6): void {
    this.landSquash = Math.min(1, Math.max(0.25, Math.abs(impactSpeed) / 10));
  }

  public getCharacterId(): CharacterId {
    return this.currentCharacter;
  }

  public setCharacter(character: CharacterId, textures: TextureLibrary): void {
    if (character === this.currentCharacter) return;
    this.currentCharacter = character;
    this.bodyPivot.clear();
    this.headGroup.clear();
    this.leftArm.clear();
    this.rightArm.clear();
    this.leftLeg.clear();
    this.rightLeg.clear();
    this.buildRig(character, textures);
  }

  public triggerInteract(): void {
    this.interactTimer = 0.72;
  }

  private buildRig(id: CharacterId, textures: TextureLibrary): void {
    const isFemale = id === 'female';

    const skinMat = new THREE.MeshStandardMaterial({
      color: isFemale ? '#9b6b49' : '#8a5a3a',
      roughness: 0.68,
      metalness: 0.04,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: '#1e1916',
      roughness: 0.76,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#d8b058',
      roughness: 0.3,
      metalness: 0.82,
    });
    const flowerMat = new THREE.MeshBasicMaterial({ color: '#f9f4e8' });

    const lowerClothMat = new THREE.MeshStandardMaterial({
      map: isFemale ? textures.clothTerracotta : textures.clothOchre,
      roughness: 0.86,
    });
    const ivoryMat = new THREE.MeshStandardMaterial({
      map: textures.clothIvory,
      roughness: 0.88,
    });

    // Pelvis / draped hip base
    const hipY = isFemale ? 0.88 : 0.9;
    const torsoH = isFemale ? 0.46 : 0.52;
    const shoulderW = isFemale ? 0.22 : 0.26;

    // Torso
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(
        isFemale ? 0.165 : 0.195,
        isFemale ? 0.135 : 0.155,
        torsoH,
        12,
      ),
      isFemale ? ivoryMat : skinMat,
    );
    torso.position.y = hipY + torsoH * 0.5 + 0.04;
    torso.scale.set(1.12, 1, 0.78);
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    // Traditional waist band & clasp (mekhala / brass belt)
    const waistBelt = new THREE.Mesh(
      new THREE.CylinderGeometry(
        isFemale ? 0.16 : 0.17,
        isFemale ? 0.175 : 0.18,
        0.09,
        14,
      ),
      goldMat,
    );
    waistBelt.position.y = hipY + 0.05;
    waistBelt.scale.set(1.1, 1, 0.82);
    this.bodyPivot.add(waistBelt);

    // Draped lower garment wrap (upper skirt/dhoti shell for continuous silhouette)
    const wrap = new THREE.Mesh(
      new THREE.CylinderGeometry(
        isFemale ? 0.175 : 0.18,
        isFemale ? 0.27 : 0.24,
        isFemale ? 0.62 : 0.52,
        14,
      ),
      lowerClothMat,
    );
    wrap.position.y = hipY - (isFemale ? 0.28 : 0.22);
    wrap.scale.set(1.06, 1, 0.84);
    wrap.castShadow = true;
    this.bodyPivot.add(wrap);

    // Pleated diagonal shoulder drape (uttarasanga / osariya-inspired sash)
    const sashGeo = new THREE.BoxGeometry(isFemale ? 0.14 : 0.12, 0.62, 0.045);
    const sash = new THREE.Mesh(sashGeo, isFemale ? lowerClothMat : ivoryMat);
    sash.position.set(0.02, hipY + 0.3, 0.13);
    sash.rotation.z = 0.58;
    sash.castShadow = true;
    this.bodyPivot.add(sash);

    // Flowing back sash tail (animated cloth sway)
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.03), ivoryMat);
    tail.position.set(0, hipY - 0.19, -0.175);
    this.sashTail.geometry = tail.geometry;
    this.sashTail.material = tail.material;
    this.sashTail.position.copy(tail.position);
    this.sashTail.castShadow = true;
    this.bodyPivot.add(this.sashTail);

    // Neck & Head
    this.headGroup.position.set(0, hipY + torsoH + 0.1, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.11, 8), skinMat);
    neck.position.y = 0.04;
    this.headGroup.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), skinMat);
    head.position.y = 0.19;
    head.scale.set(0.92, 1.04, 0.96);
    head.castShadow = true;
    this.headGroup.add(head);

    // Eyes & subtle brow for lively face reading during camera turns
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#1b1410' });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), eyeMat);
      eye.position.set(side * 0.048, 0.2, 0.125);
      this.headGroup.add(eye);
    }

    // Hair cap + traditional Sri Lankan bun/topknot
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.152, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat,
    );
    hairCap.position.set(0, 0.21, -0.01);
    hairCap.rotation.x = -0.18;
    this.headGroup.add(hairCap);

    if (isFemale) {
      // Elegant low braided hair bun with gold band & white araliya flower
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 10), hairMat);
      bun.position.set(0, 0.16, -0.145);
      this.headGroup.add(bun);
      const pin = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 12), goldMat);
      pin.position.set(0, 0.16, -0.11);
      this.headGroup.add(pin);
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.036, 7, 7), flowerMat);
      flower.position.set(0.085, 0.19, -0.11);
      this.headGroup.add(flower);
    } else {
      // Classic ancient Sri Lankan tied topknot
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), hairMat);
      knot.position.set(0, 0.29, -0.09);
      this.headGroup.add(knot);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.014, 6, 18), goldMat);
      band.position.set(0, 0.24, 0);
      band.rotation.x = Math.PI * 0.48;
      this.headGroup.add(band);
    }
    this.bodyPivot.add(this.headGroup);

    // Traditional brass necklace collar
    const necklace = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.015, 6, 14), goldMat);
    necklace.position.set(0, hipY + torsoH + 0.01, 0.04);
    necklace.rotation.x = Math.PI * 0.44;
    this.bodyPivot.add(necklace);

    // Arms with bronze armlets/bangles
    const buildArm = (pivot: THREE.Group, side: number) => {
      pivot.position.set(side * shoulderW, hipY + torsoH - 0.02, 0);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.044, 0.3, 8), skinMat);
      upper.position.y = -0.15;
      upper.castShadow = true;
      pivot.add(upper);

      const armlet = new THREE.Mesh(new THREE.TorusGeometry(0.049, 0.011, 6, 12), goldMat);
      armlet.position.y = -0.13;
      armlet.rotation.x = Math.PI * 0.5;
      pivot.add(armlet);

      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.28, 8), skinMat);
      fore.position.set(0, -0.41, 0.02);
      fore.rotation.x = -0.12;
      fore.castShadow = true;
      pivot.add(fore);

      const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.009, 6, 10), goldMat);
      bangle.position.set(0, -0.5, 0.035);
      bangle.rotation.x = Math.PI * 0.5;
      pivot.add(bangle);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
      hand.position.set(0, -0.57, 0.04);
      pivot.add(hand);

      this.bodyPivot.add(pivot);
    };
    buildArm(this.leftArm, -1);
    buildArm(this.rightArm, 1);

    // Legs draped in traditional woven cloth + bare feet (simple leather-free anklets)
    const buildLeg = (pivot: THREE.Group, side: number) => {
      pivot.position.set(side * 0.095, hipY - 0.06, 0);
      const thighCloth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088, 0.072, 0.44, 10),
        lowerClothMat,
      );
      thighCloth.position.y = -0.22;
      thighCloth.castShadow = true;
      pivot.add(thighCloth);

      const calf = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.044, 0.36, 8),
        isFemale ? lowerClothMat : skinMat,
      );
      calf.position.y = -0.58;
      calf.castShadow = true;
      pivot.add(calf);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.055, 0.19), skinMat);
      foot.position.set(0, -0.78, 0.045);
      foot.castShadow = true;
      pivot.add(foot);

      this.bodyPivot.add(pivot);
    };
    buildLeg(this.leftLeg, -1);
    buildLeg(this.rightLeg, 1);
  }

  public update(
    dt: number,
    state: AnimState,
    moveSpeedRatio: number,
    verticalVel = 0,
    lookYawOffset = 0,
  ): void {
    this.animTime += dt;
    if (this.interactTimer > 0) {
      this.interactTimer = Math.max(0, this.interactTimer - dt);
    }
    if (this.landSquash > 0) {
      this.landSquash = Math.max(0, this.landSquash - dt * 5.2);
    }

    const activeState: AnimState = this.interactTimer > 0 ? 'interact' : state;
    const t = this.animTime;
    const blendFast = 1 - Math.exp(-13 * dt);
    const blendSmooth = 1 - Math.exp(-8.5 * dt);

    let bodyY = 0;
    let bodyLeanX = 0;
    let bodyRotY = 0;
    let lArmX = 0;
    let rArmX = 0;
    let lLegX = 0;
    let rLegX = 0;
    let sashRotX = 0.08;
    let headRotY = Math.max(-0.55, Math.min(0.55, lookYawOffset));
    let headRotX = 0;
    let scaleY = 1;
    let scaleXZ = 1;

    // Smooth stride frequency/amp so idle -> walk -> run never pops
    const targetFreq =
      activeState === 'run' ? 11.0 : activeState === 'walk' ? 7.2 : 0;
    const targetAmp =
      activeState === 'run'
        ? 0.8
        : activeState === 'walk'
          ? 0.48 * Math.max(0.45, moveSpeedRatio)
          : 0;
    this.smoothedFreq = THREE.MathUtils.lerp(this.smoothedFreq, targetFreq, blendSmooth);
    this.smoothedAmp = THREE.MathUtils.lerp(this.smoothedAmp, targetAmp, blendFast);

    if (activeState === 'idle') {
      bodyY = Math.sin(t * 2.1) * 0.015;
      lArmX = Math.sin(t * 1.8) * 0.036;
      rArmX = -Math.sin(t * 1.8) * 0.036;
      sashRotX = 0.08 + Math.sin(t * 1.6) * 0.05;
      if (Math.abs(lookYawOffset) < 0.01) {
        headRotY = Math.sin(t * 0.8) * 0.09;
      }
      headRotX = Math.sin(t * 1.05) * 0.03;
    } else if (activeState === 'walk' || activeState === 'run') {
      const running = activeState === 'run';
      this.stridePhase += dt * this.smoothedFreq;
      const swing = Math.sin(this.stridePhase);

      // Sync realistic footstep SFX directly with stride peaks
      const curSign = swing >= 0 ? 1 : -1;
      if (curSign !== this.lastStepSign && this.smoothedAmp > 0.16) {
        this.lastStepSign = curSign;
        this.onFootstep?.(running);
      }

      lLegX = swing * this.smoothedAmp;
      rLegX = -swing * this.smoothedAmp;
      lArmX = -swing * this.smoothedAmp * 0.8;
      rArmX = swing * this.smoothedAmp * 0.8;
      bodyY = Math.abs(Math.cos(this.stridePhase)) * (running ? 0.082 : 0.04);
      bodyLeanX = running ? 0.16 : 0.055;
      bodyRotY = swing * (running ? 0.1 : 0.055);
      sashRotX = (running ? 0.44 : 0.21) + Math.abs(swing) * 0.16;
      headRotX = running ? -0.05 : -0.02;
    } else if (activeState === 'jump') {
      const rising = verticalVel >= 0;
      lLegX = rising ? -0.36 : -0.18;
      rLegX = rising ? 0.46 : 0.28;
      lArmX = rising ? -0.82 : -0.38;
      rArmX = rising ? -0.82 : -0.38;
      bodyLeanX = rising ? -0.1 : 0.08;
      sashRotX = rising ? 0.52 : 0.68;
      scaleY = rising ? 1.05 : 0.98;
      scaleXZ = rising ? 0.97 : 1.02;
    } else if (activeState === 'interact') {
      const p = Math.sin((this.interactTimer / 0.72) * Math.PI);
      bodyY = -0.11 * p;
      bodyLeanX = 0.36 * p;
      rArmX = -1.28 * p;
      lArmX = -0.45 * p;
      lLegX = -0.18 * p;
      rLegX = 0.14 * p;
      sashRotX = 0.24 * p;
      headRotX = 0.18 * p;
    }

    // Subtle landing squash & rebound
    if (this.landSquash > 0.01) {
      const sq = Math.sin(this.landSquash * Math.PI) * 0.09 * this.landSquash;
      scaleY -= sq;
      scaleXZ += sq * 0.6;
      bodyY -= sq * 0.6;
    }

    this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, bodyY, blendFast);
    this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, bodyLeanX, blendFast);
    this.bodyPivot.rotation.y = THREE.MathUtils.lerp(this.bodyPivot.rotation.y, bodyRotY, blendFast);
    this.bodyPivot.scale.y = THREE.MathUtils.lerp(this.bodyPivot.scale.y, scaleY, blendFast);
    this.bodyPivot.scale.x = THREE.MathUtils.lerp(this.bodyPivot.scale.x, scaleXZ, blendFast);
    this.bodyPivot.scale.z = THREE.MathUtils.lerp(this.bodyPivot.scale.z, scaleXZ, blendFast);
    this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, lArmX, blendFast);
    this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, rArmX, blendFast);
    this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, lLegX, blendFast);
    this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, rLegX, blendFast);
    this.sashTail.rotation.x = THREE.MathUtils.lerp(this.sashTail.rotation.x, sashRotX, blendFast);
    this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, headRotY, blendSmooth);
    this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, headRotX, blendSmooth);
  }
}
