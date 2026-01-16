/**
 *
 *      Core NOA engine (FAST CHUNK LOADING)
 *
 */

// ✅ регистрирует поддержку .gltf/.glb для SceneLoader (один раз на проект)
import '@babylonjs/loaders/glTF'

import { Engine } from 'noa-engine'

export var noa = new Engine({

    // === DEBUG ===
    debug: true,
    showFPS: true,

    // === WORLD ===
    chunkSize: 32,

    // 🚀 СИЛЬНО увеличена дальность прогрузки
    chunkAddDistance: [10, 6],     // было [3,2]
    chunkRemoveDistance: [14, 10],

    // === PLAYER ===
    playerStart: [0.5, 10, 0.5],
    playerHeight: 1.4,
    playerWidth: 0.6,
    playerAutoStep: true,
    blockTestDistance: 80,

    // === CAMERA ===
    inverseY: true,
    inverseX: false,

    // === LIGHTING ===
    lightVector: [0.6, -1, -0.4],
    useAO: true,
    AOmultipliers: [0.92, 0.8, 0.5],
    reverseAOmultiplier: 1.0,

    // === PERFORMANCE ===
    manuallyControlChunkLoading: false,
    originRebaseDistance: 0   // 🚀 важно для стабильности
})

// === CAMERA SETUP ===
noa.camera.zoomDistance = 12
noa.camera.pitch = 0.25
noa.camera.heading = 0.35
