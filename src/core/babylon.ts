// ─────────────────────────────────────────────────────────────────────────────
// BABYLON — the one place we import Babylon.js from.
//
// Importing from "@babylonjs/core" directly pulls in the *entire* engine
// (~7 MB). Importing individual modules lets the bundler drop everything we
// don't use. Some features also need a "side-effect" import to register
// themselves with the scene; those are listed at the bottom.
//
// If you need a new Babylon class: add it here, then import it from "../core/babylon".
// ─────────────────────────────────────────────────────────────────────────────

export { Engine } from "@babylonjs/core/Engines/engine";
export { Scene } from "@babylonjs/core/scene";
export { Matrix, Quaternion, Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
export { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
export { TransformNode } from "@babylonjs/core/Meshes/transformNode";
export { Vector4 } from "@babylonjs/core/Maths/math.vector";
export type { Camera } from "@babylonjs/core/Cameras/camera";
export type { Node } from "@babylonjs/core/node";
export { Mesh } from "@babylonjs/core/Meshes/mesh";
export type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
export type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh";
import "@babylonjs/core/Meshes/instancedMesh"; // createInstance
export { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
export { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera";
export { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
export { PointLight } from "@babylonjs/core/Lights/pointLight";
export { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
export { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
export type { Skeleton } from "@babylonjs/core/Bones/skeleton";
export { GlowLayer } from "@babylonjs/core/Layers/glowLayer";
export { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
export { Texture } from "@babylonjs/core/Materials/Textures/texture";
export { Ray } from "@babylonjs/core/Culling/ray"; // also gives the scene pickWithRay
export type { PickingInfo } from "@babylonjs/core/Collisions/pickingInfo";
export { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";

// Physics (Havok via Babylon's "physics v2" API)
export { HavokPlugin } from "@babylonjs/core/Physics/v2/Plugins/havokPlugin";
export { PhysicsAggregate } from "@babylonjs/core/Physics/v2/physicsAggregate";
export { PhysicsShapeType } from "@babylonjs/core/Physics/v2/IPhysicsEnginePlugin";
export {
  PhysicsCharacterController,
  CharacterSupportedState,
  type CharacterSurfaceInfo,
} from "@babylonjs/core/Physics/v2/characterController";
export { PhysicsRaycastResult } from "@babylonjs/core/Physics/physicsRaycastResult";
export type { PhysicsBody } from "@babylonjs/core/Physics/v2/physicsBody";
export type { PhysicsEngine } from "@babylonjs/core/Physics/v2/physicsEngine";

// ── Side-effect imports (register features with the Scene) ──
import "@babylonjs/core/Physics/joinedPhysicsEngineComponent"; // scene.enablePhysics + physics observables
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent"; // shadows
import "@babylonjs/core/Layers/effectLayerSceneComponent"; // glow layer
export { Plane } from "@babylonjs/core/Maths/math.plane"; // for floors that mirror
