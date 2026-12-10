export type GraphicsQualityPreset = 'performance' | 'balanced' | 'high';

export interface GraphicsQualityConfig {
  id: GraphicsQualityPreset;
  label: string;
  shortLabel: string;
  description: string;
  dprCap: number;
  antialias: boolean;
  shadowsEnabled: boolean;
  shadowMapSize: 512 | 1024 | 2048;
  shadowFrustumHalf: number;
  terrainSegments: number;
  lodDetailDistance: number;
  lodOuterDistance: number;
  flowParticlesPerTrack: number;
  maxRainCount: number;
  starCount: number;
  cloudCount: number;
  anisotropy: number;
  enableDynamicWindSway: boolean;
  maxActiveFps: number;
}

export const GRAPHICS_QUALITY_PRESETS: Record<GraphicsQualityPreset, GraphicsQualityConfig> = {
  performance: {
    id: 'performance',
    label: 'Performance',
    shortLabel: 'Perf',
    description: 'Lower pixel ratio, compact shadows, simplified distant detail, and lighter weather particles for smooth laptops & mobile.',
    dprCap: 1,
    antialias: false,
    shadowsEnabled: true,
    shadowMapSize: 512,
    shadowFrustumHalf: 105,
    terrainSegments: 48,
    lodDetailDistance: 95,
    lodOuterDistance: 270,
    flowParticlesPerTrack: 2,
    maxRainCount: 100,
    starCount: 120,
    cloudCount: 14,
    anisotropy: 1,
    enableDynamicWindSway: false,
    maxActiveFps: 30,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    shortLabel: 'Balanced',
    description: 'Recommended default with crisp geometry, 1024px soft shadows, smart LOD culling, and adaptive demand rendering.',
    dprCap: 1.5,
    antialias: true,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    shadowFrustumHalf: 125,
    terrainSegments: 64,
    lodDetailDistance: 150,
    lodOuterDistance: 420,
    flowParticlesPerTrack: 3,
    maxRainCount: 200,
    starCount: 300,
    cloudCount: 22,
    anisotropy: 2,
    enableDynamicWindSway: true,
    maxActiveFps: 60,
  },
  high: {
    id: 'high',
    label: 'High Quality',
    shortLabel: 'High',
    description: 'Full HiDPI rendering, 2048px shadows, maximum terrain mesh detail, and full particle & outer-district visibility.',
    dprCap: 2,
    antialias: true,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    shadowFrustumHalf: 150,
    terrainSegments: 96,
    lodDetailDistance: 260,
    lodOuterDistance: 1000,
    flowParticlesPerTrack: 5,
    maxRainCount: 380,
    starCount: 620,
    cloudCount: 34,
    anisotropy: 4,
    enableDynamicWindSway: true,
    maxActiveFps: 60,
  },
};

export const GRAPHICS_QUALITY_STORAGE_KEY = 'resilientgrid_graphics_quality_v1';

export interface HardwareProfileInput {
  isSoftwareRenderer?: boolean;
  isMobileViewport?: boolean;
  hardwareConcurrency?: number;
  deviceMemory?: number;
  prefersReducedMotion?: boolean;
}

export function recommendGraphicsQuality(profile: HardwareProfileInput): GraphicsQualityPreset {
  if (
    profile.isSoftwareRenderer ||
    profile.prefersReducedMotion ||
    profile.isMobileViewport ||
    (typeof profile.hardwareConcurrency === 'number' && profile.hardwareConcurrency > 0 && profile.hardwareConcurrency <= 4) ||
    (typeof profile.deviceMemory === 'number' && profile.deviceMemory > 0 && profile.deviceMemory <= 4)
  ) {
    return 'performance';
  }
  return 'balanced';
}

export function detectDefaultGraphicsQuality(isSoftwareRenderer = false): GraphicsQualityPreset {
  if (typeof window === 'undefined') {
    return isSoftwareRenderer ? 'performance' : 'balanced';
  }
  const nav = window.navigator as Navigator & { deviceMemory?: number };
  const isMobileViewport =
    window.innerWidth < 768 ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent || '');
  const prefersReducedMotion =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;

  return recommendGraphicsQuality({
    isSoftwareRenderer,
    isMobileViewport,
    hardwareConcurrency: nav.hardwareConcurrency,
    deviceMemory: nav.deviceMemory,
    prefersReducedMotion,
  });
}

export function loadSavedGraphicsQuality(): GraphicsQualityPreset | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GRAPHICS_QUALITY_STORAGE_KEY);
    if (raw === 'performance' || raw === 'balanced' || raw === 'high') {
      return raw;
    }
  } catch {
    // Ignore storage access errors in private browsing or embedded frames
  }
  return null;
}

export function saveGraphicsQuality(preset: GraphicsQualityPreset): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GRAPHICS_QUALITY_STORAGE_KEY, preset);
  } catch {
    // Ignore storage access errors
  }
}
