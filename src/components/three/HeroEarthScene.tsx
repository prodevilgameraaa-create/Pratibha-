import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Line, Stars } from '@react-three/drei';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as THREE from 'three';
import earthCloudsUrl from '../../assets/earth/earth_clouds.png';
import earthDayUrl from '../../assets/earth/earth_day.jpg';
import earthLightsUrl from '../../assets/earth/earth_lights.png';
import earthNormalUrl from '../../assets/earth/earth_normal.jpg';
import earthSpecularUrl from '../../assets/earth/earth_specular.jpg';
import { ILLUSTRATIVE_INDIA_BEACONS, latLonToVector3 } from './earthTextures.ts';
import { createSoftwareAfterDraw, inspectWebGLCapabilities } from './webglUtils.ts';

interface HeroEarthSceneProps {
  reducedMotion?: boolean;
  scrollProgressRef?: React.MutableRefObject<number>;
  showOrbitingNodes?: boolean;
  introMode?: boolean;
}

const EARTH_RADIUS = 1.68;
// Rotate sphere around Y by -2.932 rad so India (~78°E) faces +Z initially
const INDIA_FRONT_YAW = -2.932;
const SUN_POSITION: [number, number, number] = [5.2, 2.2, 4.0];
const SUN_DIRECTION = new THREE.Vector3(...SUN_POSITION).normalize();

