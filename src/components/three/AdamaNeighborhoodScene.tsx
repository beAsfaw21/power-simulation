import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { Line, OrbitControls } from '@react-three/drei';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  Compass,
  Layers,
  RotateCcw,
  SlidersHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DEFAULT_SIMULATION_PARAMS } from '../../data/adamaDefaults';
import { computeSolarGeometry, computeWeatherForTime } from '../../engine/astronomyAndWeather';
import { getConnectedAssetIds } from '../../engine/networkTopology';
import {
  DistributionTraceResult,
  buildDistributionNetwork,
  isDistributionSelectionId,
  traceDistributionSelection,
} from '../../engine/distributionNetwork';
import {
  HourlySimulationStep,
  ImportedGeoFeature,
  InstantWeatherState,
  MicrogridAsset,
  SimulationParams,
  SolarGeometry,
} from '../../types/microgrid';
import {
  GRAPHICS_QUALITY_PRESETS,
  GraphicsQualityConfig,
  GraphicsQualityPreset,
  detectDefaultGraphicsQuality,
  loadSavedGraphicsQuality,
  saveGraphicsQuality,
} from '../../utils/graphicsQuality';
import {
  GuidedAnchorCallout,
  ProjectedSubjectBounds,
  getCameraTransitionLambda,
} from '../../utils/playbackTiming';
import { setMaterialAnisotropyCap } from './proceduralMaterials';
import { AdamaEnvironment } from './AdamaEnvironment';
import { Asset3DModel, LAYER_CLASS_COLORS } from './AdamaStructures';
import { OverheadDistributionNetwork } from './ElectricalEquipment';
import {
  ConventionalCityGridModel,
  EthiopianUrbanDistricts,
  PointOfCommonCouplingModel,
} from './EthiopianUrbanDistricts';
import { PCC_INTERTIE_SPEC, URBAN_BUILDINGS } from '../../engine/urbanCityLayout';
import {
  CommunicationNetworkOverlay,
  EnergyFlowParticles,
  FLOW_COLORS,
} from './EnergyFlowParticles';
import { WeatherEffects3D } from './WeatherEffects3D';

class WebGLErrorBoundary extends Component<
  { children: React.ReactNode },
  { error: string | null }
