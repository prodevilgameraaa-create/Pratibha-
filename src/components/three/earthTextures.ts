import * as THREE from 'three';

export interface IndiaBeacon {
  name: string;
  lat: number;
  lon: number;
  color: string;
}

// Illustrative locations around India (not real user telemetry or live metrics)
export const ILLUSTRATIVE_INDIA_BEACONS: IndiaBeacon[] = [
  { name: 'Delhi NCR', lat: 28.61, lon: 77.21, color: '#22D3EE' },
  { name: 'Jaipur', lat: 26.91, lon: 75.79, color: '#A78BFA' },
  { name: 'Mumbai', lat: 19.08, lon: 72.88, color: '#22D3EE' },
  { name: 'Bengaluru', lat: 12.97, lon: 77.59, color: '#38BDF8' },
  { name: 'Hyderabad', lat: 17.39, lon: 78.49, color: '#A78BFA' },
  { name: 'Kolkata', lat: 22.57, lon: 88.36, color: '#22D3EE' },
  { name: 'Chennai', lat: 13.08, lon: 80.27, color: '#38BDF8' },
];

/**
 * Converts geographic (latitude, longitude) in degrees to 3D Cartesian coordinates
 * aligned with Three.js SphereGeometry equirectangular UV mapping where u=(lon+180)/360.
 */
export function latLonToVector3(lat: number, lon: number, radius: number): [number, number, number] {
  const theta = THREE.MathUtils.degToRad(90 - lat);
  const phi = THREE.MathUtils.degToRad(lon + 180);
  const x = -radius * Math.cos(phi) * Math.sin(theta);
  const y = radius * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return [x, y, z];
}

// Simplified realistic continental outlines as [lon, lat] polygons
const CONTINENT_POLYGONS: Array<{
  coords: Array<[number, number]>;
  biome: 'temperate' | 'arid' | 'tropical' | 'polar';
}> = [
  // North America
  {
    biome: 'temperate',
    coords: [
      [-168, 66], [-152, 71], [-132, 70], [-115, 72], [-94, 70], [-80, 63],
      [-65, 59], [-55, 51], [-66, 44], [-75, 36], [-81, 25], [-88, 21],
      [-83, 10], [-78, 8], [-86, 12], [-96, 16], [-105, 20], [-112, 29],
      [-118, 33], [-124, 41], [-125, 49], [-136, 58], [-152, 60], [-164, 55],
    ],
  },
  // Greenland
  {
    biome: 'polar',
    coords: [
      [-55, 60], [-42, 60], [-24, 70], [-18, 80], [-45, 83], [-68, 77], [-54, 68],
    ],
  },
  // South America
  {
    biome: 'tropical',
    coords: [
      [-78, 9], [-71, 12], [-61, 10], [-50, 1], [-35, -6], [-39, -15],
      [-41, -23], [-52, -33], [-62, -40], [-67, -54], [-74, -52], [-73, -38],
      [-71, -22], [-80, -5], [-79, 3],
    ],
  },
  // Europe
  {
    biome: 'temperate',
    coords: [
      [-9, 37], [-9, 43], [-2, 43], [-5, 48], [2, 51], [8, 55],
      [6, 61], [15, 69], [28, 71], [42, 67], [58, 68], [52, 55],
      [39, 46], [28, 41], [23, 37], [16, 38], [12, 43], [4, 43], [0, 38],
    ],
  },
  // Africa
  {
    biome: 'arid',
    coords: [
      [-17, 15], [-13, 28], [-6, 36], [10, 37], [24, 32], [33, 31],
      [43, 12], [51, 11], [45, 2], [40, -10], [34, -25], [27, -33],
      [18, -34], [14, -22], [11, -6], [8, 4], [1, 5], [-8, 5], [-16, 11],
    ],
  },
  // Madagascar
  {
    biome: 'tropical',
    coords: [
      [44, -25], [47, -25], [50, -15], [49, -12], [45, -16],
    ],
  },
  // Asia + Indian Subcontinent (carefully sculpted India coastline)
  {
    biome: 'temperate',
    coords: [
      [34, 31], [36, 37], [28, 41], [40, 46], [52, 55], [58, 68],
      [82, 73], [108, 76], [140, 72], [174, 66], [162, 56], [142, 53],
      [136, 44], [129, 35], [122, 39], [122, 30], [114, 22], [108, 16],
      [104, 2], [100, 12], [96, 16], [91, 22],
      // East coast of India down to Kanyakumari
      [87, 21.5], [85, 19.5], [80.3, 13.1], [79.5, 9.5], [77.55, 8.08],
      // West coast of India up to Gujarat
      [76.2, 10.0], [74.0, 15.2], [72.85, 19.1], [72.5, 21.6], [68.9, 22.4], [69.6, 23.6],
      // Pakistan / Arabian coast / Middle East
      [66.5, 25.0], [58, 25.5], [56, 26], [52, 24], [59, 22], [53, 16],
      [44, 12.6], [39, 21],
    ],
  },
  // Sri Lanka
  {
    biome: 'tropical',
    coords: [
      [79.7, 9.6], [81.2, 8.6], [81.7, 6.9], [80.2, 6.0], [79.8, 7.6],
    ],
  },
  // Maritime SE Asia / Indonesia / Japan
  {
    biome: 'tropical',
    coords: [
      [96, 5], [104, -1], [106, -6], [114, -8], [109, -3], [101, 2],
    ],
  },
  {
    biome: 'tropical',
    coords: [
      [109, 1], [117, 6], [118, -2], [111, -3],
    ],
  },
  {
    biome: 'temperate',
    coords: [
      [130, 32], [136, 35], [141, 41], [145, 44], [140, 40], [135, 34],
    ],
  },
  // Australia
  {
    biome: 'arid',
    coords: [
      [114, -22], [123, -16], [131, -12], [137, -15], [142, -11],
      [149, -20], [153, -28], [150, -37], [140, -38], [130, -32],
      [116, -34], [113, -27],
    ],
  },
  // New Zealand
  {
    biome: 'temperate',
    coords: [
      [167, -46], [174, -41], [178, -37], [174, -35], [170, -42],
    ],
  },
];

