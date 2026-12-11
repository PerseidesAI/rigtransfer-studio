import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { buildWelds, computeWeights, brushStroke, updateHeat } from './skin.js';
import { t as T, setLang, getLang, applyStatic, setDyn, retranslateDyn } from './i18n.js';
import { buildRig, retargetFrame, bakeClips, poseRigRest } from './rig.js';

const $ = id => document.getElementById(id);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const S = { src: null, tgt: null, markers: [], sel: new Set(), partner: [], side: [], rig: null, test: false,
  anim: { clip: null, action: null, playing: false }, undo: [], redo: [] };
window.__S = S;

// ───────────────────────── Scène ─────────────────────────
const vp = $('viewport');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
vp.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b1e22);
const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 1000);
camera.position.set(2, 1.5, 3);
scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.6));
const dl = new THREE.DirectionalLight(0xffffff, 1.8); dl.position.set(3, 6, 4); scene.add(dl);
const dl2 = new THREE.DirectionalLight(0xaabbff, 0.8); dl2.position.set(-4, 2, -3); scene.add(dl2);
let grid = null;
const ghostGroup = new THREE.Group(); ghostGroup.name = 'ghost'; scene.add(ghostGroup);
const markersGroup = new THREE.Group(); scene.add(markersGroup);
const pivot = new THREE.Object3D(); scene.add(pivot);
const ghostMat = new THREE.MeshStandardMaterial({ color: 0x78a8ff, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
const heatMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
const brushCursor = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xe58a2b, wireframe: true, transparent: true, opacity: 0.35, depthTest: false }));
brushCursor.visible = false; scene.add(brushCursor);

// Les écouteurs "capture" doivent être posés AVANT OrbitControls pour pouvoir le désactiver
const dom = renderer.domElement;
dom.addEventListener('pointerdown', onPointerDown, true);
dom.addEventListener('pointermove', onPointerMove);
window.addEventListener('pointerup', onPointerUp);
const orbit = new OrbitControls(camera, dom); orbit.enableDamping = false;
const tc = new TransformControls(camera, dom);
scene.add(tc.getHelper ? tc.getHelper() : tc);
tc.attach(pivot); tc.enabled = false; (tc.getHelper ? tc.getHelper() : tc).visible = false;

function resize() {
  const w = vp.clientWidth, h = vp.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(vp); resize();

// ───────────────────────── Utilitaires ─────────────────────────
function setStatus(fr, bad = false, ...args) { const el = $('status'); setDyn(el, fr, ...args); el.style.color = bad ? '#ff9a8a' : '#9fd3a0'; }
async function busy(msg, fn, ...bargs) {
  const b = $('busy'); setDyn(b, msg, ...bargs); b.hidden = false;
  await new Promise(r => setTimeout(r, 40));
  try { return await fn(); } finally { b.hidden = true; }
}
function makeLines(n, color) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.9 }));
  l.renderOrder = 5; l.frustumCulled = false; return l;
}
const _v = V3();
function tgtBox() {
  if (!S.tgt) return null;
  const b = new THREE.Box3();
  for (const p of S.tgt.parts) { p.geo.computeBoundingBox(); b.union(p.geo.boundingBox); }
  return b;
}
function ghostBox() {
  const src = S.src; if (!src) return null;
  if (!S.anim.playing) { src.resetToRest(); }
  src.group.updateMatrixWorld(true);
  const b = new THREE.Box3(); let any = false;
  for (const m of src.meshes) {
    if (!m.geometry.attributes.position) continue;
    const pos = m.geometry.attributes.position, tmp = V3();
    if (m.isSkinnedMesh) m.skeleton.update();
    const step = Math.max(1, Math.floor(pos.count / 4000));
    for (let i = 0; i < pos.count; i += step) {
      tmp.fromBufferAttribute(pos, i);
      if (m.isSkinnedMesh) m.applyBoneTransform(i, tmp);
      tmp.applyMatrix4(m.matrixWorld); b.expandByPoint(tmp); any = true;
    }
  }
  if (!any) { for (const bn of src.bones) b.expandByPoint(_v.setFromMatrixPosition(bn.matrixWorld)); b.expandByScalar(b.getSize(V3()).length() * 0.05); }
  return b;
}
function sceneDiag() {
  const t = tgtBox(); if (t) return t.getSize(V3()).length() || 1;
  if (S.src) { const g = ghostBox(); return g.getSize(V3()).length() || 1; }
  return 3;
}
function refreshScale() {
  const d = sceneDiag(); S.diag = d;
  camera.near = d / 2000; camera.far = d * 200; camera.updateProjectionMatrix();
  if (grid) { scene.remove(grid); grid.geometry.dispose(); }
  const size = Math.pow(10, Math.ceil(Math.log10(d * 2))), div = 20;
  grid = new THREE.GridHelper(size, div, 0x616a75, 0x353b43); scene.add(grid); grid.visible = $('chkGrid').checked;
  tc.setSize(0.8);
  updateMarkerScale();
  const t = tgtBox();
  if (t) { const s = t.getSize(V3()); setDyn($('dims'), 'Dimensions de la cible : L={0} · H={1} · P={2} (Y minimal = {3})', s.x.toFixed(3), s.y.toFixed(3), s.z.toFixed(3), t.min.y.toFixed(3)); } else setDyn($('dims'), '');
}

// ───────────────────────── Chargement GLB ─────────────────────────
const draco = new DRACOLoader(); draco.setDecoderPath('./draco/');
const gltfLoader = new GLTFLoader(); gltfLoader.setDRACOLoader(draco); gltfLoader.setMeshoptDecoder(MeshoptDecoder);
const parseGLB = buf => new Promise((res, rej) => gltfLoader.parse(buf, '', res, rej));

function splitSide(name) {
  let side = null, base = name;
  let m = name.match(/(^|[\s_.\-:|])(left|right|l|r)(?=$|[\s_.\-:|0-9])/i);
  if (m) { side = /^l/i.test(m[2]) ? 'L' : 'R'; base = name.replace(m[0], m[1]); }
  else if ((m = name.match(/(Left|Right)(?=[A-Z0-9_ .\-])/))) { side = m[1] === 'Left' ? 'L' : 'R'; base = name.replace(m[0], ''); }
  else if ((m = name.match(/([a-z])([LR])$/))) { side = m[2]; base = name.slice(0, -1); }
  return { side, base };
}
function commonPrefix(names) {
  if (!names.length) return '';
  let p = names[0].toLowerCase();
  for (const n of names) { const l = n.toLowerCase(); let i = 0; while (i < p.length && i < l.length && p[i] === l[i]) i++; p = p.slice(0, i); }
  const m = p.match(/^.*[\s_.\-:|]/); return m ? m[0] : '';
}
function boneKey(name, prefix) {
  let { side, base } = splitSide(name);
  let s = base.toLowerCase(); if (prefix && s.startsWith(prefix)) s = s.slice(prefix.length);
  s = s.replace(/^(mixamorig|bip0?01|armature|def|deform)[:_\s.\-]*/, '').replace(/[^a-z0-9]/g, '');
  return { side, key: s };
}

