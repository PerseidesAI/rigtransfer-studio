import * as THREE from 'three';

/** Soude les sommets de même position + adjacence (pour lissage des poids). */
export function buildWelds(geo) {
  const pos = geo.attributes.position.array, n = pos.length / 3;
  const bb = new THREE.Box3().setFromBufferAttribute(geo.attributes.position);
  const diag = bb.getSize(new THREE.Vector3()).length() || 1, q = diag * 1e-5;
  const map = new Map(), weldOf = new Int32Array(n), rep = [];
  for (let i = 0; i < n; i++) {
    const k = Math.round(pos[3 * i] / q) + ',' + Math.round(pos[3 * i + 1] / q) + ',' + Math.round(pos[3 * i + 2] / q);
    let w = map.get(k);
    if (w === undefined) { w = rep.length; map.set(k, w); rep.push(i); }
    weldOf[i] = w;
  }
  const adj = Array.from({ length: rep.length }, () => []);
  const idx = geo.index ? geo.index.array : null, tc = (idx ? idx.length : n) / 3;
  const link = (a, b) => { if (a !== b) { if (!adj[a].includes(b)) adj[a].push(b); if (!adj[b].includes(a)) adj[b].push(a); } };
  for (let t = 0; t < tc; t++) {
    const a = weldOf[idx ? idx[3 * t] : 3 * t], b = weldOf[idx ? idx[3 * t + 1] : 3 * t + 1], c = weldOf[idx ? idx[3 * t + 2] : 3 * t + 2];
    link(a, b); link(b, c); link(c, a);
  }
  return { weldOf, rep: Int32Array.from(rep), adj };
}

