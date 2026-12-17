// High-resolution PBR textures are preloaded before the render engine is created.
// A cached source texture is cloned per material so independent repeat settings never fight.
import * as THREE from "three";

const ASSETS = [
  "road_asphalt_basecolor", "road_asphalt_normal", "road_asphalt_roughness",
  "wet_asphalt_basecolor", "wet_asphalt_normal", "wet_asphalt_roughness",
  "wet_concrete_basecolor", "wet_concrete_normal", "wet_concrete_roughness",
  "concrete_basecolor", "concrete_normal", "concrete_roughness",
  "grass_basecolor", "grass_normal", "grass_roughness",
  "tree_bark_basecolor", "tree_bark_normal", "tree_bark_roughness",
  "foliage_basecolor", "foliage_normal", "foliage_roughness",
  "water_normal", "water_roughness",
] as const;

const source = new Map<string, THREE.Texture>();
const clones = new Map<string, THREE.Texture>();
let preloadPromise: Promise<void> | null = null;

export function preloadPbrAssets(): Promise<void> {
  if (preloadPromise) return preloadPromise;
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin("anonymous");
  preloadPromise = Promise.all(ASSETS.map(async (name) => {
    const texture = await loader.loadAsync(`/nature-pbr/${name}.jpg`);
    texture.colorSpace = name.endsWith("_basecolor") ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    source.set(name, texture);
  })).then(() => undefined).catch((error) => {
    // Keep the procedural material path available when a deployment does not copy the public asset folder.
    console.warn("[nature-pbr] High-resolution PBR pack could not be fully loaded; using procedural fallbacks.", error);
    source.clear();
  });
  return preloadPromise;
}

export function pbrTexture(name: string, repeat: [number, number] = [1, 1]): THREE.Texture | null {
  const base = source.get(name);
  if (!base) return null;
  const key = `${name}:${repeat[0]}:${repeat[1]}`;
  const cached = clones.get(key);
  if (cached) return cached;
  const texture = base.clone();
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.userData.sharedPbr = true;
  texture.needsUpdate = true;
  clones.set(key, texture);
  return texture;
}

export function applyPbrSet(material: THREE.MeshStandardMaterial, prefix: string, repeat: [number, number]): THREE.MeshStandardMaterial {
  const map = pbrTexture(`${prefix}_basecolor`, repeat);
  const normal = pbrTexture(`${prefix}_normal`, repeat);
  const roughness = pbrTexture(`${prefix}_roughness`, repeat);
  if (map) material.map = map;
  if (normal) material.normalMap = normal;
  if (roughness) material.roughnessMap = roughness;
  if (map || normal || roughness) material.needsUpdate = true;
  return material;
}

export function disposePbrAssets(): void {
  for (const texture of clones.values()) texture.dispose();
  for (const texture of source.values()) texture.dispose();
  clones.clear(); source.clear(); preloadPromise = null;
}