async function loadSource(buf, fname) {
  const gltf = await parseGLB(buf);
  stopAnim(true); if (S.test) exitTest();
  ghostGroup.clear(); if (S.src) { scene.remove(S.src.skelLines); }
  ghostGroup.position.set(0, 0, 0); ghostGroup.quaternion.identity(); ghostGroup.scale.set(1, 1, 1); ghostGroup.updateMatrix();
  const root = gltf.scene; ghostGroup.add(root); ghostGroup.updateMatrixWorld(true);
  const set = new Set(), bones = [], meshes = [];
  root.traverse(o => {
    if (o.isSkinnedMesh) for (const b of o.skeleton.bones) if (!set.has(b)) { set.add(b); bones.push(b); }
    if (o.isMesh) meshes.push(o);
  });
  root.traverse(o => { if (o.isBone && !set.has(o)) { set.add(o); bones.push(o); } });
  if (!bones.length) throw new Error(T('Ce fichier GLB ne contient aucune armature. Le modèle source doit contenir une armature et des animations.'));
  const parent = bones.map(b => { let p = b.parent; while (p && !set.has(p)) p = p.parent; return p ? bones.indexOf(p) : -1; });
  const depth = parent.map((p, i) => { let d = 0, q = p; while (q >= 0) { d++; q = parent[q]; } return d; });
  const order = bones.map((_, i) => i).sort((a, b) => depth[a] - depth[b]);
  const rest = []; root.traverse(o => rest.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]));
  const src = { name: fname, root, group: ghostGroup, bones, parent, order, meshes, clips: gltf.animations || [],
    mixer: new THREE.AnimationMixer(root), skelLines: makeLines(bones.length, 0xffa63a),
    resetToRest() { this.mixer.stopAllAction(); for (const [o, p, q, s] of rest) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); } this.group.updateMatrixWorld(true); } };
  for (const m of meshes) { m.userData.origMat = m.material; m.material = ghostMat; m.frustumCulled = false; }
  scene.add(src.skelLines);
  S.src = src; src.resetToRest();
  const gb = ghostBox(); const sh = gb.getSize(V3()), c = gb.getCenter(V3());
  if (!S.tgt) { ghostGroup.position.set(-c.x, -gb.min.y, -c.z); ghostGroup.updateMatrixWorld(true); }
  buildMarkers(); computePartners();
  fillAnimList();
  setDyn($('srcInfo'), '{0} — {1} os | {2} animations | {3} maillages | dimensions {4}', fname, bones.length, src.clips.length, meshes.length, `${sh.x.toFixed(2)}×${sh.y.toFixed(2)}×${sh.z.toFixed(2)}`);
  refreshScale();
  if (S.tgt) { fitGhostToModel(false); autoPlace(false); } else snapMarkers(false);
  frameAll(); renderBoneList(); refreshVisibility();
  setStatus('Source chargée : {0} os et {1} animations.', false, bones.length, src.clips.length);
}

async function loadTarget(buf, fname) {
  const gltf = await parseGLB(buf);
  if (S.test) exitTest();
  if (S.tgt) for (const p of S.tgt.parts) { scene.remove(p.mesh); scene.remove(p.heatMesh); }
  if (S.tgt && S.tgt.origLines) scene.remove(S.tgt.origLines);
  const root = gltf.scene; root.updateMatrixWorld(true);
  const parts = [], boneSet = new Set(), origBones = [];
  root.traverse(o => { if (o.isSkinnedMesh) for (const b of o.skeleton.bones) if (!boneSet.has(b)) { boneSet.add(b); origBones.push(b); } });
  root.traverse(o => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    if (o.isSkinnedMesh) o.skeleton.update();
    const g = o.geometry.clone();
    for (const k of ['skinIndex', 'skinWeight']) g.deleteAttribute(k);
    g.morphAttributes = {}; g.morphTargetsRelative = false;
    const pos = g.attributes.position, tmp = V3();
    for (let i = 0; i < pos.count; i++) {
      tmp.fromBufferAttribute(pos, i);
      if (o.isSkinnedMesh) o.applyBoneTransform(i, tmp);
      tmp.applyMatrix4(o.matrixWorld); pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
    }
    if (!g.index) { const n = pos.count, ix = new Uint32Array(n); for (let i = 0; i < n; i++) ix[i] = i; g.setIndex(new THREE.BufferAttribute(ix, 1)); }
    if (o.matrixWorld.determinant() < 0) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } }
    if (o.isSkinnedMesh || !g.attributes.normal) g.computeVertexNormals();
    else { g.attributes.normal.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(o.matrixWorld)); }
    g.computeBoundingBox(); g.computeBoundingSphere();
    const mat = o.material;
    const mesh = new THREE.Mesh(g, mat); mesh.name = o.name || 'mesh'; mesh.frustumCulled = false;
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', g.attributes.position); hg.setAttribute('normal', g.attributes.normal); hg.setIndex(g.index);
    hg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3));
    const heatMesh = new THREE.Mesh(hg, heatMat); heatMesh.visible = false; heatMesh.frustumCulled = false;
    scene.add(mesh); scene.add(heatMesh);
    parts.push({ name: mesh.name, geo: g, mat, mesh, heatMesh, heatGeo: hg, skinIdx: null, skinW: null, welds: null });
  });
  if (!parts.length) throw new Error(T('Aucun maillage trouvé dans ce fichier GLB.'));
  const orig = origBones.length ? { names: origBones.map(b => b.name), pos: origBones.map(b => V3().setFromMatrixPosition(b.matrixWorld)),
    parent: origBones.map(b => { let p = b.parent; while (p && !boneSet.has(p)) p = p.parent; return p ? origBones.indexOf(p) : -1; }) } : null;
  S.tgt = { name: fname, parts, orig, origLines: null };
  if (orig) { S.tgt.origLines = makeLines(orig.names.length, 0x55e08a); scene.add(S.tgt.origLines); updateOrigLines(); }
  let verts = 0, tris = 0; parts.forEach(p => { verts += p.geo.attributes.position.count; tris += p.geo.index.count / 3; });
  if (orig) setDyn($('tgtInfo'), "{0} — {1} maillages | {2} sommets | {3} triangles | armature d’origine : {4} os", fname, parts.length, verts, tris, orig.names.length); else setDyn($('tgtInfo'), '{0} — {1} maillages | {2} sommets | {3} triangles | sans armature', fname, parts.length, verts, tris);
  S.undo.length = 0; S.redo.length = 0; updUndoBtn();
  refreshScale();
  if (S.src) {
    fitGhostToModel(false);
    const matched = orig ? autoPlaceNames(false) : 0;
    if (!orig || matched < S.markers.length * 0.4) autoPlace(false);
  }
  frameAll(); refreshVisibility();
  setStatus('Modèle cible chargé. Ajustez sa transformation, puis placez les marqueurs d’articulation.');
}

