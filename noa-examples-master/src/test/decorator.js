// decorator.js
// Декоратор: деревья, кроны, биомы, облака (Minecraft style) + МЕГА ЖЁЛТЫЕ ДЕРЕВЬЯ (хаотичная крона)

import { noa } from './engine'
import { blockIDs } from './registration'


// --- параметры обычных деревьев ---
const TRUNK_MIN = 3
const TRUNK_MAX = 6
const DIST_MIN = 5
const DIST_MAX = 9
const CROWN_RADIUS_SMALL = 2.3
const CROWN_RADIUS_BIG = 3.0

// --- параметры больших жёлтых деревьев ---
const MEGA_YELLOW_HEIGHT_MIN = 12
const MEGA_YELLOW_HEIGHT_MAX = 18
const MEGA_YELLOW_CHANCE = 0.2   // оставляем стабильное значение


// --------- ОБЛАКА ---------

const CLOUD_Y = 90
const CLOUD_CHANCE = 0.05
const CLOUD_BLOCK = blockIDs.cloud

const CLOUD_SHAPES = [
    { w: 6,  d: 10 },
    { w: 8,  d: 12 },
    { w: 10, d: 14 },
    { w: 12, d: 16 },
]

function generateCloud(noa, cx, cz, size) {
    const baseX = cx + rand(2, size - 2)
    const baseZ = cz + rand(2, size - 2)
    const shape = pickRandom(CLOUD_SHAPES)

    for (let dx = 0; dx < shape.w; dx++) {
        for (let dz = 0; dz < shape.d; dz++) {
            noa.world.setBlockID(blockIDs.cloud, baseX + dx, CLOUD_Y, baseZ + dz)
        }
    }
}



// --------- БИОМ ---------

function getBiomeValue(x, z) {
    const s = 180
    return (
        Math.sin(x / s) +
        Math.cos(z / s * 1.3) +
        0.5 * Math.sin((x + z) / s * 0.7)
    ) * 0.4
}

function isGreenBiome(v) {
    return v > -0.18 && v < 0.18
}

function isYellowBiome(v) {
    return v >= 0.18
}



// --------- Утилиты ---------

function rand(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1))
}

function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)]
}



// --------- Кроны зелёных деревьев (НЕ МЕНЯЕМ) ---------

function crownSphere(noa, x, y, z, radius) {
    const R = Math.ceil(radius)
    const R2 = radius * radius

    for (let dx = -R; dx <= R; dx++) {
        for (let dy = -R; dy <= R; dy++) {
            for (let dz = -R; dz <= R; dz++) {
                if (dx*dx + dy*dy + dz*dz > R2) continue

                if (noa.world.getBlockID(x+dx, y+dy, z+dz) === 0) {
                    noa.world.setBlockID(blockIDs.leaves, x+dx, y+dy, z+dz)
                }
            }
        }
    }
}

function crownCap(noa, x, y, z) {
    crownSphere(noa, x, y + 1, z, CROWN_RADIUS_BIG)
    crownSphere(noa, x, y,     z, CROWN_RADIUS_SMALL)
}

function crownTall(noa, x, y, z) {
    crownSphere(noa, x, y,     z, 2.0)
    crownSphere(noa, x, y + 1, z, 1.6)
    crownSphere(noa, x, y + 2, z, 1.2)
}

function placeLeafBlob(noa, x, y, z, radius) {
    const R = Math.ceil(radius)
    const R2 = radius * radius

    for (let dx = -R; dx <= R; dx++) {
        for (let dz = -R; dz <= R; dz++) {
            if (dx*dx + dz*dz > R2) continue

            const bx = x + dx
            const bz = z + dz
            const by = y + rand(0, 1)

            if (noa.world.getBlockID(bx, by, bz) === 0) {
                noa.world.setBlockID(blockIDs.leaves, bx, by, bz)
            }
        }
    }
}

function crownTerraria(noa, x, y, z) {
    placeLeafBlob(noa, x, y,     z, 3.0)
    placeLeafBlob(noa, x, y + 1, z, 2.3)
    placeLeafBlob(noa, x, y + 2, z, 1.6)
}



// --------- Обычные деревья ---------

