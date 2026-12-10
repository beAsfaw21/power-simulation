import * as THREE from 'three';

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

let currentAnisotropyCap = 4;

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = currentAnisotropyCap;
  tex.needsUpdate = true;
  return tex;
}

const materialCache = new Map<string, THREE.Material>();
const textureCache = new Map<string, THREE.CanvasTexture>();
const canvasCache = new Map<string, HTMLCanvasElement>();

export function setMaterialAnisotropyCap(anisotropy: number): void {
  const clamped = Math.max(1, Math.min(8, Math.round(anisotropy)));
  if (clamped === currentAnisotropyCap) return;
  currentAnisotropyCap = clamped;
  textureCache.forEach((tex) => {
    if (tex.anisotropy !== clamped) {
      tex.anisotropy = clamped;
      tex.needsUpdate = true;
    }
  });
}

function cachedCanvas(key: string, builder: () => HTMLCanvasElement): HTMLCanvasElement {
  const existing = canvasCache.get(key);
  if (existing) return existing;
  const created = builder();
  canvasCache.set(key, created);
  return created;
}

function cachedTexture(key: string, builder: () => THREE.CanvasTexture): THREE.CanvasTexture {
  const existing = textureCache.get(key);
  if (existing) return existing;
  const created = builder();
  textureCache.set(key, created);
  return created;
}

function cachedMaterial<T extends THREE.Material>(key: string, builder: () => T): T {
  const existing = materialCache.get(key);
  if (existing) return existing as T;
  const created = builder();
  materialCache.set(key, created);
  return created;
}

export function getCachedStandardMaterial(
  key: string,
  params: THREE.MeshStandardMaterialParameters
): THREE.MeshStandardMaterial {
  return cachedMaterial(`std_${key}`, () => new THREE.MeshStandardMaterial(params));
}

export function getCachedBasicMaterial(
  key: string,
  params: THREE.MeshBasicMaterialParameters
): THREE.MeshBasicMaterial {
  return cachedMaterial(`basic_${key}`, () => new THREE.MeshBasicMaterial(params));
}

export function getLateriteSoilMaterial(): THREE.MeshStandardMaterial {
  return cachedMaterial('laterite_soil_v2', () => {
    const map = cachedTexture('laterite_soil_albedo_v2', () => {
      const [c, ctx] = makeCanvas(512, 512);
      ctx.fillStyle = '#826448';
      ctx.fillRect(0, 0, 512, 512);
      // Warm Rift-Valley clay-loam mottling
      for (let i = 0; i < 8500; i++) {
        const x = Math.floor(hash2d(i, 1) * 512);
        const y = Math.floor(hash2d(i, 2) * 512);
        const r = hash2d(i, 3);
        if (r < 0.34) ctx.fillStyle = 'rgba(148, 106, 67, 0.28)';
        else if (r < 0.66) ctx.fillStyle = 'rgba(98, 96, 62, 0.25)';
        else if (r < 0.88) ctx.fillStyle = 'rgba(66, 53, 40, 0.22)';
        else ctx.fillStyle = 'rgba(166, 146, 98, 0.22)';
        ctx.fillRect(x, y, 2 + (i % 5), 2 + (i % 4));
      }
      // Dry highland grass tufts & basalt pebbles
      for (let i = 0; i < 1300; i++) {
        const x = Math.floor(hash2d(i, 11) * 512);
        const y = Math.floor(hash2d(i, 12) * 512);
        ctx.fillStyle = i % 3 === 0 ? 'rgba(92, 116, 58, 0.28)' : 'rgba(162, 142, 86, 0.22)';
        ctx.fillRect(x, y, 3, 2);
      }
      return configureTexture(c, true, 30, 30);
    });

    const bumpMap = cachedTexture('laterite_soil_bump_v2', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 3600; i++) {
        const x = Math.floor(hash2d(i, 21) * 256);
        const y = Math.floor(hash2d(i, 22) * 256);
        const shade = Math.floor(85 + hash2d(i, 23) * 90);
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        ctx.fillRect(x, y, 2, 2);
      }
      return configureTexture(c, false, 30, 30);
    });

    const roughnessMap = cachedTexture('laterite_soil_rough_v2', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#E6E6E6';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2000; i++) {
        const x = Math.floor(hash2d(i, 25) * 256);
        const y = Math.floor(hash2d(i, 26) * 256);
        const shade = Math.floor(205 + hash2d(i, 27) * 45);
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        ctx.fillRect(x, y, 3, 3);
      }
      return configureTexture(c, false, 30, 30);
    });

    return new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.22,
      roughnessMap,
      roughness: 0.94,
      metalness: 0.02,
    });
  });
}