function lonLatToCanvas(lon: number, lat: number, width: number, height: number): [number, number] {
  const x = ((lon + 180) / 360) * width;
  const y = ((90 - lat) / 180) * height;
  return [x, y];
}

// Deterministic pseudo-noise helper for natural coastline/cloud variation
function pseudoNoise(x: number, y: number): number {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

export interface ProceduralEarthTextures {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  cloudMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralEarthTextures(isLowEnd: boolean): ProceduralEarthTextures {
  const width = isLowEnd ? 1024 : 2048;
  const height = isLowEnd ? 512 : 1024;

  // 1. Albedo Color Map (SRGBColorSpace)
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d')!;

  // Deep ocean gradient with subtle bathymetry bands
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0.0, '#10294a');
  oceanGrad.addColorStop(0.25, '#0b3869');
  oceanGrad.addColorStop(0.5, '#0d4e8a');
  oceanGrad.addColorStop(0.75, '#0b3869');
  oceanGrad.addColorStop(1.0, '#10294a');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle oceanic current speckles
  for (let i = 0; i < (isLowEnd ? 600 : 1400); i += 1) {
    const px = pseudoNoise(i, 1) * width;
    const py = pseudoNoise(i, 2) * height;
    const radius = (0.015 + pseudoNoise(i, 3) * 0.04) * height;
    const g = ctx.createRadialGradient(px, py, 0, px, py, radius);
    g.addColorStop(0, 'rgba(34, 211, 238, 0.05)');
    g.addColorStop(1, 'rgba(13, 78, 138, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Bump / Roughness canvases (linear)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, width, height);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d')!;
  // Ocean = smooth sheen (~0.28 roughness -> grayscale 72)
  rCtx.fillStyle = 'rgb(72, 72, 72)';
  rCtx.fillRect(0, 0, width, height);

  // Draw continents across albedo, bump, and roughness
  for (const poly of CONTINENT_POLYGONS) {
    const tracePoly = (targetCtx: CanvasRenderingContext2D) => {
      targetCtx.beginPath();
      poly.coords.forEach(([lon, lat], idx) => {
        const [cx, cy] = lonLatToCanvas(lon, lat, width, height);
        if (idx === 0) targetCtx.moveTo(cx, cy);
        else targetCtx.lineTo(cx, cy);
      });
      targetCtx.closePath();
    };

    // Shallow turquoise coastal shelf halo in ocean
    ctx.save();
    tracePoly(ctx);
    ctx.lineJoin = 'round';
    ctx.lineWidth = width * 0.012;
    ctx.strokeStyle = 'rgba(20, 118, 150, 0.45)';
    ctx.stroke();
    ctx.restore();

    // Landmass base fill
    ctx.save();
    tracePoly(ctx);
    if (poly.biome === 'polar') {
      ctx.fillStyle = '#dce8f2';
    } else if (poly.biome === 'arid') {
      const landGrad = ctx.createLinearGradient(0, height * 0.25, 0, height * 0.75);
      landGrad.addColorStop(0, '#8d7a53');
      landGrad.addColorStop(0.5, '#597441');
      landGrad.addColorStop(1, '#7c6f4a');
      ctx.fillStyle = landGrad;
    } else if (poly.biome === 'tropical') {
      ctx.fillStyle = '#2d6a3e';
    } else {
      const landGrad = ctx.createLinearGradient(0, height * 0.12, 0, height * 0.65);
      landGrad.addColorStop(0, '#466a48');
      landGrad.addColorStop(0.5, '#356a41');
      landGrad.addColorStop(1, '#766b46');
      ctx.fillStyle = landGrad;
    }
    ctx.fill();

    // Clip to continent for organic terrain patches (forests, plateaus, deserts)
    ctx.clip();
    const patchCount = isLowEnd ? 180 : 380;
    for (let i = 0; i < patchCount; i += 1) {
      const px = pseudoNoise(i + 17, poly.coords.length) * width;
      const py = pseudoNoise(i + 31, poly.coords[0][0]) * height;
      const rad = (0.012 + pseudoNoise(i, 9) * 0.045) * width;
      const isBrown = pseudoNoise(i, 13) > 0.56;
      const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      if (poly.biome === 'polar') {
        g.addColorStop(0, 'rgba(241, 247, 252, 0.55)');
        g.addColorStop(1, 'rgba(220, 232, 242, 0)');
      } else if (isBrown) {
        g.addColorStop(0, 'rgba(138, 108, 69, 0.52)');
        g.addColorStop(1, 'rgba(138, 108, 69, 0)');
      } else {
        g.addColorStop(0, 'rgba(42, 114, 62, 0.52)');
        g.addColorStop(1, 'rgba(42, 114, 62, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp warm coastline highlight
    tracePoly(ctx);
    ctx.lineWidth = Math.max(1.5, width * 0.0022);
    ctx.strokeStyle = 'rgba(182, 178, 134, 0.55)';
    ctx.stroke();
    ctx.restore();

    // Bump landmass elevation
    bCtx.save();
    tracePoly(bCtx);
    bCtx.fillStyle = '#909090';
    bCtx.fill();
    bCtx.clip();
    for (let i = 0; i < 120; i += 1) {
      const px = pseudoNoise(i + 71, 3) * width;
      const py = pseudoNoise(i + 97, 5) * height;
      const rad = (0.01 + pseudoNoise(i, 11) * 0.03) * width;
      bCtx.fillStyle = 'rgba(215, 215, 215, 0.35)';
      bCtx.beginPath();
      bCtx.arc(px, py, rad, 0, Math.PI * 2);
      bCtx.fill();
    }
    bCtx.restore();

    // Land = matte (~0.85 roughness -> grayscale 216)
    rCtx.save();
    tracePoly(rCtx);
    rCtx.fillStyle = 'rgb(216, 216, 216)';
    rCtx.fill();
    rCtx.restore();
  }

  // Polar ice caps
  const northIce = ctx.createLinearGradient(0, 0, 0, height * 0.08);
  northIce.addColorStop(0, 'rgba(235, 244, 255, 0.92)');
  northIce.addColorStop(1, 'rgba(235, 244, 255, 0)');
  ctx.fillStyle = northIce;
  ctx.fillRect(0, 0, width, height * 0.08);

  const southIce = ctx.createLinearGradient(0, height * 0.9, 0, height);
  southIce.addColorStop(0, 'rgba(235, 244, 255, 0)');
  southIce.addColorStop(1, 'rgba(235, 244, 255, 0.94)');
  ctx.fillStyle = southIce;
  ctx.fillRect(0, height * 0.9, width, height * 0.1);

  // Subtle night-side glow tints across India subcontinent
  const [indiaX, indiaY] = lonLatToCanvas(78.5, 21, width, height);
  const indiaTint = ctx.createRadialGradient(indiaX, indiaY, 0, indiaX, indiaY, width * 0.045);
  indiaTint.addColorStop(0, 'rgba(34, 211, 238, 0.16)');
  indiaTint.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = indiaTint;
  ctx.beginPath();
  ctx.arc(indiaX, indiaY, width * 0.045, 0, Math.PI * 2);
  ctx.fill();

  // 3. Soft Cloud Layer Map (transparent PNG-style alpha)
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = width;
  cloudCanvas.height = height;
  const cCtx = cloudCanvas.getContext('2d')!;
  cCtx.clearRect(0, 0, width, height);

  const cloudSwirls = isLowEnd ? 110 : 220;
  for (let i = 0; i < cloudSwirls; i += 1) {
    const cx = pseudoNoise(i + 200, 1) * width;
    const cy = (0.1 + pseudoNoise(i + 200, 2) * 0.8) * height;
    const rx = (0.025 + pseudoNoise(i + 200, 3) * 0.07) * width;
    const ry = rx * (0.28 + pseudoNoise(i + 200, 4) * 0.25);

    cCtx.save();
    cCtx.translate(cx, cy);
    cCtx.rotate((pseudoNoise(i, 5) - 0.5) * 0.45);
    const cg = cCtx.createRadialGradient(0, 0, 0, 0, 0, rx);
    cg.addColorStop(0, 'rgba(248, 252, 255, 0.42)');
    cg.addColorStop(0.55, 'rgba(226, 240, 255, 0.18)');
    cg.addColorStop(1, 'rgba(226, 240, 255, 0)');
    cCtx.fillStyle = cg;
    cCtx.scale(1, ry / rx);
    cCtx.beginPath();
    cCtx.arc(0, 0, rx, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.restore();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.ClampToEdgeWrapping;
  colorMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.needsUpdate = true;

  const cloudMap = new THREE.CanvasTexture(cloudCanvas);
  cloudMap.colorSpace = THREE.SRGBColorSpace;
  cloudMap.wrapS = THREE.RepeatWrapping;
  cloudMap.wrapT = THREE.ClampToEdgeWrapping;
  cloudMap.needsUpdate = true;

  return {
    colorMap,
    bumpMap,
    roughnessMap,
    cloudMap,
    dispose: () => {
      colorMap.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
      cloudMap.dispose();
    },
  };
}