const ATMOSPHERE_VERTEX = /* glsl */ `
  varying vec3 vViewNormal;
  varying vec3 vWorldNormal;
  void main() {
    vViewNormal = normalize(normalMatrix * normal);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const ATMOSPHERE_FRAGMENT = /* glsl */ `
  uniform vec3 uSunDir;
  varying vec3 vViewNormal;
  varying vec3 vWorldNormal;
  void main() {
    float rim = pow(clamp(0.66 - dot(vViewNormal, vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 3.1);
    float sunLit = smoothstep(-0.35, 0.45, dot(normalize(vWorldNormal), normalize(uSunDir)));
    vec3 dayAtmo = vec3(0.24, 0.66, 1.0);
    vec3 twilightAtmo = vec3(0.14, 0.34, 0.72);
    vec3 glowColor = mix(twilightAtmo, dayAtmo, sunLit);
    float alpha = rim * (0.20 + 0.80 * sunLit) * 0.90;
    gl_FragColor = vec4(glowColor * alpha, alpha);
  }
`;

const LIMB_HAZE_FRAGMENT = /* glsl */ `
  uniform vec3 uSunDir;
  varying vec3 vViewNormal;
  varying vec3 vWorldNormal;
  void main() {
    float fresnel = pow(1.0 - max(0.0, dot(vViewNormal, vec3(0.0, 0.0, 1.0))), 3.7);
    float sunLit = smoothstep(-0.28, 0.40, dot(normalize(vWorldNormal), normalize(uSunDir)));
    vec3 hazeColor = mix(vec3(0.16, 0.42, 0.85), vec3(0.38, 0.82, 1.0), sunLit);
    gl_FragColor = vec4(hazeColor, fresnel * (0.12 + 0.40 * sunLit));
  }
`;

interface EarthTextureBundle {
  dayMap: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  cloudMap: THREE.Texture;
  nightMap: THREE.Texture;
  dispose: () => void;
}

function loadTextureAsync(
  loader: THREE.TextureLoader,
  url: string,
  colorSpace: THREE.ColorSpace,
  anisotropy: number,
): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = colorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = anisotropy;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      (err) => reject(err),
    );
  });
}

function loadImageAsync(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

function deriveRoughnessFromSpecular(
  img: HTMLImageElement,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width || 1024;
  canvas.height = img.naturalHeight || img.height || 512;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    // Specular map: bright (255) = ocean, dark (0) = land.
    // Roughness map: ocean -> ~68 (0.27 gentle sun glint), land -> ~226 (0.89 matte).
    const spec = data[i] / 255;
    const rough = Math.round(226 - spec * (226 - 68));
    data[i] = rough;
    data[i + 1] = rough;
    data[i + 2] = rough;
    data[i + 3] = 255;
  }
  ctx.putImageData(imageData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function deriveCloudRgbaTexture(
  img: HTMLImageElement,
  anisotropy: number,
): THREE.CanvasTexture {
  const w = img.naturalWidth || img.width || 1024;
  const h = img.naturalHeight || img.height || 512;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  // Respect BOTH RGB luminance and PNG alpha channel so indexed/RGBA cloud maps stay silky-smooth
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const lum = (data[i] + data[i + 1] + data[i + 2]) / (3 * 255);
    const srcAlpha = data[i + 3] / 255;
    const cloudIntensity = Math.pow(lum * srcAlpha, 0.95);
    data[i] = 248;
    data[i + 1] = 252;
    data[i + 2] = 255;
    data[i + 3] = Math.min(255, Math.round(cloudIntensity * 225));
  }
  ctx.putImageData(imageData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function SoftwareWebGLPacer({ enabled }: { enabled: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);

  useEffect(() => {
    if (!enabled) return;
    const afterDraw = createSoftwareAfterDraw(gl);
    let disposed = false;

    const step = () => {
      if (disposed) return;
      invalidate();
      afterDraw.schedule(step);
    };
    afterDraw.schedule(step);

    return () => {
      disposed = true;
      afterDraw.cancel();
    };
  }, [enabled, gl, invalidate]);

  return null;
}

function RealEarthSurface({
  textures,
  segments,
  isSoftwareGl,
  cloudsRef,
}: {
  textures: EarthTextureBundle;
  segments: number;
  isSoftwareGl: boolean;
  cloudsRef: React.MutableRefObject<THREE.Mesh | null>;
}) {
  const invalidate = useThree((s) => s.invalidate);

  const surfaceMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: textures.dayMap,
      normalMap: textures.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: textures.roughnessMap,
      roughness: 1.0,
      metalness: 0.04,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uNightMap = { value: textures.nightMap };
      shader.uniforms.uSunDir = { value: SUN_DIRECTION.clone() };

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vEarthWorldNormal;`,
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vEarthWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform sampler2D uNightMap;
           uniform vec3 uSunDir;
           varying vec3 vEarthWorldNormal;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           #ifdef USE_MAP
             float sunDot = dot(normalize(vEarthWorldNormal), normalize(uSunDir));
             float nightMask = smoothstep(0.08, -0.22, sunDot);
             vec3 cityLights = texture2D(uNightMap, vMapUv).rgb;
             totalEmissiveRadiance += cityLights * nightMask * 1.4;
           #endif`,
        );
    };

    mat.customProgramCacheKey = () => 'pratibha-nasa-earth-v2';
    return mat;
  }, [textures]);

  useEffect(() => {
    invalidate();
    return () => {
      surfaceMaterial.dispose();
    };
  }, [invalidate, surfaceMaterial]);

  return (
    <>
      <mesh
        material={surfaceMaterial}
        receiveShadow={!isSoftwareGl}
        castShadow={!isSoftwareGl}
      >
        <sphereGeometry args={[EARTH_RADIUS, segments, segments]} />
      </mesh>

      <mesh ref={cloudsRef}>
        <sphereGeometry args={[EARTH_RADIUS * 1.013, segments, segments]} />
        <meshStandardMaterial
          map={textures.cloudMap}
          transparent
          opacity={0.78}
          depthWrite={false}
          roughness={0.95}
          metalness={0}
        />
      </mesh>
    </>
  );
}

