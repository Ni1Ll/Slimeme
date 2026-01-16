// registration.js

import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Vector3, Matrix } from '@babylonjs/core/Maths/math'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'

import { noa } from './engine'
export var blockIDs = {}

var scene = noa.rendering.getScene()
var reg = noa.registry
var _id = 1

// --------------------------------------------------
// TEXTURES
// --------------------------------------------------

import atlasURL from '../textures/terrain_atlas.png'
import stoneURL from '../textures/stone.png'
import transparentAtlas from '../textures/trans_atlas.png'

// дерево (обычные)
import logSideURL from '../textures/log_side.png'
import logTopURL  from '../textures/log_top.png'
import leavesURL  from '../textures/leaves.png'

// ЖЁЛТАЯ ЛИСТВА ДЛЯ ЖЁЛТЫХ ДЕРЕВЬЕВ
import leavesYellowURL from '../textures/leaves_yellow.png'

// ГРИБЫ
import logMushSideURL from '../textures/log_mushroom_side.png'
import logMushTopURL  from '../textures/log_mushroom_top.png'
import leavesMushBlueURL   from '../textures/leaves_mushroom_blue.png'
import leavesMushYellowURL from '../textures/leaves_mushroom_yellow.png'

// 2D трава
import grassDecoGreenURL       from '../textures/grass_deco_green.png'
import grassDecoGreenBlue1URL  from '../textures/grass_deco_green_blue1.png'
import grassDecoGreenBlue2URL  from '../textures/grass_deco_green_blue2.png'
import grassDecoGreenBlue3URL  from '../textures/grass_deco_green_blue3.png'
import grassDecoGreenBlue4URL  from '../textures/grass_deco_green_blue4.png'
import grassDecoGreenBlue5URL  from '../textures/grass_deco_green_blue5.png'
import grassDecoBlueURL        from '../textures/grass_deco_blue.png'

import grassDecoGreenYellow1URL from '../textures/grass_deco_green_yellow1.png'
import grassDecoGreenYellow2URL from '../textures/grass_deco_green_yellow2.png'
import grassDecoGreenYellow3URL from '../textures/grass_deco_green_yellow3.png'
import grassDecoGreenYellow4URL from '../textures/grass_deco_green_yellow4.png'
import grassDecoGreenYellow5URL from '../textures/grass_deco_green_yellow5.png'
import grassDecoYellowURL       from '../textures/grass_deco_yellow.png'

import grassGreenURL       from '../textures/grass_green.png'
import grassGreenBlue1URL  from '../textures/grass_green_blue1.png'
import grassGreenBlue2URL  from '../textures/grass_green_blue2.png'
import grassGreenBlue3URL  from '../textures/grass_green_blue3.png'
import grassGreenBlue4URL  from '../textures/grass_green_blue4.png'
import grassGreenBlue5URL  from '../textures/grass_green_blue5.png'
import grassBlueURL        from '../textures/grass_blue.png'

import grassGreenYellow1URL from '../textures/grass_green_yellow1.png'
import grassGreenYellow2URL from '../textures/grass_green_yellow2.png'
import grassGreenYellow3URL from '../textures/grass_green_yellow3.png'
import grassGreenYellow4URL from '../textures/grass_green_yellow4.png'
import grassGreenYellow5URL from '../textures/grass_green_yellow5.png'
import grassYellowURL       from '../textures/grass_yellow.png'


// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function registerGrassBlock(name, texURL) {
    const top = name + '_top'
    const side = name + '_side'
    const bottom = name + '_bottom'

    reg.registerMaterial(top,    { textureURL: texURL, atlasIndex: 0 })
    reg.registerMaterial(side,   { textureURL: texURL, atlasIndex: 1 })
    reg.registerMaterial(bottom, { textureURL: texURL, atlasIndex: 2 })

    return reg.registerBlock(_id++, {
        material: [top, bottom, side],
    })
}

