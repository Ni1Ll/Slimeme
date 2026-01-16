// registration.js
//
// Полностью процедурные текстуры (16x16), квадратные грибные шляпки,
// 2D-трава и 2D-кусты (зелёный/синий/жёлтый биомы). Теперь кусты цветут!

import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Material } from '@babylonjs/core/Materials/material'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { Scene } from '@babylonjs/core/scene'
import { Color3 } from '@babylonjs/core/Maths/math.color'

import { noa } from './engine'
export var blockIDs = {}

// ---------------------------------------------------------------------
// Базовые ссылки
// ---------------------------------------------------------------------

const scene = noa.rendering.getScene()
const reg = noa.registry
let _id = 1

// ---------------------------------------------------------------------
// Глобальный туман мира (всегда включён, слабый белый)
// ---------------------------------------------------------------------

scene.fogEnabled = true
scene.fogMode = Scene.FOGMODE_LINEAR
scene.fogColor = new Color3(0.95, 0.95, 0.95)
scene.fogStart = 170
scene.fogEnd = 520

// ---------------------------------------------------------------------
// Настройки и утилиты
// ---------------------------------------------------------------------

const TEX_SIZE = 16
const PI = Math.PI

function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v
}

function lerp(a, b, t) {
    return a + (b - a) * t
}

function mixColor(a, b, t) {
    return [
        lerp(a[0], b[0], t),
        lerp(a[1], b[1], t),
        lerp(a[2], b[2], t),
    ]
}

function simpleNoise(u, v, freq = 3) {
    const x = u * freq * 2 * PI
    const y = v * freq * 2 * PI
    return (Math.sin(x) + Math.sin(y) + Math.sin(x + y)) / 3
}

function makeTextureFromFunc(name, size, hasAlpha, pixelFunc) {
    const data = new Uint8Array(size * size * 4)

    for (let y = 0; y < size; y++) {
        const v = y / (size - 1)
        for (let x = 0; x < size; x++) {
            const u = x / (size - 1)
            const idx = (y * size + x) * 4

            const rgba = pixelFunc(u, v) || [0, 0, 0, 1]
            const r = clamp01(rgba[0])
            const g = clamp01(rgba[1])
            const b = clamp01(rgba[2])
            const a = clamp01(rgba[3] == null ? 1 : rgba[3])

            data[idx + 0] = (r * 255) | 0
            data[idx + 1] = (g * 255) | 0
            data[idx + 2] = (b * 255) | 0
            data[idx + 3] = (a * 255) | 0
        }
    }

    const tex = new RawTexture(
        data,
        size,
        size,
        Engine.TEXTUREFORMAT_RGBA,
        scene,
        true,
        false,
        Texture.NEAREST_SAMPLINGMODE
    )

    tex.hasAlpha = hasAlpha
    tex.wrapU = Texture.WRAP_ADDRESSMODE
    tex.wrapV = Texture.WRAP_ADDRESSMODE

    return tex
}

// ALPHATEST + запись depth (чтобы вода/другая листва/2D-деко не просвечивали сквозь альфа-объекты)
function applyAlphaCutoutBasic(mat, cut = 0.55) {
    mat.useAlphaFromDiffuseTexture = true
    mat.alphaCutOff = cut
    mat.alpha = 1
    mat.backFaceCulling = false

    // важное: явно указываем alphatest-режим, иначе transparencyMode остаётся null
    mat.transparencyMode = Material.MATERIAL_ALPHATEST

    // важное: пишем в depth (чтобы сортировка прозрачных мешей не ломала картинку)
    mat.forceDepthWrite = true
}

function makeProceduralMaterial(name, hasAlpha, pixelFunc) {
    const mat = noa.rendering.makeStandardMaterial(name)
    const tex = makeTextureFromFunc(name + '_tex', TEX_SIZE, hasAlpha, pixelFunc)

    mat.diffuseTexture = tex
    mat.specularColor.set(0, 0, 0)
    mat.ambientColor.set(1, 1, 1)

    if (hasAlpha) {
        tex.hasAlpha = true
        mat.diffuseTexture.hasAlpha = true

        // не используем opacityTexture (в noa это часто уходит в прозрачный бакет/сортировку)
        // mat.opacityTexture = tex

        applyAlphaCutoutBasic(mat, 0.55)
    }

    mat.fogEnabled = true
    mat.freeze()
    return mat
}

// ---------------------------------------------------------------------
// Цвета
// ---------------------------------------------------------------------

const COL_DIRT = [0.36, 0.26, 0.16]
const COL_STONE = [0.60, 0.62, 0.66]

const COL_GRASS_GREEN = [0.20, 0.80, 0.25]
const COL_GRASS_BLUE = [0.25, 0.65, 0.95]
const COL_GRASS_YELLOW = [0.90, 0.80, 0.25]