function OrbitalSkillSatellites({
  enabled,
}: {
  enabled: boolean;
}) {
  const orbitGroupRef = useRef<THREE.Group | null>(null);
  const { gl, scene } = useThree();

  // RoomEnvironment PMREM so metallic skill satellites pick up clean studio specular highlights
  useEffect(() => {
    if (!enabled) return;
    const pmrem = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    const prevEnv = scene.environment;
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.45;
    return () => {
      scene.environment = prevEnv;
      scene.environmentIntensity = 1;
      envTarget.dispose();
      roomEnv.dispose();
      pmrem.dispose();
    };
  }, [enabled, gl, scene]);

  const { ringPoints, satelliteAngles } = useMemo(() => {
    const pts: Array<[number, number, number]> = [];
    const radius = EARTH_RADIUS * 1.42;
    const segs = 72;
    for (let i = 0; i <= segs; i += 1) {
      const a = (i / segs) * Math.PI * 2;
      pts.push([Math.cos(a) * radius, Math.sin(a * 2) * 0.14, Math.sin(a) * radius]);
    }
    const angles = [0, 1.25, 2.51, 3.77, 5.02];
    return { ringPoints: pts, satelliteAngles: angles };
  }, []);

  useFrame((_, rawDelta) => {
    if (!enabled || !orbitGroupRef.current) return;
    const dt = Math.min(0.1, rawDelta);
    orbitGroupRef.current.rotation.y += dt * 0.16;
  });

  if (!enabled) return null;

  const radius = EARTH_RADIUS * 1.42;

  return (
    <group ref={orbitGroupRef} rotation={[0.38, 0.2, -0.26]}>
      <Line
        points={ringPoints}
        color="#22D3EE"
        lineWidth={1.1}
        transparent
        opacity={0.34}
      />

      {satelliteAngles.map((angle, idx) => {
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle * 2) * 0.14;
        const z = Math.sin(angle) * radius;
        const isCyan = idx % 2 === 0;
        const color = isCyan ? '#22D3EE' : '#A78BFA';
        return (
          <group key={idx} position={[x, y, z]}>
            <mesh rotation={[idx * 0.7, idx * 0.5, 0]}>
              {idx % 3 === 0 ? (
                <octahedronGeometry args={[0.075, 0]} />
              ) : idx % 3 === 1 ? (
                <icosahedronGeometry args={[0.07, 0]} />
              ) : (
                <boxGeometry args={[0.095, 0.095, 0.095]} />
              )}
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={0.45}
                metalness={0.85}
                roughness={0.18}
              />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.125, 0.009, 8, 28]} />
              <meshBasicMaterial color={color} transparent opacity={0.55} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

interface EarthSystemProps {
  isLowEnd: boolean;
  isSoftwareGl: boolean;
  showOrbitingNodes: boolean;
  introMode: boolean;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  scrollProgressRef: React.MutableRefObject<number>;
}

function EarthSystem({
  isLowEnd,
  isSoftwareGl,
  showOrbitingNodes,
  introMode,
  pointerRef,
  scrollProgressRef,
}: EarthSystemProps) {
  const earthGroupRef = useRef<THREE.Group | null>(null);
  const cloudsRef = useRef<THREE.Mesh | null>(null);
  const particlesRef = useRef<THREE.Points | null>(null);
  const beaconMeshesRef = useRef<Array<THREE.Mesh | null>>([]);
  const dampedPointer = useRef({ x: 0, y: 0 });
  const dampedScroll = useRef(0);
  const spinAngle = useRef(0);

  const { camera, gl, invalidate } = useThree();
  const [textures, setTextures] = useState<EarthTextureBundle | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loader = new THREE.TextureLoader();
    const maxAnisotropy = Math.min(isLowEnd ? 4 : 8, gl.capabilities.getMaxAnisotropy());

    Promise.all([
      loadTextureAsync(loader, earthDayUrl, THREE.SRGBColorSpace, maxAnisotropy),
      loadTextureAsync(loader, earthNormalUrl, THREE.NoColorSpace, maxAnisotropy),
      loadImageAsync(earthSpecularUrl).then((img) =>
        deriveRoughnessFromSpecular(img, maxAnisotropy),
      ),
      loadImageAsync(earthCloudsUrl).then((img) =>
        deriveCloudRgbaTexture(img, maxAnisotropy),
      ),
      loadTextureAsync(loader, earthLightsUrl, THREE.SRGBColorSpace, maxAnisotropy),
    ])
      .then(([dayMap, normalMap, roughnessMap, cloudMap, nightMap]) => {
        const bundle: EarthTextureBundle = {
          dayMap,
          normalMap,
          roughnessMap,
          cloudMap,
          nightMap,
          dispose: () => {
            dayMap.dispose();
            normalMap.dispose();
            roughnessMap.dispose();
            cloudMap.dispose();
            nightMap.dispose();
          },
        };
        if (cancelled) {
          bundle.dispose();
          return;
        }
        setTextures(bundle);
        invalidate();
      })
      .catch(() => {
        // Keep subtle fallback sphere if an unexpected decode error occurs
      });

    return () => {
      cancelled = true;
    };
  }, [gl, invalidate, isLowEnd]);

  useEffect(() => {
    return () => {
      textures?.dispose();
    };
  }, [textures]);

  const segments = isLowEnd ? 40 : 72;

  const atmosphereMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: SUN_DIRECTION.clone() },
        },
        vertexShader: ATMOSPHERE_VERTEX,
        fragmentShader: ATMOSPHERE_FRAGMENT,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );

  const limbHazeMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: SUN_DIRECTION.clone() },
        },
        vertexShader: ATMOSPHERE_VERTEX,
        fragmentShader: LIMB_HAZE_FRAGMENT,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );

  // Soft circular radial glow sprite for orbital stardust particles
  const particleSprite = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const gctx = c.getContext('2d')!;
    const grad = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(224,242,254,0.85)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);

  // Subtle orbital micro-particles surrounding Earth
  const particleGeometry = useMemo(() => {
    const count = isLowEnd ? 44 : 110;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const cCyan = new THREE.Color('#22D3EE');
    const cViolet = new THREE.Color('#A78BFA');
    const cWhite = new THREE.Color('#E2E8F0');

    for (let i = 0; i < count; i += 1) {
      const r = EARTH_RADIUS * (1.30 + ((i * 19) % 11) * 0.045);
      const theta = i * 2.39996;
      const ySpread = Math.sin(i * 1.7) * 0.85;
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = ySpread;
      positions[i * 3 + 2] = Math.sin(theta) * r;

      const c = i % 3 === 0 ? cCyan : i % 3 === 1 ? cViolet : cWhite;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [isLowEnd]);

  useEffect(() => {
    return () => {
      atmosphereMaterial.dispose();
      limbHazeMaterial.dispose();
      particleGeometry.dispose();
      particleSprite.dispose();
    };
  }, [atmosphereMaterial, limbHazeMaterial, particleGeometry, particleSprite]);

  const beaconTransforms = useMemo(() => {
    return ILLUSTRATIVE_INDIA_BEACONS.map((beacon) => {
      const pos = latLonToVector3(beacon.lat, beacon.lon, EARTH_RADIUS * 1.011);
      const normal = new THREE.Vector3(...pos).normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
      return { beacon, pos, quat };
    });
  }, []);

  useFrame((state, rawDelta) => {
    const dt = Math.min(0.1, rawDelta);
    const elapsed = state.clock.elapsedTime;

    dampedPointer.current.x = THREE.MathUtils.damp(
      dampedPointer.current.x,
      pointerRef.current.x,
      4.0,
      dt,
    );
    dampedPointer.current.y = THREE.MathUtils.damp(
      dampedPointer.current.y,
      pointerRef.current.y,
      4.0,
      dt,
    );
    dampedScroll.current = THREE.MathUtils.damp(
      dampedScroll.current,
      scrollProgressRef.current,
      3.5,
      dt,
    );

    spinAngle.current += dt * (introMode ? 0.085 : 0.065);

    if (earthGroupRef.current) {
      earthGroupRef.current.rotation.y =
        INDIA_FRONT_YAW + spinAngle.current + dampedPointer.current.x * 0.28;
      earthGroupRef.current.rotation.x = 0.20 - dampedPointer.current.y * 0.16;
    }

    if (cloudsRef.current) {
      cloudsRef.current.rotation.y = elapsed * 0.022;
    }

    if (particlesRef.current) {
      particlesRef.current.rotation.y = -elapsed * 0.04;
      particlesRef.current.rotation.z = Math.sin(elapsed * 0.15) * 0.05;
    }

    for (let i = 0; i < beaconMeshesRef.current.length; i += 1) {
      const ring = beaconMeshesRef.current[i];
      if (!ring) continue;
      const pulse = 0.88 + Math.sin(elapsed * 2.4 + i * 0.9) * 0.25;
      ring.scale.set(pulse, pulse, 1);
    }

    const s = dampedScroll.current;
    const baseRadius = introMode ? 5.25 : showOrbitingNodes ? 6.15 : 5.6;
    const camAngle = s * 1.15;
    const camRadius = THREE.MathUtils.lerp(baseRadius, 4.85, s);
    const camX = Math.sin(camAngle) * camRadius * 0.52 + dampedPointer.current.x * 0.18;
    const camY = THREE.MathUtils.lerp(0.24, 1.05, s) - dampedPointer.current.y * 0.12;
    const camZ = Math.cos(camAngle) * camRadius;
    camera.position.set(camX, camY, camZ);
    camera.lookAt(0, 0, 0);
  });

  return (
    <>
      <color attach="background" args={['#050816']} />

      {/* Realistic Orbital Solar Key + Soft Space Ambient + Deep-Space Rim */}
      <ambientLight intensity={0.24} color="#9db4d8" />
      <hemisphereLight args={['#38bdf8', '#07142b', 0.38]} />
      <directionalLight
        position={SUN_POSITION}
        intensity={3.15}
        color="#fff8ea"
        castShadow={!isSoftwareGl}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-4.5, -1.5, -4.0]} intensity={0.42} color="#1e3a8a" />

      {/* Distant Starfield */}
      <Stars
        radius={42}
        depth={26}
        count={isLowEnd ? 450 : 1400}
        factor={2.7}
        saturation={0.25}
        fade
        speed={0.3}
      />

      {/* Orbital Particles around Earth */}
      <points ref={particlesRef} geometry={particleGeometry}>
        <pointsMaterial
          map={particleSprite}
          size={isLowEnd ? 0.08 : 0.068}
          vertexColors
          transparent
          opacity={0.76}
          alphaTest={0.01}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Outer Atmospheric Rayleigh Scatter Halo */}
      <mesh material={atmosphereMaterial} scale={[1.135, 1.135, 1.135]}>
        <sphereGeometry args={[EARTH_RADIUS, segments, segments]} />
      </mesh>

      {/* Rotating Earth Assembly */}
      <group ref={earthGroupRef} rotation={[0.20, INDIA_FRONT_YAW, 0]}>
        {textures ? (
          <RealEarthSurface
            textures={textures}
            segments={segments}
            isSoftwareGl={isSoftwareGl}
            cloudsRef={cloudsRef}
          />
        ) : (
          <mesh>
            <sphereGeometry args={[EARTH_RADIUS, segments, segments]} />
            <meshStandardMaterial color="#0b3664" roughness={0.75} metalness={0.05} />
          </mesh>
        )}

        {/* Inner Atmospheric Limb Haze */}
        <mesh material={limbHazeMaterial} scale={[1.015, 1.015, 1.015]}>
          <sphereGeometry args={[EARTH_RADIUS, segments, segments]} />
        </mesh>

        {/* Subtle Illuminated Illustrative Points around India */}
        {beaconTransforms.map(({ beacon, pos, quat }, idx) => (
          <group key={beacon.name} position={pos} quaternion={quat}>
            <mesh>
              <sphereGeometry args={[0.021, 10, 10]} />
              <meshBasicMaterial color={beacon.color} />
            </mesh>
            <mesh
              ref={(el) => {
                beaconMeshesRef.current[idx] = el;
              }}
            >
              <ringGeometry args={[0.030, 0.048, 18]} />
              <meshBasicMaterial
                color={beacon.color}
                transparent
                opacity={0.70}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Optional Orbiting Skill Satellites & Connection Arc Ring */}
      <OrbitalSkillSatellites enabled={showOrbitingNodes} />
    </>
  );
}

