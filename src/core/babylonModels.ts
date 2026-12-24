// BABYLON, PART 2 — what we need for loading and animating 3D models.
// Kept apart from babylon.ts so the game doesn't download it before it uses models.

export { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
export { ImportMeshAsync, LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
export type { AssetContainer } from "@babylonjs/core/assetContainer";
export { MorphTarget } from "@babylonjs/core/Morph/morphTarget";
export { MorphTargetManager } from "@babylonjs/core/Morph/morphTargetManager";
export { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
export { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
export type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
export type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";

import "@babylonjs/core/Animations/animatable"; // playing animations
import "@babylonjs/loaders/glTF/2.0/glTFLoader"; // .glb files
import "@babylonjs/loaders/glTF/2.0/Extensions/EXT_texture_webp"; // small textures
