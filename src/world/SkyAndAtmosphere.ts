import * as THREE from 'three';

export class SkyAndAtmosphere {
  public readonly group = new THREE.Group();
  private readonly dustPoints: THREE.Points;
  private readonly dustBaseY: Float32Array;
  private readonly dustPhases: Float32Array;
  private readonly skyMaterial: THREE.ShaderMaterial;

  constructor(glowSprite: THREE.Texture, particleCount = 150) {
    // Golden-hour Sri Lankan sky dome shader (lightweight single pass)
    this.skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color('#2c6794') },
        uMidColor: { value: new THREE.Color('#86b0c4') },
        uHorizonColor: { value: new THREE.Color('#f2cb8d') },
        uSunDir: { value: new THREE.Vector3(0.42, 0.3, -0.85).normalize() },
        uSunColor: { value: new THREE.Color('#fff2cc') },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
          col = mix(col, uTopColor, smoothstep(0.24, 0.85, h));
          float sunDot = max(dot(dir, uSunDir), 0.0);
          col += uSunColor * pow(sunDot, 10.0) * 0.32;
          col += vec3(1.0, 0.96, 0.86) * pow(sunDot, 220.0) * 1.1;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(210, 24, 16), this.skyMaterial);
    skyDome.frustumCulled = false;
    this.group.add(skyDome);

    // Subtle soft drifting cloud bands in warm golden light
    const cloudMat = new THREE.MeshBasicMaterial({
      color: '#f9eed9',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const cloudGeo = new THREE.PlaneGeometry(34, 11);
    const cloudPlacements = [
      [-45, 42, -92, 0.3, 1.2],
      [28, 48, -108, -0.2, 1.5],
      [62, 38, -58, 0.9, 1.1],
      [-72, 44, -40, -0.7, 1.3],
      [-10, 52, -120, 0.1, 1.7],
      [18, 40, -68, 0.15, 0.85],
    ];
    for (const [x, y, z, ry, s] of cloudPlacements) {
      const m = new THREE.Mesh(cloudGeo, cloudMat);
      m.position.set(x, y, z);
      m.rotation.set(-Math.PI * 0.42, ry, 0);
      m.scale.set(s, s * 0.7, 1);
      this.group.add(m);
    }

    // Sunlit drifting pollen / dust motes
    const maxCount = Math.max(80, particleCount);
    const positions = new Float32Array(maxCount * 3);
    this.dustBaseY = new Float32Array(maxCount);
    this.dustPhases = new Float32Array(maxCount);

    for (let i = 0; i < maxCount; i++) {
      const x = (Math.random() - 0.5) * 60;
      const y = 0.7 + Math.random() * 7.5;
      const z = -42 + Math.random() * 72;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      this.dustBaseY[i] = y;
      this.dustPhases[i] = Math.random() * Math.PI * 2;
    }

    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dustMat = new THREE.PointsMaterial({
      map: glowSprite,
      color: '#ffe6a6',
      size: 0.48,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.dustPoints.frustumCulled = false;
    this.group.add(this.dustPoints);
  }

  public setVisibleDustCount(count: number): void {
    const geo = this.dustPoints.geometry;
    const total = geo.getAttribute('position').count;
    geo.setDrawRange(0, Math.min(total, count));
  }

  public update(elapsed: number): void {
    const attr = this.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < this.dustPhases.length; i++) {
      const p = this.dustPhases[i];
      arr[i * 3 + 1] = this.dustBaseY[i] + Math.sin(elapsed * 0.55 + p) * 0.35;
      arr[i * 3] += Math.sin(elapsed * 0.25 + p * 1.7) * 0.0025;
    }
    attr.needsUpdate = true;
  }

  public dispose(): void {
    this.skyMaterial.dispose();
    this.dustPoints.geometry.dispose();
    (this.dustPoints.material as THREE.Material).dispose();
  }
}