function distPointSeg(px, py, pz, s) {
  const dx = s[3] - s[0], dy = s[4] - s[1], dz = s[5] - s[2];
  const l2 = dx * dx + dy * dy + dz * dz;
  let t = l2 > 1e-14 ? ((px - s[0]) * dx + (py - s[1]) * dy + (pz - s[2]) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = s[0] + dx * t - px, ey = s[1] + dy * t - py, ez = s[2] + dz * t - pz;
  return Math.sqrt(ex * ex + ey * ey + ez * ez);
}

/** Poids de skinning "volumétriques" : distance aux segments d'os définis par les marqueurs. */
export function computeWeights(part, P, parent, ignored, iters = 4) {
  const geo = part.geo, pos = geo.attributes.position.array, n = pos.length / 3;
  if (!part.welds) part.welds = buildWelds(geo);
  const { weldOf, rep, adj } = part.welds, W = rep.length, nb = P.length;
  const owner = new Int32Array(nb);
  for (let i = 0; i < nb; i++) { let o = i; while (ignored[o] && parent[o] >= 0) o = parent[o]; owner[i] = o; }
  const children = Array.from({ length: nb }, () => []);
  for (let i = 0; i < nb; i++) if (parent[i] >= 0) children[parent[i]].push(i);
  const segs = Array.from({ length: nb }, () => []);
  for (let i = 0; i < nb; i++) {
    const o = owner[i], a = P[i];
    if (children[i].length) for (const c of children[i]) segs[o].push([a.x, a.y, a.z, P[c].x, P[c].y, P[c].z]);
    else if (parent[i] >= 0) {
      const pp = P[parent[i]], dx = a.x - pp.x, dy = a.y - pp.y, dz = a.z - pp.z;
      segs[o].push([a.x, a.y, a.z, a.x + dx * 0.4, a.y + dy * 0.4, a.z + dz * 0.4]);
    } else segs[o].push([a.x, a.y, a.z, a.x, a.y, a.z]);
  }
  const owners = []; for (let i = 0; i < nb; i++) if (segs[i].length) owners.push(i);
  const bb = new THREE.Box3().setFromBufferAttribute(geo.attributes.position);
  const eps = bb.getSize(new THREE.Vector3()).length() * 0.01;
  const wi = new Uint16Array(W * 4), ww = new Float32Array(W * 4);
  const dd = new Float32Array(owners.length);
  for (let w = 0; w < W; w++) {
    const v = rep[w], x = pos[3 * v], y = pos[3 * v + 1], z = pos[3 * v + 2];
    let dmin = Infinity;
    for (let k = 0; k < owners.length; k++) {
      let d = Infinity; const ss = segs[owners[k]];
      for (let s = 0; s < ss.length; s++) { const e = distPointSeg(x, y, z, ss[s]); if (e < d) d = e; }
      dd[k] = d; if (d < dmin) dmin = d;
    }
    // 4 plus proches
    const best = [-1, -1, -1, -1], bd = [Infinity, Infinity, Infinity, Infinity];
    for (let k = 0; k < owners.length; k++) {
      const d = dd[k];
      for (let s = 0; s < 4; s++) if (d < bd[s]) { for (let t = 3; t > s; t--) { bd[t] = bd[t - 1]; best[t] = best[t - 1]; } bd[s] = d; best[s] = k; break; }
    }
    let sum = 0;
    for (let s = 0; s < 4; s++) {
      if (best[s] < 0) continue;
      const r = (dmin + eps) / (bd[s] + eps), val = r * r * r;
      if (val < 0.04 && s > 0) continue;
      wi[4 * w + s] = owners[best[s]]; ww[4 * w + s] = val; sum += val;
    }
    for (let s = 0; s < 4; s++) ww[4 * w + s] /= sum;
  }
  // lissage laplacien sur le maillage soudé
  let cw = ww, ci = wi;
  for (let it = 0; it < iters; it++) {
    const nw = new Float32Array(W * 4), ni = new Uint16Array(W * 4), acc = new Map();
    for (let w = 0; w < W; w++) {
      acc.clear();
      const nbr = adj[w], m = nbr.length;
      const selfF = m ? 0.5 : 1, nF = m ? 0.5 / m : 0;
      for (let s = 0; s < 4; s++) if (cw[4 * w + s] > 0) acc.set(ci[4 * w + s], (acc.get(ci[4 * w + s]) || 0) + cw[4 * w + s] * selfF);
      for (let j = 0; j < m; j++) { const o = nbr[j]; for (let s = 0; s < 4; s++) { const f = cw[4 * o + s]; if (f > 0) acc.set(ci[4 * o + s], (acc.get(ci[4 * o + s]) || 0) + f * nF); } }
      const arr = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
      let sum = 0; for (const e of arr) sum += e[1];
      for (let s = 0; s < arr.length; s++) { ni[4 * w + s] = arr[s][0]; nw[4 * w + s] = arr[s][1] / sum; }
    }
    cw = nw; ci = ni;
  }
  const idx = new Uint16Array(n * 4), wt = new Float32Array(n * 4);
  for (let v = 0; v < n; v++) { const w = weldOf[v]; for (let s = 0; s < 4; s++) { idx[4 * v + s] = ci[4 * w + s]; wt[4 * v + s] = cw[4 * w + s]; } }
  return { idx, w: wt };
}

export function getWeight(part, v, bone) {
  const I = part.skinIdx, W = part.skinW;
  for (let s = 0; s < 4; s++) if (I[4 * v + s] === bone && W[4 * v + s] > 0) return W[4 * v + s];
  return 0;
}

export function setWeight(part, v, bone, val) {
  const I = part.skinIdx, W = part.skinW, o = 4 * v;
  val = Math.min(1, Math.max(0, val));
  let slot = -1, small = 0, smallW = Infinity;
  for (let s = 0; s < 4; s++) {
    if (I[o + s] === bone && W[o + s] > 0) slot = s;
    if (W[o + s] < smallW) { smallW = W[o + s]; small = s; }
  }
  if (slot < 0) { if (val <= 0) return; slot = small; I[o + slot] = bone; W[o + slot] = 0; }
  W[o + slot] = val;
  let others = 0; for (let s = 0; s < 4; s++) if (s !== slot) others += W[o + s];
  if (others > 1e-8) { const f = (1 - val) / others; for (let s = 0; s < 4; s++) if (s !== slot) W[o + s] *= f; }
  else if (val < 1) W[o + slot] = 1; // rien d'autre : garder normalisé
}

/** Applique un coup de pinceau. Retourne true si modifié. */
export function brushStroke(part, center, radius, mode, strength, bone) {
  const pos = part.geo.attributes.position.array, n = pos.length / 3, r2 = radius * radius;
  if (!part.welds) part.welds = buildWelds(part.geo);
  const { weldOf, rep, adj } = part.welds;
  let changed = false;
  const upd = [];
  for (let v = 0; v < n; v++) {
    const dx = pos[3 * v] - center.x, dy = pos[3 * v + 1] - center.y, dz = pos[3 * v + 2] - center.z, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > r2) continue;
    const t = 1 - d2 / r2, fall = t * t, cur = getWeight(part, v, bone);
    let nv = cur;
    if (mode === 'add') nv = cur + strength * fall * 0.5;
    else if (mode === 'sub') nv = cur - strength * fall * 0.5;
    else if (mode === 'set') nv = cur + (1 - cur) * Math.min(1, strength * fall * 1.5);
    else if (mode === 'smooth') {
      const nbr = adj[weldOf[v]]; if (!nbr.length) continue;
      let a = 0; for (const o of nbr) a += getWeight(part, rep[o], bone);
      a /= nbr.length; nv = cur + (a - cur) * Math.min(1, strength * fall * 1.5);
    }
    if (Math.abs(nv - cur) > 1e-6) upd.push(v, nv);
  }
  for (let i = 0; i < upd.length; i += 2) { setWeight(part, upd[i], bone, upd[i + 1]); changed = true; }
  return changed;
}

export function updateHeat(part, bone) {
  const col = part.heatGeo.attributes.color.array, n = col.length / 3;
  for (let v = 0; v < n; v++) {
    const w = bone < 0 ? 0 : getWeight(part, v, bone);
    // bleu -> cyan -> vert -> jaune -> rouge
    let r, g, b;
    if (w < 0.25) { r = 0; g = w * 4; b = 1; }
    else if (w < 0.5) { r = 0; g = 1; b = 1 - (w - 0.25) * 4; }
    else if (w < 0.75) { r = (w - 0.5) * 4; g = 1; b = 0; }
    else { r = 1; g = 1 - (w - 0.75) * 4; b = 0; }
    col[3 * v] = r; col[3 * v + 1] = g; col[3 * v + 2] = b;
  }
  part.heatGeo.attributes.color.needsUpdate = true;
}