// ───────────────────────── Marqueurs ─────────────────────────
const COL = { C: 0xf2f2f2, L: 0xff9b3a, R: 0x40c8ff, SEL: 0xffff3a, IGN: 0x777777 };
function buildMarkers() {
  markersGroup.clear(); S.markers = []; S.sel.clear();
  if (S.markerLines) scene.remove(S.markerLines);
  S.markerLines = makeLines(S.src.bones.length, 0xdddddd); scene.add(S.markerLines);
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, -1, 0, 0, 1], 3));
  const sg = new THREE.SphereGeometry(1.3, 8, 6);
  S.src.bones.forEach((b, i) => {
    const g = new THREE.Group(); g.userData.idx = i;
    const lines = new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: COL.C, depthTest: false, transparent: true })); lines.renderOrder = 20; lines.frustumCulled = false;
    const pick = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ visible: false })); pick.userData.idx = i;
    g.add(lines); g.add(pick); markersGroup.add(g);
    S.markers.push({ idx: i, obj: g, lines, pick, pos: g.position, name: b.name, ignored: false });
  });
}
function updateMarkerScale() {
  const k = (S.diag || 1) * 0.012 * parseFloat($('markerSize').value);
  S.markers.forEach(m => m.obj.scale.setScalar(k));
}
function updateMarkerColors() {
  S.markers.forEach((m, i) => {
    const sel = S.sel.has(i), side = S.side[i];
    m.lines.material.color.setHex(m.ignored ? COL.IGN : sel ? COL.SEL : side === 'L' ? COL.L : side === 'R' ? COL.R : COL.C);
    m.obj.scale.setScalar((S.diag || 1) * 0.012 * parseFloat($('markerSize').value) * (sel ? 1.6 : 1));
  });
}
function mirrorAxis() { return parseInt($('symAxis').value); }
function symCenter() {
  const t = tgtBox(); if (t) return t.getCenter(V3()).getComponent(mirrorAxis());
  if (S.src) return ghostBox().getCenter(V3()).getComponent(mirrorAxis());
  return 0;
}
function mirrorVec(v, out) { const a = mirrorAxis(); out.copy(v); out.setComponent(a, 2 * symCenter() - v.getComponent(a)); return out; }

function computePartners() {
  const src = S.src, n = src.bones.length, pre = commonPrefix(src.bones.map(b => b.name));
  const keys = src.bones.map(b => boneKey(b.name, pre));
  S.partner = new Array(n).fill(-1); S.side = new Array(n).fill(null);
  const byKey = new Map(); keys.forEach((k, i) => { if (k.side) byKey.set(k.side + ':' + k.key, i); });
  keys.forEach((k, i) => { if (k.side) { S.side[i] = k.side; const j = byKey.get((k.side === 'L' ? 'R' : 'L') + ':' + k.key); if (j !== undefined) S.partner[i] = j; } });
  // repli par position : os sans paire mais décalés latéralement
  src.resetToRest(); ghostGroup.updateMatrixWorld(true);
  const P = src.bones.map(b => V3().setFromMatrixPosition(b.matrixWorld)), a = mirrorAxis();
  const bb = new THREE.Box3().setFromPoints(P), c = bb.getCenter(V3()).getComponent(a), tol = bb.getSize(V3()).length() * 0.02;
  for (let i = 0; i < n; i++) {
    if (S.partner[i] >= 0) continue;
    const off = P[i].getComponent(a) - c; if (Math.abs(off) < tol) continue;
    let best = -1, bd = tol * 2;
    for (let j = 0; j < n; j++) {
      if (j === i || S.partner[j] >= 0) continue;
      _v.copy(P[i]).setComponent(a, 2 * c - P[i].getComponent(a));
      const d = _v.distanceTo(P[j]); if (d < bd) { bd = d; best = j; }
    }
    if (best >= 0) { S.partner[i] = best; S.partner[best] = i; if (!S.side[i]) { S.side[i] = off > 0 ? 'L' : 'R'; S.side[best] = off > 0 ? 'R' : 'L'; } }
  }
  updateMarkerColors();
}

function snapMarkers(undoable = true) {
  const f = () => { S.src.resetToRest(); S.markers.forEach((m, i) => m.pos.setFromMatrixPosition(S.src.bones[i].matrixWorld)); };
  if (undoable) withMarkerUndo('Aligner sur la source', f); else f();
}
function fitGhostToModel(undoable = true) {
  if (!S.src || !S.tgt) return;
  const doIt = () => {
    ghostGroup.position.set(0, 0, 0); ghostGroup.quaternion.identity(); ghostGroup.scale.set(1, 1, 1); ghostGroup.updateMatrix();
    const g = ghostBox(), t = tgtBox();
    const gs = Math.max(...g.getSize(V3()).toArray()), ts = Math.max(...t.getSize(V3()).toArray());
    const s = ts / (gs || 1); ghostGroup.scale.setScalar(s);
    ghostGroup.position.copy(t.getCenter(V3())).sub(g.getCenter(V3()).multiplyScalar(s));
    ghostGroup.updateMatrixWorld(true);
  };
  if (undoable) withGhostUndo(doIt); else doIt();
}
function autoPlace(undoable = true) {
  if (!S.src || !S.tgt) return setStatus('Chargez le modèle source et le modèle cible.', true);
  const f = () => {
    const g = ghostBox(), t = tgtBox(), gs = g.getSize(V3()), ts = t.getSize(V3());
    S.markers.forEach((m, i) => {
      const w = V3().setFromMatrixPosition(S.src.bones[i].matrixWorld);
      for (const a of ['x', 'y', 'z']) m.pos[a] = t.min[a] + (gs[a] > 1e-9 ? (w[a] - g.min[a]) / gs[a] : 0.5) * ts[a];
    });
  };
  if (undoable) withMarkerUndo('Auto-placement', f); else f();
  setStatus('Marqueurs placés selon la boîte englobante. Affinez leur position dans les vues de face et de côté.');
}
function autoPlaceNames(undoable = true) {
  const o = S.tgt && S.tgt.orig; if (!o) { setStatus("Le modèle cible ne contient pas d’armature d’origine.", true); return 0; }
  const pre = commonPrefix(S.src.bones.map(b => b.name)), pre2 = commonPrefix(o.names);
  const km = new Map(); o.names.forEach((n, i) => { const k = boneKey(n, pre2); km.set((k.side || '') + ':' + k.key, i); });
  let count = 0;
  const f = () => {
    S.src.bones.forEach((b, i) => { const k = boneKey(b.name, pre), j = km.get((k.side || '') + ':' + k.key); if (j !== undefined) { S.markers[i].pos.copy(o.pos[j]); count++; } });
  };
  if (undoable) withMarkerUndo('Placement par noms', f); else f();
  if (undoable) setStatus("{0}/{1} marqueurs placés selon les noms des os de la cible.", false, count, S.markers.length);
  return count;
}