export function getAsphaltMaterial(repeatX = 18, repeatY = 2): THREE.MeshStandardMaterial {
  return cachedMaterial(`asphalt_v2_${repeatX}_${repeatY}`, () => {
    const baseAlbedo = cachedCanvas('asphalt_base_albedo_v2', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#2A2F38';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4800; i++) {
        const x = Math.floor(hash2d(i, 5) * 256);
        const y = Math.floor(hash2d(i, 6) * 256);
        const v = Math.floor(30 + hash2d(i, 7) * 36);
        ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.fillStyle = 'rgba(20, 24, 30, 0.22)';
      ctx.fillRect(0, 62, 256, 36);
      ctx.fillRect(0, 158, 256, 36);
      ctx.fillStyle = 'rgba(136, 110, 80, 0.16)';
      ctx.fillRect(0, 0, 256, 18);
      ctx.fillRect(0, 238, 256, 18);
      return c;
    });
    const baseBump = cachedCanvas('asphalt_base_bump_v2', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 3800; i++) {
        const x = Math.floor(hash2d(i, 31) * 256);
        const y = Math.floor(hash2d(i, 32) * 256);
        const v = Math.floor(92 + hash2d(i, 33) * 76);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2, 2);
      }
      return c;
    });
    const map = cachedTexture(`asphalt_albedo_v2_${repeatX}_${repeatY}`, () =>
      configureTexture(baseAlbedo, true, repeatX, repeatY)
    );
    const bumpMap = cachedTexture(`asphalt_bump_v2_${repeatX}_${repeatY}`, () =>
      configureTexture(baseBump, false, repeatX, repeatY)
    );
    return new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.06,
      roughness: 0.86,
      metalness: 0.04,
    });
  });
}

// Ethiopian Urban Basalt Cobblestone (Kobelstone) street texture
export function getCobblestoneRoadMaterial(repeatX = 16, repeatY = 2): THREE.MeshStandardMaterial {
  return cachedMaterial(`cobble_${repeatX}_${repeatY}`, () => {
    const baseAlbedo = cachedCanvas('cobble_base_albedo_v2', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#524E4A';
      ctx.fillRect(0, 0, 256, 256);
      const rows = 16;
      const cols = 12;
      const h = 256 / rows;
      const w = 256 / cols;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (w * 0.5);
        for (let col = -1; col <= cols; col++) {
          const v = Math.floor(88 + hash2d(col + r * 13, r) * 32);
          ctx.fillStyle = `rgb(${v + 4},${v + 2},${v - 2})`;
          ctx.fillRect(col * w + offset + 1.5, r * h + 1.5, w - 3, h - 3);
        }
      }
      return c;
    });
    const baseBump = cachedCanvas('cobble_base_bump_v2', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#404040';
      ctx.fillRect(0, 0, 256, 256);
      const rows = 16;
      const cols = 12;
      const h = 256 / rows;
      const w = 256 / cols;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (w * 0.5);
        for (let col = -1; col <= cols; col++) {
          const v = Math.floor(155 + hash2d(col * 7, r * 11) * 55);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(col * w + offset + 2, r * h + 2, w - 4, h - 4);
        }
      }
      return c;
    });
    const map = cachedTexture(`cobble_albedo_${repeatX}_${repeatY}`, () =>
      configureTexture(baseAlbedo, true, repeatX, repeatY)
    );
    const bumpMap = cachedTexture(`cobble_bump_${repeatX}_${repeatY}`, () =>
      configureTexture(baseBump, false, repeatX, repeatY)
    );
    return new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.1,
      roughness: 0.89,
      metalness: 0.04,
    });
  });
}

export function getUnpavedLateriteMaterial(): THREE.MeshStandardMaterial {
  return cachedMaterial('unpaved_laterite_v2', () => {
    const map = cachedTexture('unpaved_laterite_map_v2', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#9D6C46';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 3400; i++) {
        const x = Math.floor(hash2d(i, 41) * 256);
        const y = Math.floor(hash2d(i, 42) * 256);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(176,120,76,0.3)' : 'rgba(105,68,42,0.28)';
        ctx.fillRect(x, y, 3, 2);
      }
      return configureTexture(c, true, 12, 2);
    });
    return new THREE.MeshStandardMaterial({
      map,
      roughness: 0.95,
      metalness: 0.01,
    });
  });
}

