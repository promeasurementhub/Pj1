// Custom environments for Yawns Turn You Into Zombies.
// All geometry is assembled from Three.js primitives so the project has no external model dependency.
import * as THREE from "three";
import { concreteMaterial, grassMaterial, paintedMetalMaterial, paverMaterial, plasterMaterial, woodMaterial } from "./detailKit";
import { addWindGrassPatch, dynamicWaterMaterial } from "../vfx/nature";
import { applyPbrSet } from "../tex/pbrAssets";

type Mode = "schoolExterior" | "classroom" | "waterTower" | "bedroom";
const mat = (color: string, roughness = 0.86, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

function box(scene: THREE.Scene, size: [number, number, number], pos: [number, number, number], color: string, opts: { roughness?: number; metalness?: number; rotation?: [number, number, number] } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat(color, opts.roughness, opts.metalness));
  m.position.set(...pos);
  if (opts.rotation) m.rotation.set(...opts.rotation);
  m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
}
function cylinder(scene: THREE.Scene, radiusTop: number, radiusBottom: number, height: number, pos: [number, number, number], color: string, radial = 20, metalness = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radial), mat(color, 0.62, metalness));
  m.position.set(...pos); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
}
function glowBox(scene: THREE.Scene, size: [number, number, number], pos: [number, number, number], color: string, intensity = 1.0) {
  const material = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.36 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...pos); mesh.castShadow = false; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}

function texturedPlane(scene: THREE.Scene, width: number, depth: number, y: number, material: THREE.Material, x = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, y, z); mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
function between(scene: THREE.Scene, a: THREE.Vector3, b: THREE.Vector3, radius: number, material: THREE.Material) {
  const d = new THREE.Vector3().subVectors(b, a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, d.length(), 8), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
function addCampusTree(scene: THREE.Scene, x: number, z: number, seed: number, palm = false) {
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(palm ? 0.22 : 0.42, palm ? 0.38 : 0.62, palm ? 8.2 : 4.8, 9), mat("#ffffff", 0.98));
  trunk.position.set(x, palm ? 4.1 : 2.4, z); trunk.castShadow = true; scene.add(trunk);
  const leafColors = ["#356b43", "#4f8550", "#69965a", "#82a45f"];
  const sharedFoliage = applyPbrSet(mat("#ffffff", 0.96), "foliage", [1, 1]);
  const leafMats = leafColors.map((color) => { const m = sharedFoliage.clone(); m.color.set(color); return m; });
  const sharedBark = applyPbrSet(mat("#ffffff", 0.98), "tree_bark", [1, 2]);
  trunk.material = sharedBark;
  const canopy = new THREE.Group();
  canopy.position.set(x, palm ? 8.15 : 5.05, z);
  canopy.userData.natureWind = { strength: palm ? 1.5 : 1.0, speed: palm ? 0.68 : 0.9, phase: seed * 0.17 };
  if (palm) {
    const crown = new THREE.Vector3(0, 0, 0), r = 6.8;
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9 + seed * 0.17;
      const tip = new THREE.Vector3(Math.cos(a) * r, -1.25 + Math.sin(i * 1.7) * 0.65, Math.sin(a) * r);
      const d = tip.clone().sub(crown);
      const frond = new THREE.Group();
      frond.userData.natureWind = { strength: 0.46, speed: 0.88 + (i % 3) * 0.07, phase: seed * 0.11 + i * 1.73 };
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, d.length(), 7), leafMats[i % leafMats.length]);
      branch.position.copy(tip).multiplyScalar(0.5); branch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); frond.add(branch);
      for (let j = 1; j <= 5; j++) {
        const t = j / 6, px = Math.cos(a) * r * t, pz = Math.sin(a) * r * t;
        const leaflet = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 4), leafMats[(i + j) % leafMats.length]);
        leaflet.position.set(px, -0.45 - t * 0.55, pz); leaflet.rotation.set(Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7); frond.add(leaflet);
      }
      canopy.add(frond);
    }
  } else {
    for (let k = 0; k < 8; k++) {
      const branch = new THREE.Group();
      branch.position.set(Math.sin(k * 2.4) * 1.45, (k % 2) * 0.75, Math.cos(k * 2.4) * 1.25);
      branch.userData.natureWind = { strength: 0.28 + (k % 3) * 0.055, speed: 0.92 + k * 0.028, phase: seed * 0.09 + k * 1.41 };
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9 + (k % 3) * 0.38, 1), leafMats[(k + seed) % leafMats.length]);
      crown.castShadow = true; crown.receiveShadow = true; branch.add(crown); canopy.add(branch);
    }
  }
  scene.add(canopy);
}
function addFlowerBed(scene: THREE.Scene, x: number, z: number, seed: number, width = 4.6, depth = 3.8) {
  const earth = box(scene, [width, 0.34, depth], [x, 0.18, z], "#5a6b4c");
  earth.material = grassMaterial(seed, [1.2, 1.2]);
  const shrubColors = ["#3e7348", "#568b4e", "#72985d"];
  const shrubMats = shrubColors.map((color) => applyPbrSet(mat(color, 0.98), "foliage", [1, 1]));
  const shrubGroup = new THREE.Group(); shrubGroup.position.set(x, 0, z);
  shrubGroup.userData.natureWind = { strength: 0.42, speed: 0.8, phase: seed * 0.13 };
  for (let i = 0; i < 7; i++) {
    const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42 + (i % 3) * 0.1, 1), shrubMats[i % shrubMats.length]);
    shrub.position.set(-width * 0.4 + i * width * 0.13, 0.62, i % 2 ? 0.5 : -0.55); shrub.castShadow = true; shrubGroup.add(shrub);
  }
  scene.add(shrubGroup);
  addWindGrassPatch(scene, x, z, width * 0.82, depth * 0.78, 56, seed + 231);
  const flowerColors = ["#f2c5bf", "#f3d990", "#d8d5ed", "#e58d79"];
  for (let i = 0; i < 12; i++) {
    const fx = x - width * 0.38 + (i % 6) * width * 0.15, fz = z - 1.15 + Math.floor(i / 6) * 1.75;
    const bloom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15 + (i % 3) * 0.035, 1), mat(flowerColors[(i + seed) % flowerColors.length], 0.62));
    bloom.position.set(fx, 0.86, fz); scene.add(bloom);
  }
}

function label(scene: THREE.Scene, text: string, width: number, height: number, pos: [number, number, number], bg: string, fg: string) {
  const canvas = document.createElement("canvas"); canvas.width = 1024; canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = fg; ctx.font = "bold 112px Arial, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(text, 512, 132, 960);
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  mesh.position.set(...pos); scene.add(mesh); return mesh;
}