function registerGrassDeco(name, texURL) {
    const mat = noa.rendering.makeStandardMaterial(name + '_mat')
    const tex = new Texture(texURL, scene)
    tex.hasAlpha = true
    tex.updateSamplingMode(Texture.NEAREST_SAMPLINGMODE)
    mat.diffuseTexture = tex
    mat.emissiveColor.set(0.3, 0.3, 0.3)

    const plane = CreatePlane(name, { sideOrientation: Mesh.DOUBLESIDE }, scene)
    plane.material = mat

    return reg.registerBlock(_id++, {
        blockMesh: plane,
        solid: false,
        opaque: false,
        onCustomMeshCreate(mesh) {
            mesh.position.y = 0.47
            mesh.rotation.y = Math.random() * Math.PI * 2
        }
    })
}


// --------------------------------------------------
// BASIC TERRAIN
// --------------------------------------------------

reg.registerMaterial('dirt', { textureURL: atlasURL, atlasIndex: 2 })
reg.registerMaterial('stone', { textureURL: stoneURL })

blockIDs.dirt  = reg.registerBlock(_id++, { material: 'dirt' })
blockIDs.stone = reg.registerBlock(_id++, { material: 'stone' })


// --------------------------------------------------
// WATER
// --------------------------------------------------

reg.registerMaterial('water', {
    color: [0.45, 0.6, 0.85, 0.65]
})

blockIDs.water = reg.registerBlock(_id++, {
    material: 'water',
    fluid: true,
    solid: false,
    opaque: false
})


// --------------------------------------------------
// LOG (СТВОЛ ОБЫЧНЫЙ)
// --------------------------------------------------

reg.registerMaterial('log_top',  { textureURL: logTopURL })
reg.registerMaterial('log_side', { textureURL: logSideURL })

blockIDs.log = reg.registerBlock(_id++, {
    material: ['log_top', 'log_top', 'log_side']
})


// --------------------------------------------------
// LEAVES (зелёные) — коллизия + ломаемые
// --------------------------------------------------

reg.registerMaterial('leaves', {
    textureURL: leavesURL,
    texHasAlpha: true
})

blockIDs.leaves = reg.registerBlock(_id++, {
    material: 'leaves',
    solid: true,
    opaque: false,
    hardness: 1,
    breakable: true
})


// --------------------------------------------------
// LEAVES YELLOW — для жёлтых деревьев
// --------------------------------------------------

reg.registerMaterial('leaves_yellow', {
    textureURL: leavesYellowURL,
    texHasAlpha: true
})

blockIDs.leavesYellow = reg.registerBlock(_id++, {
    material: 'leaves_yellow',
    solid: true,
    opaque: false,
    hardness: 1,
    breakable: true
})


// --------------------------------------------------
// ГРИБНАЯ НОЖКА 🍄
// --------------------------------------------------

reg.registerMaterial('log_mushroom_top',  { textureURL: logMushTopURL })
reg.registerMaterial('log_mushroom_side', { textureURL: logMushSideURL })

blockIDs.logMushroom = reg.registerBlock(_id++, {
    material: ['log_mushroom_top', 'log_mushroom_top', 'log_mushroom_side']
})


// --------------------------------------------------
// ГРИБНЫЕ ШЛЯПКИ — коллизия + ломаемые
// --------------------------------------------------

// синяя шляпка
reg.registerMaterial('leaves_mushroom_blue', {
    textureURL: leavesMushBlueURL,
    texHasAlpha: true
})

blockIDs.leavesMushroomBlue = reg.registerBlock(_id++, {
    material: 'leaves_mushroom_blue',
    solid: true,
    opaque: false,
    hardness: 1,
    breakable: true
})

// жёлтые вкрапления
reg.registerMaterial('leaves_mushroom_yellow', {
    textureURL: leavesMushYellowURL,
    texHasAlpha: true
})

