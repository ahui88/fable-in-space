// BABYLON, PART 2 — what we need for loading and animating 3D models.
// Kept apart from babylon.ts so the game doesn't download it before it uses models.

export { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
export { ImportMeshAsync, LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
export type { AssetContainer } from "@babylonjs/core/assetContainer";
export { MorphTarget } from "@babylonjs/core/Morph/morphTarget";
export { MorphTargetManager } from "@babylonjs/core/Morph/morphTargetManager";
export { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
export { Bone } from "@babylonjs/core/Bones/bone";
export { Skeleton } from "@babylonjs/core/Bones/skeleton";
export { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
export type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
export type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";

import "@babylonjs/core/Animations/animatable"; // playing animations
import "@babylonjs/loaders/glTF/2.0/Extensions/KHR_mesh_quantization";
import "@babylonjs/loaders/glTF/2.0/glTFLoader"; // .glb files
import "@babylonjs/loaders/glTF/2.0/Extensions/EXT_texture_webp"; // small textures

// ── The look of things (src/look/) ──
export { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
export type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
export type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
export type { Material } from "@babylonjs/core/Materials/material";
export { RawTexture2DArray } from "@babylonjs/core/Materials/Textures/rawTexture2DArray";
export type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
export { InternalTexture, InternalTextureSource } from "@babylonjs/core/Materials/Textures/internalTexture"; // for look/squeeze
export type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
export { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
export { HDRCubeTexture } from "@babylonjs/core/Materials/Textures/hdrCubeTexture";
export { RawCubeTexture } from "@babylonjs/core/Materials/Textures/rawCubeTexture";
export { SphericalPolynomial } from "@babylonjs/core/Maths/sphericalPolynomial";
export { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
export { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
export { Effect } from "@babylonjs/core/Materials/effect";
export { PostProcess } from "@babylonjs/core/PostProcesses/postProcess";
export { ColorCurves } from "@babylonjs/core/Materials/colorCurves";
export { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration";
export { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline";
export { SSAO2RenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline";
import "@babylonjs/core/Rendering/prePassRendererSceneComponent"; // soft shadows in corners
import "@babylonjs/core/Rendering/geometryBufferRendererSceneComponent";
import "@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent";
export { MirrorTexture } from "@babylonjs/core/Materials/Textures/mirrorTexture";