export function getConcreteSidewalkMaterial(): THREE.MeshStandardMaterial {
  return cachedMaterial('concrete_sidewalk_v2', () => {
    const map = cachedTexture('concrete_sidewalk_map_v2', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#A3AAB4';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(71,85,105,0.45)';
      ctx.lineWidth = 2;
      for (let x = 0; x <= 256; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 256);
        ctx.stroke();
      }
      for (let i = 0; i < 2200; i++) {
        const x = Math.floor(hash2d(i, 51) * 256);
        const y = Math.floor(hash2d(i, 52) * 256);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
        ctx.fillRect(x, y, 2, 2);
      }
      return configureTexture(c, true, 16, 2);
    });
    return new THREE.MeshStandardMaterial({
      map,
      roughness: 0.88,
      metalness: 0.03,
    });
  });
}

export function getGravelPadMaterial(): THREE.MeshStandardMaterial {
  return cachedMaterial('gravel_pad_v2', () => {
    const map = cachedTexture('gravel_pad_map_v2', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#6B7280';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4800; i++) {
        const x = Math.floor(hash2d(i, 61) * 256);
        const y = Math.floor(hash2d(i, 62) * 256);
        const s = Math.floor(78 + hash2d(i, 63) * 88);
        ctx.fillStyle = `rgb(${s},${s},${s + 4})`;
        ctx.fillRect(x, y, 2, 2);
      }
      return configureTexture(c, true, 6, 6);
    });
    const bumpMap = cachedTexture('gravel_pad_bump_v2', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4800; i++) {
        const x = Math.floor(hash2d(i, 64) * 256);
        const y = Math.floor(hash2d(i, 65) * 256);
        const s = Math.floor(60 + hash2d(i, 66) * 145);
        ctx.fillStyle = `rgb(${s},${s},${s})`;
        ctx.fillRect(x, y, 2, 2);
      }
      return configureTexture(c, false, 6, 6);
    });
    return new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.11,
      roughness: 0.94,
      metalness: 0.05,
    });
  });
}

export function getStuccoMaterial(tintHex: string): THREE.MeshStandardMaterial {
  return cachedMaterial(`stucco_v2_${tintHex}`, () => {
    const bumpMap = cachedTexture('stucco_bump_v2', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4200; i++) {
        const x = Math.floor(hash2d(i, 71) * 256);
        const y = Math.floor(hash2d(i, 72) * 256);
        const s = Math.floor(96 + hash2d(i, 73) * 62);
        ctx.fillStyle = `rgb(${s},${s},${s})`;
        ctx.fillRect(x, y, 2, 2);
      }
      return configureTexture(c, false, 3, 2);
    });
    const map = cachedTexture(`stucco_albedo_v2_${tintHex}`, () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = tintHex;
      ctx.fillRect(0, 0, 256, 256);
      // Subtle plaster trowel marks & lower plinth weathering
      const grad = ctx.createLinearGradient(0, 206, 0, 256);
      grad.addColorStop(0, 'rgba(92,70,50,0)');
      grad.addColorStop(1, 'rgba(92,70,50,0.24)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 206, 256, 50);
      for (let i = 0; i < 1800; i++) {
        const x = Math.floor(hash2d(i, 75) * 256);
        const y = Math.floor(hash2d(i, 76) * 256);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.045)';
        ctx.fillRect(x, y, 3, 2);
      }
      return configureTexture(c, true, 2, 1);
    });
    return new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.055,
      roughness: 0.86,
      metalness: 0.02,
    });
  });
}

