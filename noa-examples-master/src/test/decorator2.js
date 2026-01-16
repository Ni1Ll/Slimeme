// decorator2.js
// Огромные грибы (синий биом) + руины (жёлтый биом), БЕЗ БАШЕН

import { noa } from './engine'
import { blockIDs } from './registration'


// --------------------------------------------------
// ОБЩИЕ УТИЛИТЫ
// --------------------------------------------------

function rand(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1))
}

function chance(p) {
    return Math.random() < p
}


// --------------------------------------------------
// БИОМЫ — ПОЛНОСТЬЮ СООТВЕТСТВУЮТ worldgen.js
// --------------------------------------------------

const BIOME_SCALE = 180;
const BIOME_TRANSITION = 0.12;

// используем тот же сид
const SEED_VALUE = (window.WORLD_SEED | 0) >>> 0;

// сидируемый хеш
function hash2D(ix, iz) {
    ix = (ix + SEED_VALUE * 13) | 0;
    iz = (iz + SEED_VALUE * 17) | 0;

    let n = ix * 374761393 + iz * 668265263;
    n = (n ^ (n >>> 13)) * 1274126177;
    n = n ^ (n >>> 16);

    return (n >>> 0) / 4294967295;
}

function biomeJitter(x, z) {
    return (hash2D(x, z) - 0.5) * 0.08;
}

// сидируемая формула — точная копия worldgen.js
function getBiomeValue(x, z) {
    const nx = (x + SEED_VALUE) / BIOME_SCALE;
    const nz = (z + SEED_VALUE * 2) / BIOME_SCALE;

    return (
        Math.sin(nx) +
        Math.cos(nz * 1.3) +
        0.5 * Math.sin((nx + nz) * 0.7)
    ) * 0.4;
}

// Пороговые функции — такие же, как в worldgen
function isBlueBiomeRaw(v) {
    const blueBeg = -0.2 - BIOME_TRANSITION * 0.5;
    return v < blueBeg;
}

function isYellowBiomeRaw(v) {
    const yellowBeg = 0.2 - BIOME_TRANSITION * 0.5;
    return v > yellowBeg;
}

// итоговые функции для decorator2.js
function isBlueBiome(v) {
    return isBlueBiomeRaw(v + biomeJitter(0, 0)); // jitter нужен так же, как в worldgen
}

function isYellowBiome(v) {
    return isYellowBiomeRaw(v + biomeJitter(0, 0));
}




// =====================================================================
//                       СИНЕЕ ЦАРСТВО ГРИБОВ 🍄
// =====================================================================

const MUSHROOM_MIN_HEIGHT = 8
const MUSHROOM_MAX_HEIGHT = 13
const MUSHROOM_MIN_DIAM = 6
const MUSHROOM_MAX_DIAM = 10
const MUSHROOM_CHANCE = 0.30   // очень частые


function generateMushroomCap(noa, x, y, z, radius) {

    const R = radius
    const R2 = radius * radius

    for (let dx = -R; dx <= R; dx++) {
        for (let dz = -R; dz <= R; dz++) {

            if (dx * dx + dz * dz > R2) continue

            const bx = x + dx
            const by = y
            const bz = z + dz

            // синяя шляпа
            noa.world.setBlockID(blockIDs.leavesMushroomBlue, bx, by, bz)

            // редкие жёлтые вкрапинки
            if (Math.random() < 0.10) {
                noa.world.setBlockID(blockIDs.leavesMushroomYellow, bx, by, bz)
            }
        }
    }
}


function generateMushroom(noa, x, y, z) {

    const height = rand(MUSHROOM_MIN_HEIGHT, MUSHROOM_MAX_HEIGHT)
    const top = y + height

    const diameter = rand(MUSHROOM_MIN_DIAM, MUSHROOM_MAX_DIAM)
    const radius = Math.floor(diameter / 2)

    // ножка
    for (let yy = y + 1; yy <= top; yy++) {
        noa.world.setBlockID(blockIDs.logMushroom, x, yy, z)
    }

    // шляпа
    generateMushroomCap(noa, x, top, z, radius)
}



// =====================================================================
//                       РУИНЫ ЖЁЛТОГО БИОМА 🏛
// =====================================================================

// ЧАСТОТА ТИПОВ
const RUINS_SMALL_CHANCE = 0.20
const RUINS_MEDIUM_CHANCE = 0.12
// башни УДАЛЕНЫ


// ---------------- A) маленькие руины ----------------

