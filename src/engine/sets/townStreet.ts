// SET B/C — a town street: cobbled ground, a row of houses down one or both sides (stone walls with window grids,
// gable roofs, chimneys), a kerb, and optional fire bowls along it. One builder serves both kingdoms through its
// palette. The street runs along -Z; x < 0 is the left side. Units are studs; ground is y = 0.
import * as THREE from "three";
import { rng } from "../core/rng";
import { makeCanvas } from "../tex/textures";
import { coursedStones, fieldFromCanvas, reliefMaterial, rubbleMaterial, noiseField, type Courses, type Field } from "../tex/relief";

/** house walls: rubble in courses about 0.6 studs tall, stones 1 to 3 times as long as they are tall */
const HOUSE_COURSES: Courses = { rows: 26, width: [1.2, 3.5], rowVar: 0.4, joint: 0.2, round: 0.35, wobble: 0.2 };
import { hash01 } from "../core/rng";
import { asphaltMaterial, concreteMaterial, grassMaterial, paverMaterial, roofTileMaterial } from "./detailKit";
import { addWindGrassPatch, dynamicWaterMaterial } from "../vfx/nature";
import { applyPbrSet } from "../tex/pbrAssets";

export type TownStreetParams = {
  seed: number;
  ground: { stone: string; stoneDark: string; gap: string; repeat: number; sett: number };
  houses: {
    sides: ("left" | "right")[];
    /** distance of the facades from the street centre, first and last house position along the street, spacing */
    x: number; z0: number; z1: number; gap: number;
    /** the right-hand row may stand further out and start further away than the left one */
    rightX?: number; rightZ0?: number;
    width: [number, number]; depth: number; height: [number, number]; roof: [number, number];
    wall: string; wallDark: string; roofColor: string; roofDark: string; window: string; windowLit: string; lit: number; trim: string;
  };
  kerb: { x: number; height: number; color: string } | null;
  bowls: { x: number; z0: number; z1: number; step: number; pedestal: string; bowl: string; scale?: number } | null;
  /** 0 = dry stone; 1 = rain-soaked with a restrained wet sheen and shallow puddles. */
  wetness?: number;
};

export const FIRE_STREET: TownStreetParams = {
  seed: 11,
  ground: { stone: "#d9b890", stoneDark: "#b08e6c", gap: "#7a5e48", repeat: 20, sett: 16 },
  // values from the comparison rounds on reference frame f00088
  houses: { sides: ["left", "right"], x: 17, z0: 6, z1: -330, gap: 5, width: [18, 24], depth: 18, height: [11, 16], roof: [6, 8.5],
            rightX: 21, rightZ0: -9, wall: "#8a90a0", wallDark: "#565b6a", roofColor: "#9a4a40", roofDark: "#70322c", window: "#2a2a34", windowLit: "#d8b488", lit: 0.45, trim: "#d8d2c8" },
  kerb: { x: 9.5, height: 0.5, color: "#8a8078" },
  bowls: { x: 7.6, z0: -4, z1: -130, step: 16, pedestal: "#5a524c", bowl: "#1a1614", scale: 1.2 },
};
export const WATER_STREET: TownStreetParams = {
  ...FIRE_STREET, seed: 23,
  ground: { stone: "#c9c4c0", stoneDark: "#a39e9c", gap: "#6a6668", repeat: 20, sett: 16 },
  houses: { ...FIRE_STREET.houses, wall: "#dcdad6", wallDark: "#b8b6b4", roofColor: "#4a6a7a", roofDark: "#34505e", window: "#3a4048", trim: "#f4f2ee" },
  bowls: null,
};

/** rows of rounded setts with dark joints; also used as the bump map */
const cobbleCanvas = (g: TownStreetParams["ground"], seed: number) => {
  const S = 1024, { canvas, ctx } = makeCanvas(S), r = rng(seed), n = g.sett, h = S / n;
  ctx.fillStyle = g.gap; ctx.fillRect(0, 0, S, S);
  const a = new THREE.Color(g.stoneDark), b = new THREE.Color(g.stone), c = new THREE.Color();
  for (let row = 0; row < n; row++) {
    let x = -r() * h * 1.4;
    while (x < S) {
      const w = h * (1.0 + r() * 0.9);
      c.copy(a).lerp(b, r());
      const grd = ctx.createLinearGradient(0, row * h, 0, row * h + h);
      grd.addColorStop(0, "#" + c.clone().multiplyScalar(1.12).getHexString()); grd.addColorStop(1, "#" + c.clone().multiplyScalar(0.82).getHexString());
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.roundRect(x + 4, row * h + 4, w - 8, h - 8, h * 0.22); ctx.fill();
      if (x + w > S) { ctx.beginPath(); ctx.roundRect(x - S + 4, row * h + 4, w - 8, h - 8, h * 0.22); ctx.fill(); } // wrap
      x += w;
    }
  }
  return canvas;
};