blockIDs.leavesMushroomYellow = reg.registerBlock(_id++, {
    material: 'leaves_mushroom_yellow',
    solid: true,
    opaque: false,
    hardness: 1,
    breakable: true
})


// --------------------------------------------------
// GRASS BLOCKS
// --------------------------------------------------

blockIDs.grassGreen        = registerGrassBlock('grass_green', grassGreenURL)

blockIDs.grassGreenBlue1   = registerGrassBlock('grass_green_blue1', grassGreenBlue1URL)
blockIDs.grassGreenBlue2   = registerGrassBlock('grass_green_blue2', grassGreenBlue2URL)
blockIDs.grassGreenBlue3   = registerGrassBlock('grass_green_blue3', grassGreenBlue3URL)
blockIDs.grassGreenBlue4   = registerGrassBlock('grass_green_blue4', grassGreenBlue4URL)
blockIDs.grassGreenBlue5   = registerGrassBlock('grass_green_blue5', grassGreenBlue5URL)
blockIDs.grassBlue         = registerGrassBlock('grass_blue', grassBlueURL)

blockIDs.grassGreenYellow1 = registerGrassBlock('grass_green_yellow1', grassGreenYellow1URL)
blockIDs.grassGreenYellow2 = registerGrassBlock('grass_green_yellow2', grassGreenYellow2URL)
blockIDs.grassGreenYellow3 = registerGrassBlock('grass_green_yellow3', grassGreenYellow3URL)
blockIDs.grassGreenYellow4 = registerGrassBlock('grass_green_yellow4', grassGreenYellow4URL)
blockIDs.grassGreenYellow5 = registerGrassBlock('grass_green_yellow5', grassGreenYellow5URL)
blockIDs.grassYellow       = registerGrassBlock('grass_yellow', grassYellowURL)


// --------------------------------------------------
// 2D GRASS
// --------------------------------------------------

blockIDs.grassDecoGreen        = registerGrassDeco('grass_deco_green', grassDecoGreenURL)

blockIDs.grassDecoGreenBlue1   = registerGrassDeco('grass_deco_green_blue1', grassDecoGreenBlue1URL)
blockIDs.grassDecoGreenBlue2   = registerGrassDeco('grass_deco_green_blue2', grassDecoGreenBlue2URL)
blockIDs.grassDecoGreenBlue3   = registerGrassDeco('grass_deco_green_blue3', grassDecoGreenBlue3URL)
blockIDs.grassDecoGreenBlue4   = registerGrassDeco('grass_deco_green_blue4', grassDecoGreenBlue4URL)
blockIDs.grassDecoGreenBlue5   = registerGrassDeco('grass_deco_green_blue5', grassDecoGreenBlue5URL)
blockIDs.grassDecoBlue         = registerGrassDeco('grass_deco_blue', grassDecoBlueURL)

blockIDs.grassDecoGreenYellow1 = registerGrassDeco('grass_deco_green_yellow1', grassDecoGreenYellow1URL)
blockIDs.grassDecoGreenYellow2 = registerGrassDeco('grass_deco_green_yellow2', grassDecoGreenYellow2URL)
blockIDs.grassDecoGreenYellow3 = registerGrassDeco('grass_deco_green_yellow3', grassDecoGreenYellow3URL)
blockIDs.grassDecoGreenYellow4 = registerGrassDeco('grass_deco_green_yellow4', grassDecoGreenYellow4URL)
blockIDs.grassDecoGreenYellow5 = registerGrassDeco('grass_deco_green_yellow5', grassDecoGreenYellow5URL)
blockIDs.grassDecoYellow       = registerGrassDeco('grass_deco_yellow', grassDecoYellowURL)


// --------------------------------------------------
// CLOUD BLOCK ☁️
// --------------------------------------------------

reg.registerMaterial('cloud', {
    color: [1, 1, 1, 0.65]
})

blockIDs.cloud = reg.registerBlock(_id++, {
    material: 'cloud',
    solid: false,
    opaque: false
})
