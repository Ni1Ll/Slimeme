// animalMesh.js

import { Mesh } from "@babylonjs/core/Meshes/mesh"
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData"
import { Color3 } from "@babylonjs/core/Maths/math.color"
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial"

export function createAnimalMesh(scene, options = {}) {
    const {
        size = 1.0,
        bodyColor = [0.3, 0.9, 0.3],
        eyeColor = null,
        hatScale = 1.0,
        hatType = null, // теперь поддерживает "none" чтобы отключить антенну
        browColor = [0.06, 0.06, 0.06],
    } = options

    const mesh = new Mesh("animal_custom_mesh", scene)

    const positions = []
    const indices = []
    const normals = []
    const colors = []

    let indexOffset = 0

    function pushColor(c, n) {
        for (let i = 0; i < n; i++) colors.push(c[0], c[1], c[2], 1)
    }

    function addTri(a, b, c, col) {
        positions.push(...a, ...b, ...c)
        indices.push(indexOffset, indexOffset + 1, indexOffset + 2)
        pushColor(col, 3)
        indexOffset += 3
    }

    function addQuad(a, b, c, d, col) {
        positions.push(...a, ...b, ...c, ...d)
        indices.push(
            indexOffset, indexOffset + 1, indexOffset + 2,
            indexOffset, indexOffset + 2, indexOffset + 3
        )
        pushColor(col, 4)
        indexOffset += 4
    }

    function addCube(cx, cy, cz, sx, sy, sz, col) {
        const x0 = cx - sx / 2, x1 = cx + sx / 2
        const y0 = cy - sy / 2, y1 = cy + sy / 2
        const z0 = cz - sz / 2, z1 = cz + sz / 2

        const v = [
            x0,y0,z1, x1,y0,z1, x1,y1,z1, x0,y1,z1,
            x1,y0,z0, x0,y0,z0, x0,y1,z0, x1,y1,z0,
            x0,y0,z0, x0,y0,z1, x0,y1,z1, x0,y1,z0,
            x1,y0,z1, x1,y0,z0, x1,y1,z0, x1,y1,z1,
            x0,y1,z1, x1,y1,z1, x1,y1,z0, x0,y1,z0,
            x0,y0,z0, x1,y0,z0, x1,y0,z1, x0,y0,z1,
        ]

        positions.push(...v)
        pushColor(col, 24)

        for (let i = 0; i < 6; i++) {
            indices.push(
                indexOffset, indexOffset + 1, indexOffset + 2,
                indexOffset, indexOffset + 2, indexOffset + 3
            )
            indexOffset += 4
        }
    }

    function addFrontDisk(cx, cy, cz, r, t, seg, col) {
        const z0 = cz - t / 2
        const z1 = cz + t / 2
        const c0 = [cx, cy, z0]
        const c1 = [cx, cy, z1]
        const r0 = [], r1 = []

        for (let i = 0; i < seg; i++) {
            const a = i / seg * Math.PI * 2
            const x = cx + Math.cos(a) * r
            const y = cy + Math.sin(a) * r
            r0.push([x, y, z0])
            r1.push([x, y, z1])
        }

        for (let i = 0; i < seg; i++) {
            const j = (i + 1) % seg
            addQuad(r0[i], r0[j], r1[j], r1[i], col)
            addTri(c1, r1[i], r1[j], col)
            addTri(c0, r0[j], r0[i], col)
        }
    }

    function addFrontTriangle(cx, cy, cz, w, h, t, col) {
        const z0 = cz - t / 2
        const z1 = cz + t / 2

        const p1 = [cx, cy + h / 2, z1]
        const p2 = [cx - w / 2, cy - h / 2, z1]
        const p3 = [cx + w / 2, cy - h / 2, z1]

        const q1 = [cx, cy + h / 2, z0]
        const q2 = [cx - w / 2, cy - h / 2, z0]
        const q3 = [cx + w / 2, cy - h / 2, z0]

        addTri(p1, p2, p3, col)
        addTri(q1, q3, q2, col)
        addQuad(q1, q2, p2, p1, col)
        addQuad(q1, p1, p3, q3, col)
        addQuad(q2, q3, p3, p2, col)
    }

    function addSlantedBrow(cx, cy, cz, lenX, thickY, depthZ, slopeY, col) {
        const x0 = cx - lenX / 2
        const x1 = cx + lenX / 2
        const y0L = cy - thickY / 2 + slopeY
        const y1L = cy + thickY / 2 + slopeY
        const y0R = cy - thickY / 2 - slopeY
        const y1R = cy + thickY / 2 - slopeY
        const z0 = cz - depthZ / 2
        const z1 = cz + depthZ / 2

        const p000 = [x0, y0L, z0]
        const p001 = [x0, y0L, z1]
        const p010 = [x0, y1L, z0]
        const p011 = [x0, y1L, z1]

        const p100 = [x1, y0R, z0]
        const p101 = [x1, y0R, z1]
        const p110 = [x1, y1R, z0]
        const p111 = [x1, y1R, z1]

        addQuad(p001, p101, p111, p011, col)
        addQuad(p100, p000, p010, p110, col)
        addQuad(p000, p001, p011, p010, col)
        addQuad(p101, p100, p110, p111, col)
        addQuad(p010, p011, p111, p110, col)
        addQuad(p100, p101, p001, p000, col)
    }

    const BODY = bodyColor

    addCube(0, 0, 0, size, size, size, BODY)

    // --- АНТЕННА (можно отключить hatType:"none") ---
    const hatOff = (hatType === "none" || hatType === "off" || hatScale === 0)

    const pick = hatOff
        ? "none"
        : (hatType || (Math.random() < 0.333 ? "triangle" : (Math.random() < 0.5 ? "circle" : "stick")))

    if (pick !== "none") {
        const rodH = size * 0.62 * hatScale
        const rodR = size * 0.055 * hatScale
        const rodCY = size / 2 + rodH / 2

        addCube(0, rodCY, 0, rodR * 2, rodH, rodR * 2, BODY)

        const tipAttachY = size / 2 + rodH
        const tipForwardZ = rodR * 0.25

        if (pick === "stick") {
            const h = size * 0.85 * hatScale
            addCube(0, tipAttachY + h / 2, tipForwardZ, size * 0.22, h, size * 0.22, BODY)
        } else if (pick === "circle") {
            const r = size * 0.34 * hatScale
            const t = size * 0.12 * hatScale
            addFrontDisk(0, tipAttachY + r * 0.05, tipForwardZ, r, t, 12, BODY)
        } else {
            const w = size * 0.78 * hatScale
            const h = size * 0.68 * hatScale
            const t = size * 0.12 * hatScale
            addFrontTriangle(0, tipAttachY + h * 0.08, tipForwardZ, w, h, t, BODY)
        }
    }

    const baseEyeSize = size * 0.16
    const eyeDepth = baseEyeSize * 0.7
    const eyeY = size * 0.13
    const eyeLift = size * 0.035
    const eyeZ = size / 2 - eyeDepth / 2 + size * 0.01 + eyeLift

    const sL = 0.85 + Math.random() * 0.35
    const sR = 0.85 + Math.random() * 0.35
    const eyeSizeL = baseEyeSize * sL
    const eyeSizeR = baseEyeSize * sR

    function randEyeColor() {
        if (eyeColor && Array.isArray(eyeColor)) return eyeColor
        const palette = [
            [0.95, 0.95, 0.95],
            [0.25, 0.65, 1.00],
            [0.15, 0.90, 0.85],
            [0.90, 0.35, 0.30],
            [0.95, 0.85, 0.25],
            [0.70, 0.35, 0.95],
            [0.55, 0.35, 0.20],
            [0.30, 0.95, 0.35],
        ]
        return palette[(Math.random() * palette.length) | 0]
    }

    const colL = randEyeColor()
    const colR = Math.random() < 0.22 ? randEyeColor() : colL

    const baseEyeX = size * 0.18
    const eyeSpacingMul = 0.7 + Math.random() * 0.6
    const eyeX = baseEyeX * eyeSpacingMul

    addCube(-eyeX, eyeY, eyeZ, eyeSizeL, eyeSizeL, eyeDepth, colL)
    addCube( eyeX, eyeY, eyeZ, eyeSizeR, eyeSizeR, eyeDepth, colR)

    const browZ = eyeZ + eyeDepth * 0.02
    const browDepth = eyeDepth * 0.8
    const browH = baseEyeSize * 0.35
    const browWL = eyeSizeL * 1.55
    const browWR = eyeSizeR * 1.55
    const baseBrowY = eyeY + baseEyeSize * 0.95

    const r = Math.random()
    const mood =
        r < 0.18 ? "none" :
            r < 0.42 ? "neutral" :
                r < 0.62 ? "frown" :
                    r < 0.82 ? "sad" :
                        "surprise"

    const slope = baseEyeSize * 0.22

    if (mood === "neutral") {
        addCube(-eyeX, baseBrowY, browZ, browWL, browH, browDepth, browColor)
        addCube( eyeX, baseBrowY, browZ, browWR, browH, browDepth, browColor)
    } else if (mood === "surprise") {
        const up = baseEyeSize * 0.45
        addCube(-eyeX, baseBrowY + up, browZ, browWL, browH, browDepth, browColor)
        addCube( eyeX, baseBrowY + up, browZ, browWR, browH, browDepth, browColor)
    } else if (mood === "frown") {
        addSlantedBrow(-eyeX, baseBrowY, browZ, browWL, browH, browDepth, -slope, browColor)
        addSlantedBrow( eyeX, baseBrowY, browZ, browWR, browH, browDepth, +slope, browColor)
    } else if (mood === "sad") {
        addSlantedBrow(-eyeX, baseBrowY, browZ, browWL, browH, browDepth, +slope, browColor)
        addSlantedBrow( eyeX, baseBrowY, browZ, browWR, browH, browDepth, -slope, browColor)
    }

    VertexData.ComputeNormals(positions, indices, normals)

    const vd = new VertexData()
    vd.positions = positions
    vd.indices = indices
    vd.normals = normals
    vd.colors = colors
    vd.applyToMesh(mesh)

    const mat = new StandardMaterial("animal_material", scene)
    mat.diffuseColor = new Color3(1, 1, 1)
    mat.emissiveColor = new Color3(1, 1, 1)
    mat.specularColor.set(0, 0, 0)
    mat.backFaceCulling = false
    mat.disableLighting = true

    mesh.material = mat
    mesh.useVertexColors = true
    mesh.isPickable = false
    mesh.alwaysSelectAsActiveMesh = true

    return mesh
}