/** Gable-roof prism with unit footprint and unit height, ridge along Z */
const gable = (() => {
  let g: THREE.BufferGeometry | null = null;
  return () => {
    if (g) return g;
    const v = [-0.5, 0, 0.5, 0.5, 0, 0.5, 0, 1, 0.5, -0.5, 0, -0.5, 0.5, 0, -0.5, 0, 1, -0.5];
    g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    g.setIndex([0, 1, 2, 4, 3, 5, 0, 2, 5, 0, 5, 3, 1, 4, 5, 1, 5, 2]);
    g = g.toNonIndexed();
    g.computeVertexNormals();
    return g;
  };
})();

/** shared rubble pattern for all facades of one street (computed once), then windows are cut into a copy per house */
const wallStone = (h: TownStreetParams["houses"], seed: number) => {
  const S = 512, { height, id } = coursedStones(S, seed, HOUSE_COURSES), grain = noiseField(S, seed + 3, 40, 3);
  const a = new THREE.Color(h.wallDark), b = new THREE.Color(h.wall), m = new THREE.Color(h.wallDark).multiplyScalar(0.6);
  const rgb = new Uint8ClampedArray(S * S * 4);
  for (let k = 0; k < S * S; k++) {
    const hh = height.data[k], tt = Math.min(1, Math.max(0, 0.5 + (hash01(id[k], seed) - 0.5) * 1.3 + (grain.data[k] - 0.5) * 0.5)), face = Math.min(1, hh / 0.3);
    rgb[k * 4] = (m.r + (a.r + (b.r - a.r) * tt - m.r) * face) * 255; rgb[k * 4 + 1] = (m.g + (a.g + (b.g - a.g) * tt - m.g) * face) * 255;
    rgb[k * 4 + 2] = (m.b + (a.b + (b.b - a.b) * tt - m.b) * face) * 255; rgb[k * 4 + 3] = 255;
    height.data[k] = Math.min(1, hh * 0.85 + (grain.data[k] - 0.5) * 0.18 * hh);
  }
  return { S, rgb, height };
};
const facade = (h: TownStreetParams["houses"], stone: ReturnType<typeof wallStone>, cols: number, rows: number, seed: number, repeat: [number, number]) => {
  const S = stone.S, { canvas, ctx } = makeCanvas(S), r = rng(seed * 3 + 1);
  ctx.putImageData(new ImageData(new Uint8ClampedArray(stone.rgb), S, S), 0, 0);
  const height: Field = { data: new Float32Array(stone.height.data), size: S };
  const flat = (x: number, y: number, w: number, hh: number, v: number) => {
    for (let yy = Math.max(0, Math.floor(y)); yy < Math.min(S, y + hh); yy++) for (let xx = Math.max(0, Math.floor(x)); xx < Math.min(S, x + w); xx++) height.data[yy * S + xx] = v;
  };
  for (let a = 0; a < cols; a++)
    for (let b = 0; b < rows; b++) {
      // small deep-set windows without bright frames, as on the reference
      const w = S / cols, hh = S / rows, ww = w * 0.24, wh = hh * 0.34, x = a * w + (w - ww) / 2, y = b * hh + hh * 0.3;
      ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(x - 4, y - 4, ww + 8, wh + 8);
      ctx.fillStyle = r() < h.lit ? h.windowLit : h.window; ctx.fillRect(x, y, ww, wh);
      flat(x - 4, y - 4, ww + 8, wh + 8, 0.2); // the opening sits back in the wall
    }
  return reliefMaterial(canvas, height, { repeat, strength: 3, cavity: 0.3, roughness: 0.85 });
};

function boxBench(scene: THREE.Scene, x: number, z: number, wood: THREE.Material, metal: THREE.Material) {
  for (let i = 0; i < 4; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 2.6), wood);
    plank.position.set(x, 0.88 + i * 0.2, z + (i - 1.5) * 0.2); scene.add(plank);
  }
  for (const dx of [-0.78, 0.78]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.92, 0.18), metal);
    leg.position.set(x + dx, 0.46, z); scene.add(leg);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.2, 2.6), wood);
  back.position.set(x, 1.72, z - 0.92); back.rotation.x = -0.12; scene.add(back);
}