export function getCorrugatedIronMaterial(tintHex: string, metalness = 0.48): THREE.MeshStandardMaterial {
  return cachedMaterial(`corrugated_v2_${tintHex}_${metalness}`, () => {
    const bumpMap = cachedTexture('corrugated_bump_v2', () => {
      const [c, ctx] = makeCanvas(256, 256);
      for (let x = 0; x < 256; x++) {
        const wave = Math.floor(128 + 115 * Math.sin((x / 256) * Math.PI * 32));
        ctx.fillStyle = `rgb(${wave},${wave},${wave})`;
        ctx.fillRect(x, 0, 1, 256);
      }
      return configureTexture(c, false, 3, 2);
    });
    const map = cachedTexture(`corrugated_albedo_v2_${tintHex}`, () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = tintHex;
      ctx.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x++) {
        const shade = Math.sin((x / 256) * Math.PI * 32);
        ctx.fillStyle = shade > 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.13)';
        ctx.fillRect(x, 0, 1, 256);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(0, 126, 256, 2);
      return configureTexture(c, true, 3, 2);
    });
    return new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.09,
      roughness: 0.46,
      metalness,
    });
  });
}

export function getSolarPanelMaterial(pvActive: boolean): THREE.MeshStandardMaterial {
  const key = pvActive ? 'solar_cells_active_v5' : 'solar_cells_dark_v5';
  return cachedMaterial(key, () => {
    const map = cachedTexture('solar_cells_albedo_v5', () => {
      const [c, ctx] = makeCanvas(512, 256);
      // Clean silver-grey cell grid lines
      ctx.fillStyle = '#B8C7D9';
      ctx.fillRect(0, 0, 512, 256);
      const cols = 10;
      const rows = 5;
      const cw = 512 / cols;
      const ch = 256 / rows;
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          const x = col * cw;
          const y = r * ch;
          // Deep monocrystalline cobalt-navy silicon wafers that hold rich blue under midday sun
          ctx.fillStyle = (r + col) % 2 === 0 ? '#0B368F' : '#082970';
          ctx.fillRect(x + 1.6, y + 1.6, cw - 3.2, ch - 3.2);

          // Monocrystalline diamond corner cutouts
          ctx.fillStyle = '#CBD5E1';
          ctx.fillRect(x + 1.5, y + 1.5, 3, 3);
          ctx.fillRect(x + cw - 4.5, y + 1.5, 3, 3);
          ctx.fillRect(x + 1.5, y + ch - 4.5, 3, 3);
          ctx.fillRect(x + cw - 4.5, y + ch - 4.5, 3, 3);

          // Crisp thin silver busbars
          ctx.fillStyle = 'rgba(226, 232, 240, 0.62)';
          ctx.fillRect(x + cw * 0.33, y + 2, 1.2, ch - 4);
          ctx.fillRect(x + cw * 0.67, y + 2, 1.2, ch - 4);
        }
      }
      // Subtle anodized perimeter edge
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, 509, 253);
      return configureTexture(c, true, 1, 1);
    });
    return new THREE.MeshPhysicalMaterial({
      map,
      color: pvActive ? '#FFFFFF' : '#94A3B8',
      roughness: 0.44,
      metalness: 0.04,
      specularIntensity: 0.16,
      envMapIntensity: 0.2,
      emissive: pvActive ? '#0E3B96' : '#051536',
      emissiveIntensity: pvActive ? 0.14 : 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  });
}

export function getBessContainerMaterial(): THREE.MeshStandardMaterial {
  return cachedMaterial('bess_container_steel_v2', () => {
    const bumpMap = cachedTexture('bess_corrugation_bump_v2', () => {
      const [c, ctx] = makeCanvas(256, 256);
      for (let x = 0; x < 256; x++) {
        const v = (x % 16) < 8 ? 175 : 88;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, 0, 1, 256);
      }
      return configureTexture(c, false, 4, 1);
    });
    const map = cachedTexture('bess_container_albedo_v2', () => {
      const [c, ctx] = makeCanvas(512, 256);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(0, 0, 512, 256);
      for (let x = 0; x < 512; x += 16) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
        ctx.fillRect(x, 0, 6, 256);
      }
      ctx.fillStyle = '#0F766E';
      ctx.fillRect(0, 210, 512, 18);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(18, 26, 72, 20);
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 11px ui-monospace, monospace';
      ctx.fillText('HV BESS', 24, 40);
      ctx.fillStyle = '#1E293B';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText('LiFePO4 ENERGY STORAGE · 720 kWh', 110, 42);
      return configureTexture(c, true, 1, 1);
    });
    return new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.08,
      roughness: 0.44,
      metalness: 0.44,
    });
  });
}