// ───────────────────────── Undo / Redo ─────────────────────────
function updUndoBtn() { $('btnUndo').disabled = !S.undo.length; $('btnRedo').disabled = !S.redo.length; }
function pushUndo(e) { S.undo.push(e); if (S.undo.length > 40) S.undo.shift(); S.redo.length = 0; updUndoBtn(); }
const snapM = () => S.markers.map(m => m.pos.clone());
const setM = a => { a.forEach((p, i) => S.markers[i].pos.copy(p)); syncGizmo(); };
function withMarkerUndo(label, f) { const b = snapM(); f(); const a = snapM(); pushUndo({ label, undo: () => setM(b), redo: () => setM(a) }); syncGizmo(); }
function withGhostUndo(f) { const b = ghostGroup.matrix.clone(); f(); const a = ghostGroup.matrix.clone(); const ap = m => { m.decompose(ghostGroup.position, ghostGroup.quaternion, ghostGroup.scale); ghostGroup.updateMatrixWorld(true); }; pushUndo({ undo: () => ap(b), redo: () => ap(a) }); }
const snapW = () => S.tgt ? S.tgt.parts.map(p => p.skinIdx ? [p.skinIdx.slice(), p.skinW.slice()] : null) : [];
function setW(snap) {
  S.tgt.parts.forEach((p, i) => { const s = snap[i]; if (!s) return; p.skinIdx.set(s[0]); p.skinW.set(s[1]); p.geo.attributes.skinIndex.needsUpdate = true; p.geo.attributes.skinWeight.needsUpdate = true; });
  refreshHeat();
}
function doUndo() { const e = S.undo.pop(); if (!e) return; S.redo.push(e); e.undo(); updUndoBtn(); }
function doRedo() { const e = S.redo.pop(); if (!e) return; S.undo.push(e); e.redo(); updUndoBtn(); }

// ───────────────────────── Transformations du modèle / fantôme ─────────────────────────
function transformModel(M) {
  const nm = new THREE.Matrix3().getNormalMatrix(M), flip = M.determinant() < 0;
  for (const p of S.tgt.parts) {
    const g = p.geo; g.attributes.position.applyMatrix4(M);
    g.attributes.normal.applyNormalMatrix(nm);
    const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { _v.fromBufferAttribute(n, i).normalize(); n.setXYZ(i, _v.x, _v.y, _v.z); }
    if (flip) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } g.index.needsUpdate = true; }
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere();
  }
  S.markers.forEach(m => m.pos.applyMatrix4(M));
  if (S.tgt.orig) { S.tgt.orig.pos.forEach(p => p.applyMatrix4(M)); updateOrigLines(); }
  syncGizmo(); refreshScale();
}
function applyGhostMatrix(M) { const m = M.clone().multiply(ghostGroup.matrix); m.decompose(ghostGroup.position, ghostGroup.quaternion, ghostGroup.scale); ghostGroup.updateMatrixWorld(true); }
function runOp(buildMatrix, opts = {}) {
  if (S.test) return setStatus('Quittez le mode prévisualisation pour transformer les modèles.', true);
  const which = $('opTarget').value, doModel = (which === 'model' || which === 'both') && S.tgt, doGhost = (which === 'ghost' || which === 'both') && S.src;
  if (opts.modelOnly && which === 'ghost') return setStatus('Cette opération ne s’applique qu’au modèle cible.', true);
  if (!doModel && !doGhost) return setStatus('Chargez d’abord un modèle.', true);
  const entries = [];
  if (doModel) { const M = buildMatrix(tgtBox()); transformModel(M); const inv = M.clone().invert(); entries.push({ u: () => transformModel(inv), r: () => transformModel(M) }); }
  if (doGhost && !opts.modelOnly) {
    const before = ghostGroup.matrix.clone(); const M = buildMatrix(ghostBox()); applyGhostMatrix(M); const after = ghostGroup.matrix.clone();
    const ap = m => { m.decompose(ghostGroup.position, ghostGroup.quaternion, ghostGroup.scale); ghostGroup.updateMatrixWorld(true); };
    entries.push({ u: () => ap(before), r: () => ap(after) });
  }
  pushUndo({ undo: () => entries.slice().reverse().forEach(e => e.u()), redo: () => entries.forEach(e => e.r()) });
}
const aboutCenter = (box, R) => { const c = box.getCenter(V3()); return new THREE.Matrix4().makeTranslation(c.x, c.y, c.z).multiply(R).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)); };
document.querySelectorAll('[data-rot]').forEach(b => b.onclick = () => {
  const [ax, deg] = b.dataset.rot.split(','); const r = THREE.MathUtils.degToRad(parseFloat(deg));
  runOp(box => aboutCenter(box, new THREE.Matrix4()['makeRotation' + ax.toUpperCase()](r)));
});
document.querySelectorAll('[data-scale]').forEach(b => b.onclick = () => { const s = parseFloat(b.dataset.scale); runOp(box => aboutCenter(box, new THREE.Matrix4().makeScale(s, s, s))); });
document.querySelectorAll('[data-nudge]').forEach(b => b.onclick = () => {
  const [ax, d] = b.dataset.nudge.split(','); const t = V3(); t[ax] = parseFloat(d) * (S.diag || 1) * 0.01;
  runOp(() => new THREE.Matrix4().makeTranslation(t.x, t.y, t.z));
});
$('btnMirror').onclick = () => runOp(box => { const a = mirrorAxis(); const s = [1, 1, 1]; s[a] = -1; return aboutCenter(box, new THREE.Matrix4().makeScale(...s)); }, { modelOnly: true });
$('btnGround').onclick = () => runOp(box => { const c = box.getCenter(V3()); return new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z); });
$('btnFitGhost').onclick = () => { if (!S.src || !S.tgt) return setStatus('Chargez le modèle source et le modèle cible.', true); fitGhostToModel(true); setStatus('Armature source ajustée à la taille du modèle cible.'); };
$('btnFitModel').onclick = () => {
  if (!S.src || !S.tgt) return setStatus('Chargez le modèle source et le modèle cible.', true);
  const g = ghostBox(), t = tgtBox(), s = Math.max(...g.getSize(V3()).toArray()) / Math.max(...t.getSize(V3()).toArray());
  const tc_ = t.getCenter(V3()), gc = g.getCenter(V3());
  const M = new THREE.Matrix4().makeTranslation(gc.x, gc.y, gc.z).multiply(new THREE.Matrix4().makeScale(s, s, s)).multiply(new THREE.Matrix4().makeTranslation(-tc_.x, -tc_.y, -tc_.z));
  transformModel(M); const inv = M.clone().invert(); pushUndo({ undo: () => transformModel(inv), redo: () => transformModel(M) });
};