const COL_LEAVES_GREEN = [0.20, 0.75, 0.30]
const COL_LEAVES_YELLOW = [0.85, 0.80, 0.35]

const COL_LOG_DARK = [0.30, 0.20, 0.10]
const COL_LOG_LIGHT = [0.55, 0.40, 0.20]

const COL_MUSH_BLUE = [0.25, 0.35, 0.90]
const COL_MUSH_YELLOW = [0.95, 0.85, 0.30]

// ---------------------------------------------------------------------
// Пиксельные функции
// ---------------------------------------------------------------------

function dirtPixel(u, v) {
    const n = simpleNoise(u, v, 2) * 0.15
    return [COL_DIRT[0] + n, COL_DIRT[1] + n, COL_DIRT[2] + n, 1]
}

function stonePixel(u, v) {
    const n = simpleNoise(u, v, 4) * 0.15
    return [COL_STONE[0] + n, COL_STONE[1] + n * 0.9, COL_STONE[2] + n * 0.7, 1]
}

function leavesPixel(baseColor, u, v) {
    const n = simpleNoise(u, v, 3)
    if (n < -0.25) return [0, 0, 0, 0]
    const s = 0.15 * n
    return [baseColor[0] + s, baseColor[1] + s, baseColor[2] + s, 1]
}

function flowersPixel(baseColor, u, v) {
    const leaf = leavesPixel(baseColor, u, v)
    if (leaf[3] === 0) return leaf

    let r = leaf[0], g = leaf[1], b = leaf[2]
    const n = simpleNoise(u * 4.2, v * 4.2, 5)

    if (n > 0.35) {
        if (n > 0.65) { r = 1.0; g = 1.0; b = 1.0 }
        else if (n > 0.50) { r = 1.0; g = 0.9; b = 0.2 }
        else { r = 1.0; g = 0.4; b = 0.6 }
    }

    return [r, g, b, 1]
}

function logSidePixel(u, v) {
    const stripes = Math.floor(u * 4) % 2
    const base = stripes ? COL_LOG_DARK : COL_LOG_LIGHT
    const n = simpleNoise(u, v, 2) * 0.1
    return [base[0] + n, base[1] + n, base[2] + n, 1]
}

function logTopPixel(u, v) {
    const dx = u - .5, dy = v - .5
    const r = Math.sqrt(dx * dx + dy * dy)
    const base = mixColor(COL_LOG_LIGHT, COL_LOG_DARK, r * 1.4)
    const n = simpleNoise(u, v, 2) * 0.1
    return [base[0] + n, base[1] + n, base[2] + n, 1]
}

function mushLogSidePixel(u, v) {
    const base = [0.85, 0.80, 0.70]
    const n = simpleNoise(u, v, 2) * 0.1
    return [base[0] + n, base[1] + n, base[2] + n, 1]
}

function mushLogTopPixel(u, v) {
    const base = [0.90, 0.85, 0.75]
    const n = simpleNoise(u, v, 2) * 0.1
    return [base[0] + n, base[1] + n, base[2] + n, 1]
}

function mushCapPixel(baseColor, dotColor, u, v) {
    let c = baseColor.slice()
    const n = simpleNoise(u, v, 2) * 0.12
    c[0] += n; c[1] += n; c[2] += n

    if (simpleNoise(u * 3.1, v * 3.7, 3) > 0.4) {
        c = mixColor(c, dotColor, 0.7)
    }

    return [...c, 1]
}

function grassTopPixel(color, u, v) {
    const n = simpleNoise(u, v, 2) * 0.12
    return [color[0] + n, color[1] + n, color[2] + n, 1]
}

function grassSidePixel(color, u, v) {
    const base = mixColor(COL_DIRT, color, 1 - v)
    const n = simpleNoise(u, v, 2) * 0.1
    return [base[0] + n, base[1] + n, base[2] + n, 1]
}

function grassBottomPixel(u, v) {
    const n = simpleNoise(u, v, 2) * 0.1
    return [
        COL_DIRT[0] * 0.85 + n,
        COL_DIRT[1] * 0.85 + n,
        COL_DIRT[2] * 0.85 + n,
        1
    ]
}

function grassBladePixel(bottomColor, topColor, u, v) {
    const dx = Math.abs(u - 0.5)
    const w = 0.15 + (1 - v) * 0.25
    if (dx > w) return [0, 0, 0, 0]

    const base = mixColor(bottomColor, topColor, v)
    const n = simpleNoise(u, v, 3) * 0.15
    const c = [base[0] + n, base[1] + n, base[2] + n]
    const a = clamp01(0.25 + (1 - dx / w) * 0.75)
    return [clamp01(c[0]), clamp01(c[1]), clamp01(c[2]), a]
}

