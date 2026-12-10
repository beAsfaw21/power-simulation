import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { InstantWeatherState, SolarGeometry } from '../../types/microgrid';
import { getVisualSpeedMultiplier } from '../../utils/playbackTiming';
import { UNIT_BOX_GEO } from './sharedPrimitives';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

interface WeatherEffects3DProps {
  solar: SolarGeometry;
  weather: InstantWeatherState;
  isPlaying: boolean;
  speedMult: number;
  guidedActive?: boolean;
  visible: boolean;
  starCount?: number;
  cloudCount?: number;
  maxRainCount?: number;
  onLightningFlash?: (intensity: number) => void;
}

const WeatherEffects3DInner: React.FC<WeatherEffects3DProps> = ({
  solar,
  weather,
  isPlaying,
  speedMult,
  guidedActive = false,
  visible,
  starCount = 300,
  cloudCount = 22,
  maxRainCount = 200,
  onLightningFlash,
}) => {
  // 1. Night Starfield Dome
  const starGeo = useMemo(() => {
    const count = Math.max(40, starCount);
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const u = ((i * 0.61803398875) % 1);
      const v = (i + 0.5) / count;
      const theta = u * Math.PI * 2;
      const phi = Math.acos(0.08 + v * 0.92);
      const r = 520;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [starCount]);

  const starMat = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: '#E2E8F0',
        size: 2.1,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    []
  );

  const showStars = useMemo(() => {
    const nightWeight = Math.max(0, 1 - solar.daylightFactor * 1.15);
    const cloudMask = Math.max(0, 1 - weather.cloudCoverPct / 90);
    const op = nightWeight * cloudMask * 0.88;
    starMat.opacity = op;
    return op > 0.02;
  }, [solar.daylightFactor, weather.cloudCoverPct, starMat]);

  useEffect(() => {
    return () => {
      starGeo.dispose();
      starMat.dispose();
    };
  }, [starGeo, starMat]);

  // 2. Drifting Procedural Cloud Deck (Instanced puffs)
  const cloudMeshRef = useRef<THREE.InstancedMesh>(null);
  const cloudSeeds = useMemo(
    () =>
      Array.from({ length: Math.max(1, cloudCount) }, (_, i) => ({
        x: ((i * 73) % 440) - 220,
        y: 84 + (i % 5) * 6.5,
        z: ((i * 109) % 380) - 190,
        sx: 16 + (i % 4) * 7,
        sy: 3.4 + (i % 3) * 1.3,
        sz: 12 + ((i + 2) % 4) * 5,
        threshold: (i / Math.max(1, cloudCount)) * 95,
      })),
    [cloudCount]
  );

  const cloudGeo = useMemo(() => new THREE.DodecahedronGeometry(1, 1), []);
  const cloudMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#F8FAFC',
        roughness: 0.95,
        metalness: 0.0,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => {
    return () => {
      cloudGeo.dispose();
      cloudMat.dispose();
    };
  }, [cloudGeo, cloudMat]);

  useEffect(() => {
    const isStorm = weather.condition === 'thunderstorm' || weather.condition === 'heavy_rain';
    const isRain = weather.condition === 'light_rain' || weather.condition === 'overcast';
    const dayLum = 0.24 + solar.daylightFactor * 0.76;
    if (isStorm) {
      _color.setRGB(0.24 * dayLum, 0.28 * dayLum, 0.36 * dayLum);
    } else if (isRain) {
      _color.setRGB(0.55 * dayLum, 0.6 * dayLum, 0.67 * dayLum);
    } else if (solar.twilightFactor > 0.25) {
      _color.setRGB(0.96 * dayLum, 0.72 * dayLum, 0.56 * dayLum);
    } else {
      _color.setRGB(0.95 * dayLum, 0.96 * dayLum, 0.98 * dayLum);
    }
    cloudMat.color.copy(_color);
    cloudMat.opacity = Math.min(0.88, 0.12 + (weather.cloudCoverPct / 100) * 0.76);
  }, [weather.condition, weather.cloudCoverPct, solar.daylightFactor, solar.twilightFactor, cloudMat]);

  // 3. Rainfall Streaks (Only mounted & updated when rain is active)
  const rainActive = weather.rainfallMmPerHr > 0.25 && maxRainCount > 0;
  const rainCount = Math.max(1, maxRainCount);
  const rainRef = useRef<THREE.InstancedMesh>(null);
  const rainDrops = useMemo(
    () =>
      Array.from({ length: rainCount }, (_, i) => ({
        x: ((i * 53) % 340) - 170,
        y: ((i * 19) % 72),
        z: ((i * 89) % 300) - 150,
        speed: 36 + (i % 7) * 4,
      })),
    [rainCount]
  );

  const rainMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#BAE6FD',
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => {
    return () => {
      rainMat.dispose();
    };
  }, [rainMat]);

  const timeRef = useRef(0);
  const flashRef = useRef(0);
  const lastFlashEmitRef = useRef(0);

  const updateCloudsAndRain = (t: number) => {
    const windRad = ((weather.windDirectionDeg ?? 115) * Math.PI) / 180;
    const windVx = -Math.sin(windRad) * Math.max(1.2, weather.windSpeedMs * 0.85);
    const windVz = Math.cos(windRad) * Math.max(1.2, weather.windSpeedMs * 0.85);

    if (cloudMeshRef.current) {
      let activeClouds = 0;
      for (let i = 0; i < cloudSeeds.length; i++) {
        const c = cloudSeeds[i];
        if (weather.cloudCoverPct < c.threshold) continue;
        const spanX = 460;
        const spanZ = 400;
        const cx = ((((c.x + t * windVx * 0.65) + spanX / 2) % spanX) + spanX) % spanX - spanX / 2;
        const cz = ((((c.z + t * windVz * 0.65) + spanZ / 2) % spanZ) + spanZ) % spanZ - spanZ / 2;
        const coverBoost = 0.65 + (weather.cloudCoverPct / 100) * 0.75;
        _dummy.rotation.set(0, (i * 0.5) % Math.PI, 0);
        _dummy.position.set(cx, c.y, cz);
        _dummy.scale.set(c.sx * coverBoost, c.sy * coverBoost, c.sz * coverBoost);
        _dummy.updateMatrix();
        cloudMeshRef.current.setMatrixAt(activeClouds++, _dummy.matrix);
      }
      cloudMeshRef.current.count = activeClouds;
      cloudMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (rainRef.current && rainActive) {
      const activeCount = Math.min(
        rainCount,
        Math.max(30, Math.round((weather.rainfallMmPerHr / 35) * rainCount))
      );
      const slantX = clampVal(-Math.sin(windRad) * weather.windSpeedMs * 0.025, -0.35, 0.35);
      const slantZ = clampVal(Math.cos(windRad) * weather.windSpeedMs * 0.025, -0.35, 0.35);
      rainMat.opacity = Math.min(0.68, 0.22 + (weather.rainfallMmPerHr / 35) * 0.44);

      for (let i = 0; i < activeCount; i++) {
        const d = rainDrops[i];
        const fallH = 74;
        const py = (((d.y - t * d.speed) % fallH) + fallH) % fallH;
        const px = ((((d.x + t * windVx * 1.1) + 170) % 340) + 340) % 340 - 170;
        const pz = ((((d.z + t * windVz * 1.1) + 150) % 300) + 300) % 300 - 150;
        _dummy.rotation.set(slantZ, 0, -slantX);
        _dummy.position.set(px, py, pz);
        _dummy.scale.set(0.055, weather.rainfallMmPerHr > 14 ? 2.5 : 1.75, 0.055);
        _dummy.updateMatrix();
        rainRef.current.setMatrixAt(i, _dummy.matrix);
      }
      rainRef.current.count = activeCount;
      rainRef.current.instanceMatrix.needsUpdate = true;
    }
  };

  useEffect(() => {
    updateCloudsAndRain(timeRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weather.cloudCoverPct, weather.rainfallMmPerHr, weather.windDirectionDeg, weather.windSpeedMs, cloudSeeds, rainDrops]);

  useFrame((_, delta) => {
    if (!visible) return;
    if (!isPlaying && !rainActive) {
      if (flashRef.current > 0 && onLightningFlash) {
        flashRef.current = 0;
        onLightningFlash(0);
      }
      return;
    }
    const dt = Math.min(delta, 0.12);
    const visualRate = isPlaying ? Math.max(0.25, getVisualSpeedMultiplier(speedMult, guidedActive)) : 0.45;
    timeRef.current += dt * visualRate;
    updateCloudsAndRain(timeRef.current);

    if (onLightningFlash) {
      if (isPlaying && weather.condition === 'thunderstorm') {
        const cycle = (timeRef.current * 0.42) % 3.7;
        const flash =
          cycle < 0.08
            ? 1.0
            : cycle > 0.14 && cycle < 0.2
            ? 0.65
            : 0;
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (Math.abs(flash - flashRef.current) > 0.2 && now - lastFlashEmitRef.current > 85) {
          flashRef.current = flash;
          lastFlashEmitRef.current = now;
          onLightningFlash(flash);
        }
      } else if (flashRef.current > 0) {
        flashRef.current = 0;
        onLightningFlash(0);
      }
    }
  });

  if (!visible) return null;

  const moonX = solar.moonVector[0] * 2.1;
  const moonY = Math.max(36, solar.moonVector[1] * 2.1);
  const moonZ = solar.moonVector[2] * 2.1;
  const moonOpacity = Math.max(0, (1 - solar.daylightFactor * 1.1) * (1 - weather.cloudCoverPct / 115));

  return (
    <group>
      {showStars && <points geometry={starGeo} material={starMat} frustumCulled={false} />}

      {moonOpacity > 0.04 && (
        <mesh position={[moonX, moonY, moonZ]} frustumCulled={false}>
          <sphereGeometry args={[7.2, 12, 12]} />
          <meshBasicMaterial color="#E2E8F0" transparent opacity={moonOpacity} />
        </mesh>
      )}

      <instancedMesh
        ref={cloudMeshRef}
        args={[cloudGeo, cloudMat, cloudSeeds.length]}
        frustumCulled={false}
      />

      {rainActive && (
        <instancedMesh
          ref={rainRef}
          args={[UNIT_BOX_GEO, rainMat, rainCount]}
          frustumCulled={false}
        />
      )}
    </group>
  );
};

export const WeatherEffects3D = React.memo(WeatherEffects3DInner);

function clampVal(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