> {
  state: { error: string | null } = { error: null };
  static getDerivedStateFromError(err: Error) {
    return { error: err?.message || 'WebGL initialization failed' };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#090D16] text-slate-300 p-6 text-center">
          <p className="text-sm font-semibold text-amber-300 mb-1">3D WebGL Viewport Unavailable</p>
          <p className="text-xs text-slate-400 max-w-md mb-3">{this.state.error}</p>
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="px-4 py-2 text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white rounded"
          >
            Retry 3D Initialization
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export type CameraModeId =
  | 'aerial'
  | 'city_overview'
  | 'overview'
  | 'topdown'
  | 'street'
  | 'apartments'
  | 'real_estate'
  | 'stadium'
  | 'university'
  | 'uni_ground'
  | 'solar_closeup'
  | 'pcc'
  | 'transmission'
  | 'substation'
  | 'pole_tx'
  | 'electrical'
  | 'renewables'
  | 'ai_control'
  | 'underground';

const CAMERA_MODES: Record<
  CameraModeId,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  aerial: { pos: [-108, 60, 186], target: [-4, 8, -16], label: 'Wide Aerial' },
  city_overview: { pos: [215, 165, 290], target: [20, 4, -20], label: 'City Map' },
  overview: { pos: [165, 134, 210], target: [-6, 2, -4], label: 'High Overview' },
  topdown: { pos: [-8, 365, 14], target: [-8, 0, -4], label: 'Top-Down Plan' },
  street: { pos: [-2.4, 2.0, 34], target: [-2.4, 3.2, -16], label: 'Street Walk' },
  apartments: { pos: [10, 44, -76], target: [10, 9, -138], label: 'Apartments' },
  real_estate: { pos: [54, 36, 82], target: [62, 4, 132], label: 'Real Estate' },
  stadium: { pos: [172, 48, -12], target: [260, 6, -56], label: 'Stadium' },
  university: { pos: [192, 74, -102], target: [226, 6, -200], label: 'University' },
  uni_ground: { pos: [246, 9.5, -148], target: [248, 8, -206], label: 'Uni Campus' },
  solar_closeup: { pos: [14, 31, -118], target: [26, 22, -138], label: 'Solar Close-Up' },
  pcc: { pos: [-74, 15, 58], target: [-87.5, 4.5, 44], label: 'PCC Intertie' },
  transmission: { pos: [-62, 34, 48], target: [-112, 14, -36], label: 'TX Corridor' },
  substation: { pos: [-78, 22, 74], target: [-112, 4.5, 44], label: 'Substation' },
  pole_tx: { pos: [2.5, 7.6, 21.5], target: [10, 5.2, 10], label: 'Pole Tx T2' },
  electrical: { pos: [-45, 76, 112], target: [-8, 2, 0], label: 'Distribution' },
  renewables: { pos: [-88, 48, 128], target: [8, 8, -4], label: 'Renewables' },
  ai_control: { pos: [-22, 6.2, -3.5], target: [-22, 3.6, -22], label: 'AI Control' },
  underground: { pos: [-58, 58, 92], target: [-18, -1, 10], label: 'Underground' },
};

const CAMERA_VIEW_GROUPS: { title: string; modes: CameraModeId[] }[] = [
  {
    title: 'Overview & Streets',
    modes: ['aerial', 'city_overview', 'overview', 'topdown', 'street'],
  },
  {
    title: 'Districts & Campus',
    modes: ['apartments', 'real_estate', 'stadium', 'university', 'uni_ground'],
  },
  {
    title: 'Power, Microgrid & Grid',
    modes: [
      'solar_closeup',
      'pcc',
      'transmission',
      'substation',
      'pole_tx',
      'electrical',
      'renewables',
      'ai_control',
      'underground',
    ],
  },
];

const detectSoftwareWebGL = (): boolean => {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
};

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

const _sunColor = new THREE.Color();
const _twilightColor = new THREE.Color('#FB923C');
const _noonColor = new THREE.Color('#FFF7ED');
const _moonColor = new THREE.Color('#94A3B8');
const _fogDay = new THREE.Color('#C9D6DF');
const _fogTwilight = new THREE.Color('#B77C5B');
const _fogNight = new THREE.Color('#070B16');
const _fogRain = new THREE.Color('#64748B');
const _fogDust = new THREE.Color('#B9986E');
const _fogMist = new THREE.Color('#9CAAB8');
const _fogFinal = new THREE.Color();

const _projVec = new THREE.Vector3();

const SceneEnvironmentAndRig: React.FC<{
  step: HourlySimulationStep;
  solar: SolarGeometry;
  weather: InstantWeatherState;
  cloudCoverPct: number;
  isSoftwareGl: boolean;
  qualityConfig: GraphicsQualityConfig;
  cameraMode: CameraModeId;
  modeVersion: number;
  isPlaying: boolean;
  speedMult: number;
  darkBackdrop: boolean;
  lightningFlash: number;
  customFocusPose: {
    pos: [number, number, number];
    target: [number, number, number];
    nonce: number;
    smoothLambda?: number;
  } | null;
  guidedActive: boolean;
  onGuidedCameraArrived?: (nonce: number) => void;
  cameraActionsRef: React.MutableRefObject<{ zoomIn: () => void; zoomOut: () => void } | null>;
}> = ({
  step,
  solar,
  weather,
  cloudCoverPct,
  isSoftwareGl,
  qualityConfig,
  cameraMode,
  modeVersion,
  isPlaying,
  speedMult,
  darkBackdrop,
  lightningFlash,
  customFocusPose,
  guidedActive,
  onGuidedCameraArrived,
  cameraActionsRef,
}) => {
  const { gl, scene, camera, invalidate } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const transitioningRef = useRef(false);
  const transitionLambdaRef = useRef(8);
  const desiredPosRef = useRef(new THREE.Vector3(...CAMERA_MODES.aerial.pos));
  const desiredTargetRef = useRef(new THREE.Vector3(...CAMERA_MODES.aerial.target));
  const activeFocusNonceRef = useRef<number | null>(null);
  const arrivalNotifiedRef = useRef(false);
  const focusElapsedRef = useRef(0);
  const keysPressedRef = useRef<Set<string>>(new Set());
  const savedBeforeGuidedRef = useRef<{
    pos: [number, number, number];
    target: [number, number, number];
  } | null>(null);
  const wasGuidedRef = useRef(false);
  const [isPageHidden, setIsPageHidden] = useState(
    () => typeof document !== 'undefined' && document.visibilityState === 'hidden'
  );

  // RoomEnvironment PMREM IBL
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.72;
    pmrem.dispose();
    return () => {
      envTex.dispose();
    };
  }, [gl, scene]);

  // Procedural Sky Dome for Ethiopian Rift-Valley sky across sunrise, noon, sunset & twilight
  const skyObj = useMemo(() => {
    const s = new Sky();
    s.scale.setScalar(4500);
    const u = s.material.uniforms;
    u['turbidity'].value = 4.2;
    u['rayleigh'].value = 1.45;
    u['mieCoefficient'].value = 0.005;
    u['mieDirectionalG'].value = 0.82;
    return s;
  }, []);

  useEffect(() => {
    return () => {
      skyObj.geometry.dispose();
      skyObj.material.dispose();
    };
  }, [skyObj]);

  const sunPos = solar.sunVector;
  const effectiveCloud = Math.max(cloudCoverPct, weather.cloudCoverPct);
  const isStorm = weather.condition === 'thunderstorm' || weather.condition === 'heavy_rain';
  const showSkyDome = !darkBackdrop && solar.elevationDeg > -4.5 && !isStorm;

  useEffect(() => {
    const u = skyObj.material.uniforms;
    // Keep sun direction slightly above numerical horizon in Sky shader while elevation ramps -4.5..+85
    u['sunPosition'].value.set(sunPos[0], Math.max(-12, sunPos[1]), sunPos[2]);
    u['turbidity'].value = 3.2 + (effectiveCloud / 100) * 7.5 + (weather.dustAod ?? 0.08) * 14;
    u['rayleigh'].value = 1.15 + solar.twilightFactor * 1.9;
    u['mieCoefficient'].value = weather.condition === 'fog' || weather.condition === 'dusty' ? 0.025 : 0.005;
    // Attenuate environment IBL smoothly from day to night
    scene.environmentIntensity = 0.24 + solar.daylightFactor * 0.56 + lightningFlash * 0.25;
  }, [skyObj, sunPos, effectiveCloud, weather.dustAod, weather.condition, solar.twilightFactor, solar.daylightFactor, scene, lightningFlash]);

  // WASD / Arrow movement in Street Walk mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        keysPressedRef.current.add(k);
        invalidate();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [invalidate]);

  // Track tab visibility so WebGL demand-rendering idles completely when hidden
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibilityChange = () => {
      const hidden = document.visibilityState === 'hidden';
      setIsPageHidden(hidden);
      if (!hidden) {
        invalidate();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [invalidate]);

  // Expose smooth camera zoom controls to UI toolbar
  useEffect(() => {
    const zoomBy = (factor: number) => {
      const controls = controlsRef.current;
      if (!controls) return;
      transitioningRef.current = false;
      const offset = camera.position.clone().sub(controls.target);
      const currentDist = offset.length();
      const minD = controls.minDistance || 1;
      const maxD = controls.maxDistance || 560;
      const nextDist = Math.max(minD, Math.min(maxD, currentDist * factor));
      if (currentDist > 0.001) {
        offset.multiplyScalar(nextDist / currentDist);
        camera.position.copy(controls.target).add(offset);
        controls.update();
        invalidate();
      }
    };
    cameraActionsRef.current = {
      zoomIn: () => zoomBy(0.76),
      zoomOut: () => zoomBy(1.3),
    };
    return () => {
      cameraActionsRef.current = null;
    };
  }, [camera, cameraActionsRef, invalidate]);

  // Separate static state invalidation from the active animation loop so clock ticks never tear down the loop
  useEffect(() => {
    if (!isPageHidden) {
      invalidate();
    }
  }, [
    isPageHidden,
    step,
    solar.elevationDeg,
    weather.cloudCoverPct,
    weather.rainfallMmPerHr,
    lightningFlash,
    darkBackdrop,
    invalidate,
  ]);

  const hasActiveWeatherAnim = weather.rainfallMmPerHr > 0.25 || lightningFlash > 0.01;

  // Stable rAF-throttled demand invalidation loop for active playback / rain without timer resets
  useEffect(() => {
    if (isPageHidden) return;
    invalidate();
    if (!isPlaying && !hasActiveWeatherAnim) return;

    const activeFps = Math.min(qualityConfig.maxActiveFps, isSoftwareGl ? 12 : 60);
    const minFrameMs = 1000 / Math.max(1, activeFps);
    let rafId = 0;
    let lastTickMs = 0;

    const tick = (nowMs: number) => {
      if (nowMs - lastTickMs >= minFrameMs - 1) {
        lastTickMs = nowMs;
        invalidate();
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [
    isPageHidden,
    isPlaying,
    hasActiveWeatherAnim,
    isSoftwareGl,
    qualityConfig.maxActiveFps,
    invalidate,
  ]);

  // Capture camera pose before guided/cinematic mode and smoothly restore upon exit
  useEffect(() => {
    if (guidedActive && !wasGuidedRef.current) {
      const tgt = controlsRef.current?.target;
      savedBeforeGuidedRef.current = {
        pos: [camera.position.x, camera.position.y, camera.position.z],
        target: tgt ? [tgt.x, tgt.y, tgt.z] : [...CAMERA_MODES.aerial.target],
      };
      wasGuidedRef.current = true;
    } else if (!guidedActive && wasGuidedRef.current) {
      wasGuidedRef.current = false;
      const restore = savedBeforeGuidedRef.current ?? CAMERA_MODES.aerial;
      savedBeforeGuidedRef.current = null;
      desiredPosRef.current.set(...restore.pos);
      desiredTargetRef.current.set(...restore.target);
      transitionLambdaRef.current = 4.2;
      if (controlsRef.current && isSoftwareGl) {
        camera.position.copy(desiredPosRef.current);
        controlsRef.current.target.copy(desiredTargetRef.current);
        controlsRef.current.update();
        transitioningRef.current = false;
      } else {
        transitioningRef.current = true;
      }
      invalidate();
    }
  }, [guidedActive, camera, isSoftwareGl, invalidate]);

  useEffect(() => {
    if (modeVersion === 0) return;
    const preset = CAMERA_MODES[cameraMode];
    desiredPosRef.current.set(...preset.pos);
    desiredTargetRef.current.set(...preset.target);
    transitionLambdaRef.current = 8;
    if (
      controlsRef.current &&
      (isSoftwareGl ||
        cameraMode === 'street' ||
        cameraMode === 'ai_control' ||
        cameraMode === 'pole_tx' ||
        cameraMode === 'pcc' ||
        cameraMode === 'uni_ground' ||
        cameraMode === 'solar_closeup')
    ) {
      camera.position.copy(desiredPosRef.current);
      controlsRef.current.target.copy(desiredTargetRef.current);
      controlsRef.current.update();
      transitioningRef.current = false;
    } else {
      transitioningRef.current = true;
    }
    invalidate();
  }, [cameraMode, modeVersion, invalidate, isSoftwareGl, camera]);

  useEffect(() => {
    if (!customFocusPose) {
      activeFocusNonceRef.current = null;
      return;
    }
    desiredPosRef.current.set(...customFocusPose.pos);
    desiredTargetRef.current.set(...customFocusPose.target);
    transitionLambdaRef.current = getCameraTransitionLambda(
      customFocusPose.smoothLambda ?? 8,
      speedMult,
      guidedActive
    );
    activeFocusNonceRef.current = customFocusPose.nonce;
    arrivalNotifiedRef.current = false;
    focusElapsedRef.current = 0;

    if (controlsRef.current && isSoftwareGl) {
      camera.position.copy(desiredPosRef.current);
      controlsRef.current.target.copy(desiredTargetRef.current);
      controlsRef.current.update();
      transitioningRef.current = false;
      arrivalNotifiedRef.current = true;
      onGuidedCameraArrived?.(customFocusPose.nonce);
    } else {
      transitioningRef.current = true;
    }
    invalidate();
  }, [customFocusPose, isSoftwareGl, camera, invalidate, guidedActive, speedMult, onGuidedCameraArrived]);

  useFrame((_, delta) => {
    if (!controlsRef.current) return;
    const dt = Math.min(delta, 0.12);

    if (transitioningRef.current) {
      focusElapsedRef.current += dt;
      const lambda = getCameraTransitionLambda(
        customFocusPose?.smoothLambda ?? transitionLambdaRef.current,
        speedMult,
        guidedActive
      );
      const alpha = 1 - Math.exp(-lambda * dt);
      camera.position.lerp(desiredPosRef.current, alpha);
      controlsRef.current.target.lerp(desiredTargetRef.current, alpha);
      controlsRef.current.update();

      const maxTravelSec = guidedActive ? Math.max(1.2, 4.2 / Math.max(0.5, speedMult)) : 4.5;
      const converged =
        camera.position.distanceTo(desiredPosRef.current) < 0.35 &&
        controlsRef.current.target.distanceTo(desiredTargetRef.current) < 0.3;

      if (converged || focusElapsedRef.current >= maxTravelSec) {
        if (converged) {
          camera.position.copy(desiredPosRef.current);
          controlsRef.current.target.copy(desiredTargetRef.current);
          controlsRef.current.update();
        }
        transitioningRef.current = false;
        if (!arrivalNotifiedRef.current && activeFocusNonceRef.current !== null) {
          arrivalNotifiedRef.current = true;
          onGuidedCameraArrived?.(activeFocusNonceRef.current);
        }
      } else {
        invalidate();
      }
    }

    const keys = keysPressedRef.current;
    if (keys.size > 0) {
      camera.getWorldDirection(_forward);
      _forward.y = 0;
      if (_forward.lengthSq() > 0.0001) _forward.normalize();
      _right.crossVectors(_forward, _up).normalize();

      _move.set(0, 0, 0);
      if (keys.has('w') || keys.has('arrowup')) _move.add(_forward);
      if (keys.has('s') || keys.has('arrowdown')) _move.sub(_forward);
      if (keys.has('d') || keys.has('arrowright')) _move.add(_right);
      if (keys.has('a') || keys.has('arrowleft')) _move.sub(_right);

      if (_move.lengthSq() > 0) {
        const speed = cameraMode === 'street' ? 10 : 22;
        _move.normalize().multiplyScalar(speed * dt);
        camera.position.add(_move);
        controlsRef.current.target.add(_move);
        if (cameraMode === 'street') {
          camera.position.y = 1.75;
        }
        controlsRef.current.update();
        invalidate();
      }
    }
  });

  // Smooth atmospheric lighting & shadow positioning
  const cloudDim = 1 - (effectiveCloud / 100) * 0.58;
  const elevFactor = Math.max(0, Math.sin(Math.max(0, solar.elevationDeg) * (Math.PI / 180)));
  const dayLightPower = solar.daylightFactor * (0.85 + elevFactor * 1.75) * cloudDim;
  const nightMoonPower = (1 - solar.daylightFactor) * (0.34 - (effectiveCloud / 100) * 0.14);
  const mainLightIntensity = Math.max(0.24, dayLightPower + nightMoonPower + lightningFlash * 1.6);

  const mainLightPos: [number, number, number] =
    solar.elevationDeg > 1.5
      ? [sunPos[0], Math.max(14, sunPos[1]), sunPos[2]]
      : [solar.moonVector[0], Math.max(28, solar.moonVector[1]), solar.moonVector[2]];

  if (lightningFlash > 0.25) {
    _sunColor.set('#E0F2FE');
  } else if (solar.elevationDeg <= 1.5) {
    _sunColor.copy(_moonColor);
  } else {
    _sunColor.copy(_noonColor).lerp(_twilightColor, solar.twilightFactor * 0.88);
  }
  const mainLightColorHex = `#${_sunColor.getHexString()}`;

  // Atmospheric background & fog depth coupled to time of day + visibilityKm
  _fogFinal.copy(_fogNight).lerp(_fogDay, solar.daylightFactor);
  if (solar.twilightFactor > 0.05) {
    _fogFinal.lerp(_fogTwilight, solar.twilightFactor * 0.55);
  }
  if (weather.condition === 'dusty') {
    _fogFinal.lerp(_fogDust, 0.55 * Math.max(0.25, solar.daylightFactor));
  } else if (weather.condition === 'fog') {
    _fogFinal.lerp(_fogMist, 0.72 * Math.max(0.2, solar.daylightFactor));
  } else if (isStorm || weather.condition === 'light_rain' || weather.condition === 'overcast') {
    _fogFinal.lerp(_fogRain, 0.68 * Math.max(0.22, solar.daylightFactor));
  }
  const fogHex = `#${_fogFinal.getHexString()}`;

  // Visibility-coupled fog distance (fog 0.85 km -> tight depth; clear 24 km -> crisp Rift-Valley horizon haze)
  const visRatio = Math.max(0.04, Math.min(1, weather.visibilityKm / 20));
  const fogNear = Math.round(105 + visRatio * 340);
  const fogFar = Math.round(310 + visRatio * 740);

  const hemiSky =
    solar.daylightFactor > 0.35
      ? weather.condition === 'thunderstorm'
        ? '#64748B'
        : solar.twilightFactor > 0.3
        ? '#FDBA74'
        : '#BAE6FD'
      : '#334155';
  const hemiIntensity =
    0.26 + solar.daylightFactor * (0.48 - (effectiveCloud / 100) * 0.16) + lightningFlash * 0.55;

  return (
    <>
      {showSkyDome ? (
        <>
          <primitive object={skyObj} />
          <fog attach="fog" args={[fogHex, fogNear, fogFar]} />
        </>
      ) : (
        <>
          <color attach="background" args={[lightningFlash > 0.3 ? '#334155' : fogHex]} />
          <fog attach="fog" args={[fogHex, fogNear, fogFar]} />
        </>
      )}

      <hemisphereLight args={[hemiSky, '#5C4A38', hemiIntensity]} />
      <directionalLight
        position={mainLightPos}
        intensity={mainLightIntensity}
        color={mainLightColorHex}
        castShadow={!isSoftwareGl && qualityConfig.shadowsEnabled}
        shadow-mapSize={
          isSoftwareGl
            ? [512, 512]
            : [qualityConfig.shadowMapSize, qualityConfig.shadowMapSize]
        }
        shadow-camera-left={-qualityConfig.shadowFrustumHalf}
        shadow-camera-right={qualityConfig.shadowFrustumHalf}
        shadow-camera-top={qualityConfig.shadowFrustumHalf}
        shadow-camera-bottom={-qualityConfig.shadowFrustumHalf}
        shadow-camera-far={440}
        shadow-bias={-0.0004}
      />
      <directionalLight
        position={[110, 48, -95]}
        intensity={0.18 + solar.daylightFactor * 0.14}
        color="#93C5FD"
      />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping={!isSoftwareGl}
        dampingFactor={0.07}
        maxPolarAngle={cameraMode === 'street' ? Math.PI / 1.75 : Math.PI / 2.06}
        minDistance={cameraMode === 'street' || cameraMode === 'ai_control' || cameraMode === 'pole_tx' ? 0.5 : 8}
        maxDistance={560}
        target={[-4, 8, -16]}
        onStart={() => {
          transitioningRef.current = false;
          if (!arrivalNotifiedRef.current && activeFocusNonceRef.current !== null) {
            arrivalNotifiedRef.current = true;
            onGuidedCameraArrived?.(activeFocusNonceRef.current);
          }
        }}
        onChange={() => invalidate()}
      />
    </>
  );
};

function getAnchorSublabel(asset: MicrogridAsset, step: HourlySimulationStep): string {
  if (asset.type === 'solar_pv') return `${step.pvGenerationKw.toFixed(0)} kW PV`;
  if (asset.type === 'wind_turbine') return `${step.windGenerationKw.toFixed(0)} kW Wind`;
  if (asset.type === 'bess') return `${step.batterySocPct.toFixed(0)}% SoC`;
  if (asset.type === 'control_centre') return step.networkStatus;
  if (asset.type === 'substation' || asset.type === 'hv_transmission') {
    return step.gridConnected ? `${step.gridImportKw.toFixed(0)} kW Grid` : 'Grid Offline';
  }
  const alloc = step.allocations.find((a) => a.assetId === asset.id);
  if (alloc) {
    return `${alloc.allocatedKw.toFixed(0)}/${alloc.demandKw.toFixed(0)} kW`;
  }
  return asset.busId;
}

const GuidedSubjectTracker: React.FC<{
  active: boolean;
  assets: MicrogridAsset[];
  step: HourlySimulationStep;
  selectedAssetId: string;
  highlightedAssetIds: string[];
  onUpdate?: (bounds: ProjectedSubjectBounds | null, callouts: GuidedAnchorCallout[]) => void;
}> = ({ active, assets, step, selectedAssetId, highlightedAssetIds, onUpdate }) => {
  const { camera } = useThree();
  const lastEmitMsRef = useRef(0);
  const lastSigRef = useRef('');

  const trackedAssets = useMemo(() => {
    if (!active) return [];
    const byId = new Map(assets.map((a) => [a.id, a]));
    const ids = Array.from(new Set([selectedAssetId, ...highlightedAssetIds]));
    return ids
      .map((id) => {
        if (id === PCC_INTERTIE_SPEC.id) {
          return {
            id: PCC_INTERTIE_SPEC.id,
            name: PCC_INTERTIE_SPEC.name,
            type: 'pcc' as const,
            position: PCC_INTERTIE_SPEC.position,
            footprint: [8, 6, 8] as [number, number, number],
            assetRef: null as MicrogridAsset | null,
          };
        }
        const a = byId.get(id);
        if (!a) return null;
        return {
          id: a.id,
          name: a.name.split('(')[0].split('·')[0].trim().slice(0, 26),
          type: a.type,
          position: a.position,
          footprint: a.footprint,
          assetRef: a,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [active, assets, selectedAssetId, highlightedAssetIds]);

  const computeAndEmit = (force: boolean) => {
    if (!onUpdate) return;
    if (!active || trackedAssets.length === 0) {
      if (lastSigRef.current !== 'none') {
        lastSigRef.current = 'none';
        onUpdate(null, []);
      }
      return;
    }

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!force && now - lastEmitMsRef.current < 110) return;

    camera.updateMatrixWorld();

    // Primary bounding projection focuses on selected asset + up to 2 secondary focus assets
    // so the card moves away from the exact object currently explained without flagging the whole map
    const boundTargets = trackedAssets.slice(0, 3);
    let minX = 1;
    let maxX = 0;
    let minY = 1;
    let maxY = 0;
    let anyVisible = false;

    for (const item of boundTargets) {
      const [px, py, pz] = item.position;
      const hx = Math.max(3, item.footprint[0] * 0.55);
      const hy = Math.max(3, item.footprint[1]);
      const hz = Math.max(3, item.footprint[2] * 0.55);
      const samplePts: [number, number, number][] = [
        [px, py + hy * 0.5, pz],
        [px - hx, py, pz - hz],
        [px + hx, py, pz - hz],
        [px - hx, py + hy, pz + hz],
        [px + hx, py + hy, pz + hz],
      ];
      for (const pt of samplePts) {
        _projVec.set(pt[0], pt[1], pt[2]).project(camera);
        if (_projVec.z >= -1 && _projVec.z <= 1) {
          const nx = (_projVec.x + 1) * 0.5;
          const ny = (1 - _projVec.y) * 0.5;
          if (nx >= -0.05 && nx <= 1.05 && ny >= -0.05 && ny <= 1.05) {
            anyVisible = true;
            minX = Math.min(minX, Math.max(0, nx));
            maxX = Math.max(maxX, Math.min(1, nx));
            minY = Math.min(minY, Math.max(0, ny));
            maxY = Math.max(maxY, Math.min(1, ny));
          }
        }
      }
    }

    const bounds: ProjectedSubjectBounds | null = anyVisible
      ? {
          minX,
          maxX,
          minY,
          maxY,
          centerX: (minX + maxX) / 2,
          centerY: (minY + maxY) / 2,
          visible: true,
        }
      : null;

    const callouts: GuidedAnchorCallout[] = trackedAssets.slice(0, 4).map((item, idx) => {
      const anchorY = item.position[1] + Math.max(4.5, item.footprint[1] + 2.2);
      _projVec.set(item.position[0], anchorY, item.position[2]).project(camera);
      const nx = (_projVec.x + 1) * 0.5;
      const ny = (1 - _projVec.y) * 0.5;
      const visible =
        _projVec.z >= -1 &&
        _projVec.z <= 1 &&
        nx >= 0.06 &&
        nx <= 0.94 &&
        ny >= 0.14 &&
        ny <= 0.86;
      const sublabel =
        item.id === PCC_INTERTIE_SPEC.id
          ? step.gridConnected
            ? 'PCC Closed'
            : 'PCC Isolated'
          : item.assetRef
          ? getAnchorSublabel(item.assetRef, step)
          : '';
      return {
        assetId: item.id,
        label: item.name,
        sublabel,
        nx,
        ny,
        visible,
        isPrimary: idx === 0,
      };
    });

    const sig = `${
      bounds
        ? `${Math.round(bounds.minX * 40)}_${Math.round(bounds.maxX * 40)}_${Math.round(
            bounds.minY * 40
          )}_${Math.round(bounds.maxY * 40)}`
        : 'nv'
    }|${callouts
      .map((c) => `${c.assetId}:${c.visible ? 1 : 0}:${Math.round(c.nx * 40)}:${Math.round(c.ny * 40)}:${c.sublabel}`)
      .join(';')}`;

    if (force || sig !== lastSigRef.current) {
      lastSigRef.current = sig;
      lastEmitMsRef.current = now;
      onUpdate(bounds, callouts);
    }
  };

  useEffect(() => {
    computeAndEmit(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, trackedAssets, step.hourIndex, step.gridConnected, step.pvGenerationKw, step.batterySocPct]);

  useFrame(() => {
    if (!active) return;
    computeAndEmit(false);
  });

  return null;
};

const MeasureDistanceOverlay: React.FC<{
  points: [number, number, number][];
}> = ({ points }) => {
  const distanceLabelTex = useMemo(() => {
    if (points.length < 2) return null;
    const [a, b] = points;
    const dist = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const canvas = document.createElement('canvas');
    canvas.width = 220;
    canvas.height = 68;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(11, 15, 23, 0.94)';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(4, 4, 212, 60, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDE68A';
      ctx.font = 'bold 26px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${dist.toFixed(1)} m`, 110, 44);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [points]);

  useEffect(() => {
    return () => {
      distanceLabelTex?.dispose();
    };
  }, [distanceLabelTex]);

  if (points.length === 0) return null;

  const mid: [number, number, number] | null =
    points.length === 2
      ? [
          (points[0][0] + points[1][0]) / 2,
          Math.max(points[0][1], points[1][1]) + 2.2,
          (points[0][2] + points[1][2]) / 2,
        ]
      : null;

  return (
    <group>
      {points.map((pt, i) => (
        <mesh key={i} position={[pt[0], pt[1] + 0.6, pt[2]]}>
          <cylinderGeometry args={[0.12, 0.12, 1.2, 8]} />
          <meshStandardMaterial color="#F59E0B" emissive="#F59E0B" emissiveIntensity={0.6} />
        </mesh>
      ))}
      {points.length === 2 && (
        <>
          <Line
            points={[
              [points[0][0], points[0][1] + 0.4, points[0][2]],
              [points[1][0], points[1][1] + 0.4, points[1][2]],
            ]}
            color="#F59E0B"
            lineWidth={3}
            dashed
            dashSize={0.8}
            gapSize={0.4}
          />
          {mid && distanceLabelTex && (
            <sprite position={mid} scale={[6.8, 2.1, 1]} renderOrder={15}>
              <spriteMaterial map={distanceLabelTex} transparent depthTest={false} />
            </sprite>
          )}
        </>
      )}
    </group>
  );
};

const MicrogridBoundaryOverlay: React.FC<{ visible: boolean }> = ({ visible }) => {
  const boundaryTex = useMemo(() => {
    if (!visible || typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 460;
    canvas.height = 76;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(8, 47, 73, 0.92)';
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(4, 4, 452, 68, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      ctx.font = 'bold 21px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Proposed Zone E Community Microgrid Boundary', 230, 45);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [visible]);

  useEffect(() => {
    return () => {
      boundaryTex?.dispose();
    };
  }, [boundaryTex]);

  if (!visible) return null;

  const corners: [number, number, number][] = [
    [-70, 0.45, -90],
    [98, 0.45, -90],
    [98, 0.45, 96],
    [-70, 0.45, 96],
    [-70, 0.45, -90],
  ];

  return (
    <group>
      <Line
        points={corners}
        color="#22D3EE"
        lineWidth={3.5}
        dashed
        dashSize={4}
        gapSize={2}
      />
      {corners.slice(0, 4).map((pt, i) => (
        <mesh key={i} position={[pt[0], 1.8, pt[2]]}>
          <cylinderGeometry args={[0.25, 0.25, 3.6, 10]} />
          <meshStandardMaterial color="#22D3EE" emissive="#22D3EE" emissiveIntensity={0.85} />
        </mesh>
      ))}
      {boundaryTex && (
        <sprite position={[14, 16, -90]} scale={[28, 4.6, 1]} renderOrder={14}>
          <spriteMaterial map={boundaryTex} transparent depthTest={false} />
        </sprite>
      )}
    </group>
  );
};

export interface GuidedSceneOverlay {
  active: boolean;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  nonce: number;
  highlightedAssetIds: string[];
  showFlows: boolean;
  showLabels: boolean;
  showCommsNetwork: boolean;
  showMicrogridBoundary: boolean;
  isPlaying: boolean;
  speed?: number;
}

interface AdamaNeighborhoodSceneProps {
  assets: MicrogridAsset[];
  step: HourlySimulationStep;
  solar?: SolarGeometry;
  weather?: InstantWeatherState;
  allSteps?: HourlySimulationStep[];
  params?: SimulationParams;
  onUpdateParams?: (patch: Partial<SimulationParams>) => void;
  selectedAssetId: string;
  onSelectAsset: (id: string) => void;
  cloudCoverPct: number;
  floodActive: boolean;
  speedMult: number;
  isPlaying: boolean;
  importedFeatures: ImportedGeoFeature[];
  showActualGisLayer: boolean;
  focusRequest?: { buildingId: string; nonce: number } | null;
  guidedOverlay?: GuidedSceneOverlay | null;
  onGuidedCameraArrived?: (nonce: number) => void;
  onGuidedSubjectUpdate?: (
    bounds: ProjectedSubjectBounds | null,
    callouts: GuidedAnchorCallout[]
  ) => void;
}

export const AdamaNeighborhoodScene: React.FC<AdamaNeighborhoodSceneProps> = ({
  assets,
  step,
  solar: solarProp,
  weather: weatherProp,
  allSteps = [step],
  params = DEFAULT_SIMULATION_PARAMS,
  onUpdateParams,
  selectedAssetId,
  onSelectAsset,
  cloudCoverPct,
  floodActive,
  speedMult,
  isPlaying,
  importedFeatures,
  showActualGisLayer,
  focusRequest = null,
  guidedOverlay = null,
  onGuidedCameraArrived,
  onGuidedSubjectUpdate,
}) => {
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const [qualityPreset, setQualityPreset] = useState<GraphicsQualityPreset>(
    () => loadSavedGraphicsQuality() ?? detectDefaultGraphicsQuality(isSoftwareGl)
  );
  const qualityConfig = GRAPHICS_QUALITY_PRESETS[qualityPreset];
  const [showViewsPanel, setShowViewsPanel] = useState(false);
  const cameraActionsRef = useRef<{ zoomIn: () => void; zoomOut: () => void } | null>(null);

  useEffect(() => {
    saveGraphicsQuality(qualityPreset);
    setMaterialAnisotropyCap(qualityConfig.anisotropy);
  }, [qualityPreset, qualityConfig.anisotropy]);

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [showProvenanceRings, setShowProvenanceRings] = useState(false);
  const [showCommsNetwork, setShowCommsNetwork] = useState(false);
  const [showFlows, setShowFlows] = useState(false);
  const [showBuildings, setShowBuildings] = useState(true);
  const [showTerrain, setShowTerrain] = useState(true);
  const [cameraMode, setCameraMode] = useState<CameraModeId>('aerial');
  const [modeVersion, setModeVersion] = useState(0);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePoints, setMeasurePoints] = useState<[number, number, number][]>([]);
  const [contextLost, setContextLost] = useState(false);
  const [lightningFlash, setLightningFlash] = useState(0);

  const guidedActive = Boolean(guidedOverlay?.active);
  const effectiveSpeedMult = guidedActive ? (guidedOverlay?.speed ?? speedMult) : speedMult;
  const effectiveShowFlows = guidedActive ? Boolean(guidedOverlay?.showFlows) : showFlows;
  const effectiveShowLabels = guidedActive ? Boolean(guidedOverlay?.showLabels) : showLabels;
  const effectiveShowComms = guidedActive ? Boolean(guidedOverlay?.showCommsNetwork) : showCommsNetwork;
  const effectiveIsPlaying = guidedActive ? Boolean(guidedOverlay?.isPlaying) : isPlaying;
  const highlightedAssetSet = useMemo(
    () => new Set(guidedActive ? guidedOverlay?.highlightedAssetIds ?? [] : []),
    [guidedActive, guidedOverlay?.highlightedAssetIds]
  );

  const customFocusPose = useMemo(() => {
    if (guidedOverlay?.active) {
      return {
        pos: guidedOverlay.cameraPos,
        target: guidedOverlay.cameraTarget,
        nonce: guidedOverlay.nonce,
        smoothLambda: 2.8,
      };
    }
    if (!focusRequest) return null;
    const urban = URBAN_BUILDINGS.find((b) => b.id === focusRequest.buildingId);
    if (urban) {
      const [bx, , bz] = urban.position;
      const [bw, bh, bd] = urban.footprint;
      const roofY = Math.max(4, bh * 0.72);
      return {
        pos: [bx - Math.max(14, bw * 0.6), bh + Math.max(12, bw * 0.52), bz + Math.max(18, bd * 0.95)] as [number, number, number],
        target: [bx, roofY, bz] as [number, number, number],
        nonce: focusRequest.nonce,
        smoothLambda: 8,
      };
    }
    const core = assets.find((a) => a.id === focusRequest.buildingId);
    if (core) {
      const [bx, , bz] = core.position;
      return {
        pos: [bx - 16, 17, bz + 20] as [number, number, number],
        target: [bx, 4.5, bz] as [number, number, number],
        nonce: focusRequest.nonce,
        smoothLambda: 8,
      };
    }
    return null;
  }, [guidedOverlay, focusRequest, assets]);

  const solar = useMemo(
    () =>
      solarProp ??
      computeSolarGeometry(params.simulationDate ?? '2026-06-21', step.hourOfDay * 3600),
    [solarProp, params.simulationDate, step.hourOfDay]
  );

  const weather = useMemo(
    () =>
      weatherProp ??
      computeWeatherForTime(params, params.simulationDate ?? '2026-06-21', step.hourOfDay * 3600),
    [weatherProp, params, step.hourOfDay]
  );

  const topologyMode = params.distributionTopology ?? 'radial';
  const isNight = solar.isNight;
  const undergroundView = cameraMode === 'underground';

  const distributionGraph = useMemo(
    () => buildDistributionNetwork(topologyMode),
    [topologyMode]
  );

  const isDistributionSelected = useMemo(
    () => isDistributionSelectionId(selectedAssetId, distributionGraph),
    [selectedAssetId, distributionGraph]
  );

  const emptyTrace = useMemo<DistributionTraceResult>(
    () => ({
      selectionId: selectedAssetId,
      upstreamNodeIds: new Set(),
      downstreamNodeIds: new Set(),
      upstreamSegmentIds: new Set(),
      downstreamSegmentIds: new Set(),
      highlightedSegmentIds: new Set(),
      highlightedNodeIds: new Set(),
      connectedAssetIds: new Set(),
    }),
    [selectedAssetId]
  );

  const distributionTrace = useMemo(
    () =>
      isDistributionSelected
        ? traceDistributionSelection(selectedAssetId, distributionGraph)
        : emptyTrace,
    [isDistributionSelected, selectedAssetId, distributionGraph, emptyTrace]
  );

  const connectedSets = useMemo(() => {
    const assetSets = getConnectedAssetIds(selectedAssetId, assets);
    for (const cid of distributionTrace.connectedAssetIds) {
      if (cid !== selectedAssetId) {
        assetSets.downstream.add(cid);
      }
    }
    return assetSets;
  }, [selectedAssetId, assets, distributionTrace]);

  const handleModeClick = (id: CameraModeId) => {
    setCameraMode(id);
    setModeVersion((v) => v + 1);
    setShowBuildings(true);
    setShowTerrain(true);
    if (id === 'ai_control') {
      onSelectAsset('control_centre');
    } else if (id === 'substation') {
      onSelectAsset('substation_eeu');
    } else if (id === 'transmission') {
      onSelectAsset('hv_corridor_132');
    } else if (id === 'pole_tx') {
      onSelectAsset('tx_pole_b2_community');
    } else if (id === 'renewables') {
      onSelectAsset('wind_turbine_north');
    } else if (id === 'pcc') {
      onSelectAsset(PCC_INTERTIE_SPEC.id);
    } else if (id === 'apartments') {
      onSelectAsset('apt_g6_adama_plaza');
    } else if (id === 'real_estate') {
      onSelectAsset('re_duplex_row_1');
    } else if (id === 'stadium') {
      onSelectAsset('civic_adama_stadium');
    } else if (id === 'university') {
      onSelectAsset('edu_university_library');
    }
  };

  const handleResetView = () => {
    setCameraMode('aerial');
    setModeVersion((v) => v + 1);
    setShowBuildings(true);
    setShowTerrain(true);
    setMeasureMode(false);
    setMeasurePoints([]);
  };

  const handleSceneMeasureClick = (e: ThreeEvent<MouseEvent>) => {
    if (!measureMode) return;
    e.stopPropagation();
    const pt: [number, number, number] = [e.point.x, Math.max(0, e.point.y), e.point.z];
    setMeasurePoints((prev) => (prev.length >= 2 ? [pt] : [...prev, pt]));
  };

  if (contextLost) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#090D16] text-slate-300 p-6">
        <p className="text-sm font-medium mb-2">WebGL Context Interrupted</p>
        <button
          type="button"
          onClick={() => setContextLost(false)}
          className="px-4 py-2 text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white rounded"
        >
          Restore 3D Viewport
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full min-h-[260px] bg-[#070B14] select-none" data-testid="three-viewport-container">
      <WebGLErrorBoundary>
        <Canvas
          frameloop="demand"
          dpr={isSoftwareGl ? 1 : [1, qualityConfig.dprCap]}
          shadows={!isSoftwareGl && qualityConfig.shadowsEnabled}
          camera={{ position: CAMERA_MODES.aerial.pos, fov: 45, near: 0.5, far: 1650 }}
          gl={{
            antialias: !isSoftwareGl && qualityConfig.antialias,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
          onCreated={({ gl }) => {
            gl.outputColorSpace = THREE.SRGBColorSpace;
            const dom = gl.domElement;
            dom.addEventListener('webglcontextlost', (e) => {
              e.preventDefault();
              setContextLost(true);
            });
            dom.addEventListener('webglcontextrestored', () => setContextLost(false));
          }}
          onPointerMissed={() => {}}
        >
          <SceneEnvironmentAndRig
            step={step}
            solar={solar}
            weather={weather}
            cloudCoverPct={cloudCoverPct}
            isSoftwareGl={isSoftwareGl}
            qualityConfig={qualityConfig}
            cameraMode={cameraMode}
            modeVersion={modeVersion}
            isPlaying={effectiveIsPlaying}
            speedMult={effectiveSpeedMult}
            darkBackdrop={!showTerrain || undergroundView}
            lightningFlash={lightningFlash}
            customFocusPose={customFocusPose}
            guidedActive={guidedActive}
            onGuidedCameraArrived={onGuidedCameraArrived}
            cameraActionsRef={cameraActionsRef}
          />

          <GuidedSubjectTracker
            active={guidedActive}
            assets={assets}
            step={step}
            selectedAssetId={selectedAssetId}
            highlightedAssetIds={guidedOverlay?.highlightedAssetIds ?? []}
            onUpdate={onGuidedSubjectUpdate}
          />

          <WeatherEffects3D
            solar={solar}
            weather={weather}
            isPlaying={effectiveIsPlaying}
            speedMult={effectiveSpeedMult}
            guidedActive={guidedActive}
            visible={!undergroundView}
            starCount={qualityConfig.starCount}
            cloudCount={qualityConfig.cloudCount}
            maxRainCount={qualityConfig.maxRainCount}
            onLightningFlash={setLightningFlash}
          />

          <group onClick={handleSceneMeasureClick}>
            <AdamaEnvironment
              floodActive={floodActive}
              importedFeatures={importedFeatures}
              showActualGisLayer={showActualGisLayer}
              isNight={isNight}
              lightDimFactor={solar.streetlightDimFactor}
              windSpeedMs={weather.windSpeedMs}
              windDirectionDeg={weather.windDirectionDeg}
              rainfallMmPerHr={weather.rainfallMmPerHr}
              gridOnline={step.gridConnected}
              streetLightsPowered={step.totalServedKw > 10}
              isPlaying={effectiveIsPlaying}
              speedMult={effectiveSpeedMult}
              guidedActive={guidedActive}
              undergroundView={undergroundView}
              showBuildings={showBuildings}
              showTerrain={showTerrain}
              qualityConfig={qualityConfig}
            />

            <EthiopianUrbanDistricts
              selectedId={selectedAssetId}
              onSelect={(id) => {
                if (!measureMode) onSelectAsset(id);
              }}
              gridOnline={step.gridConnected}
              isNight={isNight}
              lightDimFactor={solar.streetlightDimFactor}
              visible={showBuildings && !undergroundView}
              distributedPv={step.distributedPv}
            />

            <ConventionalCityGridModel
              selectedId={selectedAssetId}
              onSelect={(id) => {
                if (!measureMode) onSelectAsset(id);
              }}
              gridOnline={step.gridConnected}
              visible={!undergroundView}
            />

            <PointOfCommonCouplingModel
              selected={selectedAssetId === PCC_INTERTIE_SPEC.id}
              gridOnline={step.gridConnected}
              onSelect={(id) => {
                if (!measureMode) onSelectAsset(id);
              }}
              visible={!undergroundView}
            />

            <OverheadDistributionNetwork
              graph={distributionGraph}
              trace={distributionTrace}
              selectedId={selectedAssetId}
              gridOnline={step.gridConnected}
              floodActive={floodActive}
              visible={!undergroundView}
              onSelectDistributionItem={(id) => {
                if (!measureMode) onSelectAsset(id);
              }}
            />

            <CommunicationNetworkOverlay
              assets={assets}
              visible={effectiveShowComms && !undergroundView}
              floodActive={floodActive}
              isPlaying={effectiveIsPlaying}
              speedMult={effectiveSpeedMult}
              guidedActive={guidedActive}
            />

            <MicrogridBoundaryOverlay
              visible={Boolean(guidedActive && guidedOverlay?.showMicrogridBoundary && !undergroundView)}
            />

            {assets.map((asset) => {
              const alloc = step.allocations.find((a) => a.assetId === asset.id);
              return (
                <Asset3DModel
                  key={asset.id}
                  asset={asset}
                  allAssets={assets}
                  allSteps={allSteps}
                  allocation={alloc}
                  step={step}
                  params={params}
                  selected={selectedAssetId === asset.id}
                  hovered={hoveredId === asset.id}
                  guidedHighlight={highlightedAssetSet.has(asset.id)}
                  isUpstream={connectedSets.upstream.has(asset.id)}
                  isDownstream={connectedSets.downstream.has(asset.id)}
                  showLabels={effectiveShowLabels}
                  suppressLabels={cameraMode === 'ai_control' || cameraMode === 'street' || cameraMode === 'pole_tx'}
                  showProvenanceRings={showProvenanceRings}
                  showBuildings={showBuildings}
                  isNight={isNight}
                  lightDimFactor={solar.streetlightDimFactor}
                  isPlaying={effectiveIsPlaying}
                  speedMult={effectiveSpeedMult}
                  guidedActive={guidedActive}
                  onSelect={(id) => {
                    if (!measureMode) onSelectAsset(id);
                  }}
                  onHover={setHoveredId}
                />
              );
            })}

            {effectiveShowFlows && (
              <EnergyFlowParticles
                step={step}
                speedMult={effectiveSpeedMult}
                guidedActive={guidedActive}
                floodActive={floodActive}
                isPlaying={effectiveIsPlaying}
                particlesPerTrack={qualityConfig.flowParticlesPerTrack}
              />
            )}
          </group>

          <MeasureDistanceOverlay points={measurePoints} />
        </Canvas>
      </WebGLErrorBoundary>

      {!guidedActive && (
        <>
          {/* Compact 3D Viewport Control Dock + Collapsible Views & Layers Panel */}
          <div className="absolute top-3 left-3 right-3 sm:right-auto z-10 flex flex-col gap-1.5 max-w-[calc(100%-1.5rem)]">
            <div className="flex flex-wrap items-center gap-1 bg-[#0B0F17]/95 backdrop-blur-sm border border-slate-800 rounded-lg px-2 py-1.5 shadow-lg">
              <button
                type="button"
                onClick={() => handleModeClick('aerial')}
                title="Jump to Wide Aerial Overview"
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 transition-colors ${
                  cameraMode === 'aerial'
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/40'
                    : 'text-slate-200 border-transparent hover:bg-slate-800'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Overview</span>
              </button>
              <button
                type="button"
                onClick={handleResetView}
                title="Reset Camera View & Measurement"
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-transparent text-slate-300 hover:bg-slate-800 whitespace-nowrap shrink-0 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>

              <div className="flex items-center border-l border-slate-800 pl-1 gap-0.5">
                <button
                  type="button"
                  onClick={() => cameraActionsRef.current?.zoomIn()}
                  title="Zoom In"
                  aria-label="Zoom In"
                  className="p-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors shrink-0"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => cameraActionsRef.current?.zoomOut()}
                  title="Zoom Out"
                  aria-label="Zoom Out"
                  className="p-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors shrink-0"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center border-l border-slate-800 pl-1.5 gap-1">
                <button
                  type="button"
                  aria-pressed={showFlows}
                  title={showFlows ? 'Hide Energy Flow Pulses' : 'Show Energy Flow Pulses'}
                  onClick={() => setShowFlows((v) => !v)}
                  className={`px-2 py-1 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 transition-colors ${
                    showFlows
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40'
                      : 'text-slate-400 border-transparent hover:bg-slate-800 hover:text-slate-200'
                  }`}
                >
                  Flows
                </button>
                <button
                  type="button"
                  aria-pressed={showLabels}
                  title={showLabels ? 'Hide 3D Labels' : 'Show 3D Labels'}
                  onClick={() => setShowLabels((v) => !v)}
                  className={`px-2 py-1 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 transition-colors ${
                    showLabels
                      ? 'bg-slate-800 text-slate-100 border-slate-700'
                      : 'text-slate-400 border-transparent hover:bg-slate-800 hover:text-slate-200'
                  }`}
                >
                  Labels
                </button>
              </div>

              <div
                className="flex items-center border-l border-slate-800 pl-1.5 gap-0.5"
                title={qualityConfig.description}
              >
                <SlidersHorizontal className="w-3 h-3 text-slate-400 mr-0.5 hidden sm:block shrink-0" />
                {(['performance', 'balanced', 'high'] as GraphicsQualityPreset[]).map((presetId) => {
                  const cfg = GRAPHICS_QUALITY_PRESETS[presetId];
                  const active = qualityPreset === presetId;
                  return (
                    <button
                      key={presetId}
                      type="button"
                      aria-pressed={active}
                      title={`${cfg.label}: ${cfg.description}`}
                      onClick={() => setQualityPreset(presetId)}
                      className={`px-1.5 py-0.5 text-[10px] font-medium rounded border whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/40'
                          : 'text-slate-400 border-transparent hover:bg-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {cfg.shortLabel}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                aria-expanded={showViewsPanel}
                onClick={() => setShowViewsPanel((v) => !v)}
                title="Open Camera Presets & Scene Layers"
                className={`inline-flex items-center gap-1.5 ml-auto sm:ml-0 px-2 py-1 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 transition-colors ${
                  showViewsPanel
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/40'
                    : 'bg-slate-800/80 text-slate-200 border-slate-700 hover:bg-slate-800'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Views & Layers</span>
                <span className="text-[10px] text-cyan-300/90 hidden md:inline">
                  · {CAMERA_MODES[cameraMode].label}
                </span>
              </button>
            </div>

            {showViewsPanel && (
              <div className="bg-[#0B0F17]/95 backdrop-blur-sm border border-slate-800 rounded-lg p-3 shadow-xl max-w-[460px] w-full max-h-[65vh] overflow-y-auto space-y-3">
                {CAMERA_VIEW_GROUPS.map((group) => (
                  <div key={group.title} className="space-y-1.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {group.title}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {group.modes.map((modeKey) => (
                        <button
                          key={modeKey}
                          type="button"
                          onClick={() => {
                            handleModeClick(modeKey);
                            setShowViewsPanel(false);
                          }}
                          className={`px-2 py-1 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 transition-colors ${
                            cameraMode === modeKey
                              ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/40'
                              : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:bg-slate-800'
                          }`}
                        >
                          {CAMERA_MODES[modeKey].label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}

                <div className="border-t border-slate-800 pt-2.5 space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Scene Visibility & Engineering Tools
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      aria-pressed={showBuildings}
                      onClick={() => setShowBuildings((v) => !v)}
                      className={`px-2 py-1 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 ${
                        showBuildings
                          ? 'bg-slate-800 text-slate-100 border-slate-700'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/40 line-through'
                      }`}
                    >
                      Buildings
                    </button>
                    <button
                      type="button"
                      aria-pressed={showTerrain}
                      onClick={() => setShowTerrain((v) => !v)}
                      className={`px-2 py-1 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 ${
                        showTerrain
                          ? 'bg-slate-800 text-slate-100 border-slate-700'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/40 line-through'
                      }`}
                    >
                      Terrain
                    </button>
                    <button
                      type="button"
                      aria-pressed={showCommsNetwork}
                      onClick={() => setShowCommsNetwork((v) => !v)}
                      className={`px-2 py-1 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 ${
                        showCommsNetwork
                          ? 'bg-purple-500/20 text-purple-200 border-purple-500/40'
                          : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      SCADA Comms
                    </button>
                    <button
                      type="button"
                      aria-pressed={showProvenanceRings}
                      onClick={() => setShowProvenanceRings((v) => !v)}
                      className={`px-2 py-1 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 ${
                        showProvenanceRings
                          ? 'bg-slate-800 text-slate-100 border-slate-700'
                          : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      Asset Rings
                    </button>
                    {onUpdateParams && (
                      <button
                        type="button"
                        aria-pressed={topologyMode === 'ring'}
                        title="Toggle 11 kV Distribution Feeder Topology (Radial vs Ring Backup)"
                        onClick={() =>
                          onUpdateParams({
                            distributionTopology: topologyMode === 'ring' ? 'radial' : 'ring',
                          })
                        }
                        className={`px-2 py-1 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 ${
                          topologyMode === 'ring'
                            ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/40'
                            : 'bg-slate-800 text-slate-200 border-slate-700'
                        }`}
                      >
                        {topologyMode === 'ring' ? 'Ring Backup' : 'Radial 11kV'}
                      </button>
                    )}
                    <button
                      type="button"
                      aria-pressed={measureMode}
                      title="Measure 3D Distance Between Two Points"
                      onClick={() => {
                        setMeasureMode((v) => !v);
                        setMeasurePoints([]);
                      }}
                      className={`px-2 py-1 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 ${
                        measureMode
                          ? 'bg-amber-500/20 text-amber-200 border-amber-500/50'
                          : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:bg-slate-800'
                      }`}
                    >
                      {measureMode ? 'Measure (2 pts)' : 'Measure'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Contextual Hint for Street Walk or Measurement */}
          {!showViewsPanel && (cameraMode === 'street' || measureMode) && (
            <div className="absolute top-14 left-3 z-10 px-2.5 py-1 rounded bg-[#0B0F17]/95 border border-slate-700 text-[11px] text-cyan-200">
              {measureMode
                ? measurePoints.length === 0
                  ? 'Click start point in 3D scene to measure distance (m)'
                  : measurePoints.length === 1
                  ? 'Click end point to compute distance'
                  : `Measured ${Math.hypot(
                      measurePoints[1][0] - measurePoints[0][0],
                      measurePoints[1][1] - measurePoints[0][1],
                      measurePoints[1][2] - measurePoints[0][2]
                    ).toFixed(1)} m · Click again to restart`
                : 'Street-Level Exploration · Drag to look · Use WASD / Arrow keys to walk'}
            </div>
          )}

      {/* Bottom-Right Compact Legend */}
      <div className="hidden lg:flex absolute bottom-3 right-3 z-10 flex-col gap-1.5 bg-[#0B0F17]/95 border border-slate-800 rounded-md px-3 py-2 text-[11px] text-slate-300 max-w-[355px]">
        <div className="font-semibold text-slate-200 text-[11px] tracking-tight">
          Conventional City Grid vs. Microgrid + PCC
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-1 rounded-sm shrink-0 bg-[#AEB8C4]" />
            <span className="whitespace-nowrap">11 kV 3-Phase Bare Al</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-1 rounded-sm shrink-0 bg-[#272E38] border border-slate-500" />
            <span className="whitespace-nowrap">0.4 kV Conventional LV</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-1 rounded-sm shrink-0" style={{ backgroundColor: FLOW_COLORS.pvToLoads }} />
            <span className="truncate">Solar PV Flow</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-1 rounded-sm shrink-0" style={{ backgroundColor: FLOW_COLORS.windToLoads }} />
            <span className="truncate">Wind Gen Flow</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-1 rounded-sm shrink-0" style={{ backgroundColor: FLOW_COLORS.bessToLoads }} />
            <span className="truncate">BESS Discharge</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-1 rounded-sm shrink-0 bg-emerald-400" />
            <span className="truncate">PCC Utility ↔ Microgrid</span>
          </div>
        </div>
        <div className="border-t border-slate-800 pt-1.5 mt-0.5 grid grid-cols-2 gap-x-2 gap-y-1 text-[10px] text-slate-400">
          {(Object.keys(LAYER_CLASS_COLORS) as (keyof typeof LAYER_CLASS_COLORS)[]).map((k) => (
            <div key={k} className="flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full border shrink-0"
                style={{ borderColor: LAYER_CLASS_COLORS[k] }}
              />
              <span className="truncate">{k.replace(' infrastructure', '').replace(' buildings and loads', ' loads')}</span>
            </div>
          ))}
        </div>
      </div>

          {/* Bottom-Left Synthetic Geography Reminder */}
          <div className="absolute bottom-3 left-3 z-10 px-2.5 py-1 rounded bg-[#0B0F17]/90 border border-slate-800 text-[10px] text-slate-400 lg:max-w-[calc(100%-380px)] truncate">
            Adama Urban Neighborhood · Conventional City Grid (Zones A–D) coupled via PCC to Proposed Community Microgrid (Zone E)
          </div>
        </>
      )}
    </div>
  );
};