export function getTransformerTankMaterial(): THREE.MeshStandardMaterial {
  return cachedMaterial('transformer_tank_ansi61_v2', () => {
    const map = cachedTexture('tx_tank_albedo', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#6E7B85';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(30,41,59,0.28)';
      ctx.lineWidth = 3;
      ctx.strokeRect(8, 8, 240, 240);
      for (let i = 0; i < 1200; i++) {
        const x = Math.floor(hash2d(i, 91) * 256);
        const y = Math.floor(hash2d(i, 92) * 256);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(x, y, 2, 2);
      }
      return configureTexture(c, true, 1, 1);
    });
    return new THREE.MeshStandardMaterial({
      map,
      roughness: 0.4,
      metalness: 0.56,
    });
  });
}

export function getWindTowerMaterial(): THREE.MeshStandardMaterial {
  return cachedMaterial('wind_tower_steel', () => {
    const map = cachedTexture('wind_tower_albedo', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#EAEFF5';
      ctx.fillRect(0, 0, 256, 256);
      // Flange weld rings
      ctx.fillStyle = 'rgba(100,116,139,0.26)';
      ctx.fillRect(0, 82, 256, 4);
      ctx.fillRect(0, 170, 256, 4);
      return configureTexture(c, true, 1, 2);
    });
    return new THREE.MeshStandardMaterial({
      map,
      roughness: 0.34,
      metalness: 0.32,
    });
  });
}

export function getPorcelainInsulatorMaterial(): THREE.MeshStandardMaterial {
  return cachedMaterial('porcelain_brown_v2', () => {
    return new THREE.MeshStandardMaterial({
      color: '#5C3326',
      roughness: 0.16,
      metalness: 0.08,
    });
  });
}

export function getGalvanizedSteelMaterial(): THREE.MeshStandardMaterial {
  return cachedMaterial('galvanized_steel_v2', () => {
    return new THREE.MeshStandardMaterial({
      color: '#9BA5B0',
      roughness: 0.35,
      metalness: 0.74,
    });
  });
}

export function getSpunConcretePoleMaterial(): THREE.MeshStandardMaterial {
  return cachedMaterial('spun_concrete_pole_v2', () => {
    return new THREE.MeshStandardMaterial({
      color: '#A1A1AA',
      roughness: 0.88,
      metalness: 0.04,
    });
  });
}

export function getWoodPoleMaterial(): THREE.MeshStandardMaterial {
  return cachedMaterial('wood_pole_eucalyptus_v2', () => {
    return new THREE.MeshStandardMaterial({
      color: '#5C4634',
      roughness: 0.9,
      metalness: 0.02,
    });
  });
}

export function getCopperMaterial(): THREE.MeshStandardMaterial {
  return cachedMaterial('copper_bus_earth_v2', () => {
    return new THREE.MeshStandardMaterial({
      color: '#B4693E',
      roughness: 0.26,
      metalness: 0.88,
    });
  });
}

export function getTransformerNameplateTexture(ratedKva: number, hvKv: number, lvKv: number): THREE.CanvasTexture {
  return cachedTexture(`tx_nameplate_${ratedKva}_${hvKv}_${lvKv}`, () => {
    const [c, ctx] = makeCanvas(256, 128);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 20px ui-monospace, monospace';
    ctx.fillText(`${ratedKva} kVA · ONAN`, 18, 36);
    ctx.fillStyle = '#38BDF8';
    ctx.font = '16px ui-monospace, monospace';
    ctx.fillText(`HV ${hvKv} kV / LV ${lvKv} kV`, 18, 66);
    ctx.fillStyle = '#FBBF24';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('50 Hz · Dyn11 · Assumed Spec', 18, 96);
    return configureTexture(c, true, 1, 1);
  });
}

export function getSafetySignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  return cachedTexture(`sign_${title}_${subtitle}`, () => {
    const [c, ctx] = makeCanvas(256, 128);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 244, 116);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 128, 54);
    ctx.font = 'bold 16px ui-monospace, monospace';
    ctx.fillText(subtitle, 128, 90);
    return configureTexture(c, true, 1, 1);
  });
}

