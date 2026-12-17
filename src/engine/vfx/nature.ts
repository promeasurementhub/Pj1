// Natural motion layer: every value is an analytic function of the requested frame, never accumulated state.
// Leaves stay attached to their branches (no falling-leaf particle effect).
import * as THREE from "three";
import type { Vfx } from "./index";
import { pbrTexture } from "../tex/pbrAssets";

const WATER_UNIFORM = (value = 0) => ({ value });

export function dynamicWaterMaterial(options: { color?: string; opacity?: number; roughness?: number } = {}): THREE.MeshPhysicalMaterial {
  const uTime = WATER_UNIFORM();
  const material = new THREE.MeshPhysicalMaterial({
    color: options.color ?? "#63b8c4", roughness: options.roughness ?? 0.16, metalness: 0.12,
    transparent: (options.opacity ?? 0.92) < 1, opacity: options.opacity ?? 0.92,
    clearcoat: 1, clearcoatRoughness: 0.08, reflectivity: 0.9, ior: 1.333,
    side: THREE.DoubleSide, depthWrite: (options.opacity ?? 0.92) >= 0.9,
  });
  material.normalMap = pbrTexture("water_normal", [1, 1]);
  material.roughnessMap = pbrTexture("water_roughness", [1, 1]);
  material.normalScale.set(0.22, 0.22);
  material.userData.natureTime = uTime;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNatureTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uNatureTime; varying vec2 vNatureUv;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vNatureUv = uv;
        float broadWave = sin(position.x * 1.55 + uNatureTime * 1.35) * cos(position.y * 1.2 - uNatureTime * 0.82);
        float fineWave = sin(position.x * 8.0 + position.y * 5.0 + uNatureTime * 2.25);
        transformed.z += broadWave * 0.012 + fineWave * 0.0035;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uNatureTime; varying vec2 vNatureUv;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float ringRadius = length((vNatureUv - 0.5) * vec2(1.0, 0.78));
        float ripple = sin(ringRadius * 145.0 - uNatureTime * 4.4 + sin(vNatureUv.x * 19.0) * 1.8);
        float crossWave = sin(vNatureUv.x * 92.0 + uNatureTime * 1.7) * cos(vNatureUv.y * 76.0 - uNatureTime * 1.25);
        float glint = pow(max(0.0, ripple * 0.5 + crossWave * 0.22 + 0.24), 5.0);
        diffuseColor.rgb *= 0.975 + 0.035 * crossWave;
        diffuseColor.rgb += vec3(glint * 0.12, glint * 0.17, glint * 0.19);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor - 0.045 * abs(sin(vNatureUv.x * 70.0 + uNatureTime * 1.8)), 0.035, 1.0);`);
  };
  material.customProgramCacheKey = () => "nature-dynamic-water-v2";
  return material;
}

export function addWindGrassPatch(scene: THREE.Scene, x: number, z: number, width: number, depth: number, count: number, seed: number): THREE.InstancedMesh {
  // Two crossing tapered blades form one tuft. Shader bending is attached to each blade's instance position.
  const vertices = new Float32Array([
    -0.10, 0, 0, 0.10, 0, 0, 0.015, 0.92, 0,
    0, 0, -0.10, 0, 0, 0.10, 0, 0.92, 0.015,
  ]);
  const uvs = new Float32Array([0, 0, 1, 0, 0.53, 1, 0, 0, 1, 0, 0.53, 1]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex([0, 1, 2, 3, 4, 5]);
  geo.computeVertexNormals();
  const uTime = WATER_UNIFORM();
  const material = new THREE.MeshStandardMaterial({
    color: "#77a94f", roughness: 0.96, metalness: 0, side: THREE.DoubleSide,
    map: pbrTexture("grass_basecolor", [1, 1]), normalMap: pbrTexture("grass_normal", [1, 1]),
    roughnessMap: pbrTexture("grass_roughness", [1, 1]),
  });
  material.userData.natureTime = uTime;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNatureTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uNatureTime;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float tuftPhase = instanceMatrix[3].x * 0.47 + instanceMatrix[3].z * 0.31;
        #else
          float tuftPhase = 0.0;
        #endif
        float tipMask = uv.y;
        float breeze = sin(uNatureTime * 1.75 + tuftPhase) * 0.12 + sin(uNatureTime * 0.73 + tuftPhase * 1.8) * 0.055;
        transformed.x += breeze * tipMask;
        transformed.z += cos(uNatureTime * 1.32 + tuftPhase) * 0.07 * tipMask;`);
  };
  material.customProgramCacheKey = () => "nature-wind-grass-v1";
  const mesh = new THREE.InstancedMesh(geo, material, count);
  mesh.frustumCulled = false;
  const rnd = (n: number) => {
    const v = Math.sin((seed + n * 97.31) * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  };
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    dummy.position.set((rnd(i + 1) - 0.5) * width, 0.035, (rnd(i + 31) - 0.5) * depth);
    dummy.rotation.y = rnd(i + 67) * Math.PI * 2;
    const scale = 0.42 + rnd(i + 101) * 0.8;
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
    const tint = 0.82 + rnd(i + 151) * 0.34;
    mesh.setColorAt(i, new THREE.Color("#70a64a").multiplyScalar(tint));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.position.set(x, 0, z);
  mesh.userData.natureGrass = true;
  mesh.castShadow = true;
  scene.add(mesh);
  return mesh;
}