export const buildTownStreet = (scene: THREE.Scene, p: TownStreetParams) => {
  const r = rng(p.seed);
  // setts: regular rows of rounded stones (as on the reference); relief comes from the same drawing, dark joints = low
  const cob = cobbleCanvas(p.ground, p.seed), rep = p.ground.repeat * 8;
  const wetness = THREE.MathUtils.clamp(p.wetness ?? 0, 0, 1);
  const groundMat = reliefMaterial(cob, fieldFromCanvas(cob), {
    repeat: [rep, rep], strength: 1.4, cavity: 0.05,
    roughness: THREE.MathUtils.lerp(0.62, 0.2, wetness),
  });
  groundMat.metalness = wetness * 0.08;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // A few irregular, shallow glossy patches break up the rainy street without turning it into a mirror.
  if (wetness > 0.05) {
    const puddleMat = dynamicWaterMaterial({
      color: "#6d8991", roughness: THREE.MathUtils.lerp(0.22, 0.095, wetness),
      opacity: 0.22 + wetness * 0.22,
    });
    const puddleGeo = new THREE.CircleGeometry(1, 28);
    for (let i = 0; i < 18; i++) {
      const a = i * 2.399963229728653;
      const radius = 3.2 + (i % 4) * 1.25;
      const puddle = new THREE.Mesh(puddleGeo, puddleMat);
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(Math.sin(a) * radius, 0.028 + (i % 3) * 0.001, -5 - i * 3.15);
      puddle.scale.set(0.7 + (i % 5) * 0.36, 0.28 + (i % 3) * 0.12, 1);
      scene.add(puddle);
    }
  }

  // Road dressing: restrained lane paint, raised sidewalks, planted verges, street lamps and overhead utility lines.
  // Keep the centre lane clear for the camera and crowd choreography.
  const asphalt = asphaltMaterial(p.seed + 190, wetness, [3.5, 95]);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(22, 1500), asphalt);
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0.012, -600); road.receiveShadow = true; scene.add(road);
  const paint = new THREE.MeshStandardMaterial({ color: "#e8d9a8", roughness: 0.72, transparent: true, opacity: 0.82 });
  for (let z = -12; z > -330; z -= 12) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 5.2), paint);
    dash.position.set(0, 0.035, z); scene.add(dash);
  }
  // Fine road markings: edge lines, raised reflectors, a manhole and drainage grates.
  const edgePaint = new THREE.MeshStandardMaterial({ color: "#c7c9bd", roughness: 0.82, transparent: true, opacity: 0.7 });
  for (const x of [-9.55, 9.55]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.018, 1500), edgePaint);
    line.position.set(x, 0.026, -600); scene.add(line);
  }
  const reflectorMat = new THREE.MeshStandardMaterial({ color: "#e7d9a9", roughness: 0.32, metalness: 0.12, emissive: "#7b6b39", emissiveIntensity: 0.08 });
  for (let z = -15; z > -330; z -= 12) {
    for (const x of [-9.15, 9.15]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.42), reflectorMat);
      r.position.set(x, 0.05, z); scene.add(r);
    }
  }
  const manhole = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.045, 32), new THREE.MeshStandardMaterial({ color: "#545c5e", roughness: 0.48, metalness: 0.58 }));
  manhole.position.set(-5.8, 0.052, -16.5); scene.add(manhole);
  const manholeRim = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.055, 8, 32), new THREE.MeshStandardMaterial({ color: "#87918f", roughness: 0.38, metalness: 0.65 }));
  manholeRim.rotation.x = Math.PI / 2; manholeRim.position.set(-5.8, 0.08, -16.5); scene.add(manholeRim);
  for (const side of [-1, 1]) for (let z = -22; z > -330; z -= 42) {
    const grate = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.035, 2.25), new THREE.MeshStandardMaterial({ color: "#30383a", roughness: 0.46, metalness: 0.52 }));
    grate.position.set(side * 10.2, 0.045, z); scene.add(grate);
    for (let j = -3; j <= 3; j++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.045, 0.055), new THREE.MeshStandardMaterial({ color: "#818b87", roughness: 0.48, metalness: 0.55 }));
      bar.position.set(side * 10.2, 0.07, z + j * 0.27); scene.add(bar);
    }
  }
  const sidewalkMat = paverMaterial(p.seed + 191, "#a9a99e", "#646a66", [4, 36]);
  const curbMat = concreteMaterial(p.seed + 192, "#d0c9b9", "#8e928b", [2, 80]);
  for (const sideSign of [-1, 1]) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 1500), sidewalkMat);
    walk.position.set(sideSign * 12.9, 0.12, -600); walk.receiveShadow = true; scene.add(walk);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 1500), curbMat);
    curb.position.set(sideSign * 11.25, 0.17, -600); curb.castShadow = true; curb.receiveShadow = true; scene.add(curb);
  }
  const poleMat = new THREE.MeshStandardMaterial({ color: "#4b4d4a", roughness: 0.7, metalness: 0.28 });
  const footingMat = concreteMaterial(p.seed + 400, "#9b9d96", "#626a66", [1, 1]);
  const balconyConcreteMat = concreteMaterial(p.seed + 401, "#c6beb0", "#8b8c83", [1, 1]);
  const plantedGrassMat = grassMaterial(p.seed + 402, [1.2, 1.2]);
  const wireMat = new THREE.MeshStandardMaterial({ color: "#252c30", roughness: 0.55, metalness: 0.35 });
  const lampMat = new THREE.MeshStandardMaterial({ color: "#ffe5ad", emissive: "#ffca78", emissiveIntensity: 1.35, roughness: 0.28 });
  const between = (a: THREE.Vector3, b: THREE.Vector3, radius: number, material: THREE.Material) => {
    const d = new THREE.Vector3().subVectors(b, a);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, d.length(), 7), material);
    mesh.position.copy(a).add(b).multiplyScalar(0.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    mesh.castShadow = true; scene.add(mesh);
  };
  const poleXs = [-11.1, 11.1];
  const poleZs = [-18, -62, -106, -150, -194, -238, -282, -326];
  for (const x of poleXs) for (const z of poleZs) {
    const base = new THREE.Vector3(x, 0, z), top = new THREE.Vector3(x, 10.5, z);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 10.5, 8), poleMat);
    shaft.position.set(x, 5.25, z); shaft.castShadow = true; scene.add(shaft);
    const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.58, 0.62, 10), footingMat);
    footing.position.set(x, 0.31, z); footing.castShadow = true; scene.add(footing);
    for (const y of [1.0, 9.2, 10.25]) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(y < 2 ? 0.26 : 0.205, y < 2 ? 0.26 : 0.205, 0.16, 8), new THREE.MeshStandardMaterial({ color: "#9ba19c", roughness: 0.42, metalness: 0.62 }));
      collar.position.set(x, y, z); scene.add(collar);
    }
    // Service box, inspection hatch and bolt heads on each utility pole.
    const service = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.05, 0.42), new THREE.MeshStandardMaterial({ color: "#65716c", roughness: 0.62, metalness: 0.25 }));
    service.position.set(x, 1.75, z + (x < 0 ? 0.28 : -0.28)); scene.add(service);
    const serviceDoor = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.78, 0.28), new THREE.MeshStandardMaterial({ color: "#aeb6aa", roughness: 0.55, metalness: 0.2 }));
    serviceDoor.position.set(x + (x < 0 ? 0.38 : -0.38), 1.75, z); scene.add(serviceDoor);
    between(new THREE.Vector3(x, 9.8, z), new THREE.Vector3(x + (x < 0 ? 1.5 : -1.5), 10.2, z), 0.09, poleMat);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.34), lampMat);
    lamp.position.set(x + (x < 0 ? 1.65 : -1.65), 10.0, z); scene.add(lamp);
    const light = new THREE.PointLight("#ffd69a", 0.75, 13, 2); light.position.set(lamp.position.x, 9.8, z); scene.add(light);
    // Cross-arm and ceramic insulators make the overhead network read as real street infrastructure.
    if (Math.abs(z) % 88 === 18 || z === -18) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.22), poleMat);
      arm.position.set(x, 10.85, z); scene.add(arm);
      for (const dx of [-0.92, 0, 0.92]) {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.34, 8), new THREE.MeshStandardMaterial({ color: "#d5d4c6", roughness: 0.3, metalness: 0.08 }));
        ins.position.set(x + dx, 11.1, z); scene.add(ins);
      }
      const transformer = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.35, 1.1), new THREE.MeshStandardMaterial({ color: "#6c7773", roughness: 0.65, metalness: 0.32 }));
      transformer.position.set(x + (x < 0 ? 0.85 : -0.85), 8.9, z); transformer.castShadow = true; scene.add(transformer);
      for (let rib = 0; rib < 5; rib++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 1.28), poleMat);
        fin.position.set(transformer.position.x + (rib - 2) * 0.23, 8.9, z); scene.add(fin);
      }
    }
  }
  // Slightly sagging parallel cables read as a coherent street utility network.
  for (const x of [-11.1, -10.1, 10.1, 11.1]) for (let i = 0; i < poleZs.length - 1; i++) {
    const z0 = poleZs[i], z1 = poleZs[i + 1];
    between(new THREE.Vector3(x, 10.4, z0), new THREE.Vector3(x, 10.05, z1), 0.035, wireMat);
  }
  // Cross-street service cables with a subtle catenary sag, visually tying both rows of poles together.
  for (let i = 0; i < poleZs.length; i += 2) {
    const z = poleZs[i];
    for (const y of [10.45, 10.82]) {
      const points = 8;
      for (let j = 0; j < points; j++) {
        const t0 = j / points, t1 = (j + 1) / points;
        const sag = (t: number) => y - 0.72 * 4 * t * (1 - t);
        between(new THREE.Vector3(-11.1 + 22.2 * t0, sag(t0), z), new THREE.Vector3(-11.1 + 22.2 * t1, sag(t1), z), 0.026, wireMat);
      }
    }
  }
  // Trees and small planted beds are set behind the pedestrian edge, never in the road.
  const trunkMat = applyPbrSet(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1 }), "tree_bark", [1, 2]);
  const leafMats = ["#426d4a", "#568254", "#6b915c"].map(c => applyPbrSet(new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }), "foliage", [1, 1]));
  for (const sideSign of [-1, 1]) for (let z = -28; z > -330; z -= 38) {
    const x = sideSign * 44;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.58, 4.8, 7), trunkMat);
    trunk.position.set(x, 2.4, z); trunk.castShadow = true; scene.add(trunk);
    const canopy = new THREE.Group();
    canopy.position.set(x, 5.15, z);
    canopy.userData.natureWind = { strength: 1.1, speed: 0.82, phase: (Math.abs(z) + sideSign * 41) * 0.037 };
    for (let k = 0; k < 5; k++) {
      const branch = new THREE.Group();
      branch.position.set(Math.sin(k * 2.4) * 1.25, (k % 2) * 0.8, Math.cos(k * 2.4) * 1.1);
      branch.userData.natureWind = { strength: 0.34 + (k % 3) * 0.08, speed: 0.94 + k * 0.035, phase: (Math.abs(z) * 0.13 + k * 2.1 + sideSign) };
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.0 + (k % 3) * 0.32, 1), leafMats[k % leafMats.length]);
      crown.castShadow = true; crown.receiveShadow = true; branch.add(crown); canopy.add(branch);
    }
    scene.add(canopy);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.32, 5.4), new THREE.MeshStandardMaterial({ color: "#5d674d", roughness: 1 }));
    bed.position.set(x, 0.18, z); scene.add(bed);
    const shrubGroup = new THREE.Group(); shrubGroup.position.set(x, 0, z + 1.8);
    shrubGroup.userData.natureWind = { strength: 0.45, speed: 0.72, phase: (Math.abs(z) + 8) * 0.051 };
    for (let j = 0; j < 4; j++) {
      const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42 + (j % 2) * 0.12, 1), leafMats[(j + 1) % leafMats.length]);
      shrub.position.set(-1.0 + j * 0.65, 0.62, 0); shrub.castShadow = true; shrubGroup.add(shrub);
    }
    scene.add(shrubGroup);
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(3.55, 4.5), plantedGrassMat);
    patch.rotation.x = -Math.PI / 2; patch.position.set(x, 0.355, z - 0.15); scene.add(patch);
    addWindGrassPatch(scene, x, z - 0.15, 3.2, 4.15, 74, p.seed + Math.round(Math.abs(z) * 17) + sideSign * 31);
    const flowerMats = ["#f2c8bf", "#e4d28e", "#d8d8ee"].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.52, emissive: c, emissiveIntensity: 0.06 }));
    for (let f = 0; f < 6; f++) {
      const fx = x - 1.3 + (f % 3) * 1.3, fz = z - 0.9 + Math.floor(f / 3) * 1.4;
      const flower = new THREE.Group(); flower.position.set(fx, 0.48, fz);
      flower.userData.natureWind = { strength: 0.7, speed: 1.25 + f * 0.035, phase: fx * 0.7 + f * 1.3 };
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.48, 5), trunkMat); stem.position.y = 0.24; flower.add(stem);
      const bloom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), flowerMats[f % flowerMats.length]); bloom.position.y = 0.5; flower.add(bloom); scene.add(flower);
    }
  }

  // Street furniture and signs make the long boulevard feel inhabited, while staying outside the driving lane.
  const signPost = new THREE.MeshStandardMaterial({ color: "#596b70", roughness: 0.55, metalness: 0.38 });
  for (const sideSign of [-1, 1]) {
    const x = sideSign * 11.55, z = -22;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.8, 8), signPost);
    post.position.set(x, 2.4, z); scene.add(post);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.8, 2.9), new THREE.MeshStandardMaterial({ color: "#356d68", roughness: 0.45, metalness: 0.08 }));
    sign.position.set(x, 4.0, z); scene.add(sign);
    const signFace = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 1.48), new THREE.MeshStandardMaterial({ color: "#e6e0ce", roughness: 0.7 }));
    signFace.position.set(x - sideSign * 0.13, 4.0, z); signFace.rotation.y = sideSign < 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(signFace);
    const board = document.createElement("canvas"); board.width = 512; board.height = 256;
    const boardCtx = board.getContext("2d")!;
    boardCtx.fillStyle = "#e6e0ce"; boardCtx.fillRect(0, 0, 512, 256);
    boardCtx.strokeStyle = "#356d68"; boardCtx.lineWidth = 14; boardCtx.strokeRect(12, 12, 488, 232);
    boardCtx.fillStyle = "#294b4b"; boardCtx.textAlign = "center"; boardCtx.textBaseline = "middle";
    boardCtx.font = "bold 54px Arial, sans-serif"; boardCtx.fillText("SCHOOL ZONE", 256, 112);
    boardCtx.font = "bold 24px Arial, sans-serif"; boardCtx.fillText("SLOW DOWN", 256, 174);
    const boardTex = new THREE.CanvasTexture(board); boardTex.colorSpace = THREE.SRGBColorSpace;
    const signText = new THREE.Mesh(new THREE.PlaneGeometry(2.42, 1.32), new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.82 }));
    signText.position.copy(signFace.position).add(new THREE.Vector3(-sideSign * 0.025, 0, 0));
    signText.rotation.copy(signFace.rotation); scene.add(signText);
    const bin = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.55, 1.1), new THREE.MeshStandardMaterial({ color: sideSign < 0 ? "#4a7d68" : "#52748c", roughness: 0.78 }));
    bin.position.set(sideSign * 14.2, 0.78, z - 1); scene.add(bin);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.16, 1.2), new THREE.MeshStandardMaterial({ color: "#d2d4c9", roughness: 0.55, metalness: 0.16 }));
    lid.position.set(sideSign * 14.2, 1.58, z - 1); scene.add(lid);
  }
  for (const sideSign of [-1, 1]) for (let z = -48; z > -315; z -= 66) {
    const benchMat = new THREE.MeshStandardMaterial({ color: "#795c43", roughness: 0.82 });
    const metal = new THREE.MeshStandardMaterial({ color: "#4c5b5f", roughness: 0.5, metalness: 0.42 });
    boxBench(scene, sideSign * 14.1, z, benchMat, metal);
  }

  const h = p.houses;
  const roofMat = roofTileMaterial(p.seed + 196, h.roofColor, h.roofDark, [3, 3]);
  const stone = wallStone(h, p.seed + 40);
  const side = rubbleMaterial({ seed: p.seed + 41, size: 512, courses: HOUSE_COURSES, light: h.wall, dark: h.wallDark, mortar: "#" + new THREE.Color(h.wallDark).multiplyScalar(0.45).getHexString(), repeat: [2, 2], strength: 3, variation: 1.3 }).material;
  const chimney = new THREE.MeshStandardMaterial({ color: h.wallDark, roughness: 0.95 });
  for (const s of h.sides) {
    const sx = s === "left" ? -1 : 1, hx = s === "right" ? h.rightX ?? h.x : h.x;
    let z = s === "right" ? h.rightZ0 ?? h.z0 : h.z0, i = s === "right" ? 100 : 0;
    while (z > h.z1) {
      const w = h.width[0] + r() * (h.width[1] - h.width[0]), hh = h.height[0] + r() * (h.height[1] - h.height[0]), rf = h.roof[0] + r() * (h.roof[1] - h.roof[0]);
      const cols = Math.max(2, Math.round(w / 6)), rows = Math.max(2, Math.round(hh / 6));
      const front = facade(h, stone, cols, rows, p.seed + i, [1, 1]);
      const g = new THREE.Group();
      // the facade faces the street: +x for the left row, -x for the right row
      const body = new THREE.Mesh(new THREE.BoxGeometry(h.depth, hh, w), sx < 0 ? [front, side, side, side, side, side] : [side, front, side, side, side, side]);
      body.position.y = hh / 2;
      const roof = new THREE.Mesh(gable(), roofMat);
      roof.scale.set(h.depth * 1.08, rf, w * 1.04);
      roof.position.y = hh;
      const ch = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.2, 1.6), chimney);
      ch.position.set((r() - 0.5) * h.depth * 0.4, hh + rf * 0.75, (r() - 0.5) * w * 0.5);
      g.add(body, roof, ch);
      const faceX = sx < 0 ? h.depth / 2 + 0.16 : -h.depth / 2 - 0.16;
      const frameMat = new THREE.MeshStandardMaterial({ color: h.trim, roughness: 0.62, metalness: 0.06 });
      const glassMat = new THREE.MeshPhysicalMaterial({ color: h.window, roughness: 0.16, metalness: 0.18, clearcoat: 0.9, clearcoatRoughness: 0.1, emissive: h.windowLit, emissiveIntensity: h.lit * 0.15 });
      const darkMetal = new THREE.MeshStandardMaterial({ color: "#37434a", roughness: 0.52, metalness: 0.48 });
      const frontDir = sx < 0 ? 1 : -1;
      // Raised window frames, mullions and sills add real depth over the textured masonry openings.
      for (let rr = 0; rr < rows; rr++) for (let cc = 0; cc < cols; cc++) {
        const ww = w * 0.24 / cols * 1.9, wh = hh * 0.34 / rows * 1.7;
        const wz = -w / 2 + (cc + 0.5) * w / cols;
        const wy = (rr + 0.3) * hh / rows + wh * 0.5;
        for (const dz of [-ww / 2 - 0.08, ww / 2 + 0.08]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, wh + 0.28, 0.14), frameMat);
          rail.position.set(faceX, wy, wz + dz); g.add(rail);
        }
        for (const dy of [-wh / 2 - 0.08, wh / 2 + 0.08]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, ww + 0.3), frameMat);
          rail.position.set(faceX, wy + dy, wz); g.add(rail);
        }
        if (rr === 0 && (cc + i) % 3 === 0) {
          const planter = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, ww * 0.72), new THREE.MeshStandardMaterial({ color: "#8d5d47", roughness: 0.9 }));
          planter.position.set(faceX + frontDir * 0.35, wy - wh * 0.56, wz); g.add(planter);
          for (let fl = 0; fl < 3; fl++) {
            const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 1), leafMats[(fl + cc) % leafMats.length]);
            leaf.position.set(faceX + frontDir * 0.38, wy - wh * 0.34, wz - ww * 0.22 + fl * ww * 0.22); g.add(leaf);
          }
        }
        if (rr === 0 && cc === 0 && i % 3 === 0) {
          const ac = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.56, 1.18), new THREE.MeshStandardMaterial({ color: "#c7c9c2", roughness: 0.64, metalness: 0.18 }));
          ac.position.set(faceX + frontDir * 0.52, wy - wh * 0.86, wz); g.add(ac);
          for (let vent = 0; vent < 4; vent++) {
            const slat = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.36, 0.88), darkMetal);
            slat.position.set(ac.position.x + frontDir * 0.42, ac.position.y, wz - 0.31 + vent * 0.2); g.add(slat);
          }
        }
      }
      // Balcony rails on selected upper windows; the lower floor stays open for doors and shopfronts.
      if (i % 4 === 0) for (const cc of [Math.floor(cols / 2)]) {
        const wz = -w / 2 + (cc + 0.5) * w / cols, ww = w * 0.24 / cols * 1.9;
        const by = hh * 0.58;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, ww + 0.75), balconyConcreteMat);
        slab.position.set(faceX + frontDir * 0.66, by - 0.58, wz); g.add(slab);
        const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, ww + 0.72), darkMetal);
        railTop.position.set(faceX + frontDir * 1.08, by + 0.28, wz); g.add(railTop);
        for (let b = 0; b <= 4; b++) {
          const bal = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 0.075), darkMetal);
          bal.position.set(faceX + frontDir * 1.08, by - 0.1, wz - ww * 0.46 + b * ww * 0.23); g.add(bal);
        }
      }
      // Ground-floor entry, striped awning, signage and warm shop window.
      const doorZ = -w * 0.28;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.75, 1.55), new THREE.MeshStandardMaterial({ color: "#594338", roughness: 0.72 }));
      door.position.set(faceX + frontDir * 0.12, 1.38, doorZ); g.add(door);
      const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.12, 0.82), glassMat);
      doorGlass.position.set(faceX + frontDir * 0.2, 1.72, doorZ); g.add(doorGlass);
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshStandardMaterial({ color: "#d7b975", metalness: 0.7, roughness: 0.28 }));
      handle.position.set(faceX + frontDir * 0.29, 1.24, doorZ + 0.48); g.add(handle);
      if (i % 3 === 0) {
        const awning = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.22, Math.min(6.2, w * 0.48)), new THREE.MeshStandardMaterial({ color: i % 4 === 0 ? "#b85f4b" : "#517e87", roughness: 0.68 }));
        awning.position.set(faceX + frontDir * 0.9, 3.35, w * 0.1); g.add(awning);
        for (let stripe = 0; stripe < 5; stripe++) {
          const valance = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.38), new THREE.MeshStandardMaterial({ color: stripe % 2 ? "#f1dfc2" : (i % 4 === 0 ? "#b85f4b" : "#517e87"), roughness: 0.72 }));
          valance.position.set(faceX + frontDir * 0.96, 3.08, w * 0.1 - 1.7 + stripe * 0.85); g.add(valance);
        }
        const shopSign = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 3.5), new THREE.MeshStandardMaterial({ color: "#263f4b", roughness: 0.45, metalness: 0.12, emissive: "#101d25", emissiveIntensity: 0.2 }));
        shopSign.position.set(faceX + frontDir * 0.32, 4.1, w * 0.1); g.add(shopSign);
        const signGlow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 2.8), new THREE.MeshStandardMaterial({ color: "#ffe3ab", emissive: "#ffbf76", emissiveIntensity: 0.65, roughness: 0.24 }));
        signGlow.position.set(faceX + frontDir * 0.43, 4.12, w * 0.1); g.add(signGlow);
      }
      // Roof fascia, ridge cap and eaves; small roof texture tiles provide fine-scale highlights.
      for (const edge of [-1, 1]) {
        const fascia = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.36, w * 1.06), new THREE.MeshStandardMaterial({ color: h.roofDark, roughness: 0.82 }));
        fascia.position.set(edge * h.depth * 0.52, hh + 0.1, 0); g.add(fascia);
      }
      const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, w * 1.05, 8), new THREE.MeshStandardMaterial({ color: h.roofColor, roughness: 0.75 }));
      ridge.rotation.x = Math.PI / 2; ridge.position.set(0, hh + rf, 0); g.add(ridge);
      g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
      g.position.set(sx * (hx + h.depth / 2 + r() * 2.5), 0, z - w / 2); // separate buildings, slightly staggered
      scene.add(g);
      z -= w + h.gap; i++;
    }
  }

  if (p.kerb) {
    // a raised pavement from the kerb edge back to the houses; crowds stand on it
    const wPav = Math.max(1.2, h.x + 4 - p.kerb.x);
    const k = new THREE.Mesh(new THREE.BoxGeometry(wPav, p.kerb.height, 1600), new THREE.MeshStandardMaterial({ color: p.kerb.color, roughness: 0.9 }));
    k.position.set(-p.kerb.x - wPav / 2, p.kerb.height / 2, -600);
    k.castShadow = true; k.receiveShadow = true;
    scene.add(k);
  }
  /** positions where fire bowls stand; the caller adds "flame" effects on top (y = 2.3) */
  const bowlSpots: [number, number, number][] = [];
  if (p.bowls) {
    const ped = new THREE.MeshStandardMaterial({ color: p.bowls.pedestal, roughness: 0.95 }), iron = new THREE.MeshStandardMaterial({ color: p.bowls.bowl, roughness: 0.55, metalness: 0.5 });
    for (let z = p.bowls.z0; z > p.bowls.z1; z -= p.bowls.step) {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.0, 1.5, 7), ped);
      base.position.y = 0.75;
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), iron);
      bowl.scale.y = 0.6; bowl.position.y = 2.25;
      g.add(base, bowl);
      for (let k = 0; k < 6; k++) { // the spiked rim
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.6, 4), iron);
        sp.position.set(Math.cos(k * 1.047) * 1.1, 2.4, Math.sin(k * 1.047) * 1.1);
        g.add(sp);
      }
      g.traverse((o) => { o.castShadow = true; });
      const sc = p.bowls.scale ?? 1;
      g.scale.setScalar(sc);
      g.position.set(-p.bowls.x, 0, z);
      scene.add(g);
      bowlSpots.push([-p.bowls.x, 2.2 * sc, z]);
    }
  }
  return { bowlSpots };
};