export default function HeroEarthScene({
  reducedMotion = false,
  scrollProgressRef,
  showOrbitingNodes = false,
  introMode = false,
}: HeroEarthSceneProps) {
  const caps = useMemo(() => inspectWebGLCapabilities(), []);
  const [contextLost, setContextLost] = useState(false);
  const internalScrollRef = useRef(0);
  const effectiveScrollRef = scrollProgressRef ?? internalScrollRef;
  const pointerRef = useRef({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      pointerRef.current.x = THREE.MathUtils.clamp(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -1,
        1,
      );
      pointerRef.current.y = THREE.MathUtils.clamp(
        -(((e.clientY - rect.top) / rect.height) * 2 - 1),
        -1,
        1,
      );
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  if (reducedMotion || !caps.supported || contextLost) {
    return (
      <div
        className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl bg-[#050816]"
        data-testid="hero-earth-fallback"
      >
        <svg
          viewBox="0 0 400 400"
          className="h-72 w-72 sm:h-80 sm:w-80"
          role="img"
          aria-label="Static Earth globe showing continents and illustrative India markers"
        >
          <defs>
            <radialGradient id="earthOceanGrad" cx="62%" cy="38%" r="68%">
              <stop offset="0%" stopColor="#1d6fa5" />
              <stop offset="55%" stopColor="#0d4477" />
              <stop offset="100%" stopColor="#05132b" />
            </radialGradient>
            <radialGradient id="earthAtmoGlow" cx="50%" cy="50%" r="52%">
              <stop offset="76%" stopColor="#22D3EE" stopOpacity="0" />
              <stop offset="94%" stopColor="#38BDF8" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
            </radialGradient>
            <clipPath id="earthDiscClip">
              <circle cx="200" cy="200" r="134" />
            </clipPath>
          </defs>
          <circle cx="200" cy="200" r="154" fill="url(#earthAtmoGlow)" />
          <circle
            cx="200"
            cy="200"
            r="134"
            fill="url(#earthOceanGrad)"
            stroke="#38BDF8"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
          <g clipPath="url(#earthDiscClip)">
            <path
              d="M95,120 C125,95 180,95 235,105 C265,112 292,135 280,165 C265,180 245,185 232,174 C222,192 214,220 203,234 C192,216 184,195 178,180 C162,175 144,180 130,196 C125,228 112,265 92,268 C78,242 74,175 95,120 Z"
              fill="#3d7348"
              opacity="0.92"
            />
            <path
              d="M150,126 C185,122 228,128 258,142 C240,158 205,155 182,146 Z"
              fill="#8b7355"
              opacity="0.72"
            />
            <ellipse cx="165" cy="145" rx="68" ry="14" fill="#F8FAFC" opacity="0.18" />
            <ellipse cx="225" cy="220" rx="54" ry="11" fill="#F8FAFC" opacity="0.16" />
          </g>
          <circle cx="202" cy="186" r="3.5" fill="#22D3EE" />
          <circle cx="195" cy="200" r="3" fill="#A78BFA" />
          <circle cx="206" cy="212" r="3" fill="#22D3EE" />
          <circle cx="213" cy="196" r="3" fill="#38BDF8" />
        </svg>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative h-full w-full" data-testid="hero-earth-canvas">
      <Canvas
        dpr={caps.isSoftwareGl ? 1 : caps.isLowEnd ? 1.25 : [1, 2]}
        frameloop={caps.isSoftwareGl ? 'demand' : 'always'}
        shadows={!caps.isSoftwareGl}
        camera={{ position: [0, 0.24, 5.6], fov: 40, near: 0.1, far: 120 }}
        gl={{
          antialias: !caps.isSoftwareGl,
          powerPreference: 'high-performance',
          alpha: false,
        }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.08;
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.domElement.addEventListener(
            'webglcontextlost',
            (e) => {
              e.preventDefault();
              setContextLost(true);
            },
            false,
          );
        }}
      >
        <SoftwareWebGLPacer enabled={caps.isSoftwareGl} />
        <EarthSystem
          isLowEnd={caps.isLowEnd}
          isSoftwareGl={caps.isSoftwareGl}
          showOrbitingNodes={showOrbitingNodes}
          introMode={introMode}
          pointerRef={pointerRef}
          scrollProgressRef={effectiveScrollRef}
        />
      </Canvas>
    </div>
  );
}