function schoolExterior(scene: THREE.Scene) {
  box(scene, [72, 0.5, 82], [0, -0.28, -6], "#b9b7ad");
  texturedPlane(scene, 72, 82, -0.018, paverMaterial(701, "#aaa99f", "#656a66", [6, 7]), 0, -6);
  // Main school block, three storeys, with a covered entrance and subtly textured rendered plaster.
  const mainBlock = box(scene, [40, 15, 8], [0, 7.5, -30], "#e8e4d9");
  mainBlock.material = plasterMaterial("#e9e4d9", "#c9c2b4", 702, [3, 2]);
  box(scene, [42, 0.7, 9], [0, 15.05, -30], "#4d6877");
  box(scene, [40, 0.55, 9], [0, 0.3, -30], "#d4cbb8");
  for (let floor = 0; floor < 3; floor++) {
    const y = 3.1 + floor * 5.0;
    for (let x = -15; x <= 15; x += 6) {
      box(scene, [3.5, 2.6, 0.22], [x, y, -25.85], "#8fc5d0", { metalness: 0.12 });
      box(scene, [3.8, 0.18, 0.35], [x, y + 1.42, -25.7], "#f4f0e7");
      box(scene, [0.13, 2.8, 0.32], [x, y, -25.68], "#f6f0e5");
    }
    box(scene, [41, 0.28, 1.0], [0, y - 1.62, -25.55], "#d2c8b5");
    // Individual window sills, slim sun hoods and vertical mullions create a believable classroom facade.
    for (let x = -15; x <= 15; x += 6) {
      box(scene, [4.0, 0.18, 0.62], [x, y - 1.48, -25.36], "#c8c1b4");
      box(scene, [4.1, 0.12, 0.72], [x, y + 1.52, -25.36], "#f4efe4");
      for (const dx of [-1.7, 0, 1.7]) box(scene, [0.075, 2.6, 0.1], [x + dx, y, -25.38], "#e8e4d9", { metalness: 0.08 });
      if ((x + floor) % 2 === 0) {
        const ac = box(scene, [1.45, 0.7, 0.82], [x + 2.05, y - 1.55, -25.1], "#c4c8c4", { metalness: 0.16 });
        box(scene, [0.08, 0.48, 0.55], [x + 2.8, y - 1.55, -25.08], "#596b70", { metalness: 0.28 });
        for (let sl = 0; sl < 5; sl++) box(scene, [0.08, 0.045, 0.46], [x + 2.82, y - 1.72 + sl * 0.085, -25.08], "#d4d9d4", { metalness: 0.32 });
      }
    }
  }
  // Entry doors and portico.
  box(scene, [5.2, 5.2, 0.3], [0, 2.7, -25.55], "#5b4436");
  box(scene, [2.35, 4.9, 0.12], [-1.35, 2.7, -25.32], "#9fc4c9", { metalness: 0.1 });
  box(scene, [2.35, 4.9, 0.12], [1.35, 2.7, -25.32], "#9fc4c9", { metalness: 0.1 });
  box(scene, [12, 0.5, 9], [0, 5.25, -21.0], "#f1eee4");
  for (const x of [-5, 5]) box(scene, [0.55, 5.0, 0.55], [x, 2.7, -22.2], "#ddd5c6");
  label(scene, "CHAKKARAT WITTAYA", 22, 3.3, [0, 12.5, -25.55], "#244b67", "#fff6df");
  // Low school wall, garden beds and trees make the grounds feel inhabited.
  for (const x of [-30, 30]) {
    box(scene, [0.8, 2.0, 38], [x, 0.9, -3], "#d5d0c3");
    for (let z = -18; z <= 12; z += 10) {
      cylinder(scene, 0.42, 0.6, 4.8, [x * 0.75, 2.4, z], "#72563f", 8);
      const canopy = new THREE.Group(); canopy.position.set(x * 0.75, 5.5, z);
      canopy.userData.natureWind = { strength: 0.95, speed: 0.88, phase: x * 0.23 + z * 0.17 };
      const branch = new THREE.Group();
      branch.userData.natureWind = { strength: 0.31, speed: 1.02, phase: (x * 0.17 + z * 0.11) };
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 1), applyPbrSet(mat("#47764c"), "foliage", [1, 1]));
      crown.castShadow = true; crown.receiveShadow = true; branch.add(crown); canopy.add(branch); scene.add(canopy);
      addWindGrassPatch(scene, x * 0.75, z, 2.8, 2.8, 42, 700 + x + z);
    }
  }
  box(scene, [6, 0.5, 14], [-12, 0.25, -4], "#c7c2b6");
  // A blue water basin beside the entrance, visible as a recurring story prop.
  cylinder(scene, 0.92, 1.0, 0.58, [-8, 0.42, -14], "#257f9d", 24);
  cylinder(scene, 0.78, 0.82, 0.08, [-8, 0.73, -14], "#71d7e0", 24);
  const basinWater = new THREE.Mesh(new THREE.CircleGeometry(0.72, 48), dynamicWaterMaterial({ color: "#65c7d1", opacity: 0.88, roughness: 0.11 }));
  basinWater.rotation.x = -Math.PI / 2; basinWater.position.set(-8, 0.785, -14); scene.add(basinWater);

  // A clean approach path, low planters and benches add scale and a composed foreground.
  for (let z = 13; z >= -24; z -= 3.2) {
    box(scene, [3.2, 0.09, 2.65], [0, 0.08, z], z % 2 ? "#d9d5ca" : "#cbc7bd");
  }
  for (const x of [-11, 11]) {
    box(scene, [4.2, 0.72, 2.1], [x, 0.36, -16], "#8d9b8c");
    box(scene, [3.75, 0.18, 1.7], [x, 0.78, -16], "#443d35");
    for (let i = 0; i < 5; i++) {
      const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.54 + (i % 2) * 0.08, 1), mat(i % 2 ? "#4f8555" : "#648d58"));
      shrub.position.set(x - 1.35 + i * 0.68, 1.22, -16); shrub.castShadow = true; scene.add(shrub);
    }
  }
  for (const x of [-8.5, 8.5]) {
    box(scene, [4.8, 0.35, 0.55], [x, 1.0, -4], "#76553e");
    for (const dx of [-2, 2]) box(scene, [0.22, 0.85, 0.22], [x + dx, 0.55, -4], "#51463e");
  }
  glowBox(scene, [1.0, 0.12, 0.12], [0, 13.25, -25.22], "#f3e1ad", 0.55);
  glowBox(scene, [0.18, 0.18, 0.18], [-5.2, 4.2, -21.8], "#f7d8a1", 0.35);

  // A more complete campus frontage: gate, layered boundary wall, school sign, flagpoles and landscaped beds.
  for (const x of [-25, 25]) {
    box(scene, [1.15, 3.2, 1.15], [x, 1.6, 20], "#c9c2b4");
    box(scene, [1.45, 0.28, 1.45], [x, 3.25, 20], "#536b76", { metalness: 0.18 });
  }
  box(scene, [49, 0.42, 0.75], [0, 0.65, 20], "#d7d0c3");
  box(scene, [49, 0.22, 0.82], [0, 0.96, 20], "#f0eadc");
  // Gate piers and open metal gate leaves.
  for (const x of [-8.8, 8.8]) {
    box(scene, [0.8, 3.7, 0.8], [x, 1.85, 21.2], "#e3ded2");
    box(scene, [1.0, 0.22, 1.0], [x, 3.78, 21.2], "#4d6877");
  }
  for (const x of [-6.6, -5.4, -4.2, -3.0, -1.8, -0.6, 0.6, 1.8, 3.0, 4.2, 5.4, 6.6]) {
    box(scene, [0.12, 2.6, 0.12], [x, 1.65, 21.2], "#53616a", { metalness: 0.35 });
  }
  box(scene, [14.2, 0.16, 0.18], [0, 2.95, 21.2], "#53616a", { metalness: 0.35 });
  box(scene, [14.2, 0.16, 0.18], [0, 0.45, 21.2], "#53616a", { metalness: 0.35 });
  // Flag poles and simple cloth panels.
  for (const x of [-20, 20]) {
    cylinder(scene, 0.09, 0.12, 9.5, [x, 4.75, 17], "#aeb9bb", 12, 0.55);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), mat("#d7b56d", 0.28, 0.62));
    finial.position.set(x, 9.62, 17); scene.add(finial);
    if (x < 0) {
      const stripeColors = ["#b34d46", "#f2eee1", "#294e76", "#f2eee1", "#b34d46"];
      let y = 8.32;
      for (let i = 0; i < stripeColors.length; i++) {
        const h = i === 2 ? 0.36 : 0.22;
        box(scene, [2.2, h, 0.08], [x + 1.05, y, 17], stripeColors[i]); y -= h;
      }
    } else {
      box(scene, [2.2, 1.1, 0.08], [x + 1.05, 8.3, 17], "#244b67");
      box(scene, [1.85, 0.12, 0.11], [x + 1.05, 8.3, 16.94], "#f2eee1");
    }
  }
  // Decorative facade pilasters, sill bands and downpipes break up broad flat wall planes.
  for (const x of [-19, -10, 10, 19]) {
    box(scene, [0.34, 14.2, 0.42], [x, 7.5, -25.68], "#d4cbbb");
    box(scene, [0.56, 0.28, 0.58], [x, 14.55, -25.55], "#f4efe4");
  }
  for (const y of [5.55, 10.55]) box(scene, [40.4, 0.22, 0.3], [0, y, -25.52], "#b9b1a2");
  for (const x of [-21, 21]) {
    box(scene, [0.18, 12.8, 0.18], [x, 6.4, -25.2], "#77878a", { metalness: 0.25 });
    for (const y of [2.0, 7.2, 12.2]) box(scene, [0.55, 0.16, 0.22], [x, y, -25.1], "#77878a", { metalness: 0.25 });
  }
  // Campus trees, flowering shrubs and grass tufts are grouped along the perimeter, away from the actor path.
  for (const x of [-28, -22, 22, 28]) for (const z of [-12, 2, 14]) {
    cylinder(scene, 0.28, 0.42, 3.6, [x, 1.8, z], "#70523a", 8);
    const canopy = new THREE.Group(); canopy.position.set(x, 4.05, z);
    canopy.userData.natureWind = { strength: 0.9, speed: 0.86, phase: x * 0.13 + z * 0.19 };
    for (let k = 0; k < 5; k++) {
      const branch = new THREE.Group();
      branch.position.set(Math.sin(k * 2.2) * 1.0, (k % 2) * 0.65, Math.cos(k * 2.2) * 0.9);
      branch.userData.natureWind = { strength: 0.28 + (k % 2) * 0.06, speed: 0.96 + k * 0.025, phase: x * 0.21 + z * 0.17 + k * 1.8 };
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55 + (k % 2) * 0.32, 1), applyPbrSet(mat(["#47764c", "#58865a", "#71945d"][k % 3]), "foliage", [1, 1]));
      crown.castShadow = true; crown.receiveShadow = true; branch.add(crown); canopy.add(branch);
    }
    scene.add(canopy);
    addWindGrassPatch(scene, x, z, 3.4, 3.0, 50, 811 + x + z);
    box(scene, [4.2, 0.34, 3.8], [x, 0.18, z], "#65734f");
    for (let j = 0; j < 6; j++) {
      const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36 + (j % 2) * 0.12, 1), mat(j % 2 ? "#638e55" : "#4f7b4b"));
      shrub.position.set(x - 1.5 + j * 0.58, 0.62, z + 1.15); shrub.castShadow = true; scene.add(shrub);
    }
  }
  // Low bollard lights add a warm, ordered rhythm along the approach.
  for (const x of [-15, 15]) for (const z of [-2, 8, 18]) {
    cylinder(scene, 0.18, 0.22, 1.35, [x, 0.68, z], "#48565a", 10, 0.3);
    glowBox(scene, [0.34, 0.22, 0.34], [x, 1.38, z], "#ffe0a4", 0.8);
  }
  const entranceGlow = new THREE.PointLight("#ffe0ad", 2.4, 22, 2); entranceGlow.position.set(0, 6.0, 19.0); scene.add(entranceGlow);
  for (const x of [-15, 15]) for (const z of [-2, 8, 18]) {
    const bollardGlow = new THREE.PointLight("#ffd99a", 0.55, 6, 2); bollardGlow.position.set(x, 1.55, z); scene.add(bollardGlow);
  }
  // A complete school forecourt: drive lane, zebra crossing, tactile guidance tiles and a clean drain channel.
  const asphalt = concreteMaterial(703, "#777d7b", "#555d5d", [5, 8]);
  texturedPlane(scene, 58, 12, 0.012, asphalt, 0, 31);
  for (let x = -7.5; x <= 7.5; x += 2.5) box(scene, [1.35, 0.045, 5.5], [x, 0.05, 29.4], "#eee8d7");
  for (const x of [-10.8, 10.8]) box(scene, [0.14, 0.035, 11], [x, 0.045, 31], "#d6c8a0");
  for (let x = -8; x <= 8; x += 1.2) box(scene, [0.42, 0.035, 0.42], [x, 0.06, 22.9], "#d1b66d");
  for (const x of [-25, 25]) {
    // Gate pillars with stone caps, engraved panel and warm lanterns.
    box(scene, [1.55, 0.32, 1.55], [x, 3.34, 20], "#e8e0d1");
    box(scene, [0.78, 1.65, 0.12], [x, 1.65, 19.2], "#a9ada7", { metalness: 0.12 });
    glowBox(scene, [0.7, 0.86, 0.7], [x, 4.02, 20], "#ffe3aa", 0.72);
  }
  // Layered entrance sign and neat planting beds frame the school name.
  box(scene, [13.8, 2.0, 0.62], [0, 5.15, 20.4], "#294d60");
  box(scene, [13.2, 1.54, 0.12], [0, 5.15, 20.03], "#e4dbc8");
  label(scene, "WELCOME TO SCHOOL", 12.7, 1.25, [0, 5.15, 19.94], "#294d60", "#fff0cf");
  for (const x of [-19, 19]) { addFlowerBed(scene, x, 11, 704 + x); addCampusTree(scene, x, 4, 705 + x, Math.abs(x) > 15); }
  addFlowerBed(scene, -11, -9, 711); addFlowerBed(scene, 11, -9, 712);
  // More believable campus facade: sheltered corridor, railing posts, service conduits and rooftop plant.
  for (const y of [5.0, 10.0]) {
    box(scene, [41.6, 0.22, 1.25], [0, y, -25.0], "#b8b4a9");
    box(scene, [41.0, 0.12, 0.2], [0, y - 0.78, -24.82], "#536b76", { metalness: 0.42 });
    for (let x = -20; x <= 20; x += 2.5) box(scene, [0.09, 0.76, 0.09], [x, y - 0.38, -24.82], "#7d8b8c", { metalness: 0.45 });
  }
  // Roof parapet, ventilation stacks, solar hot-water units and a compact service platform.
  for (const x of [-20, 20]) box(scene, [0.45, 1.1, 8.7], [x, 15.75, -30], "#d0c9bb");
  box(scene, [40.5, 0.8, 0.45], [0, 15.75, -34], "#d0c9bb");
  for (const x of [-13, -5, 5, 13]) {
    box(scene, [2.0, 1.2, 1.8], [x, 15.95, -30], "#7b8582", { metalness: 0.18 });
    box(scene, [1.65, 0.16, 1.35], [x, 16.65, -30], "#c1c5bd", { metalness: 0.22 });
    for (let fin = 0; fin < 5; fin++) box(scene, [1.62, 0.045, 0.06], [x, 16.0 + fin * 0.16, -29.05], "#59686b", { metalness: 0.28 });
  }
  // Exterior conduits, junction boxes and small cameras add functional scale to the facade.
  for (const x of [-21.2, 21.2]) {
    box(scene, [0.12, 13.2, 0.12], [x, 6.6, -25.22], "#77888b", { metalness: 0.38 });
    for (const y of [2.2, 7.3, 12.4]) box(scene, [0.66, 0.52, 0.34], [x, y, -25.05], "#aeb5b0", { metalness: 0.18 });
    const cam = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.56), new THREE.MeshStandardMaterial({ color: "#434d50", roughness: 0.32, metalness: 0.28 }));
    cam.position.set(x * 0.88, 14.1, -24.7); cam.rotation.x = -0.28; scene.add(cam);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), new THREE.MeshStandardMaterial({ color: "#162e3d", metalness: 0.4, roughness: 0.12, emissive: "#173b56", emissiveIntensity: 0.2 }));
    lens.position.set(x * 0.88, 14.07, -24.38); scene.add(lens);
  }
  // Court-side detail at the edge of the campus: basketball hoops, benches and tall lamp poles.
  for (const x of [-24, 24]) {
    box(scene, [0.22, 4.1, 0.22], [x, 2.05, -6], "#56656a", { metalness: 0.38 });
    box(scene, [1.35, 0.14, 0.18], [x + (x < 0 ? 0.5 : -0.5), 4.0, -6], "#d4d4c8", { metalness: 0.35 });
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 7, 20), new THREE.MeshStandardMaterial({ color: "#df8157", roughness: 0.45, metalness: 0.25 }));
    hoop.position.set(x + (x < 0 ? 1.0 : -1.0), 3.72, -5.65); scene.add(hoop);
    for (let n = 0; n < 4; n++) between(scene, new THREE.Vector3(x + (x < 0 ? 1.0 : -1.0) + (n - 1.5) * 0.15, 3.72, -5.65), new THREE.Vector3(x + (x < 0 ? 1.0 : -1.0), 2.9, -5.65), 0.012, new THREE.MeshStandardMaterial({ color: "#e3ddd0" }));
  }
}