// ───────────────────────── Sélection, gizmo, interactions ─────────────────────────
function centroid() { const c = V3(); S.sel.forEach(i => c.add(S.markers[i].pos)); return c.multiplyScalar(1 / Math.max(1, S.sel.size)); }
function syncGizmo() {
  const mode = $('gizmoMode').value, h = tc.getHelper ? tc.getHelper() : tc;
  const on = S.sel.size > 0 && mode !== 'off' && !S.test;
  tc.enabled = on; h.visible = on;
  if (on) { tc.setMode(mode); pivot.position.copy(centroid()); pivot.quaternion.identity(); pivot.scale.set(1, 1, 1); pivot.updateMatrix(); }
  if (!S.sel.size) setDyn($('selInfo'), 'Aucune sélection : les commandes agissent sur toute l’armature.'); else if (S.sel.size === 1) setDyn($('selInfo'), 'Os sélectionné : {0}', S.markers[[...S.sel][0]].name); else setDyn($('selInfo'), '{0} os sélectionnés', S.sel.size);
  updateMarkerColors(); refreshBoneListSel(); refreshHeat();
}
function select(i, additive) {
  if (additive) { S.sel.has(i) ? S.sel.delete(i) : S.sel.add(i); } else { S.sel.clear(); if (i >= 0) S.sel.add(i); }
  syncGizmo();
}
function moveSelected(fn) {
  const done = new Set();
  S.sel.forEach(i => { fn(S.markers[i].pos); done.add(i); });
  if ($('chkSym').checked) S.sel.forEach(i => { const j = S.partner[i]; if (j >= 0 && !S.sel.has(j)) mirrorVec(S.markers[i].pos, S.markers[j].pos); });
}
let lastPivot = new THREE.Matrix4(), dragBefore = null;
tc.addEventListener('dragging-changed', e => {
  orbit.enabled = !e.value;
  if (e.value) { dragBefore = snapM(); pivot.updateMatrix(); lastPivot.copy(pivot.matrix); }
  else if (dragBefore) { const b = dragBefore, a = snapM(); dragBefore = null; pushUndo({ undo: () => setM(b), redo: () => setM(a) }); syncGizmo(); }
});
tc.addEventListener('objectChange', () => {
  pivot.updateMatrix();
  const d = pivot.matrix.clone().multiply(lastPivot.clone().invert()); lastPivot.copy(pivot.matrix);
  moveSelected(p => p.applyMatrix4(d));
});

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function setRay(e) { const r = dom.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); }
function pickMarker() { if (S.test) return -1; const h = ray.intersectObjects(S.markers.map(m => m.pick), false); return h.length ? h[0].object.userData.idx : -1; }
function pickMesh() { if (!S.tgt) return null; const h = ray.intersectObjects(S.tgt.parts.map(p => p.mesh), false); return h.length ? h[0] : null; }
let drag = null, down = null, stroke = null;
const brushOn = () => $('chkBrush').checked && !S.test;
function onPointerDown(e) {
  if (e.button !== 0) return;
  down = { x: e.clientX, y: e.clientY, moved: false };
  if (tc.axis) return; // poignée de gizmo survolée
  setRay(e);
  const mi = pickMarker();
  if (mi >= 0) {
    orbit.enabled = false;
    if (e.ctrlKey || e.shiftKey) select(mi, true); else if (!S.sel.has(mi)) select(mi, false);
    const n = camera.getWorldDirection(V3()), plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, S.markers[mi].pos), hit = V3();
    if (ray.ray.intersectPlane(plane, hit)) drag = { plane, last: hit.clone(), before: snapM() };
    return;
  }
  if (brushOn() && S.sel.size === 1) {
    const h = pickMesh();
    if (h) { orbit.enabled = false; startStroke(); strokeAt(h.point); }
  }
}
function onPointerMove(e) {
  if (down && (Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y) > 4)) down.moved = true;
  setRay(e);
  if (drag) {
    const hit = V3();
    if (ray.ray.intersectPlane(drag.plane, hit)) { const d = hit.clone().sub(drag.last); drag.last.copy(hit); moveSelected(p => p.add(d)); pivot.position.copy(centroid()); }
    return;
  }
  if (brushOn() && S.sel.size === 1) {
    const h = pickMesh();
    brushCursor.visible = !!h;
    if (h) { brushCursor.position.copy(h.point); brushCursor.scale.setScalar(brushRadius()); if (stroke) strokeAt(h.point); }
  } else brushCursor.visible = false;
}
function onPointerUp() {
  if (drag) { const b = drag.before, a = snapM(); drag = null; if (b.some((p, i) => !p.equals(a[i]))) pushUndo({ undo: () => setM(b), redo: () => setM(a) }); syncGizmo(); }
  if (stroke) { const b = stroke.before, a = snapW(); stroke = null; pushUndo({ undo: () => setW(b), redo: () => setW(a) }); }
  if (!tc.dragging) orbit.enabled = true;
  if (down && !down.moved && !tc.axis && pickMarker() < 0 && !(brushOn() && S.sel.size === 1)) { /* clic dans le vide */ if (!pickMesh()) select(-1, false); }
  down = null;
}
const brushRadius = () => (S.diag || 1) * parseFloat($('brushR').value) / 100;
function startStroke() {
  if (!S.tgt.parts.every(p => p.skinIdx)) { computeAllWeights(); }
  stroke = { before: snapW() };
}
function strokeAt(pt) {
  const bone = [...S.sel][0], mode = $('brushMode').value, str = parseFloat($('brushS').value), r = brushRadius();
  for (const p of S.tgt.parts) {
    let ch = brushStroke(p, pt, r, mode, str, bone);
    const j = S.partner[bone];
    if ($('chkBrushSym').checked && j >= 0 && j !== bone) ch = brushStroke(p, mirrorVec(pt, V3()), r, mode, str, j) || ch;
    if (ch) { p.geo.attributes.skinIndex.needsUpdate = true; p.geo.attributes.skinWeight.needsUpdate = true; updateHeat(p, bone); }
  }
}

// ───────────────────────── Skinning ─────────────────────────
function computeAllWeights() {
  const P = S.markers.map(m => m.pos), ign = S.markers.map(m => m.ignored), iters = parseInt($('smoothIter').value);
  for (const p of S.tgt.parts) {
    const r = computeWeights(p, P, S.src.parent, ign, iters);
    p.skinIdx = r.idx; p.skinW = r.w;
    p.geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(r.idx, 4));
    p.geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(r.w, 4));
  }
  refreshHeat();
}
function refreshHeat() {
  if (!S.tgt) return;
  const bone = S.sel.size === 1 ? [...S.sel][0] : -1;
  for (const p of S.tgt.parts) if (p.skinIdx) updateHeat(p, bone); else p.heatGeo.attributes.color.array.fill(0.15), p.heatGeo.attributes.color.needsUpdate = true;
  refreshVisibility();
}
$('btnComputeW').onclick = async () => {
  if (!S.src || !S.tgt) return setStatus('Chargez le modèle source et le modèle cible.', true);
  if (S.test) return setStatus('Quittez le mode prévisualisation avant de recalculer les poids.', true);
  const before = snapW();
  await busy('Calcul des poids de sommets…', () => computeAllWeights());
  const hadBefore = before.some(Boolean), after = snapW();
  pushUndo({ undo: () => hadBefore ? setW(before) : null, redo: () => setW(after) });
  $('chkHeat').checked = true; refreshVisibility();
  setStatus('Poids calculés. Sélectionnez un os pour afficher sa carte de poids, puis utilisez le pinceau pour les corriger.');
};