export function createNatureAnimator(scene: THREE.Scene, seed: number): Vfx {
  const wind: { object: THREE.Object3D; phase: number; strength: number; speed: number; baseX: number; baseZ: number }[] = [];
  const uniforms: { value: number }[] = [];
  const spin: { object: THREE.Object3D; speed: number; axis: "x" | "y" | "z"; phase: number }[] = [];
  const lights: { object: THREE.Light; base: number; phase: number }[] = [];
  let index = 0;
  scene.traverse((object) => {
    const windData = object.userData.natureWind as { strength?: number; speed?: number; phase?: number } | undefined;
    if (windData) wind.push({
      object, phase: windData.phase ?? ((seed + index * 37) % 997) * 0.031,
      strength: windData.strength ?? 1, speed: windData.speed ?? 1,
      baseX: object.rotation.x, baseZ: object.rotation.z,
    });
    const spinData = object.userData.natureSpin as { speed?: number; axis?: "x" | "y" | "z"; phase?: number } | undefined;
    if (spinData) spin.push({ object, speed: spinData.speed ?? 1, axis: spinData.axis ?? "y", phase: spinData.phase ?? index * 0.7 });
    const lightData = object.userData.natureLight as { base?: number; phase?: number } | undefined;
    if ((object as THREE.Light).isLight && lightData) lights.push({ object: object as THREE.Light, base: lightData.base ?? (object as THREE.Light).intensity, phase: lightData.phase ?? index * 0.41 });
    const collect = (material: THREE.Material) => {
      const u = (material as THREE.Material & { userData: { natureTime?: { value: number } } }).userData?.natureTime;
      if (u && !uniforms.includes(u)) uniforms.push(u);
    };
    const m = (object as THREE.Mesh).material;
    if (m) (Array.isArray(m) ? m : [m]).forEach(collect);
    index++;
  });
  const sky = scene.children.find((o) => (o as THREE.Mesh).isMesh && (o as THREE.Mesh).material && (o as THREE.Mesh).material instanceof THREE.ShaderMaterial && (o as THREE.Mesh).material.userData.isNatureSky) as THREE.Mesh | undefined;
  const skyTime = sky ? (sky.material as THREE.ShaderMaterial).uniforms.uNatureTime as { value: number } | undefined : undefined;
  if (skyTime && !uniforms.includes(skyTime)) uniforms.push(skyTime);
  const update = (frame: number) => {
    const t = frame / 30;
    const gust = Math.sin(t * 0.19 + seed * 0.01) * 0.55 + Math.sin(t * 0.47 + 1.2) * 0.28 + Math.sin(t * 1.1 + 2.4) * 0.17;
    for (const q of wind) {
      const breeze = gust * q.strength;
      q.object.rotation.z = q.baseZ + Math.sin(t * q.speed * 1.35 + q.phase) * 0.028 * breeze;
      q.object.rotation.x = q.baseX + Math.cos(t * q.speed + q.phase * 1.37) * 0.018 * breeze;
    }
    for (const q of spin) q.object.rotation[q.axis] = t * q.speed + q.phase;
    for (const q of lights) q.object.intensity = q.base * (0.985 + 0.015 * Math.sin(t * 1.15 + q.phase) + 0.008 * Math.sin(t * 3.7 + q.phase * 1.7));
    for (const u of uniforms) u.value = t;
  };
  update(0);
  return { object: new THREE.Group(), update: (f) => update(f) };
}
