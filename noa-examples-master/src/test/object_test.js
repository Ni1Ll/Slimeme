// object_test.js — custom animal mesh test (NOA compatible)
// Animal:
//  - body cube
//  - small hat cube on top
//  - two black eyes protruding from the FRONT (+Z direction)

import { noa } from "./engine"

import { Mesh } from "@babylonjs/core/Meshes/mesh"
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData"
import { Color3 } from "@babylonjs/core/Maths/math.color"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"

// --------------------------------------------------
// CONFIG
// --------------------------------------------------
const OFFSET = [3, 2, 3]

// --------------------------------------------------
// BABYLON SCENE
// --------------------------------------------------
const scene = noa.rendering.getScene()

let eid = null
let started = false

// --------------------------------------------------
// CREATE CUSTOM ANIMAL MESH
// --------------------------------------------------
function createAnimalMesh() {
    const mesh = new Mesh("animal_custom_mesh", scene)

    const positions = []
    const indices = []
    const normals = []
    const colors = []   // per-vertex colors (for eyes)

    let indexOffset = 0

    function addCube(cx, cy, cz, sx, sy, sz, color) {
        const x0 = cx - sx / 2
        const x1 = cx + sx / 2
        const y0 = cy
        const y1 = cy + sy
        const z0 = cz - sz / 2
        const z1 = cz + sz / 2

        const verts = [
            // front (+Z)
            x0, y0, z1,   x1, y0, z1,   x1, y1, z1,   x0, y1, z1,
            // back (-Z)
            x1, y0, z0,   x0, y0, z0,   x0, y1, z0,   x1, y1, z0,
            // left (-X)
            x0, y0, z0,   x0, y0, z1,   x0, y1, z1,   x0, y1, z0,
            // right (+X)
            x1, y0, z1,   x1, y0, z0,   x1, y1, z0,   x1, y1, z1,
            // top (+Y)
            x0, y1, z1,   x1, y1, z1,   x1, y1, z0,   x0, y1, z0,
            // bottom (-Y)
            x0, y0, z0,   x1, y0, z0,   x1, y0, z1,   x0, y0, z1,
        ]

        positions.push(...verts)

        // vertex colors
        for (let i = 0; i < 24; i++) {
            colors.push(color.r, color.g, color.b, 1)
        }

        for (let i = 0; i < 6; i++) {
            indices.push(
                indexOffset, indexOffset + 1, indexOffset + 2,
                indexOffset, indexOffset + 2, indexOffset + 3
            )
            indexOffset += 4
        }
    }

    // COLORS
    const BODY_COLOR = new Color3(0.3, 0.9, 0.3)
    const EYE_COLOR  = new Color3(0.05, 0.05, 0.05)

    // BODY
    addCube(0, 0, 0, 1, 1, 1, BODY_COLOR)

    // HAT (on top)
    addCube(0, 1.0, 0, 0.6, 0.4, 0.6, BODY_COLOR)

    // EYES (FRONT, +Z)
    // slightly above center, slightly forward, spaced on X
    addCube(-0.18, 0.55, 0.55, 0.16, 0.16, 0.12, EYE_COLOR) // left eye
    addCube( 0.18, 0.55, 0.55, 0.16, 0.16, 0.12, EYE_COLOR) // right eye

    // normals
    VertexData.ComputeNormals(positions, indices, normals)

    const vdata = new VertexData()
    vdata.positions = positions
    vdata.indices = indices
    vdata.normals = normals
    vdata.colors = colors
    vdata.applyToMesh(mesh)

    // MATERIAL
    const mat = new StandardMaterial("animal_mat", scene)
    mat.diffuseColor = new Color3(1, 1, 1) // white, vertex colors do the work
    mat.specularColor.set(0, 0, 0)
    mat.backFaceCulling = false
    mat.disableLighting = false
    mesh.material = mat

    mesh.isPickable = false
    mesh.alwaysSelectAsActiveMesh = true
    mesh.useVertexColors = true

    return mesh
}

// --------------------------------------------------
// START
// --------------------------------------------------
function start() {
    if (started) return
    started = true

    const p = noa.entities.getPosition(noa.playerEntity)
    if (!p) {
        started = false
        return
    }

    const mesh = createAnimalMesh()

    eid = noa.entities.add(
        [p[0] + OFFSET[0], p[1] + OFFSET[1], p[2] + OFFSET[2]],
        0, 0,
        mesh,
        [0, 0.5, 0],
        false,
        false
    )

    console.log("object_test.js: custom animal mesh with eyes spawned")
}

start()

// --------------------------------------------------
// FOLLOW PLAYER
// --------------------------------------------------
noa.on("tick", () => {
    if (!eid) return
    const p = noa.entities.getPosition(noa.playerEntity)
    if (!p) return

    noa.entities.setPosition(eid, [
        p[0] + OFFSET[0],
        p[1] + OFFSET[1],
        p[2] + OFFSET[2],
    ])
})

console.log("object_test.js loaded: custom mesh (body + hat + eyes)")
