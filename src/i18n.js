// French source strings -> English UI terminology aligned with Blender's armature,
// bone, weight-painting, and animation vocabulary.
const EN = {
  'RIGTRANSFER STUDIO': 'RIGTRANSFER STUDIO',
  'Rigging GLB et transfert d’animations': 'GLB rigging and animation retargeting',
  'Langue': 'Language',
  '1. Modèles source et cible': '1. Source and Target Models',
  'Charger le modèle SOURCE (armature + animations)…': 'Load SOURCE Model (armature + animations)…',
  'Aucun modèle source chargé.': 'No source model loaded.',
  'Charger le modèle CIBLE (à animer)…': 'Load TARGET Model (to animate)…',
  'Aucun modèle cible chargé.': 'No target model loaded.',
  'Les modèles peuvent avoir des formes différentes. Le modèle cible peut être un maillage simple (sans armature) ou un modèle déjà riggé.': 'The models may have different shapes. The target can be a static mesh (without an armature) or an already rigged model.',
  '2. Transformations et alignement': '2. Transform and Align',
  'Objet à transformer': 'Transform Target',
  'Modèle cible + marqueurs': 'Target Model + Markers',
  'Armature source (fantôme)': 'Source Armature (Ghost)',
  'Les deux': 'Both',
  'Rotation X +90°': 'Rotate X +90°', 'Rotation Y +90°': 'Rotate Y +90°', 'Rotation Z +90°': 'Rotate Z +90°',
  'Rotation X −90°': 'Rotate X −90°', 'Rotation Y −90°': 'Rotate Y −90°', 'Rotation Z −90°': 'Rotate Z −90°',
  'Rotation Y 180°': 'Rotate Y 180°', 'Miroir sur X': 'Mirror on X', 'Poser le modèle au sol': 'Place Model on Ground',
  'Ajuster l’armature source au modèle cible': 'Fit Source Armature to Target Model',
  'Ajuster le modèle cible à l’armature source': 'Fit Target Model to Source Armature',
  'Échelle': 'Scale', 'Position': 'Position', '−10 %': '−10 %', '+10 %': '+10 %', '−5 %': '−5 %', '+5 %': '+5 %', '×0,01': '×0.01', '×100': '×100',
  '3. Armature source fantôme et symétrie': '3. Source Armature Overlay and Symmetry',
  'Afficher le maillage fantôme': 'Show Ghost Mesh',
  'Afficher l’armature source': 'Show Source Armature',
  'Afficher l’armature d’origine de la cible': 'Show Target Original Armature',
  'Symétrie automatique (L met à jour R)': 'X Mirror (L updates R)',
  'Axe de symétrie': 'Symmetry Axis',
  '4. Placement des articulations (marqueurs 3D)': '4. Joint Placement (3D Markers)',
  'Les marqueurs indiquent les pivots de rotation des articulations, pas le centre du volume des membres. Cliquez pour sélectionner, Ctrl+clic pour ajouter à la sélection, puis faites glisser pour déplacer dans le plan de la vue. Utilisez les vues de face et de côté pour ajuster la profondeur.': 'Markers indicate joint rotation pivots, not the center of limb volumes. Click to select, Ctrl-click to add to the selection, then drag to move in the current view plane. Use Front and Side views to adjust depth.',
  'Placement automatique (boîte)': 'Auto-Place (Bounding Box)',
  'Placer depuis l’armature cible': 'Place from Target Armature',
  'Aligner tous les marqueurs sur la source': 'Snap All Markers to Source',
  'Aligner la sélection sur la source': 'Snap Selected Markers to Source',
  'Miroir gauche → droite': 'Mirror Left → Right',
  'Miroir droite → gauche': 'Mirror Right → Left',
  'Enregistrer le préréglage (JSON)': 'Save Marker Preset (JSON)',
  'Charger le préréglage (JSON)': 'Load Marker Preset (JSON)',
  'Outil de transformation': 'Transform Tool', 'Aucun': 'None', 'Déplacer': 'Move', 'Pivoter': 'Rotate', 'Redimensionner': 'Scale',
  'Taille des marqueurs': 'Marker Size', 'Sélection (ou toute l’armature)': 'Selection (or Entire Armature)',
  'Tout sélectionner': 'Select All', 'Tout désélectionner': 'Deselect All',
  'Réinitialiser depuis l’armature source': 'Reset from Source Armature',
  '5. Peinture de poids et skinning': '5. Weight Painting and Skinning',
  'Calculer les poids automatiques': 'Calculate Automatic Weights',
  'Itérations de lissage': 'Smoothing Iterations',
  'Afficher la carte des poids de l’os sélectionné': 'Show Selected Bone Weight Map',
  'Activer le pinceau de poids': 'Enable Weight Paint Brush',
  'Mode': 'Mode', 'Ajouter (+)': 'Add (+)', 'Soustraire (−)': 'Subtract (−)', 'Lisser': 'Smooth', 'Remplacer (=)': 'Replace (=)',
  'Rayon': 'Radius', 'Force': 'Strength', 'Symétrie du pinceau sur X': 'X-Mirror for Weight Brush',
  'Conseil : excluez de la déformation les os qui ne doivent pas influencer le maillage (caméras, os auxiliaires, etc.). Leurs poids sont transférés à l’os parent.': 'Tip: exclude bones that should not deform the mesh (such as camera or helper bones). Their weights are transferred to the parent bone.',
  '6. Prévisualisation des animations': '6. Animation Preview',
  'Construire le rig cible et prévisualiser': 'Build Target Rig and Preview',
  'Animations de la source': 'Source Animations',
  'Lecture': 'Play', 'Pause': 'Pause', 'Pose de repos': 'Rest Pose', 'Boucle': 'Loop',
  'Vitesse de lecture': 'Playback Speed',
  'Conserver l’armature source visible pendant la prévisualisation': 'Keep Source Armature Visible During Preview',
  '7. Export GLB': '7. GLB Export',
  'Animations à exporter': 'Animations to Export', 'Toutes': 'All', 'Sélectionnée': 'Selected', 'Aucune': 'None',
  'Fréquence d’échantillonnage': 'Sampling Rate', 'Générer et exporter le GLB riggé': 'Build and Export Rigged GLB',
  'Prêt.': 'Ready.',
  'Face': 'Front', 'Côté': 'Side', 'Arrière': 'Back', 'Perspective': 'Perspective', 'Cadrer': 'Frame All',
  'Maillage': 'Mesh', 'Fil de fer': 'Wireframe', 'Armature': 'Armature', 'Grille (G)': 'Grid (G)',
  'Annuler': 'Undo', 'Rétablir': 'Redo', 'MODE ÉDITION': 'EDIT MODE', 'MODE PRÉVISUALISATION': 'PREVIEW MODE',
  'Calcul en cours…': 'Processing…',
  'Os de l’armature source': 'Source Armature Bones',
  'Paramètres et outils': 'Settings and Tools', 'Vue 3D': '3D Viewport',
  'Position dans l’animation': 'Animation Position', 'Liste des os de l’armature source': 'Source Armature Bone List',
  'Rechercher un os…': 'Search bones…', 'Rechercher un os': 'Search bones',
  'Exclure cet os du skinning (poids transférés à l’os parent)': 'Exclude this bone from skinning (transfer weights to parent)',
  'Dimensions de la cible : L={0} · H={1} · P={2} (Y minimal = {3})': 'Target dimensions: W={0} · H={1} · D={2} (min Y = {3})',
  'Os sélectionné : {0}': 'Selected bone: {0}', '{0} os sélectionnés': '{0} bones selected',
  'Aucune sélection : les commandes agissent sur toute l’armature.': 'No selection: commands apply to the entire armature.',
  '{0} — {1} os | {2} animations | {3} maillages | dimensions {4}': '{0} — {1} bones | {2} animations | {3} meshes | dimensions {4}',
  '{0} — {1} maillages | {2} sommets | {3} triangles | armature d’origine : {4} os': '{0} — {1} meshes | {2} vertices | {3} triangles | original armature: {4} bones',
  '{0} — {1} maillages | {2} sommets | {3} triangles | sans armature': '{0} — {1} meshes | {2} vertices | {3} triangles | no armature',
  'Source chargée : {0} os et {1} animations.': 'Source loaded: {0} bones and {1} animations.',
  'Modèle cible chargé. Ajustez sa transformation, puis placez les marqueurs d’articulation.': 'Target model loaded. Adjust its transform, then place the joint markers.',
  'Chargez le modèle source et le modèle cible.': 'Load both the source and target models.',
  'Chargez le modèle source.': 'Load the source model.',
  'Chargez d’abord un modèle.': 'Load a model first.',
  'Aucun nom d’os correspondant. Utilisez le placement automatique par boîte.': 'No matching bone names found. Use Auto-Place (Bounding Box).',
  'Marqueurs placés selon la boîte englobante. Affinez leur position dans les vues de face et de côté.': 'Markers placed using the bounding box. Refine their positions in Front and Side views.',
  'Le modèle cible ne contient pas d’armature d’origine.': 'The target model has no original armature.',
  '{0}/{1} marqueurs placés selon les noms des os de la cible.': '{0}/{1} markers placed using target bone names.',

  'Quittez le mode prévisualisation pour transformer les modèles.': 'Exit Preview Mode before transforming the models.',
  'Quittez le mode prévisualisation pour modifier les marqueurs.': 'Exit Preview Mode before editing markers.',
  'Quittez le mode prévisualisation avant de recalculer les poids.': 'Exit Preview Mode before recalculating weights.',
  'Cette opération ne s’applique qu’au modèle cible.': 'This operation only applies to the target model.',
  'Armature source ajustée à la taille du modèle cible.': 'Source armature fitted to the target model.',
  'Marqueurs alignés sur l’armature source.': 'Markers snapped to the source armature.',
  'Sélectionnez des marqueurs.': 'Select markers.',
  'Calcul des poids de sommets…': 'Calculating vertex weights…',
  'Poids calculés. Sélectionnez un os pour afficher sa carte de poids, puis utilisez le pinceau pour les corriger.': 'Weights calculated. Select a bone to display its weight map, then use the brush to refine them.',
  'Construction du rig cible…': 'Building target rig…',
  'Rig cible actif : choisissez une animation source, puis cliquez sur Lecture.': 'Target rig active: select a source animation, then click Play.',
  'Aucune animation dans le modèle source.': 'No animations in the source model.',
  'Calculez d’abord les poids.': 'Calculate weights first.',
  'Sélectionnez un seul os (dans la vue 3D ou dans la liste) pour peindre ses poids.': 'Select a single bone (in the 3D Viewport or the list) to paint its weights.',
  'Préréglage de marqueurs enregistré.': 'Marker preset saved.',
  'Préréglage chargé : {0}/{1} marqueurs.': 'Preset loaded: {0}/{1} markers.',
  'Préréglage invalide : {0}': 'Invalid preset: {0}',
  'Génération du GLB avec les animations retargetées…': 'Generating GLB with retargeted animations…',
  'GLB exporté : {0} os et {1} animation(s).': 'GLB exported: {0} bones and {1} animation(s).',
  'Erreur d’export : {0}': 'Export error: {0}',
  'Chargement de {0}…': 'Loading {0}…', 'Chargement…': 'Loading…',
  'Erreur de chargement de la source : {0}': 'Source load error: {0}', 'Erreur de chargement de la cible : {0}': 'Target load error: {0}',
  'Ce fichier GLB ne contient aucune armature. Le modèle source doit contenir une armature et des animations.': 'This GLB contains no armature. The source model must contain an armature and animations.',
  'Aucun maillage trouvé dans ce fichier GLB.': 'No mesh found in this GLB file.',
  'Chargez le modèle SOURCE (armature + animations), puis le modèle CIBLE. Vous pouvez aussi déposer les fichiers dans la vue 3D : moitié gauche = source, moitié droite = cible.': 'Load the SOURCE model (armature + animations), then the TARGET model. You can also drag files into the 3D Viewport: left half = source, right half = target.',
  'Erreur : {0}': 'Error: {0}',
  'Quitter la prévisualisation et revenir à l’édition': 'Exit Preview and Return to Editing'
};

