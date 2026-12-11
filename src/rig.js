import * as THREE from 'three';

const _s = new THREE.Vector3();

/** Construit le squelette cible à partir des marqueurs ; la pose de repos reprend les orientations de la source. */
export function buildRig(S) {
  const src = S.src, n = src.bones.length;
  src.resetToRest(); src.group.updateMatrixWorld(true);
  const restP = [], restQ = [];
  for (let i = 0; i < n; i++) { const p = new THREE.Vector3(), q = new THREE.Quaternion(); src.bones[i].matrixWorld.decompose(p, q, _s); restP.push(p); restQ.push(q); }
  const used = new Set(), names = [];
  for (let i = 0; i < n; i++) {
    let nm = THREE.PropertyBinding.sanitizeNodeName(src.bones[i].name || 'bone' + i) || 'bone' + i;
    while (used.has(nm)) nm += '_' + i; used.add(nm); names.push(nm);
  }
  const root = new THREE.Group(); root.name = 'Armature';
  const M = S.markers.map(m => m.pos.clone());
  const bones = [], restLocalT = [], restLocalQ = [], offRest = [], k = [];
  // facteur global (racine) : taille du squelette cible / fantôme
  const bbM = new THREE.Box3().setFromPoints(M), bbG = new THREE.Box3().setFromPoints(restP);
  const K = (bbG.getSize(_s).length() > 1e-9) ? bbM.getSize(new THREE.Vector3()).length() / bbG.getSize(new THREE.Vector3()).length() : 1;
  for (let i = 0; i < n; i++) { const b = new THREE.Bone(); b.name = names[i]; bones.push(b); }
  for (const i of src.order) {
    const p = src.parent[i], b = bones[i];
    if (p < 0) { b.quaternion.copy(restQ[i]); b.position.copy(M[i]); root.add(b); restLocalT[i] = M[i].clone(); offRest[i] = new THREE.Vector3(); k[i] = K; }
    else {
      const inv = restQ[p].clone().invert();
      b.quaternion.copy(inv).multiply(restQ[i]);
      restLocalT[i] = M[i].clone().sub(M[p]).applyQuaternion(inv);
      offRest[i] = restP[i].clone().sub(restP[p]).applyQuaternion(inv);
      b.position.copy(restLocalT[i]);
      k[i] = offRest[i].length() > 1e-9 ? restLocalT[i].length() / offRest[i].length() : K;
      bones[p].add(b);
    }
  }
  for (let i = 0; i < n; i++) restLocalQ[i] = bones[i].quaternion.clone();
  root.updateMatrixWorld(true);
  const inverses = bones.map(b => b.matrixWorld.clone().invert());
  const skeleton = new THREE.Skeleton(bones, inverses);
  return { root, bones, names, skeleton, M, restP, restQ, restLocalT, restLocalQ, offRest, k, K,
    animP: restP.map(v => v.clone()), animQ: restQ.map(q => q.clone()) };
}

/** Lit la pose courante du fantôme (source animée) et l'applique aux os de la cible. */
export function retargetFrame(S) {
  const src = S.src, r = S.rig;
  src.group.updateMatrixWorld(true);
  const n = src.bones.length;
  for (let i = 0; i < n; i++) src.bones[i].matrixWorld.decompose(r.animP[i], r.animQ[i], _s);
  const t = new THREE.Vector3(), inv = new THREE.Quaternion();
  for (const i of src.order) {
    const p = src.parent[i], b = r.bones[i];
    if (p < 0) {
      b.position.copy(r.animP[i]).sub(r.restP[i]).multiplyScalar(r.k[i]).add(r.M[i]);
      b.quaternion.copy(r.animQ[i]);
    } else {
      inv.copy(r.animQ[p]).invert();
      b.quaternion.copy(inv).multiply(r.animQ[i]);
      t.copy(r.animP[i]).sub(r.animP[p]).applyQuaternion(inv).sub(r.offRest[i]).multiplyScalar(r.k[i]);
      b.position.copy(r.restLocalT[i]).add(t);
    }
  }
}

/** Échantillonne les animations de la source retargetées sur les os de la cible. */
export function bakeClips(S, clips, fps) {
  const r = S.rig, src = S.src, out = [], n = r.bones.length;
  const diag = new THREE.Box3().setFromPoints(r.M).getSize(new THREE.Vector3()).length() || 1;
  for (const clip of clips) {
    src.mixer.stopAllAction();
    const act = src.mixer.clipAction(clip); act.reset(); act.play();
    const frames = Math.max(2, Math.ceil(clip.duration * fps) + 1), times = new Float32Array(frames);
    const P = r.bones.map(() => new Float32Array(frames * 3)), Q = r.bones.map(() => new Float32Array(frames * 4));
    for (let f = 0; f < frames; f++) {
      const tm = Math.min(clip.duration, f / fps); times[f] = tm;
      src.mixer.setTime(tm); retargetFrame(S);
      for (let i = 0; i < n; i++) { r.bones[i].position.toArray(P[i], f * 3); r.bones[i].quaternion.toArray(Q[i], f * 4); }
    }
    const tracks = [];
    for (let i = 0; i < n; i++) {
      tracks.push(new THREE.QuaternionKeyframeTrack(r.bones[i].name + '.quaternion', times, Q[i]));
      let moved = src.parent[i] < 0;
      if (!moved) for (let f = 0; f < frames && !moved; f++) {
        const dx = P[i][f * 3] - r.restLocalT[i].x, dy = P[i][f * 3 + 1] - r.restLocalT[i].y, dz = P[i][f * 3 + 2] - r.restLocalT[i].z;
        if (dx * dx + dy * dy + dz * dz > (diag * 1e-5) ** 2) moved = true;
      }
      if (moved) tracks.push(new THREE.VectorKeyframeTrack(r.bones[i].name + '.position', times, P[i]));
    }
    out.push(new THREE.AnimationClip(clip.name, clip.duration, tracks));
    src.mixer.stopAllAction();
  }
  src.resetToRest();
  poseRigRest(S);
  return out;
}

export function poseRigRest(S) {
  const r = S.rig; if (!r) return;
  for (let i = 0; i < r.bones.length; i++) { r.bones[i].position.copy(r.restLocalT[i]); r.bones[i].quaternion.copy(r.restLocalQ[i]); }
}