function classroom(scene: THREE.Scene) {
  box(scene, [34, 0.5, 28], [0, -0.3, -1], "#c9b99f");
  texturedPlane(scene, 34, 28, -0.045, paverMaterial(721, "#c6baa5", "#8a7f70", [5, 4]), 0, -1);
  box(scene, [34, 12, 0.5], [0, 5.7, -14.5], "#e9e4d9");
  box(scene, [0.5, 12, 28], [-17, 5.7, -1], "#e6e0d3");
  box(scene, [0.5, 12, 28], [17, 5.7, -1], "#e6e0d3");
  // Softly mottled painted-plaster wall panels avoid the flat single-colour room look.
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(33.7, 11.7), plasterMaterial("#eee9dd", "#d8d1c4", 722, [2.4, 1.2]));
  backWall.position.set(0, 5.75, -14.235); scene.add(backWall);
  const leftClassWall = new THREE.Mesh(new THREE.PlaneGeometry(27.5, 11.7), plasterMaterial("#e6e0d3", "#cec7b8", 723, [2, 1]));
  leftClassWall.position.set(-16.735, 5.75, -1); leftClassWall.rotation.y = Math.PI / 2; scene.add(leftClassWall);
  const rightClassWall = new THREE.Mesh(new THREE.PlaneGeometry(27.5, 11.7), plasterMaterial("#e6e0d3", "#cec7b8", 724, [2, 1]));
  rightClassWall.position.set(16.735, 5.75, -1); rightClassWall.rotation.y = -Math.PI / 2; scene.add(rightClassWall);
  const classCeiling = new THREE.Mesh(new THREE.PlaneGeometry(34, 28), concreteMaterial(725, "#e4e1d8", "#c6c3bb", [3, 2]));
  classCeiling.position.set(0, 11.78, -1); classCeiling.rotation.x = Math.PI / 2; scene.add(classCeiling);
  // Wide blackboard with chalk ledge and physics diagrams.
  box(scene, [15, 5.2, 0.28], [0, 7.2, -14.05], "#17483e");
  box(scene, [15.5, 0.2, 0.5], [0, 4.48, -13.82], "#9e8b6e");
  for (let i = 0; i < 4; i++) box(scene, [3.2, 0.055, 0.035], [-4.4 + i * 2.8, 7.5 + (i % 2) * 0.6, -13.85], "#e7e3d3");
  // Tall windows on the right wall.
  for (let z = -10; z <= 7; z += 8) {
    box(scene, [0.25, 5.2, 4.5], [16.68, 7.0, z], "#83b8c7", { metalness: 0.08 });
    box(scene, [0.36, 0.15, 4.8], [16.52, 9.7, z], "#f4eee3");
    box(scene, [0.36, 0.15, 4.8], [16.52, 4.3, z], "#f4eee3");
    for (const dz of [-1.55, 0, 1.55]) box(scene, [0.12, 5.0, 0.1], [16.42, 7.0, z + dz], "#e4e2d9", { metalness: 0.25 });
    box(scene, [0.16, 0.11, 4.65], [16.42, 7.0, z], "#d4d1c8", { metalness: 0.18 });
    box(scene, [0.72, 0.18, 4.9], [16.2, 9.86, z], "#c6b9a5");
  }
  // Teacher's desk.
  box(scene, [5.6, 0.45, 2.0], [0, 2.5, -9.2], "#75553c");
  for (const x of [-2.3, 2.3]) for (const z of [-9.9, -8.5]) box(scene, [0.22, 2.3, 0.22], [x, 1.2, z], "#57402e");
  // Student desks in two rows; table tops sit below the avatars' waists.
  for (const z of [-3.8, 2.0, 7.4]) for (const x of [-7.2, 0, 7.2]) {
    box(scene, [4.6, 0.35, 2.5], [x, 2.45, z], "#9a6b42");
    for (const dx of [-1.9, 1.9]) for (const dz of [-0.85, 0.85]) box(scene, [0.16, 2.2, 0.16], [x + dx, 1.3, z + dz], "#5a493b");
    box(scene, [3.2, 0.28, 1.0], [x, 1.45, z + 2.1], "#596e77");
  }
  // Exit door and water basin at the back of the room.
  box(scene, [3.2, 6.6, 0.3], [-14.5, 3.3, -14.15], "#634b3a");
  cylinder(scene, 0.9, 1.0, 0.58, [-13.1, 0.42, -7.0], "#257f9d", 24);
  cylinder(scene, 0.76, 0.8, 0.07, [-13.1, 0.72, -7.0], "#71d7e0", 24);
  const classroomWater = new THREE.Mesh(new THREE.CircleGeometry(0.7, 48), dynamicWaterMaterial({ color: "#55aab8", opacity: 0.9, roughness: 0.12 }));
  classroomWater.rotation.x = -Math.PI / 2; classroomWater.position.set(-13.1, 0.765, -7.0); scene.add(classroomWater);
  // A fluorescent strip and a clock-like disc.
  box(scene, [10, 0.12, 0.6], [0, 11.3, -2], "#fff0c9", { roughness: 0.3 });
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.8, 24), mat("#f5f0e5"));
  clock.position.set(13.6, 9.7, -14.08); scene.add(clock);

  // Architectural trims and a restrained classroom wall display make the room feel lived-in,
  // while keeping clear silhouettes and uncluttered actor space around the desks.
  box(scene, [33.6, 0.24, 0.28], [0, 0.55, -14.12], "#b8a991");
  box(scene, [0.28, 0.24, 27.5], [-16.55, 0.55, -1], "#b8a991");
  box(scene, [0.28, 0.24, 27.5], [16.55, 0.55, -1], "#b8a991");
  for (const x of [-8.2, 8.2]) {
    box(scene, [4.4, 2.6, 0.16], [x, 7.2, -13.95], "#d6c7aa");
    box(scene, [4.08, 2.28, 0.06], [x, 7.2, -13.84], x < 0 ? "#8caa91" : "#c3a078");
    box(scene, [4.3, 0.12, 0.18], [x, 8.58, -13.84], "#8e795d");
  }
  // A ceiling beam grid and two luminous fixtures give the interior a readable top plane.
  for (const z of [-10, -1, 8]) box(scene, [33, 0.16, 0.24], [0, 11.55, z], "#d4d0c6");
  for (const x of [-7, 7]) {
    glowBox(scene, [4.8, 0.12, 0.82], [x, 11.18, -2], "#fff0cf", 0.85);
    box(scene, [5.2, 0.08, 1.08], [x, 11.28, -2], "#c8c5bc", { roughness: 0.45 });
    const fixtureLight = new THREE.PointLight("#fff0d5", 4.5, 26, 2); fixtureLight.position.set(x, 10.95, -2); scene.add(fixtureLight);
  }
  const windowFill = new THREE.PointLight("#b8dbe5", 1.9, 24, 2); windowFill.position.set(14.8, 7.6, 1.0); scene.add(windowFill);
  // Neat stacks of exercise books on selected desks; small accents, not a cluttered tabletop.
  for (const [x, z, c] of [[-7.2, -3.8, "#bd8060"], [7.2, -3.8, "#668c9a"], [0, 7.4, "#bca36e"]] as [number, number, string][]) {
    box(scene, [1.45, 0.18, 1.0], [x - 0.85, 2.72, z], c);
    box(scene, [1.3, 0.16, 0.92], [x - 0.72, 2.9, z + 0.03], "#e5dfcf");
  }
  // A wall-mounted fan at the side adds a familiar school detail without entering the framing.
  cylinder(scene, 0.62, 0.62, 0.16, [-16.35, 9.1, 4.8], "#7d8d91", 20, 0.35).rotation.z = Math.PI / 2;
  for (let a = 0; a < 3; a++) {
    const blade = box(scene, [0.12, 0.82, 0.11], [-16.18, 9.1, 4.8], "#dce3e2", { metalness: 0.25 });
    blade.rotation.x = a * Math.PI * 2 / 3;
  }
  // More classroom storytelling: book cabinet, labelled shelves, teacher tools and tidy learning props.
  box(scene, [4.2, 5.5, 1.1], [-14.6, 3.0, 7.2], "#6d5847");
  for (let y = 1.2; y <= 4.7; y += 1.15) {
    box(scene, [4.05, 0.12, 1.0], [-14.6, y, 7.2], "#b18b61");
    for (let b = 0; b < 8; b++) {
      const colors = ["#b75e4c", "#547a8b", "#d0b56e", "#63846c", "#8a7194"];
      box(scene, [0.32 + (b % 2) * 0.08, 0.82 + (b % 3) * 0.08, 0.7], [-16.2 + b * 0.46, y + 0.45, 7.2], colors[(b + Math.floor(y)) % colors.length]);
    }
  }
  label(scene, "SCIENCE CORNER", 3.8, 0.68, [-14.6, 5.9, 6.62], "#315a55", "#f4efdb");
  // Bulletin board, class schedule cards and a compact world map-like colour panel.
  box(scene, [5.2, 3.4, 0.18], [9.8, 7.2, -13.96], "#8b654a");
  box(scene, [4.85, 3.05, 0.06], [9.8, 7.2, -13.83], "#d7c6a7");
  for (let i = 0; i < 6; i++) {
    box(scene, [1.22, 1.18, 0.045], [8.0 + (i % 3) * 1.75, 6.75 + Math.floor(i / 3) * 0.95, -13.77], ["#d18a74", "#7f9d9b", "#d4b86e", "#9eab83", "#8293b2", "#c58d62"][i]);
  }
  // Wall-mounted speaker, electrical conduit and extinguisher cabinet.
  box(scene, [0.72, 1.18, 0.55], [-16.2, 10.4, -10.6], "#59666a", { metalness: 0.25 });
  box(scene, [0.12, 7.2, 0.12], [16.45, 7.0, -8.8], "#9a9e95", { metalness: 0.26 });
  box(scene, [1.0, 1.6, 0.55], [-16.1, 1.35, -10.3], "#b34e43", { metalness: 0.15 });
  box(scene, [0.66, 1.1, 0.08], [-16.0, 1.35, -10.0], "#e9dfd0");
  // Desk details: pencil cases, rulers, pens and chair back slats, kept to the desk edges.
  for (const [x, z] of [[-7.2, -3.8], [0, 2.0], [7.2, 7.4]] as [number, number][]) {
    box(scene, [1.25, 0.22, 0.52], [x + 1.2, 2.76, z - 0.62], "#40596a");
    for (let p = 0; p < 4; p++) {
      const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.92, 6), mat(["#d5b04e", "#c76f5c", "#587d91", "#6b9669"][p], 0.6));
      pencil.rotation.z = Math.PI / 2; pencil.position.set(x + 0.82 + p * 0.2, 2.95, z - 0.62); scene.add(pencil);
    }
    box(scene, [1.2, 0.08, 0.05], [x - 1.05, 2.72, z + 0.5], "#d9c18e");
  }
  // Ceiling fans with proper hubs and three blades, balanced between the light strips.
  for (const x of [-7, 7]) {
    cylinder(scene, 0.32, 0.42, 0.48, [x, 10.65, 4.8], "#65777b", 16, 0.28);
    cylinder(scene, 0.18, 0.18, 1.4, [x, 11.05, 4.8], "#9da9a8", 12, 0.38);
    for (let a = 0; a < 3; a++) {
      const blade = box(scene, [0.32, 0.12, 2.65], [x, 10.65, 4.8], "#d6d5ca", { metalness: 0.18 });
      blade.rotation.y = a * Math.PI * 2 / 3;
    }
  }
  // Indoor plants, waste sorting bins and a neatly parked cleaning set at the back corners.
  for (const x of [-14.2, 14.0]) {
    box(scene, [1.15, 0.85, 1.15], [x, 0.43, 10.8], "#8b7761");
    cylinder(scene, 0.15, 0.18, 1.1, [x, 1.4, 10.8], "#6b8f54", 8);
    for (let k = 0; k < 6; k++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.3, 5), mat(k % 2 ? "#4d8050" : "#71975e", 0.96));
      leaf.position.set(x + Math.sin(k * 1.05) * 0.42, 1.9, 10.8 + Math.cos(k * 1.05) * 0.42); leaf.rotation.z = Math.sin(k) * 0.36; scene.add(leaf);
    }
  }
  for (const [x, color] of [[-13.4, "#4d8a70"], [-11.9, "#4c7194"]] as [number, string][]) {
    box(scene, [1.0, 1.35, 1.0], [x, 0.67, 8.9], color);
    box(scene, [0.72, 0.1, 0.72], [x, 1.38, 8.9], "#cbd3c8");
  }
  // A wall AC and concealed-looking trunking make the room feel like an occupied tropical classroom.
  box(scene, [0.85, 0.92, 3.0], [16.18, 10.1, 11.2], "#d8d9d2", { metalness: 0.12 });
  for (let i = 0; i < 8; i++) box(scene, [0.58, 0.55, 0.055], [15.72, 10.1, 10.0 + i * 0.34], "#707d7d", { metalness: 0.2 });
}