function makeSmallRuins(noa, x, y, z) {
    const type = rand(1, 3)

    if (type === 1) {
        // три сломанные колонны
        for (let i = 0; i < 3; i++) {
            const xx = x + rand(-2, 2)
            const zz = z + rand(-2, 2)
            const h = rand(2, 4)
            for (let yy = 0; yy < h; yy++) {
                noa.world.setBlockID(blockIDs.stone, xx, y + yy, zz)
            }
        }
    }

    if (type === 2) {
        // угол разрушенной стены
        for (let i = 0; i < 3; i++) {
            noa.world.setBlockID(blockIDs.stone, x + i, y, z)
            noa.world.setBlockID(blockIDs.stone, x + i, y + 1, z)
        }
        noa.world.setBlockID(blockIDs.stone, x, y, z + 1)
        noa.world.setBlockID(blockIDs.stone, x, y + 1, z + 1)
    }

    if (type === 3) {
        // обломки на земле
        for (let dx = -2; dx <= 2; dx++) {
            for (let dz = -2; dz <= 2; dz++) {
                if (chance(0.4)) {
                    noa.world.setBlockID(blockIDs.stone, x + dx, y, z + dz)
                }
            }
        }
    }
}



// ---------------- B) средние руины ----------------

function makeMediumRuins(noa, x, y, z) {

    // фундамент 3x3
    for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
            noa.world.setBlockID(blockIDs.stone, x + dx, y, z + dz)
        }
    }

    // стены
    for (let dx = -1; dx <= 1; dx++) {
        if (chance(0.8)) noa.world.setBlockID(blockIDs.stone, x + dx, y + 1, z - 1)
        if (chance(0.6)) noa.world.setBlockID(blockIDs.stone, x + dx, y + 2, z - 1)
    }

    for (let dz = -1; dz <= 1; dz++) {
        if (chance(0.8)) noa.world.setBlockID(blockIDs.stone, x - 1, y + 1, z + dz)
        if (chance(0.6)) noa.world.setBlockID(blockIDs.stone, x - 1, y + 2, z + dz)
    }

    // обвалившаяся крыша
    if (chance(0.5)) noa.world.setBlockID(blockIDs.stone, x, y + 3, z)
    if (chance(0.3)) noa.world.setBlockID(blockIDs.stone, x + 1, y + 3, z)
}



// =====================================================================
//                    ГЛАВНЫЙ ХУК ЧАНКА
// =====================================================================

noa.world.on("chunkAdded", (chunk) => {
    if (!chunk || chunk.isDisposed) return

    const size = chunk.size
    const cx = chunk.x
    const cy = chunk.y
    const cz = chunk.z

    // случайная точка внутри чанка
    const x = cx + rand(3, size - 3)
    const z = cz + rand(3, size - 3)

    const biome = getBiomeValue(x, z)


    // --------------------------------------------------
    //  СИНИЙ БИОМ → ГРИБЫ
    // --------------------------------------------------
    if (isBlueBiome(biome)) {

        if (!chance(MUSHROOM_CHANCE)) return

        // ищем поверхность
        let groundY = null
        for (let yy = cy + size - 1; yy >= cy; yy--) {
            if (noa.world.getBlockID(x, yy, z) !== 0) {
                groundY = yy
                break
            }
        }
        if (!groundY) return

        // растём только на grassBlue
        if (noa.world.getBlockID(x, groundY, z) !== blockIDs.grassBlue) return

        generateMushroom(noa, x, groundY, z)
        return
    }


    // --------------------------------------------------
    //  ЖЁЛТЫЙ БИОМ → РУИНЫ (без башен)
    // --------------------------------------------------
    if (isYellowBiome(biome)) {

        // найти поверхность
        let groundY = null
        for (let yy = cy + size - 1; yy >= cy; yy--) {
            if (noa.world.getBlockID(x, yy, z) !== 0) {
                groundY = yy
                break
            }
        }
        if (!groundY) return

        // проверка на жёлтую траву
        const groundID = noa.world.getBlockID(x, groundY, z)
        if (groundID !== blockIDs.grassYellow &&
            groundID !== blockIDs.grassGreenYellow1 &&
            groundID !== blockIDs.grassGreenYellow2 &&
            groundID !== blockIDs.grassGreenYellow3 &&
            groundID !== blockIDs.grassGreenYellow4 &&
            groundID !== blockIDs.grassGreenYellow5) {
            return
        }

        // маленькие руины
        if (chance(RUINS_SMALL_CHANCE)) {
            makeSmallRuins(noa, x, groundY + 1, z)
            return
        }

        // средние руины
        if (chance(RUINS_MEDIUM_CHANCE)) {
            makeMediumRuins(noa, x, groundY + 1, z)
            return
        }
    }
})