// ───────────────────────── Mode test (rig + animation) ─────────────────────────
async function enterTest() {
  if (!S.src || !S.tgt) return setStatus('Chargez le modèle source et le modèle cible.', true);
  try { await busy('Construction du rig cible…', () => {
    if (!S.tgt.parts.every(p => p.skinIdx)) computeAllWeights();
    stopAnim(true);
    S.rig = buildRig(S); scene.add(S.rig.root);
    S.rig.lines = makeLines(S.rig.bones.length, 0x66ff99); scene.add(S.rig.lines);
    for (const p of S.tgt.parts) {
      const sm = new THREE.SkinnedMesh(p.geo, p.mat); sm.name = p.name; sm.frustumCulled = false;
      sm.bind(S.rig.skeleton, new THREE.Matrix4()); scene.add(sm); p.skinned = sm;
    }
    S.test = true; syncGizmo(); refreshVisibility();
  }); } catch (err) { setStatus('Erreur : {0}', true, err.message); console.error(err); return; }
  setDyn($('btnTest'), 'Quitter la prévisualisation et revenir à l’édition'); setDyn($('modeBadge'), 'MODE PRÉVISUALISATION'); $('modeBadge').classList.add('test');
  setStatus('Rig cible actif : choisissez une animation source, puis cliquez sur Lecture.');
}
function exitTest() {
  stopAnim(true);
  for (const p of S.tgt.parts) if (p.skinned) { scene.remove(p.skinned); p.skinned.dispose?.(); p.skinned = null; }
  if (S.rig) { scene.remove(S.rig.root); scene.remove(S.rig.lines); S.rig.skeleton.dispose(); S.rig = null; }
  S.test = false; syncGizmo(); refreshVisibility();
  setDyn($('btnTest'), 'Construire le rig cible et prévisualiser'); setDyn($('modeBadge'), 'MODE ÉDITION'); $('modeBadge').classList.remove('test');
}
$('btnTest').onclick = () => S.test ? exitTest() : enterTest();

function fillAnimList() {
  const l = $('animList'); l.innerHTML = '';
  S.src.clips.forEach((c, i) => { const o = document.createElement('option'); o.value = i; o.textContent = `${c.name}  (${c.duration.toFixed(2)}s)`; l.appendChild(o); });
  if (S.src.clips.length) { l.selectedIndex = 0; }
}
function curClip() { const i = $('animList').selectedIndex; return S.src && i >= 0 ? S.src.clips[i] : null; }
function ensureAction() {
  const clip = curClip(); if (!clip) return null;
  if (S.anim.clip !== clip || !S.anim.action) {
    S.src.mixer.stopAllAction(); const a = S.src.mixer.clipAction(clip); a.reset();
    a.setLoop($('chkLoop').checked ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.play();
    S.anim.clip = clip; S.anim.action = a;
  }
  return S.anim.action;
}
function playAnim() { const a = ensureAction(); if (!a) return setStatus('Aucune animation dans le modèle source.', true); a.setLoop($('chkLoop').checked ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); if (!a.isRunning() && !$('chkLoop').checked) a.reset().play(); a.paused = false; S.anim.playing = true; }
function stopAnim(silent) {
  S.anim.playing = false; S.anim.action = null; S.anim.clip = null;
  if (S.src) { S.src.resetToRest(); if (S.rig) { poseRigRest(S); } }
  $('timeline').value = 0;
}
$('animList').onchange = () => { const was = S.anim.playing; S.anim.clip = null; S.anim.action = null; if (was) playAnim(); };
$('animList').ondblclick = () => $('btnPlay').onclick();
$('btnPlay').onclick = async () => { if (S.src && S.tgt && !S.test) await enterTest(); playAnim(); };
$('btnPause').onclick = () => { if (S.anim.action) { S.anim.action.paused = true; } S.anim.playing = false; };
$('btnStop').onclick = () => stopAnim();
$('chkLoop').onchange = () => { if (S.anim.action) S.anim.action.setLoop($('chkLoop').checked ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); };
$('speed').oninput = () => $('speedV').textContent = parseFloat($('speed').value).toFixed(1) + 'x';
$('timeline').oninput = () => {
  const a = ensureAction(); if (!a) return;
  S.anim.playing = false; a.paused = true; a.time = (parseFloat($('timeline').value) / 1000) * a.getClip().duration; S.src.mixer.update(0);
};

const clock = new THREE.Clock();
function updateLines() {
  const wp = V3(), wq = V3();
  if (S.src && S.src.skelLines.visible) {
    const arr = S.src.skelLines.geometry.attributes.position.array;
    S.src.bones.forEach((b, i) => { const p = S.src.parent[i]; if (p < 0) { arr.fill(0, i * 6, i * 6 + 6); return; } wp.setFromMatrixPosition(b.matrixWorld); wq.setFromMatrixPosition(S.src.bones[p].matrixWorld); wp.toArray(arr, i * 6); wq.toArray(arr, i * 6 + 3); });
    S.src.skelLines.geometry.attributes.position.needsUpdate = true;
  }
  if (S.markerLines && S.markerLines.visible) {
    const arr = S.markerLines.geometry.attributes.position.array;
    S.markers.forEach((m, i) => { const p = S.src.parent[i]; if (p < 0) { arr.fill(0, i * 6, i * 6 + 6); return; } m.pos.toArray(arr, i * 6); S.markers[p].pos.toArray(arr, i * 6 + 3); });
    S.markerLines.geometry.attributes.position.needsUpdate = true;
  }
  if (S.rig && S.rig.lines.visible) {
    S.rig.root.updateMatrixWorld(true);
    const arr = S.rig.lines.geometry.attributes.position.array;
    S.rig.bones.forEach((b, i) => { const p = S.src.parent[i]; if (p < 0) { arr.fill(0, i * 6, i * 6 + 6); return; } wp.setFromMatrixPosition(b.matrixWorld); wq.setFromMatrixPosition(S.rig.bones[p].matrixWorld); wp.toArray(arr, i * 6); wq.toArray(arr, i * 6 + 3); });
    S.rig.lines.geometry.attributes.position.needsUpdate = true;
  }
}
function updateOrigLines() {
  const o = S.tgt.orig, l = S.tgt.origLines; if (!o || !l) return;
  const arr = l.geometry.attributes.position.array;
  o.pos.forEach((p, i) => { const q = o.parent[i]; if (q < 0) { arr.fill(0, i * 6, i * 6 + 6); return; } p.toArray(arr, i * 6); o.pos[q].toArray(arr, i * 6 + 3); });
  l.geometry.attributes.position.needsUpdate = true;
}
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, clock.getDelta());
  if (S.src) {
    const a = S.anim.action;
    if (S.anim.playing && a) {
      S.src.mixer.update(dt * parseFloat($('speed').value));
      $('timeline').value = Math.round((a.time / a.getClip().duration) * 1000) % 1001;
      if (!a.isRunning() && !$('chkLoop').checked) S.anim.playing = false;
    }
    S.src.group.updateMatrixWorld(true);
    if (S.test && S.rig) retargetFrame(S);
    updateLines();
  }
  if (S.test && S.rig) S.rig.root.updateMatrixWorld(true);
  orbit.update();
  renderer.render(scene, camera);
}
loop();