export function drawScadaWallCanvas(
  canvas: HTMLCanvasElement,
  data: {
    demandKw: number;
    pvKw: number;
    windKw: number;
    socPct: number;
    gridKw: number;
    gridOnline: boolean;
    status: string;
    timeLabel: string;
  }
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#07111E';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#0EA5E9';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 20px ui-monospace, monospace';
  ctx.fillText(`AI-EMS SCADA · ${data.timeLabel}`, 18, 34);

  ctx.fillStyle = data.status === 'Nominal' ? '#10B981' : data.status === 'Islanded' ? '#F59E0B' : '#EF4444';
  ctx.font = 'bold 18px ui-monospace, monospace';
  ctx.fillText(data.status.toUpperCase(), 350, 34);

  // Live metrics tiles
  const tiles = [
    { label: 'DEMAND', val: `${data.demandKw.toFixed(0)} kW`, color: '#F8FAFC' },
    { label: 'SOLAR PV', val: `${data.pvKw.toFixed(0)} kW`, color: '#FBBF24' },
    { label: 'WIND GEN', val: `${data.windKw.toFixed(0)} kW`, color: '#34D399' },
    { label: 'BESS SoC', val: `${data.socPct.toFixed(0)}%`, color: '#22D3EE' },
  ];
  tiles.forEach((t, i) => {
    const x = 18 + i * 120;
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(x, 54, 110, 74);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 54, 110, 74);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(t.label, x + 10, 76);
    ctx.fillStyle = t.color;
    ctx.font = 'bold 20px ui-monospace, monospace';
    ctx.fillText(t.val, x + 10, 110);
  });

  // Mini single-line bus schematic bar
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(28, 178);
  ctx.lineTo(484, 178);
  ctx.stroke();

  ctx.fillStyle = data.gridOnline ? '#60A5FA' : '#EF4444';
  ctx.font = 'bold 15px ui-monospace, monospace';
  ctx.fillText(
    data.gridOnline ? `EEU GRID IMPORT: ${data.gridKw.toFixed(1)} kW` : 'GRID DISCONNECTED · ISLANDED CONTROL',
    18,
    220
  );
}

export function getPaverBlockMaterial(repeatX = 4, repeatY = 3): THREE.MeshStandardMaterial {
  return cachedMaterial(`paver_block_${repeatX}_${repeatY}`, () => {
    const baseCanvas = cachedCanvas('paver_base_albedo_v1', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#78716C';
      ctx.fillRect(0, 0, 256, 256);
      const rows = 16;
      const cols = 12;
      const h = 256 / rows;
      const w = 256 / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (w * 0.5);
        for (let col = -1; col <= cols; col++) {
          const shade = Math.floor(116 + hash2d(col * 5 + r, r * 11) * 34);
          const warm = r % 3 === 0 ? 12 : 0;
          ctx.fillStyle = `rgb(${shade + warm},${shade + 2},${shade - 6})`;
          ctx.fillRect(col * w + off + 1.5, r * h + 1.5, w - 3, h - 3);
        }
      }
      return c;
    });
    const map = cachedTexture(`paver_block_map_${repeatX}_${repeatY}`, () =>
      configureTexture(baseCanvas, true, repeatX, repeatY)
    );
    return new THREE.MeshStandardMaterial({
      map,
      roughness: 0.9,
      metalness: 0.03,
    });
  });
}

export function getCompoundLawnMaterial(): THREE.MeshStandardMaterial {
  return cachedMaterial('compound_lawn_v1', () => {
    const map = cachedTexture('compound_lawn_map_v1', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#4F6E39';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 3200; i++) {
        const x = Math.floor(hash2d(i, 81) * 256);
        const y = Math.floor(hash2d(i, 82) * 256);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(101,140,62,0.32)' : 'rgba(58,84,42,0.32)';
        ctx.fillRect(x, y, 2, 3);
      }
      return configureTexture(c, true, 3, 3);
    });
    return new THREE.MeshStandardMaterial({
      map,
      roughness: 0.92,
      metalness: 0.01,
    });
  });
}

export function getConcreteTrimMaterial(): THREE.MeshStandardMaterial {
  return cachedMaterial('concrete_trim_v1', () => {
    return new THREE.MeshStandardMaterial({
      color: '#B6BECA',
      roughness: 0.82,
      metalness: 0.04,
    });
  });
}

export function getShopSignTexture(text: string, bgHex = '#1E293B', fgHex = '#F8FAFC'): THREE.CanvasTexture {
  return cachedTexture(`shop_sign_${text}_${bgHex}_${fgHex}`, () => {
    const [c, ctx] = makeCanvas(512, 96);
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 88);
    ctx.fillStyle = fgHex;
    ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.slice(0, 34), 256, 48);
    return configureTexture(c, true, 1, 1);
  });
}