function generateTree(noa, x, y, z) {

    const type = pickRandom(["sphere", "cap", "tall", "terraria"])
    const height = rand(TRUNK_MIN + 1, TRUNK_MAX + 3)
    const top = y + height

    for (let yy = y + 1; yy <= top; yy++) {
        noa.world.setBlockID(blockIDs.log, x, yy, z)
    }

    if (type === "sphere")     crownSphere(noa, x, top, z, CROWN_RADIUS_SMALL)
    if (type === "cap")        crownCap(noa, x, top, z)
    if (type === "tall")       crownTall(noa, x, top, z)
    if (type === "terraria")   crownTerraria(noa, x, top - 1, z)
}



// -----------------------------------------------------------
//   МЕГА ЖЁЛТЫЕ ДЕРЕВЬЯ — ХАОТИЧНАЯ КРОНА
// -----------------------------------------------------------

function crownYellowChaos(noa, x, top, z) {

    const radius = rand(6, 9)         // общий радиус большой кроны
    const R = Math.ceil(radius)
    const R2 = radius * radius

    for (let dx = -R; dx <= R; dx++) {
        for (let dy = -Math.floor(R / 1.3); dy <= Math.floor(R / 1.1); dy++) {
            for (let dz = -R; dz <= R; dz++) {

                // базовый эллипсоид (вытянутый вверх)
                const d =
                    (dx*dx) +
                    (dz*dz) +
                    (dy*dy * 0.8)

                if (d > R2) continue

                // хаотичные дырки (но НЕ на нижнем уровне)
                if (Math.random() < 0.20 && dy > -1) continue

                // НЕ позволяем верхним слоям быть выше, чем top + 3
                if (top + dy > top + 3) continue

                // НЕ позволяем нижним слоям висеть (не ниже top - 2)
                if (top + dy < top - 2) continue

                const bx = x + dx
                const by = top + dy
                const bz = z + dz

                // ставим только в воздухе
                if (noa.world.getBlockID(bx, by, bz) === 0) {
                    noa.world.setBlockID(blockIDs.leavesYellow, bx, by, bz)
                }
            }
        }
    }
}





function generateMegaYellowTree(noa, x, y, z) {

    const height = rand(MEGA_YELLOW_HEIGHT_MIN, MEGA_YELLOW_HEIGHT_MAX)
    const top = y + height

    // ствол 3×3
    for (let yy = y + 1; yy <= top; yy++) {
        for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
                noa.world.setBlockID(blockIDs.log, x + dx, yy, z + dz)
            }
        }
    }

    // Хаотичная большая крона
    crownYellowChaos(noa, x, top, z)
}



// -----------------------------------------------------------
// ДЕКОРАТОР ЧАНКОВ
// -----------------------------------------------------------

noa.world.on("chunkAdded", (chunk) => {
    if (!chunk || chunk.isDisposed) return

    const size = chunk.size
    const cx = chunk.x
    const cy = chunk.y
    const cz = chunk.z

    // облака
    if (Math.random() < CLOUD_CHANCE) {
        generateCloud(noa, cx, cz, size)
    }

    const tx = cx + rand(4, size - 4)
    const tz = cz + rand(4, size - 4)

    const biome = getBiomeValue(tx, tz)

    // найти поверхность
    let y = null
    for (let yy = cy + size - 1; yy >= cy; yy--) {
        if (noa.world.getBlockID(tx, yy, tz) !== 0) {
            y = yy
            break
        }
    }
    if (y === null) return


    // --- ЖЁЛТЫЕ МЕГА-ДЕРЕВЬЯ ---
    if (isYellowBiome(biome)) {

        if (noa.world.getBlockID(tx, y, tz) === blockIDs.grassYellow) {

            if (Math.random() < MEGA_YELLOW_CHANCE) {
                generateMegaYellowTree(noa, tx, y, tz)
            }

        }

        return
    }


    // --- обычные деревья ---
    if (!isGreenBiome(biome)) return

    if (noa.world.getBlockID(tx, y, tz) !== blockIDs.grassGreen) return

    const spacing = rand(DIST_MIN, DIST_MAX)

    for (let dx = -spacing; dx <= spacing; dx++) {
        for (let dz = -spacing; dz <= spacing; dz++) {
            const id = noa.world.getBlockID(tx + dx, y + 1, tz + dz)
            if (id === blockIDs.log) return
        }
    }

    generateTree(noa, tx, y, tz)
})
