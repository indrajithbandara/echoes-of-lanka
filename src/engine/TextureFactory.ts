import * as THREE from 'three';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureRepeat(
  tex: THREE.CanvasTexture,
  rx: number,
  ry: number,
  isColor = true,
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export interface TextureLibrary {
  earth: THREE.CanvasTexture;
  earthBump: THREE.CanvasTexture;
  granite: THREE.CanvasTexture;
  graniteBump: THREE.CanvasTexture;
  paving: THREE.CanvasTexture;
  pavingBump: THREE.CanvasTexture;
  lateriteWall: THREE.CanvasTexture;
  stupaPlaster: THREE.CanvasTexture;
  stupaPlasterBump: THREE.CanvasTexture;
  moonstone: THREE.CanvasTexture;
  inscription: THREE.CanvasTexture;
  elephantWall: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  leafCluster: THREE.CanvasTexture;
  clothOchre: THREE.CanvasTexture;
  clothTerracotta: THREE.CanvasTexture;
  clothIvory: THREE.CanvasTexture;
  waterRipple: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  dispose: () => void;
}

export class TextureFactory {
  public static createAll(): TextureLibrary {
    const all: THREE.Texture[] = [];
    const track = <T extends THREE.Texture>(t: T): T => {
      all.push(t);
      return t;
    };

    const earthPair = this.createEarthTextures();
    const granitePair = this.createGraniteTextures();
    const pavingPair = this.createPavingTextures();
    const stupaPair = this.createStupaPlasterTextures();

    const lib: TextureLibrary = {
      earth: track(earthPair.map),
      earthBump: track(earthPair.bump),
      granite: track(granitePair.map),
      graniteBump: track(granitePair.bump),
      paving: track(pavingPair.map),
      pavingBump: track(pavingPair.bump),
      lateriteWall: track(this.createLateriteWallTexture()),
      stupaPlaster: track(stupaPair.map),
      stupaPlasterBump: track(stupaPair.bump),
      moonstone: track(this.createMoonstoneTexture()),
      inscription: track(this.createInscriptionTexture()),
      elephantWall: track(this.createElephantWallTexture()),
      bark: track(this.createBarkTexture()),
      leafCluster: track(this.createLeafClusterTexture()),
      clothOchre: track(this.createClothTexture('#c99546', '#7d4d1c', '#efd08a')),
      clothTerracotta: track(this.createClothTexture('#9f432b', '#662417', '#e5c17c')),
      clothIvory: track(this.createClothTexture('#eee3cb', '#cbb792', '#b98b3f')),
      waterRipple: track(this.createWaterRippleTexture()),
      glowSprite: track(this.createGlowSprite()),
      dispose: () => {
        for (const t of all) t.dispose();
      },
    };
    return lib;
  }

  private static createEarthTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
    const rand = mulberry32(101);
    const [c, ctx] = makeCanvas(256, 256);
    const [b, bctx] = makeCanvas(256, 256);

    ctx.fillStyle = '#9c7852';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 256, 256);

    // Dry-zone ochre earth & subtle grass patches
    for (let i = 0; i < 420; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 6 + rand() * 22;
      const roll = rand();
      let color = 'rgba(138, 96, 58, 0.24)';
      if (roll < 0.36) color = 'rgba(104, 118, 66, 0.28)';
      else if (roll < 0.65) color = 'rgba(168, 128, 82, 0.22)';
      else color = 'rgba(122, 82, 50, 0.24)';
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine pebble noise
    for (let i = 0; i < 2400; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const s = 1 + rand() * 2.2;
      const v = Math.floor(80 + rand() * 120);
      ctx.fillStyle = `rgba(${v}, ${Math.floor(v * 0.82)}, ${Math.floor(v * 0.56)}, 0.32)`;
      ctx.fillRect(x, y, s, s);
      const bv = Math.floor(90 + rand() * 110);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, s, s);
    }

    return {
      map: configureRepeat(new THREE.CanvasTexture(c), 18, 18, true),
      bump: configureRepeat(new THREE.CanvasTexture(b), 18, 18, false),
    };
  }

  private static createGraniteTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
    const rand = mulberry32(202);
    const [c, ctx] = makeCanvas(256, 256);
    const [b, bctx] = makeCanvas(256, 256);

    ctx.fillStyle = '#a49b8c';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 256, 256);

    // Subtle stone strata
    for (let i = 0; i < 160; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const w = 16 + rand() * 54;
      const h = 4 + rand() * 14;
      const tone = 135 + Math.floor(rand() * 48);
      ctx.fillStyle = `rgba(${tone}, ${tone - 6}, ${tone - 14}, 0.25)`;
      ctx.fillRect(x, y, w, h);
    }

    // Tropical lichen & moss mottling
    for (let i = 0; i < 95; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 4 + rand() * 14;
      ctx.fillStyle =
        rand() < 0.55 ? 'rgba(98, 108, 72, 0.16)' : 'rgba(130, 114, 92, 0.2)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Grain
    for (let i = 0; i < 3200; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const v = Math.floor(70 + rand() * 140);
      ctx.fillStyle = `rgba(${v},${v - 4},${v - 8},0.22)`;
      ctx.fillRect(x, y, 2, 2);
      bctx.fillStyle = `rgb(${v},${v},${v})`;
      bctx.fillRect(x, y, 2, 2);
    }

    return {
      map: configureRepeat(new THREE.CanvasTexture(c), 2, 2, true),
      bump: configureRepeat(new THREE.CanvasTexture(b), 2, 2, false),
    };
  }

  private static createPavingTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
    const rand = mulberry32(303);
    const [c, ctx] = makeCanvas(256, 256);
    const [b, bctx] = makeCanvas(256, 256);

    // Mortar base
    ctx.fillStyle = '#5c5243';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#383838';
    bctx.fillRect(0, 0, 256, 256);

    const rows = 4;
    const rowH = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const cols = r % 2 === 0 ? 2 : 3;
      const offset = r % 2 === 0 ? 0 : 28;
      const colW = 256 / cols;
      for (let col = -1; col <= cols; col++) {
        const x = col * colW + offset + 3;
        const y = r * rowH + 3;
        const w = colW - 6;
        const h = rowH - 6;
        const tone = 160 + Math.floor((rand() - 0.5) * 32);
        ctx.fillStyle = `rgb(${tone}, ${tone - 10}, ${tone - 22})`;
        ctx.fillRect(x, y, w, h);

        bctx.fillStyle = `rgb(${165 + Math.floor(rand() * 35)},${165 + Math.floor(rand() * 35)},${165 + Math.floor(rand() * 35)})`;
        bctx.fillRect(x, y, w, h);

        // Chisel wear
        for (let k = 0; k < 28; k++) {
          ctx.fillStyle =
            rand() < 0.5 ? 'rgba(95, 86, 68, 0.22)' : 'rgba(210, 198, 174, 0.22)';
          ctx.fillRect(x + rand() * w, y + rand() * h, 4 + rand() * 10, 2 + rand() * 5);
        }
      }
    }

    // Hint of mossy seams
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = 'rgba(92, 108, 60, 0.2)';
      ctx.beginPath();
      ctx.arc(rand() * 256, Math.floor(rand() * 4) * rowH, 4 + rand() * 7, 0, Math.PI * 2);
      ctx.fill();
    }

    return {
      map: configureRepeat(new THREE.CanvasTexture(c), 4, 4, true),
      bump: configureRepeat(new THREE.CanvasTexture(b), 4, 4, false),
    };
  }

  private static createLateriteWallTexture(): THREE.CanvasTexture {
    const rand = mulberry32(404);
    const [c, ctx] = makeCanvas(256, 256);

    ctx.fillStyle = '#825840';
    ctx.fillRect(0, 0, 256, 256);

    const rows = 6;
    const rowH = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 0 ? 0 : 28;
      for (let x = -48; x < 280; x += 64) {
        const shade = rand();
        const cr = 148 + Math.floor(shade * 38);
        const cg = 98 + Math.floor(shade * 30);
        const cb = 66 + Math.floor(shade * 22);
        ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
        ctx.fillRect(x + offset + 2, r * rowH + 2, 60, rowH - 4);
      }
    }

    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle =
        rand() < 0.5 ? 'rgba(72, 42, 26, 0.22)' : 'rgba(210, 174, 134, 0.16)';
      ctx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 3, 2 + rand() * 2);
    }

    return configureRepeat(new THREE.CanvasTexture(c), 3, 1.5, true);
  }

  private static createStupaPlasterTextures(): {
    map: THREE.CanvasTexture;
    bump: THREE.CanvasTexture;
  } {
    const rand = mulberry32(505);
    const [c, ctx] = makeCanvas(256, 256);
    const [b, bctx] = makeCanvas(256, 256);

    ctx.fillStyle = '#f3ede0';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 256, 256);

    // Subtle rain-streak weathering and warm limewash variation
    for (let i = 0; i < 140; i++) {
      const x = rand() * 256;
      const w = 4 + rand() * 14;
      const g = ctx.createLinearGradient(x, 0, x, 256);
      const alpha = 0.04 + rand() * 0.08;
      g.addColorStop(0, `rgba(190, 176, 152, ${alpha})`);
      g.addColorStop(0.5, `rgba(244, 238, 224, 0.02)`);
      g.addColorStop(1, `rgba(176, 162, 138, ${alpha * 1.15})`);
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, w, 256);
    }

    // Soft trowel micro-relief
    for (let i = 0; i < 800; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 3 + rand() * 8;
      const v = Math.floor(118 + rand() * 24);
      bctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      bctx.beginPath();
      bctx.arc(x, y, r, 0, Math.PI * 2);
      bctx.fill();
    }

    return {
      map: configureRepeat(new THREE.CanvasTexture(c), 4, 2, true),
      bump: configureRepeat(new THREE.CanvasTexture(b), 4, 2, false),
    };
  }

  private static createMoonstoneTexture(): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(512, 256);
    const cx = 256;
    const cy = 250;

    ctx.fillStyle = '#8b8375';
    ctx.fillRect(0, 0, 512, 256);

    const drawRing = (r: number, fill: string, stroke: string, lw = 3) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI, 0, false);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    };

    // Outer flame border (palapethi inspired)
    drawRing(240, '#aba292', '#5f574b', 4);
    for (let i = 0; i < 24; i++) {
      const a = Math.PI + (i / 23) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a - 0.05) * 214, cy + Math.sin(a - 0.05) * 214);
      ctx.lineTo(cx + Math.cos(a) * 238, cy + Math.sin(a) * 238);
      ctx.lineTo(cx + Math.cos(a + 0.05) * 214, cy + Math.sin(a + 0.05) * 214);
      ctx.fillStyle = '#cfc4ae';
      ctx.fill();
    }

    // Carved procession band
    drawRing(208, '#918778', '#564e43', 3);
    for (let i = 0; i < 14; i++) {
      const a = Math.PI + ((i + 0.5) / 14) * Math.PI;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 184, cy + Math.sin(a) * 184, 11, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? '#bfb49f' : '#a89d8a';
      ctx.fill();
    }

    // Scroll vine band
    drawRing(160, '#a39989', '#5a5247', 3);
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = Math.PI + (i / 48) * Math.PI;
      const rr = 140 + Math.sin(i * 1.4) * 10;
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#d3c8b2';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Inner lotus band
    drawRing(116, '#8f8474', '#585044', 3);
    for (let i = 0; i < 16; i++) {
      const a = Math.PI + ((i + 0.5) / 16) * Math.PI;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a + Math.PI / 2);
      ctx.beginPath();
      ctx.ellipse(0, -82, 11, 30, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#d6cab3';
      ctx.fill();
      ctx.strokeStyle = '#6c6355';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Central half-lotus seed pod
    drawRing(52, '#c5b89e', '#615849', 4);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private static createInscriptionTexture(): THREE.CanvasTexture {
    const rand = mulberry32(606);
    const [c, ctx] = makeCanvas(512, 768);

    // Ancient granite slab
    ctx.fillStyle = '#8b8374';
    ctx.fillRect(0, 0, 512, 768);

    for (let i = 0; i < 260; i++) {
      ctx.fillStyle =
        rand() < 0.5 ? 'rgba(65, 58, 48, 0.2)' : 'rgba(182, 172, 154, 0.16)';
      ctx.fillRect(rand() * 512, rand() * 768, 8 + rand() * 44, 6 + rand() * 20);
    }

    // Double carved border frame
    ctx.strokeStyle = '#4e463a';
    ctx.lineWidth = 10;
    ctx.strokeRect(26, 26, 460, 716);
    ctx.strokeStyle = '#b9ae98';
    ctx.lineWidth = 3;
    ctx.strokeRect(42, 42, 428, 684);

    // Top Sun emblem groove
    ctx.save();
    ctx.translate(256, 130);
    ctx.strokeStyle = '#e5be6a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 40, Math.sin(a) * 40);
      ctx.lineTo(Math.cos(a) * 56, Math.sin(a) * 56);
      ctx.stroke();
    }
    ctx.restore();

    // Stylized decorative ancient-inspired carved lines (clearly artistic motif, not claiming real script)
    ctx.strokeStyle = '#3f382e';
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;
    for (let row = 0; row < 8; row++) {
      const y = 235 + row * 44;
      // Horizontal register line
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.moveTo(76, y + 18);
      ctx.lineTo(436, y + 18);
      ctx.stroke();
      ctx.globalAlpha = 0.85;

      let x = 84;
      while (x < 420) {
        const gType = Math.floor(rand() * 5);
        ctx.beginPath();
        if (gType === 0) {
          ctx.arc(x + 8, y, 7, 0, Math.PI * 1.6);
        } else if (gType === 1) {
          ctx.moveTo(x, y - 9);
          ctx.lineTo(x + 8, y + 8);
          ctx.lineTo(x + 16, y - 9);
        } else if (gType === 2) {
          ctx.moveTo(x + 8, y - 10);
          ctx.lineTo(x + 8, y + 10);
          ctx.moveTo(x, y - 2);
          ctx.lineTo(x + 16, y - 2);
        } else if (gType === 3) {
          ctx.arc(x + 8, y + 2, 7, Math.PI, 0);
          ctx.lineTo(x + 15, y + 10);
        } else {
          ctx.moveTo(x, y - 8);
          ctx.lineTo(x + 14, y - 8);
          ctx.lineTo(x + 7, y + 9);
          ctx.closePath();
        }
        ctx.stroke();
        x += 26 + Math.floor(rand() * 14);
      }
    }
    ctx.globalAlpha = 1;

    // Lower alignment cue emblems: Wheel (left) & Lotus (right)
    const drawMiniWheel = (x: number, y: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = '#d9b466';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
        ctx.stroke();
      }
      ctx.restore();
    };
    const drawMiniLotus = (x: number, y: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = '#d9b466';
      ctx.lineWidth = 4;
      for (let i = -2; i <= 2; i++) {
        ctx.save();
        ctx.rotate(i * 0.42);
        ctx.beginPath();
        ctx.ellipse(0, -14, 9, 18, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    };
    drawMiniWheel(158, 646);
    drawMiniLotus(354, 652);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private static createElephantWallTexture(): THREE.CanvasTexture {
    // Inspired by the famous Ruwanwelisaya elephant frieze (ath paura)
    const [c, ctx] = makeCanvas(512, 160);
    ctx.fillStyle = '#ddd3be';
    ctx.fillRect(0, 0, 512, 160);

    // Lower plinth shadow
    ctx.fillStyle = '#b4a58c';
    ctx.fillRect(0, 130, 512, 30);
    ctx.fillStyle = '#c8baa0';
    ctx.fillRect(0, 0, 512, 18);

    // Repeating sculpted elephant head silhouettes
    for (let i = 0; i < 6; i++) {
      const x = i * 85 + 42;
      // Recessed dark frame
      ctx.fillStyle = '#b8aa90';
      ctx.fillRect(x - 32, 26, 64, 102);

      // Ears
      ctx.fillStyle = '#ece3d2';
      ctx.beginPath();
      ctx.ellipse(x - 20, 62, 11, 22, -0.1, 0, Math.PI * 2);
      ctx.ellipse(x + 20, 62, 11, 22, 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Head dome
      ctx.fillStyle = '#f4ede0';
      ctx.beginPath();
      ctx.ellipse(x, 56, 17, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Trunk
      ctx.beginPath();
      ctx.moveTo(x - 6, 70);
      ctx.lineTo(x + 6, 70);
      ctx.lineTo(x + 4, 122);
      ctx.lineTo(x - 4, 122);
      ctx.closePath();
      ctx.fill();

      // Tusks
      ctx.strokeStyle = '#fff9ec';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 8, 76);
      ctx.quadraticCurveTo(x - 14, 90, x - 9, 98);
      ctx.moveTo(x + 8, 76);
      ctx.quadraticCurveTo(x + 14, 90, x + 9, 98);
      ctx.stroke();

      // Forelegs hint
      ctx.fillStyle = '#dfd5c2';
      ctx.fillRect(x - 22, 92, 11, 38);
      ctx.fillRect(x + 11, 92, 11, 38);
    }

    return configureRepeat(new THREE.CanvasTexture(c), 5, 1, true);
  }

  private static createBarkTexture(): THREE.CanvasTexture {
    const rand = mulberry32(707);
    const [c, ctx] = makeCanvas(128, 256);
    ctx.fillStyle = '#5e4c3a';
    ctx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 120; i++) {
      const x = rand() * 128;
      const w = 2 + rand() * 6;
      ctx.fillStyle =
        rand() < 0.5 ? 'rgba(62, 46, 33, 0.55)' : 'rgba(122, 102, 78, 0.42)';
      ctx.fillRect(x, 0, w, 256);
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = 'rgba(110, 122, 78, 0.16)';
      ctx.beginPath();
      ctx.arc(rand() * 128, rand() * 256, 6 + rand() * 12, 0, Math.PI * 2);
      ctx.fill();
    }
    return configureRepeat(new THREE.CanvasTexture(c), 1, 2, true);
  }

  private static createLeafClusterTexture(): THREE.CanvasTexture {
    const rand = mulberry32(808);
    const [c, ctx] = makeCanvas(256, 256);
    ctx.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 110; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * 86;
      const lx = 128 + Math.cos(angle) * dist;
      const ly = 128 + Math.sin(angle) * dist;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rand() * Math.PI * 2);
      const r = 44 + Math.floor(rand() * 34);
      const g = 88 + Math.floor(rand() * 48);
      const b = 34 + Math.floor(rand() * 24);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14 + rand() * 10, 7 + rand() * 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private static createClothTexture(
    base: string,
    stripe: string,
    gold: string,
  ): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(128, 128);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 128, 128);
    // Subtle handloom weave
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = 0; y < 128; y += 4) ctx.fillRect(0, y, 128, 1);
    for (let x = 0; x < 128; x += 4) ctx.fillRect(x, 0, 1, 128);
    // Traditional bordered hem band near bottom
    ctx.fillStyle = stripe;
    ctx.fillRect(0, 96, 128, 22);
    ctx.fillStyle = gold;
    ctx.fillRect(0, 94, 128, 4);
    ctx.fillRect(0, 118, 128, 5);
    for (let x = 6; x < 128; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 102);
      ctx.lineTo(x + 5, 107);
      ctx.lineTo(x, 112);
      ctx.lineTo(x - 5, 107);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  }

  private static createWaterRippleTexture(): THREE.CanvasTexture {
    const rand = mulberry32(909);
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#3a7a78';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const rx = 18 + rand() * 44;
      const ry = 4 + rand() * 10;
      ctx.strokeStyle =
        rand() < 0.5 ? 'rgba(130, 204, 198, 0.22)' : 'rgba(26, 72, 74, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rand() * 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
    return configureRepeat(new THREE.CanvasTexture(c), 3, 3, true);
  }

  private static createGlowSprite(): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(64, 64);
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255, 244, 200, 1)');
    g.addColorStop(0.35, 'rgba(244, 198, 92, 0.65)');
    g.addColorStop(1, 'rgba(244, 198, 92, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
}