function bedroom(scene: THREE.Scene) {
  box(scene, [26, 0.5, 24], [0, -0.3, -1], "#7d746a");
  texturedPlane(scene, 26, 24, -0.045, woodMaterial(731, "#8d715c", "#554538", [2, 2]), 0, -1);
  box(scene, [26, 10, 0.5], [0, 4.7, -13], "#77758b");
  box(scene, [0.5, 10, 24], [-13, 4.7, -1], "#827d8a");
  const bedroomWall = new THREE.Mesh(new THREE.PlaneGeometry(25.7, 9.8), plasterMaterial("#77758b", "#55566d", 732, [2, 1]));
  bedroomWall.position.set(0, 4.7, -12.735); scene.add(bedroomWall);
  const bedroomSideWall = new THREE.Mesh(new THREE.PlaneGeometry(23.5, 9.7), plasterMaterial("#827d8a", "#5b596e", 735, [2, 1]));
  bedroomSideWall.position.set(-12.735, 4.7, -1); bedroomSideWall.rotation.y = Math.PI / 2; scene.add(bedroomSideWall);
  const bedroomCeiling = new THREE.Mesh(new THREE.PlaneGeometry(26, 24), concreteMaterial(736, "#8e8995", "#646276", [2, 2]));
  bedroomCeiling.position.set(0, 9.76, -1); bedroomCeiling.rotation.x = Math.PI / 2; scene.add(bedroomCeiling);
  box(scene, [6.8, 1.0, 10], [-3.8, 0.55, -2.5], "#4b536a");
  box(scene, [6.8, 1.0, 2.0], [-3.8, 1.45, 1.1], "#b8b5c7");
  box(scene, [6.7, 0.18, 7.8], [-3.8, 1.12, -3.1], "#a2afc2");
  for (const x of [-6.4, -1.2]) for (const z of [-6.0, 1.0]) box(scene, [0.18, 0.55, 0.18], [x, 0.25, z], "#463c39");
  box(scene, [5.4, 4.6, 0.25], [7.0, 6.2, -12.65], "#222c46");
  box(scene, [5.0, 4.2, 0.08], [7.0, 6.2, -12.43], "#392e5b");
  // moonlit window and a small nightstand create a quiet, sleepless frame.
  box(scene, [2.2, 1.2, 1.2], [4.0, 1.0, -4.0], "#59483c");
  box(scene, [2.0, 0.18, 1.1], [4.0, 1.68, -4.0], "#8f7b68");
  box(scene, [0.12, 3.8, 0.15], [7.0, 6.2, -12.3], "#d2cde0");
  box(scene, [5.3, 0.16, 0.15], [7.0, 6.2, -12.3], "#d2cde0");

  // Layered bedding, a small rug and a warm bedside lamp build a calm night-time composition.
  box(scene, [7.5, 0.12, 8.4], [-3.8, 0.13, -2.7], "#343b4b");
  box(scene, [6.45, 0.26, 7.35], [-3.8, 1.28, -3.0], "#9aa9bd");
  box(scene, [6.48, 0.1, 3.15], [-3.8, 1.47, -4.9], "#6b8298");
  box(scene, [2.45, 0.38, 1.35], [-5.4, 1.48, 0.05], "#d9d7dc");
  box(scene, [2.45, 0.38, 1.35], [-2.2, 1.48, 0.05], "#d9d7dc");
  box(scene, [5.8, 0.08, 0.22], [-3.8, 1.55, -2.25], "#c7d0d8");
  box(scene, [4.0, 0.12, 5.0], [2.4, 0.08, -1.2], "#6d6174");
  // Nightstand drawer fronts and a compact lamp with a glowing shade.
  box(scene, [2.25, 1.65, 1.9], [4.0, 0.92, -4.0], "#51443d");
  box(scene, [1.95, 0.12, 1.62], [4.0, 1.78, -4.0], "#9a836e");
  box(scene, [1.72, 0.42, 0.08], [4.0, 1.05, -2.99], "#806b5b");
  cylinder(scene, 0.12, 0.16, 0.5, [4.0, 2.1, -4.0], "#c7a76d", 12, 0.6);
  glowBox(scene, [0.86, 0.82, 0.86], [4.0, 2.68, -4.0], "#ffe0a8", 1.2);
  const bedsideLight = new THREE.PointLight("#ffd49a", 2.2, 11, 2); bedsideLight.position.set(4.0, 2.9, -4.0); scene.add(bedsideLight);
  const moonLight = new THREE.PointLight("#9fc5e8", 1.5, 17, 2); moonLight.position.set(7.0, 6.4, -11.0); scene.add(moonLight);
  // Soft curtain panels frame the moonlit window rather than leaving a bare rectangle.
  box(scene, [0.55, 4.7, 0.25], [4.35, 6.2, -12.5], "#4b5269");
  box(scene, [0.55, 4.7, 0.25], [9.65, 6.2, -12.5], "#4b5269");
  box(scene, [5.9, 0.16, 0.32], [7.0, 8.62, -12.5], "#9a8da5", { metalness: 0.15 });
  box(scene, [2.2, 1.25, 0.12], [-9.0, 6.4, -12.55], "#353a54");
  box(scene, [1.85, 0.9, 0.06], [-9.0, 6.4, -12.45], "#b58e75");
  // Warm wood grain, a rug border and a folded throw add tactile detail without cluttering the bed.
  const wardrobe = box(scene, [4.2, 7.2, 2.4], [10.3, 3.6, -9.8], "#614a40");
  wardrobe.material = woodMaterial(733, "#80604a", "#3f302a", [2, 2]);
  box(scene, [3.8, 6.9, 0.16], [10.3, 3.6, -8.54], "#715541");
  for (const x of [9.35, 11.25]) {
    box(scene, [0.07, 6.2, 0.12], [x, 3.6, -8.42], "#b18a61", { metalness: 0.08 });
    for (const y of [2.3, 4.7]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mat("#d0b277", 0.28, 0.62));
      knob.position.set(x + (x < 10 ? 0.18 : -0.18), y, -8.3); scene.add(knob);
    }
  }
  // Floating shelf with books and a little clock; all kept above the headboard line.
  box(scene, [5.4, 0.22, 1.0], [-3.8, 9.4, -12.1], "#725744");
  for (let i = 0; i < 7; i++) {
    box(scene, [0.52, 1.15 + (i % 3) * 0.16, 0.68], [-5.8 + i * 0.64, 10.05, -12.0], ["#a35d4d", "#597b88", "#c3a56d", "#66856a"][i % 4]);
  }
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.4, 24), mat("#e4dfcf", 0.7));
  clock.position.set(-7.4, 7.6, -12.48); scene.add(clock);
  // Framed wall print, pinned photo cards and a softly glowing string light along the headboard wall.
  box(scene, [3.5, 2.5, 0.16], [-8.9, 8.0, -12.55], "#5c504e");
  box(scene, [3.2, 2.2, 0.06], [-8.9, 8.0, -12.43], "#d8c4a8");
  box(scene, [2.9, 1.85, 0.045], [-8.9, 8.0, -12.38], "#668b91");
  for (let i = 0; i < 8; i++) {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), new THREE.MeshStandardMaterial({ color: "#ffe0a8", emissive: "#ffbd6b", emissiveIntensity: 0.8, roughness: 0.28 }));
    bead.position.set(-7.0 + i * 1.05, 9.25 + Math.sin(i * 0.65) * 0.18, -12.25); scene.add(bead);
  }
  const rug = box(scene, [7.2, 0.12, 4.8], [2.3, 0.05, -0.7], "#554a68");
  rug.material = paverMaterial(734, "#645671", "#343043", [3, 2]);
  box(scene, [2.2, 0.45, 1.0], [-8.7, 0.24, 2.6], "#647787");
  box(scene, [1.8, 0.12, 0.72], [-8.7, 0.5, 2.6], "#b5a58e");
  // Backpack, laundry basket, slippers and charger on the outer edge of the room.
  box(scene, [1.4, 2.0, 0.9], [8.7, 1.1, 4.8], "#405b71");
  box(scene, [1.1, 0.22, 0.65], [8.7, 0.3, 5.5], "#314453");
  for (const x of [-5.7, -3.7]) box(scene, [0.7, 0.18, 1.5], [x, 0.08, 5.2], "#b4a4a0");
  // Indoor plant silhouettes catch the moonlight at the window corner.
  box(scene, [1.2, 1.2, 1.2], [11.0, 0.6, -5.0], "#805c48");
  const indoorPlant = new THREE.Group(); indoorPlant.position.set(11.0, 0.7, -5.0);
  indoorPlant.userData.natureWind = { strength: 0.22, speed: 0.42, phase: 1.7 };
  for (let i = 0; i < 7; i++) {
    const leafPivot = new THREE.Group();
    leafPivot.position.set(Math.sin(i * 0.9) * 0.45, 0.28, Math.cos(i * 0.9) * 0.45);
    leafPivot.userData.natureWind = { strength: 0.1, speed: 0.38 + i * 0.025, phase: 1.7 + i * 1.2 };
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.36, 2.6, 5), applyPbrSet(mat(i % 2 ? "#4e7951" : "#7a9a5d", 0.96), "foliage", [1, 1]));
    leaf.position.y = 1.22; leaf.rotation.z = Math.sin(i) * 0.4; leafPivot.add(leaf); indoorPlant.add(leafPivot);
  }
  scene.add(indoorPlant);
}

