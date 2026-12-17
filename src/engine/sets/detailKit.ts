// Shared high-detail surface materials for the handcrafted blocky environments.
// All maps are procedural and deterministic so renders remain identical across machines.
import * as THREE from "three";
import { rng } from "../core/rng";
import { makeCanvas, noiseCanvas, scatterStrokes, toTexture } from "../tex/textures";
import { fieldFromCanvas, noiseField, reliefMaterial } from "../tex/relief";
import { applyPbrSet } from "../tex/pbrAssets";

export function plasterMaterial(light: string, dark: string, seed: number, repeat: [number, number] = [2, 2]) {
  const canvas = noiseCanvas({ size: 512, seed, dark, light, baseCells: 12, octaves: 4, contrast: 0.72, grain: 0.075 });
  const field = fieldFromCanvas(canvas);
  const rough = reliefMaterial(canvas, field, { repeat, strength: 1.25, cavity: 0.1, roughness: 0.94 });
  rough.color.set("#ffffff");
  return rough;
}

export function concreteMaterial(seed: number, light = "#bdbbb2", dark = "#888a85", repeat: [number, number] = [5, 5]) {
  const canvas = noiseCanvas({ size: 512, seed, dark, light, baseCells: 22, octaves: 4, contrast: 0.9, grain: 0.16 });
  const { ctx } = { ctx: canvas.getContext("2d")! };
  const r = rng(seed + 91);
  ctx.save();
  for (let i = 0; i < 950; i++) {
    const x = r() * 512, y = r() * 512;
    ctx.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.12)" : "rgba(35,39,38,0.10)";
    ctx.beginPath(); ctx.ellipse(x, y, 0.5 + r() * 2.2, 0.35 + r() * 1.2, r() * Math.PI, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  const rough = reliefMaterial(canvas, fieldFromCanvas(canvas), { repeat, strength: 1.35, cavity: 0.14, roughness: 0.96 });
  rough.color.set("#ffffff");
  return applyPbrSet(rough, "concrete", repeat);
}

export function paverMaterial(seed: number, base = "#aaa99e", grout = "#656963", repeat: [number, number] = [5, 5]) {
  const S = 512, { canvas, ctx } = makeCanvas(S), r = rng(seed);
  ctx.fillStyle = grout; ctx.fillRect(0, 0, S, S);
  const cols = 8, rows = 8, cw = S / cols, ch = S / rows;
  const col = new THREE.Color(base);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const shade = 0.82 + r() * 0.28;
    const c = col.clone().multiplyScalar(shade);
    const px = x * cw + 4 + r() * 3, py = y * ch + 4 + r() * 3;
    const w = cw - 9 - r() * 4, h = ch - 9 - r() * 4;
    const g = ctx.createLinearGradient(px, py, px, py + h);
    g.addColorStop(0, "#" + c.clone().multiplyScalar(1.08).getHexString());
    g.addColorStop(1, "#" + c.clone().multiplyScalar(0.9).getHexString());
    ctx.fillStyle = g; ctx.fillRect(px, py, w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.16)"; ctx.lineWidth = 1.4; ctx.strokeRect(px + 2, py + 2, w - 4, h - 4);
    if (r() > 0.72) {
      ctx.strokeStyle = "rgba(48,53,49,0.19)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(px + w * 0.25, py + h * 0.4); ctx.lineTo(px + w * 0.55, py + h * 0.48); ctx.lineTo(px + w * 0.62, py + h * 0.76); ctx.stroke();
    }
  }
  const grain = noiseField(S, seed + 4, 38, 3);
  const height = fieldFromCanvas(canvas);
  for (let i = 0; i < height.data.length; i++) height.data[i] = Math.min(1, Math.max(0, height.data[i] * 0.82 + grain.data[i] * 0.18));
  const material = reliefMaterial(canvas, height, { repeat, strength: 1.65, cavity: 0.28, roughness: 0.88, jointRoughness: 1 });
  material.color.set("#ffffff");
  return material;
}

export function asphaltMaterial(seed: number, wetness = 0, repeat: [number, number] = [5, 80]) {
  const S = 512, { canvas, ctx } = makeCanvas(S), r = rng(seed);
  const n = noiseCanvas({ size: S, seed: seed + 1, dark: "#252c30", light: "#55595a", baseCells: 36, octaves: 4, contrast: 0.65, grain: 0.24 });
  ctx.drawImage(n, 0, 0);
  for (let i = 0; i < 3200; i++) {
    const x = r() * S, y = r() * S, s = 0.3 + r() * 1.6;
    ctx.fillStyle = r() > 0.5 ? "rgba(215,215,205,0.18)" : "rgba(8,12,14,0.18)";
    ctx.fillRect(x, y, s, s);
  }
  for (let i = 0; i < 14; i++) {
    const x = r() * S, y = r() * S, len = 12 + r() * 52;
    ctx.strokeStyle = "rgba(18,22,24,0.24)"; ctx.lineWidth = 0.7 + r() * 1.1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 7, y + len); ctx.stroke();
  }
  const material = reliefMaterial(canvas, fieldFromCanvas(canvas), {
    repeat, strength: 1.1, cavity: 0.08, roughness: THREE.MathUtils.lerp(0.88, 0.25, wetness),
  });
  material.color.set("#ffffff");
  material.metalness = wetness * 0.07;
  return applyPbrSet(material, wetness > 0.48 ? "wet_asphalt" : "road_asphalt", repeat);
}