// ───────────────────────── Visibilité / vues ─────────────────────────
function allMats(fn) { if (!S.tgt) return; for (const p of S.tgt.parts) { for (const m of [].concat(p.mat)) fn(m); } fn(heatMat); }
function refreshVisibility() {
  const test = S.test, ghostOn = !test || $('chkShowGhostTest').checked, skel = $('chkSkel').checked;
  if (S.src) {
    S.src.meshes.forEach(m => m.visible = $('chkGhostMesh').checked && ghostOn);
    S.src.skelLines.visible = $('chkGhostSkel').checked && skel && ghostOn;
    if (S.markerLines) S.markerLines.visible = !test && skel;
  }
  markersGroup.visible = !test && skel;
  if (S.tgt) {
    if (S.tgt.origLines) S.tgt.origLines.visible = $('chkOrigSkel').checked && !test;
    const heat = ($('chkHeat').checked || $('chkBrush').checked) && !test, mesh = $('chkMesh').checked;
    for (const p of S.tgt.parts) {
      p.mesh.visible = mesh && !test && !heat; p.heatMesh.visible = mesh && !test && heat;
      if (p.skinned) p.skinned.visible = mesh;
    }
  }
  if (S.rig) S.rig.lines.visible = skel;
  if (grid) grid.visible = $('chkGrid').checked;
  allMats(m => { m.wireframe = $('chkWire').checked; });
}
['chkGhostMesh', 'chkGhostSkel', 'chkOrigSkel', 'chkMesh', 'chkWire', 'chkSkel', 'chkGrid', 'chkShowGhostTest'].forEach(id => $(id).onchange = refreshVisibility);
$('chkHeat').onchange = () => { if (S.tgt && !S.tgt.parts.every(p => p.skinIdx)) setStatus('Calculez d’abord les poids.', true); refreshVisibility(); };
$('chkBrush').onchange = () => { if ($('chkBrush').checked && S.sel.size !== 1) setStatus('Sélectionnez un seul os (dans la vue 3D ou dans la liste) pour peindre ses poids.'); if (!$('chkBrush').checked) brushCursor.visible = false; refreshVisibility(); };
$('gizmoMode').onchange = syncGizmo;
$('markerSize').oninput = updateMarkerColors;
$('symAxis').onchange = () => { if (S.src) { computePartners(); renderBoneList(); } };

function frameBox() { const t = tgtBox() || (S.src ? ghostBox() : null); return t; }
function setView(dir, fov) {
  const b = frameBox(); const c = b ? b.getCenter(V3()) : V3(), d = b ? b.getSize(V3()).length() : 3;
  camera.fov = fov; camera.updateProjectionMatrix();
  const dist = (d / 2) / Math.tan(THREE.MathUtils.degToRad(fov / 2)) * 1.35;
  camera.position.copy(c).addScaledVector(dir.clone().normalize(), dist); orbit.target.copy(c); camera.up.set(0, 1, 0); camera.lookAt(c); orbit.update();
}
const frameAll = () => setView(V3(1, 0.55, 1.3), 45);
$('vFront').onclick = () => setView(V3(0, 0, 1), 16);
$('vBack').onclick = () => setView(V3(0, 0, -1), 16);
$('vSide').onclick = () => setView(V3(1, 0, 0), 16);
$('v3d').onclick = frameAll; $('vCenter').onclick = frameAll;
function frameSelection() {
  if (!S.sel.size) return frameAll();
  const c = centroid(), dist = camera.position.distanceTo(orbit.target) * 0.6;
  const dir = camera.position.clone().sub(orbit.target).normalize(); orbit.target.copy(c); camera.position.copy(c).addScaledVector(dir, dist);
}
window.addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.type !== 'checkbox' && document.activeElement.type !== 'range') return;
  if (e.ctrlKey && e.key.toLowerCase() === 'z') { doUndo(); e.preventDefault(); }
  else if (e.ctrlKey && e.key.toLowerCase() === 'y') { doRedo(); e.preventDefault(); }
  else if (e.key.toLowerCase() === 'g') { $('chkGrid').checked = !$('chkGrid').checked; refreshVisibility(); }
  else if (e.key.toLowerCase() === 'z') frameSelection();
});
$('btnUndo').onclick = doUndo; $('btnRedo').onclick = doRedo; updUndoBtn();

// ───────────────────────── Liste des os ─────────────────────────
function renderBoneList() {
  const box = $('boneList'); box.innerHTML = ''; if (!S.src) return;
  const q = $('boneSearch').value.trim().toLowerCase(), src = S.src;
  const depth = src.parent.map((p, i) => { let d = 0, k = p; while (k >= 0) { d++; k = src.parent[k]; } return d; });
  // ordre d'affichage : parcours en profondeur
  const kids = src.bones.map(() => []), roots = [];
  src.parent.forEach((p, i) => p < 0 ? roots.push(i) : kids[p].push(i));
  const seq = []; const walk = i => { seq.push(i); kids[i].forEach(walk); }; roots.forEach(walk);
  for (const i of seq) {
    const m = S.markers[i]; if (q && !m.name.toLowerCase().includes(q)) continue;
    const row = document.createElement('div'); row.className = 'bone'; row.dataset.i = i; row.style.paddingLeft = (4 + Math.min(depth[i], 12) * 8) + 'px';
    const side = S.side[i], col = side === 'L' ? '#ff9b3a' : side === 'R' ? '#40c8ff' : '#ddd';
    row.innerHTML = `<span class="dot" style="background:${col}"></span><span class="nm" title="${m.name}">${m.name}</span><label title="${T('Exclure cet os du skinning (poids transférés à l’os parent)')}"><input type="checkbox" ${m.ignored ? 'checked' : ''}>×</label>`;
    row.onclick = e => { if (e.target.tagName === 'INPUT') return; select(i, e.ctrlKey || e.shiftKey); };
    row.querySelector('input').onchange = e => { m.ignored = e.target.checked; row.classList.toggle('ign', m.ignored); updateMarkerColors(); };
    if (m.ignored) row.classList.add('ign');
    box.appendChild(row);
  }
  refreshBoneListSel();
}
function refreshBoneListSel() { document.querySelectorAll('#boneList .bone').forEach(r => r.classList.toggle('sel', S.sel.has(+r.dataset.i))); }
$('boneSearch').oninput = renderBoneList;