function waterTower(scene: THREE.Scene) {
  box(scene, [52, 0.5, 52], [0, -0.3, 0], "#747b78");
  texturedPlane(scene, 52, 52, -0.045, concreteMaterial(741, "#777f7a", "#4e5855", [5, 5]), 0, 0);
  const steel = "#536b77", dark = "#344852", tank = "#357f91";
  // Four legs and cross-bracing.
  for (const x of [-3.6, 3.6]) for (const z of [-3.6, 3.6]) {
    box(scene, [0.42, 14, 0.42], [x, 7, z], steel, { metalness: 0.25 });
    box(scene, [7.3, 0.28, 0.28], [0, 3.4, z], dark, { metalness: 0.35 });
    box(scene, [0.28, 0.28, 7.3], [x, 3.4, 0], dark, { metalness: 0.35 });
    box(scene, [0.22, 7, 0.22], [x * 0.5, 7, z], "#718992", { metalness: 0.2, rotation: [0, 0, Math.atan2(x, 7)] });
  }
  box(scene, [9.2, 0.5, 9.2], [0, 14.2, 0], "#6f7f82", { metalness: 0.2 });
  const tankBody = cylinder(scene, 4.8, 4.8, 5.4, [0, 17.2, 0], tank, 32, 0.25);
  tankBody.material = paintedMetalMaterial(743, "#62a9b2", "#235d68", [2, 1]);
  cylinder(scene, 4.9, 4.9, 0.35, [0, 19.98, 0], "#255f70", 32, 0.2);
  cylinder(scene, 1.1, 1.1, 1.0, [0, 22.0, 0], "#4b7885", 20, 0.15);
  // Front ladder and safety hoops.
  for (const x of [-0.72, 0.72]) box(scene, [0.14, 14.5, 0.14], [x, 7.25, 4.05], "#bdc8c8", { metalness: 0.55 });
  for (let y = 1; y < 14; y += 1.15) box(scene, [1.55, 0.12, 0.18], [0, y, 4.05], "#aab8bb", { metalness: 0.55 });
  // Outlet pipe and visible handwheel valve at the top platform.
  box(scene, [0.7, 1.4, 3.7], [4.0, 13.3, 1.0], "#9aaeb3", { metalness: 0.45 });
  cylinder(scene, 0.22, 0.22, 1.2, [4.0, 13.2, 2.9], dark, 16, 0.4).rotation.x = Math.PI / 2;
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.13, 8, 24), mat("#d5b36a", 0.42, 0.65));
  wheel.position.set(4.0, 13.2, 3.55); scene.add(wheel);
  cylinder(scene, 0.2, 0.2, 0.4, [4.0, 13.2, 3.55], "#d5b36a", 12, 0.5).rotation.x = Math.PI / 2;
  for (let a = 0; a < 4; a++) {
    const spoke = box(scene, [0.13, 1.25, 0.12], [4, 13.2, 3.55], "#d5b36a", { metalness: 0.6 });
    spoke.rotation.z = (a * Math.PI) / 2; spoke.position.x += Math.cos(spoke.rotation.z) * 0.22; spoke.position.y += Math.sin(spoke.rotation.z) * 0.22;
  }
  // Pipe down to the street so the audience understands why opening the valve restores the whole town.
  box(scene, [0.35, 13.5, 0.35], [4.9, 6.8, 3.0], "#357f91", { metalness: 0.35 });
  box(scene, [4.7, 0.35, 0.35], [2.55, 0.6, 3.0], "#357f91", { metalness: 0.35 });

  // Guard rails, inspection gauge, water-level marks and compact status lamps make the tower read as working infrastructure.
  for (const z of [-4.55, 4.55]) box(scene, [8.8, 0.14, 0.14], [0, 15.5, z], "#aebfc0", { metalness: 0.55 });
  for (const x of [-4.55, 4.55]) box(scene, [0.14, 0.14, 8.8], [x, 15.5, 0], "#aebfc0", { metalness: 0.55 });
  for (const x of [-4.2, 4.2]) for (const z of [-4.2, 4.2]) box(scene, [0.16, 1.3, 0.16], [x, 14.85, z], "#9eafb2", { metalness: 0.55 });
  const gauge = new THREE.Mesh(new THREE.CircleGeometry(0.72, 28), mat("#d8e0dc", 0.4, 0.25));
  gauge.position.set(4.16, 14.15, 2.9); gauge.rotation.y = Math.PI / 2; scene.add(gauge);
  box(scene, [0.08, 0.1, 0.72], [4.1, 14.15, 2.9], "#334a53", { metalness: 0.35 });
  box(scene, [0.1, 0.78, 0.12], [4.08, 14.15, 2.9], "#b34f45", { metalness: 0.25 });
  for (const [x, z, color] of [[-3.8, 3.8, "#59d6bc"], [3.8, 3.8, "#f1b65e"]] as [number, number, string][]) {
    glowBox(scene, [0.42, 0.32, 0.42], [x, 15.95, z], color, 1.25);
  }
  glowBox(scene, [0.34, 0.5, 0.34], [0, 23.15, 0], "#ef6d5f", 1.4);
  // Narrow bands around the tank add scale and catch the rim light.
  cylinder(scene, 4.86, 4.86, 0.14, [0, 17.55, 0], "#6fb0b6", 32, 0.35);
  cylinder(scene, 4.86, 4.86, 0.14, [0, 19.0, 0], "#285f70", 32, 0.35);
  // Tank skin panels, vertical seams, inspection hatches and riveted reinforcement bands.
  const tankMetal = new THREE.MeshStandardMaterial({ color: "#4c9aa5", roughness: 0.38, metalness: 0.42 });
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI * 2 / 16, x = Math.cos(a) * 4.82, z = Math.sin(a) * 4.82;
    const seam = box(scene, [0.075, 4.95, 0.1], [x, 17.2, z], "#286e7c", { metalness: 0.44 });
    seam.rotation.y = -a;
    for (const y of [15.35, 17.2, 19.05]) {
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), new THREE.MeshStandardMaterial({ color: "#b2c4bd", metalness: 0.68, roughness: 0.28 }));
      rivet.position.set(Math.cos(a) * 4.92, y, Math.sin(a) * 4.92); scene.add(rivet);
    }
  }
  // Large inspection hatch and a painted warning panel on the camera-facing side.
  box(scene, [1.9, 1.55, 0.16], [1.5, 17.2, 4.68], "#285f6d", { metalness: 0.3 });
  box(scene, [1.5, 1.18, 0.08], [1.5, 17.2, 4.79], "#a5c0bd", { metalness: 0.24 });
  for (const x of [0.95, 2.05]) for (const y of [16.78, 17.62]) {
    const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), mat("#d4d8cf", 0.25, 0.7));
    bolt.position.set(x, y, 4.86); scene.add(bolt);
  }
  box(scene, [2.5, 0.72, 0.16], [-1.0, 15.2, 4.6], "#dbbd74", { metalness: 0.12 });
  box(scene, [2.18, 0.38, 0.06], [-1.0, 15.2, 4.71], "#344b50");
  // External pipe network with flanges, elbow joints and a compact pump cabinet at ground level.
  const pipeMat = new THREE.MeshStandardMaterial({ color: "#85a9a9", roughness: 0.34, metalness: 0.48 });
  between(scene, new THREE.Vector3(-5.0, 2.0, 3.2), new THREE.Vector3(-5.0, 13.0, 3.2), 0.22, pipeMat);
  between(scene, new THREE.Vector3(-5.0, 13.0, 3.2), new THREE.Vector3(-3.0, 13.0, 3.2), 0.22, pipeMat);
  between(scene, new THREE.Vector3(-3.0, 13.0, 3.2), new THREE.Vector3(-3.0, 15.1, 3.2), 0.22, pipeMat);
  for (const y of [2.4, 6.5, 10.5, 13.0]) {
    const flange = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.065, 8, 20), new THREE.MeshStandardMaterial({ color: "#c2c8be", metalness: 0.65, roughness: 0.25 }));
    flange.rotation.x = Math.PI / 2; flange.position.set(-5, y, 3.2); scene.add(flange);
  }
  box(scene, [2.4, 1.9, 1.65], [-5.2, 1.0, 4.8], "#425d65", { metalness: 0.28 });
  box(scene, [1.85, 0.9, 0.1], [-5.2, 1.1, 3.94], "#8ca6a4", { metalness: 0.22 });
  for (let i = 0; i < 5; i++) box(scene, [0.055, 0.62, 0.08], [-5.85 + i * 0.32, 1.1, 3.86], "#40535a", { metalness: 0.32 });
  for (const x of [-3.6, 3.6]) {
    box(scene, [0.9, 0.9, 0.9], [x, 0.42, -3.8], "#65766f");
    box(scene, [1.1, 0.14, 1.1], [x, 0.9, -3.8], "#b8b6a8");
  }
  // Safety fence with evenly spaced steel bars and yellow-black hazard paint around the pump zone.
  for (const x of [-8.5, 8.5]) {
    for (let z = -7; z <= 7; z += 2.0) box(scene, [0.12, 2.4, 0.12], [x, 1.2, z], "#6b8588", { metalness: 0.5 });
    box(scene, [0.12, 0.12, 14.0], [x, 2.25, 0], "#a9b7b3", { metalness: 0.5 });
    box(scene, [0.12, 0.12, 14.0], [x, 0.22, 0], "#a9b7b3", { metalness: 0.5 });
  }
  for (const z of [-7, 7]) {
    for (let x = -8.5; x <= 8.5; x += 2.0) box(scene, [0.12, 2.4, 0.12], [x, 1.2, z], "#6b8588", { metalness: 0.5 });
    box(scene, [17.0, 0.12, 0.12], [0, 2.25, z], "#a9b7b3", { metalness: 0.5 });
  }
  // Ground-level grass tufts, inspection covers, yellow safety striping and warm maintenance lights.
  const grass = grassMaterial(742, [2, 2]);
  for (const x of [-12, 12]) {
    texturedPlane(scene, 4.0, 16, -0.016, grass, x, 0);
    for (let i = 0; i < 8; i++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.16 + (i % 3) * 0.04, 0.65 + (i % 2) * 0.18, 5), mat(i % 2 ? "#4d7e49" : "#78965a", 0.98));
      tuft.position.set(x + Math.sin(i * 1.7), 0.3, -6 + i * 1.7); scene.add(tuft);
    }
  }
  for (let i = 0; i < 12; i++) box(scene, [0.42, 0.04, 0.8], [-6.3 + i * 1.15, 0.045, 8.1], i % 2 ? "#d7c56f" : "#343e3d");
  const groundLight = new THREE.PointLight("#a8dfe0", 1.1, 22, 2); groundLight.position.set(0, 7, 7); scene.add(groundLight);
  const topLight = new THREE.PointLight("#f0d39a", 1.4, 25, 2); topLight.position.set(-4, 16, 4); scene.add(topLight);
}

export const buildChakkaratSchool = (scene: THREE.Scene, params: Record<string, unknown>) => {
  const mode = (params.mode as Mode | undefined) ?? "classroom";
  if (mode === "schoolExterior") schoolExterior(scene);
  else if (mode === "waterTower") waterTower(scene);
  else if (mode === "bedroom") bedroom(scene);
  else classroom(scene);
};