// ---------------------------------------------------------------------
// Хелперы регистрации
// ---------------------------------------------------------------------

function registerSimpleBlock(name, pixelFunc, opts = {}) {
    const mat = makeProceduralMaterial(name + '_mat', !!opts.hasAlpha, pixelFunc)
    reg.registerMaterial(name, { renderMaterial: mat })
    return reg.registerBlock(_id++, {
        material: name,
        solid: opts.solid ?? true,
        opaque: opts.opaque ?? true,
        fluid: opts.fluid ?? false
    })
}

function registerLeavesBlock(name, baseColor) {
    const mat = makeProceduralMaterial(name + '_mat', true, (u, v) => leavesPixel(baseColor, u, v))
    reg.registerMaterial(name, { renderMaterial: mat })
    return reg.registerBlock(_id++, {
        material: name,
        solid: true,
        // ВАЖНО: листья должны быть opaque для чанков NOA, иначе попадают в прозрачный бакет и начинают просвечивать
        opaque: true
    })
}

function registerMushCapBlock(name, baseColor, dotColor) {
    const mat = makeProceduralMaterial(name + '_mat', false, (u, v) => mushCapPixel(baseColor, dotColor, u, v))
    reg.registerMaterial(name, { renderMaterial: mat })
    return reg.registerBlock(_id++, {
        material: name,
        solid: true,
        opaque: true
    })
}

function registerGrassBlockWithColor(baseName, topColor) {
    const topName = baseName + '_top'
    const sideName = baseName + '_side'
    const bottomName = baseName + '_bottom'

    reg.registerMaterial(topName, { renderMaterial: makeProceduralMaterial(topName, false, (u, v) => grassTopPixel(topColor, u, v)) })
    reg.registerMaterial(sideName, { renderMaterial: makeProceduralMaterial(sideName, false, (u, v) => grassSidePixel(topColor, u, v)) })
    reg.registerMaterial(bottomName, { renderMaterial: makeProceduralMaterial(bottomName, false, grassBottomPixel) })

    return reg.registerBlock(_id++, {
        material: [topName, bottomName, sideName]
    })
}

function registerDecoPlane(name, pixelFunc) {
    const mat = noa.rendering.makeStandardMaterial(name + '_mat')
    const tex = makeTextureFromFunc(name + '_tex', TEX_SIZE, true, pixelFunc)

    tex.hasAlpha = true
    mat.diffuseTexture = tex
    mat.diffuseTexture.hasAlpha = true

    mat.backFaceCulling = false
    mat.fogEnabled = true
    mat.specularColor.set(0, 0, 0)
    mat.ambientColor.set(1, 1, 1)

    applyAlphaCutoutBasic(mat, 0.55)

    const plane = CreatePlane(name + '_mesh', { sideOrientation: Mesh.DOUBLESIDE }, scene)
    plane.material = mat

    return reg.registerBlock(_id++, {
        blockMesh: plane,
        solid: false,
        opaque: false,
        onCustomMeshCreate(mesh) {
            mesh.position.y = 0.47
            mesh.rotation.y = Math.random() * Math.PI * 2
            const s = 0.8 + Math.random() * 1.2
            mesh.scaling.set(s, s, s)
        }
    })
}

// ---------------------------------------------------------------------
// БЛОКИ
// ---------------------------------------------------------------------

blockIDs.dirt = registerSimpleBlock('dirt', dirtPixel)
blockIDs.stone = registerSimpleBlock('stone', stonePixel)

const waterMat = noa.rendering.makeStandardMaterial('water_mat')
waterMat.diffuseColor = new Color3(0.45, 0.6, 0.85)
waterMat.alpha = 0.65
waterMat.specularColor.set(0, 0, 0)
waterMat.fogEnabled = true
waterMat.backFaceCulling = false
waterMat.freeze()

reg.registerMaterial('water', { color: [0.45, 0.6, 0.85, 0.65], renderMaterial: waterMat })
blockIDs.water = reg.registerBlock(_id++, { material: 'water', fluid: true, solid: false, opaque: false })

const logTopMat = makeProceduralMaterial('log_top_mat', false, logTopPixel)
const logSideMat = makeProceduralMaterial('log_side_mat', false, logSidePixel)

reg.registerMaterial('log_top', { renderMaterial: logTopMat })
reg.registerMaterial('log_side', { renderMaterial: logSideMat })

blockIDs.log = reg.registerBlock(_id++, {
    material: ['log_top', 'log_top', 'log_side']
})

blockIDs.leaves = registerLeavesBlock('leaves', COL_LEAVES_GREEN)
blockIDs.leavesYellow = registerLeavesBlock('leaves_yellow', COL_LEAVES_YELLOW)