export function roofTileMaterial(seed: number, tile = "#8c4f42", shadow = "#4d302d", repeat: [number, number] = [3, 4]) {
  const S = 512, { canvas, ctx } = makeCanvas(S), r = rng(seed);
  ctx.fillStyle = shadow; ctx.fillRect(0, 0, S, S);
  const cols = 12, rows = 14, cw = S / cols, ch = S / rows;
  const base = new THREE.Color(tile);
  for (let y = 0; y < rows; y++) for (let x = -1; x < cols; x++) {
    const px = x * cw + (y % 2) * cw * 0.5 + 2, py = y * ch + 2;
    const v = 0.78 + r() * 0.32, c = base.clone().multiplyScalar(v);
    const g = ctx.createLinearGradient(px, py, px + cw, py + ch);
    g.addColorStop(0, "#" + c.clone().multiplyScalar(1.16).getHexString());
    g.addColorStop(0.52, "#" + c.getHexString());
    g.addColorStop(1, "#" + c.clone().multiplyScalar(0.72).getHexString());
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(px, py, cw - 3, ch - 3, 5); ctx.fill();
    ctx.strokeStyle = "rgba(35,25,23,0.45)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = "rgba(255,224,190,0.18)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px + 4, py + 3); ctx.lineTo(px + cw - 8, py + 3); ctx.stroke();
  }
  const rough = reliefMaterial(canvas, fieldFromCanvas(canvas), { repeat, strength: 2.1, cavity: 0.22, roughness: 0.82 });
  rough.color.set("#ffffff");
  return rough;
}

export function woodMaterial(seed: number, light = "#8d6241", dark = "#3d3027", repeat: [number, number] = [2, 2]) {
  const S = 512, { canvas, ctx } = makeCanvas(S), r = rng(seed);
  ctx.fillStyle = dark; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 34; i++) {
    const y = i * (S / 34), tone = 0.7 + r() * 0.5;
    const c = new THREE.Color(light).multiplyScalar(tone);
    ctx.fillStyle = "#" + c.getHexString();
    ctx.fillRect(0, y + r() * 4, S, 5 + r() * 11);
  }
  scatterStrokes(canvas, r, 420, "rgba(31,20,13,0.35)", [8, 80], [0.4, 1.5], [0.25, 0.7]);
  const rough = reliefMaterial(canvas, fieldFromCanvas(canvas), { repeat, strength: 1.0, cavity: 0.12, roughness: 0.76 });
  rough.color.set("#ffffff");
  return rough;
}

export function grassMaterial(seed: number, repeat: [number, number] = [4, 4]) {
  const canvas = noiseCanvas({ size: 512, seed, dark: "#244d32", light: "#6d9a4e", baseCells: 14, octaves: 5, contrast: 1.1, grain: 0.22 });
  const { ctx } = { ctx: canvas.getContext("2d")! };
  const r = rng(seed + 9);
  for (let i = 0; i < 1800; i++) {
    const x = r() * 512, y = r() * 512, h = 2 + r() * 12;
    ctx.strokeStyle = r() > 0.5 ? "rgba(190,204,106,0.26)" : "rgba(17,51,30,0.28)";
    ctx.lineWidth = 0.5 + r() * 1.3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + (r() - 0.5) * 5, y - h * 0.6, x + (r() - 0.5) * 9, y - h); ctx.stroke();
  }
  const material = reliefMaterial(canvas, fieldFromCanvas(canvas), { repeat, strength: 1.8, cavity: 0.1, roughness: 0.98 });
  material.color.set("#ffffff");
  return applyPbrSet(material, "grass", repeat);
}


export function paintedMetalMaterial(seed: number, light = "#64a3a8", dark = "#255d68", repeat: [number, number] = [2, 1]) {
  const canvas = noiseCanvas({ size: 512, seed, dark, light, baseCells: 10, octaves: 4, contrast: 0.88, grain: 0.16 });
  const { ctx } = { ctx: canvas.getContext("2d")! };
  const r = rng(seed + 17);
  for (let i = 0; i < 240; i++) {
    const x = r() * 512, y = r() * 512, h = 2 + r() * 28;
    ctx.strokeStyle = r() > 0.45 ? "rgba(218,224,210,0.18)" : "rgba(31,49,50,0.22)";
    ctx.lineWidth = 0.45 + r() * 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 3, y + h); ctx.stroke();
  }
  for (let i = 0; i < 38; i++) {
    const x = r() * 512, y = r() * 512;
    ctx.fillStyle = "rgba(137,91,59,0.18)"; ctx.beginPath(); ctx.ellipse(x, y, 1.5 + r() * 5, 2 + r() * 10, r() * Math.PI, 0, Math.PI * 2); ctx.fill();
  }
  const material = new THREE.MeshStandardMaterial({ map: toTexture(canvas, repeat), roughness: 0.38, metalness: 0.52 });
  return material;
}