// ───────────────────────── Boutons articulations ─────────────────────────
const needBoth = () => (!S.src || !S.tgt) ? (setStatus('Chargez le modèle source et le modèle cible.', true), true) : false;
const guardEdit = () => S.test ? (setStatus('Quittez le mode prévisualisation pour modifier les marqueurs.', true), true) : false;
$('btnAutoBox').onclick = () => { if (needBoth() || guardEdit()) return; autoPlace(true); };
$('btnAutoNames').onclick = () => { if (needBoth() || guardEdit()) return; const n = autoPlaceNames(true); if (n === 0 && S.tgt.orig) setStatus('Aucun nom d’os correspondant. Utilisez le placement automatique par boîte.', true); };
$('btnSnapAll').onclick = () => { if (!S.src || guardEdit()) return; snapMarkers(true); setStatus('Marqueurs alignés sur l’armature source.'); };
$('btnSnapSel').onclick = () => {
  if (!S.src || guardEdit() || !S.sel.size) return setStatus('Sélectionnez des marqueurs.', true);
  S.src.resetToRest(); withMarkerUndo('Aligner la sélection', () => S.sel.forEach(i => S.markers[i].pos.setFromMatrixPosition(S.src.bones[i].matrixWorld)));
};
$('btnResetMarkers').onclick = () => { if (!S.src || guardEdit()) return; snapMarkers(true); };
function mirrorSide(from) {
  if (!S.src || guardEdit()) return;
  withMarkerUndo('Miroir', () => S.markers.forEach((m, i) => { const j = S.partner[i]; if (j >= 0 && S.side[i] === from) mirrorVec(m.pos, S.markers[j].pos); }));
}
$('btnMirLR').onclick = () => mirrorSide('L'); $('btnMirRL').onclick = () => mirrorSide('R');
$('btnSelAll').onclick = () => { S.markers.forEach((_, i) => S.sel.add(i)); syncGizmo(); };
$('btnSelNone').onclick = () => select(-1, false);
document.querySelectorAll('[data-snudge]').forEach(b => b.onclick = () => {
  if (!S.src || guardEdit()) return; const [ax, d] = b.dataset.snudge.split(','), t = V3(); t[ax] = parseFloat(d) * (S.diag || 1) * 0.005;
  const ids = S.sel.size ? [...S.sel] : S.markers.map((_, i) => i);
  withMarkerUndo('Décalage', () => { ids.forEach(i => S.markers[i].pos.add(t)); if ($('chkSym').checked) ids.forEach(i => { const j = S.partner[i]; if (j >= 0 && !ids.includes(j)) mirrorVec(S.markers[i].pos, S.markers[j].pos); }); });
});
document.querySelectorAll('[data-sscale]').forEach(b => b.onclick = () => {
  if (!S.src || guardEdit()) return; const s = parseFloat(b.dataset.sscale), ids = S.sel.size ? [...S.sel] : S.markers.map((_, i) => i);
  const c = V3(); ids.forEach(i => c.add(S.markers[i].pos)); c.multiplyScalar(1 / ids.length);
  withMarkerUndo('Échelle', () => ids.forEach(i => S.markers[i].pos.sub(c).multiplyScalar(s).add(c)));
});
function download(name, data, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
$('btnSaveTpl').onclick = () => {
  if (!S.src) return setStatus('Chargez le modèle source.', true);
  const o = { version: 1, source: S.src.name, markers: {}, ignored: S.markers.filter(m => m.ignored).map(m => m.name) };
  S.markers.forEach(m => o.markers[m.name] = m.pos.toArray());
  download('rigtransfer_marker_preset.json', JSON.stringify(o, null, 1), 'application/json'); setStatus('Préréglage de marqueurs enregistré.');
};
$('btnLoadTpl').onclick = () => $('fileTpl').click();
$('fileTpl').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f || !S.src) return;
  try {
    const o = JSON.parse(await f.text()); let n = 0;
    withMarkerUndo('Préréglage', () => S.markers.forEach(m => { const p = o.markers[m.name]; if (p) { m.pos.fromArray(p); n++; } }));
    (o.ignored || []).forEach(nm => { const m = S.markers.find(k => k.name === nm); if (m) m.ignored = true; }); renderBoneList();
    setStatus('Préréglage chargé : {0}/{1} marqueurs.', false, n, S.markers.length);
  } catch (err) { setStatus('Préréglage invalide : {0}', true, err.message); }
};

// ───────────────────────── Export ─────────────────────────
$('btnExport').onclick = async () => {
  if (needBoth()) return;
  if (!S.test) await enterTest();
  await busy('Génération du GLB avec les animations retargetées…', async () => {
    stopAnim(true);
    const mode = $('expAnims').value, fps = parseInt($('expFps').value);
    const clips = mode === 'none' ? [] : mode === 'sel' ? [curClip()].filter(Boolean) : S.src.clips;
    const baked = bakeClips(S, clips, fps);
    const g = new THREE.Group(); g.name = 'RiggedModel'; const back = [];
    back.push(S.rig.root); g.add(S.rig.root); S.tgt.parts.forEach(p => { back.push(p.skinned); g.add(p.skinned); });
    S.rig.root.updateMatrixWorld(true);
    try {
      const buf = await new GLTFExporter().parseAsync(g, { binary: true, animations: baked, onlyVisible: false });
      const base = S.tgt.name.replace(/\.(glb|gltf)$/i, '');
      download(base + '_rigged.glb', buf, 'model/gltf-binary');
      setStatus('GLB exporté : {0} os et {1} animation(s).', false, S.rig.bones.length, baked.length);
    } catch (err) { setStatus('Erreur d’export : {0}', true, err.message); console.error(err); }
    finally { back.forEach(o => scene.add(o)); poseRigRest(S); }
  });
};

// ───────────────────────── Fichiers ─────────────────────────
$('btnSrc').onclick = () => $('fileSrc').click(); $('btnTgt').onclick = () => $('fileTgt').click();
async function fromInput(id, fn, label) {
  const f = $(id).files[0]; $(id).value = ''; if (!f) return;
  try { await busy('Chargement de {0}…', async () => fn(await f.arrayBuffer(), f.name), f.name); }
  catch (err) { setStatus(label + ' : {0}', true, err.message || err); console.error(err); }
}
$('fileSrc').onchange = () => fromInput('fileSrc', loadSource, 'Erreur de chargement de la source');
$('fileTgt').onchange = () => fromInput('fileTgt', loadTarget, 'Erreur de chargement de la cible');
// Glisser-déposer : sur la moitié gauche du viewport = source, droite = cible
dom.addEventListener('dragover', e => e.preventDefault());
dom.addEventListener('drop', async e => {
  e.preventDefault(); const f = e.dataTransfer.files[0]; if (!f) return;
  const left = e.clientX < dom.getBoundingClientRect().left + dom.clientWidth / 2;
  try { await busy('Chargement…', async () => (left ? loadSource : loadTarget)(await f.arrayBuffer(), f.name)); } catch (err) { setStatus('Erreur : {0}', true, String(err.message || err)); }
});
window.__test = { loadSource, loadTarget, autoPlace, computeAllWeights, enterTest, exitTest, playAnim, S, runOp, camera, scene, renderer };
setDyn($('srcInfo'), 'Aucun modèle source chargé.'); setDyn($('tgtInfo'), 'Aucun modèle cible chargé.'); setDyn($('dims'), ''); setDyn($('selInfo'), 'Aucune sélection : les commandes agissent sur toute l’armature.');
setDyn($('btnTest'), 'Construire le rig cible et prévisualiser'); setDyn($('modeBadge'), 'MODE ÉDITION');
setStatus('Chargez le modèle SOURCE (armature + animations), puis le modèle CIBLE. Vous pouvez aussi déposer les fichiers dans la vue 3D : moitié gauche = source, moitié droite = cible.');
$('lang').value = getLang(); applyStatic();
$('lang').onchange = () => { setLang($('lang').value); applyStatic(); retranslateDyn(); renderBoneList(); document.documentElement.lang = getLang(); };
document.documentElement.lang = getLang();

window.addEventListener('error', e => { $('busy').hidden = true; setStatus('Erreur : {0}', true, e.message); });
window.addEventListener('unhandledrejection', e => { $('busy').hidden = true; setStatus('Erreur : {0}', true, (e.reason && e.reason.message) || String(e.reason)); console.error(e.reason); });