const mushLogTopMat = makeProceduralMaterial('log_mushroom_top_mat', false, mushLogTopPixel)
const mushLogSideMat = makeProceduralMaterial('log_mushroom_side_mat', false, mushLogSidePixel)

reg.registerMaterial('log_mushroom_top', { renderMaterial: mushLogTopMat })
reg.registerMaterial('log_mushroom_side', { renderMaterial: mushLogSideMat })

blockIDs.logMushroom = reg.registerBlock(_id++, {
    material: ['log_mushroom_top', 'log_mushroom_top', 'log_mushroom_side']
})

blockIDs.leavesMushroomBlue = registerMushCapBlock('leaves_mushroom_blue', COL_MUSH_BLUE, [0.95, 0.95, 0.98])
blockIDs.leavesMushroomYellow = registerMushCapBlock('leaves_mushroom_yellow', COL_MUSH_YELLOW, [1.0, 1.0, 0.95])

blockIDs.grassGreen = registerGrassBlockWithColor('grass_green', COL_GRASS_GREEN)
blockIDs.grassBlue = registerGrassBlockWithColor('grass_blue', COL_GRASS_BLUE)
blockIDs.grassYellow = registerGrassBlockWithColor('grass_yellow', COL_GRASS_YELLOW)

for (let i = 1; i <= 5; i++) {
    const t = i / 6
    const col1 = mixColor(COL_GRASS_GREEN, COL_GRASS_BLUE, t)
    const col2 = mixColor(COL_GRASS_GREEN, COL_GRASS_YELLOW, t)

    blockIDs['grassGreenBlue' + i] = registerGrassBlockWithColor('grass_green_blue' + i, col1)
    blockIDs['grassGreenYellow' + i] = registerGrassBlockWithColor('grass_green_yellow' + i, col2)
}

blockIDs.grassDecoGreen = registerDecoPlane(
    'grass_deco_green',
    (u, v) => grassBladePixel(mixColor(COL_GRASS_GREEN, COL_DIRT, 0.6), COL_GRASS_GREEN, u, v)
)

for (let i = 1; i <= 5; i++) {
    const t = i / 6
    const top = mixColor(COL_GRASS_GREEN, COL_GRASS_BLUE, t)
    const bottom = mixColor(top, COL_DIRT, 0.6)
    blockIDs['grassDecoGreenBlue' + i] = registerDecoPlane(
        'grass_deco_green_blue' + i,
        (u, v) => grassBladePixel(bottom, top, u, v)
    )
}

blockIDs.grassDecoBlue = registerDecoPlane(
    'grass_deco_blue',
    (u, v) => grassBladePixel(mixColor(COL_GRASS_BLUE, COL_DIRT, 0.6), COL_GRASS_BLUE, u, v)
)

for (let i = 1; i <= 5; i++) {
    const t = i / 6
    const top = mixColor(COL_GRASS_GREEN, COL_GRASS_YELLOW, t)
    const bottom = mixColor(top, COL_DIRT, 0.6)
    blockIDs['grassDecoGreenYellow' + i] = registerDecoPlane(
        'grass_deco_green_yellow' + i,
        (u, v) => grassBladePixel(bottom, top, u, v)
    )
}

blockIDs.grassDecoYellow = registerDecoPlane(
    'grass_deco_yellow',
    (u, v) => grassBladePixel(mixColor(COL_GRASS_YELLOW, COL_DIRT, 0.6), COL_GRASS_YELLOW, u, v)
)

blockIDs.bushGreen = registerDecoPlane(
    'bush_green',
    (u, v) => flowersPixel(COL_LEAVES_GREEN, u, v)
)

blockIDs.bushBlue = registerDecoPlane(
    'bush_blue',
    (u, v) => flowersPixel(COL_MUSH_BLUE, u, v)
)

blockIDs.bushYellow = registerDecoPlane(
    'bush_yellow',
    (u, v) => flowersPixel(COL_LEAVES_YELLOW, u, v)
)

const cloudMat = noa.rendering.makeStandardMaterial('cloud_mat')
cloudMat.diffuseColor = new Color3(1, 1, 1)
cloudMat.alpha = 0.65
cloudMat.specularColor.set(0, 0, 0)
cloudMat.fogEnabled = true
cloudMat.backFaceCulling = false
cloudMat.freeze()

reg.registerMaterial('cloud', {
    color: [1, 1, 1, 0.65],
    renderMaterial: cloudMat
})
blockIDs.cloud = reg.registerBlock(_id++, {
    material: 'cloud',
    solid: false,
    opaque: false
})

console.log('registration.js loaded: FLOWERING bushes.')
