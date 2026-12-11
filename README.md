# RIGTRANSFER STUDIO

## Français

RIGTRANSFER STUDIO est un outil de bureau pour transférer des animations GLB vers un modèle cible, en positionnant des marqueurs d’articulation et en construisant une armature adaptée.

### Flux de travail

1. Chargez un **modèle source** qui contient une armature et une ou plusieurs animations.
2. Chargez un **modèle cible**. Il peut s’agir d’un maillage simple ou d’un modèle déjà riggé.
3. Alignez l’armature source fantôme sur le modèle cible.
4. Placez et ajustez les marqueurs d’articulation. Si le modèle cible possède déjà une armature, ses noms d’os peuvent servir de repères lorsque la hiérarchie correspond.
5. Calculez les poids automatiques, puis affinez-les avec le pinceau de poids au besoin.
6. Construisez le rig cible et prévisualisez les animations source sur le modèle cible.
7. Exportez un fichier GLB riggé contenant les animations retargetées sélectionnées.

### Commandes

- Déposez un fichier GLB/GLTF dans la moitié gauche de la vue 3D pour charger la source, ou dans la moitié droite pour charger la cible.
- Utilisez les vues Face, Côté, Arrière et Perspective pour placer les marqueurs.
- Sélectionnez un marqueur dans la vue 3D ou dans la liste des os source. Utilisez Ctrl+clic pour ajouter des marqueurs à la sélection.
- Utilisez l’outil de transformation pour déplacer, pivoter ou redimensionner les marqueurs sélectionnés.
- Enregistrez et rechargez les dispositions de marqueurs au format JSON.
- Le pinceau de poids modifie l’influence de l’os sélectionné sur le maillage cible.

### Construction sous Windows

Prérequis : Node.js et npm.

Lancez `Construire_EXE.bat`. Le script installe les dépendances, construit l’interface et empaquette l’application Windows dans `release/RigTransferStudio-win32-x64/`.

Pour le développement, exécutez `npm install`, puis `npm start`.

### Notes

- Le modèle source doit contenir une armature et des données d’animation.
- Le GLB exporté est construit à partir du maillage cible, de la nouvelle armature et des animations retargetées.
- Les poids automatiques constituent une estimation initiale. Les créatures complexes, les membres qui se chevauchent, les proportions inhabituelles et les hiérarchies d’os non standard peuvent nécessiter des ajustements manuels des marqueurs et des poids.
- RIGTRANSFER STUDIO est un outil autonome de rigging et de retargeting GLB. Ce n’est pas une extension Blender et il ne remplace pas l’ensemble des outils de rigging de Blender.

---

## English

RIGTRANSFER STUDIO is a desktop tool for transferring GLB animations to a target model by placing joint markers and building a matching target armature.

### Workflow

1. Load a **source model** containing an armature and one or more animations.
2. Load a **target model**. The target can be a static mesh or an already rigged model.
3. Align the ghost source armature with the target model.
4. Place and adjust the joint markers. If the target already has an armature, its bone names can be used as placement references when the hierarchies match.
5. Calculate automatic weights, then refine them with the weight paint brush if needed.
6. Build the target rig and preview the source animations on the target model.
7. Export a rigged GLB containing the selected retargeted animations.

### Controls

- Drop a GLB/GLTF file on the left half of the 3D Viewport to load the source, or on the right half to load the target.
- Use Front, Side, Back, and Perspective views to position markers.
- Select a marker in the 3D Viewport or in the source-bone list. Use Ctrl-click to add markers to the selection.
- Use the transform tool to move, rotate, or scale selected markers.
- Save and reload marker layouts as JSON presets.
- The weight paint brush edits the selected bone's influence on the target mesh.

### Build on Windows

Requirements: Node.js and npm.

Run `Construire_EXE.bat`. The script installs dependencies, builds the interface, and packages the Windows application in `release/RigTransferStudio-win32-x64/`.

For development, run `npm install`, then `npm start`.

### Notes

- The source model must contain an armature and animation data.
- The exported GLB is built from the target mesh, the new armature, and the retargeted animations.
- Automatic weights are an initial estimate. Complex creatures, overlapping limbs, unusual proportions, and non-standard bone hierarchies may require manual marker and weight adjustments.
- RIGTRANSFER STUDIO is a standalone GLB rigging and retargeting utility. It is not a Blender add-on and does not replace Blender's full rigging toolset.