let lang = 'fr';
try { lang = localStorage.getItem('lang') || ((navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en'); } catch (e) {}
export const getLang = () => lang;
export function setLang(l) { lang = l; try { localStorage.setItem('lang', l); } catch (e) {} }
export function t(fr, ...a) {
  const s = lang === 'en' && EN[fr] !== undefined ? EN[fr] : fr;
  return s.replace(/\{(\d+)\}/g, (m, i) => (a[i] !== undefined ? a[i] : ''));
}
const origText = new WeakMap();
const origPlaceholder = new WeakMap();
const origAriaLabel = new WeakMap();
/** Translate static DOM text and placeholders; dynamic elements are handled separately. */
export function applyStatic(root = document.body) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n; const skip = [];
  while ((n = w.nextNode())) {
    if (n.nodeType === 1) {
      if (n._d || n.tagName === 'SCRIPT') { skip.push(n); continue; }
      if (n.placeholder) { if (!origPlaceholder.has(n)) origPlaceholder.set(n, n.placeholder); n.placeholder = t(origPlaceholder.get(n)); }
      if (n.getAttribute('aria-label')) { if (!origAriaLabel.has(n)) origAriaLabel.set(n, n.getAttribute('aria-label')); n.setAttribute('aria-label', t(origAriaLabel.get(n))); }
      continue;
    }
    if (skip.some(s => s.contains(n))) continue;
    const raw = origText.has(n) ? origText.get(n) : n.nodeValue; const key = raw.trim(); if (!key) continue;
    if (!origText.has(n)) origText.set(n, raw);
    n.nodeValue = raw.replace(key, t(key));
  }
}
/** Re-translatable dynamic text. */
export function setDyn(el, fr, ...args) { el._d = [fr, args]; el.textContent = t(fr, ...args); }
export function retranslateDyn() { document.querySelectorAll('*').forEach(el => { if (el._d) el.textContent = t(el._d[0], ...el._d[1]); }); }
