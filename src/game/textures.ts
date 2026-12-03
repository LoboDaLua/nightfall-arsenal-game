import * as THREE from 'three';

function makePixelTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  repeat = 1,
  maxAniso = 1,
  isColor = true
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.anisotropy = maxAniso;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextures {
  groundColor: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  stoneColor: THREE.CanvasTexture;
  stoneTileFloor: THREE.CanvasTexture;
  hellGrate: THREE.CanvasTexture;
  hellGrateEmissive: THREE.CanvasTexture;
  bloodSplatter: THREE.CanvasTexture;
  iceFloor: THREE.CanvasTexture;
  barkColor: THREE.CanvasTexture;
  metalHazard: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAniso: number): ProceduralTextures {
  // Deterministic PRNG for crisp PS1 dithered gothic textures
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 1. Dark nocturnal earth / moss / root soil (Map 1 outer grounds & base)
  const groundColor = makePixelTexture(
    64,
    (ctx, s) => {
      ctx.fillStyle = '#0c1118';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          const r = rand();
          if (r < 0.22) ctx.fillStyle = '#131b24';
          else if (r < 0.35) ctx.fillStyle = '#101a16'; // dark forest moss
          else if (r < 0.46) ctx.fillStyle = '#080b10';
          else if (r < 0.51) ctx.fillStyle = '#1e2834'; // stone pebble
          else continue;
          ctx.fillRect(x, y, 2, 2);
        }
      }
      // Subtle hairline cracks
      ctx.fillStyle = '#07090d';
      ctx.fillRect(8, 12, 18, 2);
      ctx.fillRect(36, 44, 16, 2);
    },
    28,
    maxAniso,
    true
  );

  const groundBump = makePixelTexture(
    64,
    (ctx, s) => {
      ctx.fillStyle = '#787878';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          const v = Math.floor(80 + rand() * 95);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
    },
    28,
    maxAniso,
    false
  );

  // 2. Weathered gothic dungeon masonry blocks (for walls, pillars, tiered steps)
  const stoneColor = makePixelTexture(
    64,
    (ctx, s) => {
      ctx.fillStyle = '#252a34';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          const v = rand();
          if (v < 0.25) ctx.fillStyle = '#1a1e26';
          else if (v < 0.45) ctx.fillStyle = '#323947';
          else if (v < 0.52) ctx.fillStyle = '#1e2824'; // damp grime
          else if (v < 0.56) ctx.fillStyle = '#3a2224'; // faint dried rust/blood tint
          else continue;
          ctx.fillRect(x, y, 2, 2);
        }
      }
      // Ashlar mortar lines
      ctx.fillStyle = '#0e1117';
      ctx.fillRect(0, 15, s, 2);
      ctx.fillRect(0, 31, s, 2);
      ctx.fillRect(0, 47, s, 2);
      ctx.fillRect(15, 0, 2, 16);
      ctx.fillRect(47, 0, 2, 16);
      ctx.fillRect(31, 16, 2, 16);
      ctx.fillRect(11, 32, 2, 16);
      ctx.fillRect(43, 32, 2, 16);
      ctx.fillRect(23, 48, 2, 16);
      // Chiseled highlight edge
      ctx.fillStyle = '#3d4554';
      ctx.fillRect(0, 17, s, 1);
      ctx.fillRect(0, 33, s, 1);
    },
    2,
    maxAniso,
    true
  );

  // 3. Weathered carved dungeon flagstones with hairline cracks & mortar seams (no repetitive red dots)
  const stoneTileFloor = makePixelTexture(
    128,
    (ctx, s) => {
      ctx.fillStyle = '#181a20';
      ctx.fillRect(0, 0, s, s);
      const tile = s / 4; // 32px per stone slab
      const shades = [
        '#25272f', '#21232b', '#292b34', '#1d1f26',
        '#23252e', '#282a32', '#1f2128', '#262830',
        '#1e2027', '#272932', '#22242c', '#2a2c35',
        '#24262e', '#1c1e25', '#272931', '#20222a',
      ];
      for (let row = 0; row < 4; row++) {
        const stagger = row % 2 === 1 ? 12 : 0;
        for (let col = -1; col < 5; col++) {
          const qx = col * tile + stagger;
          const qy = row * tile;
          const shade = shades[((row * 4 + ((col + 4) % 4)) % shades.length)];
          ctx.fillStyle = shade;
          ctx.fillRect(qx + 1, qy + 1, tile - 2, tile - 2);
          // Chiseled top/left bevel highlight
          ctx.fillStyle = '#343743';
          ctx.fillRect(qx + 1, qy + 1, tile - 2, 2);
          ctx.fillRect(qx + 1, qy + 1, 2, tile - 2);
          // Deep bottom/right bevel shadow
          ctx.fillStyle = '#101217';
          ctx.fillRect(qx + 1, qy + tile - 3, tile - 2, 2);
          ctx.fillRect(qx + tile - 3, qy + 1, 2, tile - 2);
          // Dark mortar joint
          ctx.fillStyle = '#090a0e';
          ctx.fillRect(qx, qy, tile, 2);
          ctx.fillRect(qx, qy, 2, tile);
        }
      }
      // Natural stone grain & soot/moss pitting
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          const r = rand();
          if (r < 0.14) {
            ctx.fillStyle = '#13151b';
            ctx.fillRect(x, y, 2, 2);
          } else if (r < 0.21) {
            ctx.fillStyle = '#333744';
            ctx.fillRect(x, y, 2, 2);
          } else if (r < 0.225) {
            ctx.fillStyle = '#1c2420'; // faint damp moss speck
            ctx.fillRect(x, y, 2, 2);
          }
        }
      }
      // Subtle asymmetric fracture cracks across a few slabs
      ctx.fillStyle = '#0b0c10';
      ctx.fillRect(14, 10, 10, 2);
      ctx.fillRect(22, 12, 6, 2);
      ctx.fillRect(76, 44, 12, 2);
      ctx.fillRect(86, 46, 2, 8);
      ctx.fillRect(42, 98, 14, 2);
      ctx.fillRect(54, 96, 6, 2);
    },
    7,
    maxAniso,
    true
  );

  // 4. Glowing Hellfire Iron Floor Grates (Image 1 signature feature!)
  const hellGrate = makePixelTexture(
    32,
    (ctx, s) => {
      // Glowing molten core underneath
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          const r = rand();
          ctx.fillStyle = r < 0.35 ? '#facc15' : r < 0.72 ? '#f97316' : '#dc2626';
          ctx.fillRect(x, y, 2, 2);
        }
      }
      // Heavy dark iron lattice bars over the lava
      ctx.fillStyle = '#121012';
      for (let i = 0; i < s; i += 8) {
        ctx.fillRect(i, 0, 3, s);
        ctx.fillRect(0, i, s, 3);
      }
      // Subtle specular edge on iron bars
      ctx.fillStyle = '#2d2428';
      for (let i = 0; i < s; i += 8) {
        ctx.fillRect(i, 0, 1, s);
      }
    },
    10,
    maxAniso,
    true
  );

  const hellGrateEmissive = makePixelTexture(
    32,
    (ctx, s) => {
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          const r = rand();
          ctx.fillStyle = r < 0.4 ? '#fde047' : r < 0.8 ? '#f97316' : '#b91c1c';
          ctx.fillRect(x, y, 2, 2);
        }
      }
      ctx.fillStyle = '#000000';
      for (let i = 0; i < s; i += 8) {
        ctx.fillRect(i, 0, 3, s);
        ctx.fillRect(0, i, s, 3);
      }
    },
    10,
    maxAniso,
    true
  );

  // 5. Neutral splatter mask, tinted by the impact material
  const bloodSplatter = makePixelTexture(
    64,
    (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      // Central pool + directional splash lobes
      const blobs = [
        [32, 32, 13],
        [24, 28, 8],
        [41, 35, 7],
        [35, 22, 6],
        [21, 41, 5],
        [48, 25, 4],
        [15, 24, 4],
        [45, 48, 3],
        [18, 50, 3],
        [52, 37, 2.5],
        [29, 13, 3],
      ];
      for (const [bx, by, br] of blobs) {
        const g = ctx.createRadialGradient(bx, by, br * 0.2, bx, by, br);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
        g.addColorStop(0.65, 'rgba(255, 255, 255, 0.88)');
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      // Crisp pixel droplets around perimeter
      for (let i = 0; i < 22; i++) {
        const a = rand() * Math.PI * 2;
        const d = 12 + rand() * 17;
        const px = Math.round(32 + Math.cos(a) * d);
        const py = Math.round(32 + Math.sin(a) * d);
        ctx.fillStyle = rand() > 0.4 ? 'rgba(255, 255, 255, 0.9)' : 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(px, py, 2, 2);
      }
    },
    1,
    maxAniso,
    true
  );
  bloodSplatter.wrapS = THREE.ClampToEdgeWrapping;
  bloodSplatter.wrapT = THREE.ClampToEdgeWrapping;

  // 6. Cracked Black-Ice Glacier Floor (Map 4: Treachery)
  const iceFloor = makePixelTexture(
    64,
    (ctx, s) => {
      ctx.fillStyle = '#0b1829';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          const r = rand();
          if (r < 0.2) ctx.fillStyle = '#10243d';
          else if (r < 0.34) ctx.fillStyle = '#07101c';
          else continue;
          ctx.fillRect(x, y, 2, 2);
        }
      }
      // Sharp cyan frost fracture veins
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(4, 18);
      ctx.lineTo(24, 28);
      ctx.lineTo(44, 14);
      ctx.lineTo(60, 26);
      ctx.moveTo(24, 28);
      ctx.lineTo(30, 56);
      ctx.stroke();
      ctx.globalAlpha = 1;
    },
    10,
    maxAniso,
    true
  );

  // 7. Dark nocturnal gnarled bark
  const barkColor = makePixelTexture(
    32,
    (ctx, s) => {
      ctx.fillStyle = '#1c1411';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 2) {
        ctx.fillStyle = rand() > 0.5 ? '#120c0a' : '#291d19';
        ctx.fillRect(x, 0, 2, s);
      }
      for (let i = 0; i < 28; i++) {
        ctx.fillStyle = '#090605';
        ctx.fillRect(Math.floor(rand() * s), Math.floor(rand() * s), 2, 4);
      }
    },
    2,
    maxAniso,
    true
  );

  // 8. Industrial / demonic forged iron hazard
  const metalHazard = makePixelTexture(
    32,
    (ctx, s) => {
      ctx.fillStyle = '#2d323e';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#dc2626';
      for (let i = -s; i < s * 2; i += 8) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 4, 0);
        ctx.lineTo(i - 12, s);
        ctx.lineTo(i - 16, s);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(10, 12, 20, 0.4)';
      ctx.fillRect(0, 0, s, s - 6);
    },
    1,
    maxAniso,
    true
  );

  // 9. Radial soft contact shadow disc
  const contactShadow = makePixelTexture(
    64,
    (ctx, s) => {
      const grad = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.88)');
      grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.45)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);
    },
    1,
    1,
    true
  );
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;
  contactShadow.magFilter = THREE.LinearFilter;
  contactShadow.minFilter = THREE.LinearFilter;

  return {
    groundColor,
    groundBump,
    stoneColor,
    stoneTileFloor,
    hellGrate,
    hellGrateEmissive,
    bloodSplatter,
    iceFloor,
    barkColor,
    metalHazard,
    contactShadow,
    dispose: () => {
      groundColor.dispose();
      groundBump.dispose();
      stoneColor.dispose();
      stoneTileFloor.dispose();
      hellGrate.dispose();
      hellGrateEmissive.dispose();
      bloodSplatter.dispose();
      iceFloor.dispose();
      barkColor.dispose();
      metalHazard.dispose();
      contactShadow.dispose();
    },
  };
}
