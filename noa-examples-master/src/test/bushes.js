// bushes.js
//
// Сидируемые кусты, корректные по биому.
// НЕ импортирует worldgen (избегаем циклических зависимостей)

import { noa } from "./engine"
import { blockIDs } from "./registration"

// -----------------------------------------------------------------------------
// НАСТРОЙКИ СПАВНА
// -----------------------------------------------------------------------------

const BUSHES_PER_CHUNK = 6
const BUSH_SPAWN_CHANCE = 0.85

// -----------------------------------------------------------------------------
// БИОМНАЯ ФУНКЦИЯ — ТОЧНО КАК В WORLDGEN
// -----------------------------------------------------------------------------

const BIOME_SCALE = 180
const BIOME_TRANSITION = 0.12

// используем такую же сидируемость, как worldgen.js
function hash2D(ix, iz) {
    // воспроизводим сид из worldgen
    const SEED = (window.WORLD_SEED | 0) >>> 0
    ix = (ix + SEED * 13) | 0
    iz = (iz + SEED * 17) | 0

    let n = ix * 374761393 + iz * 668265263
    n = (n ^ (n >>> 13)) * 1274126177
    n = n ^ (n >>> 16)
    return (n >>> 0) / 4294967295
}

function biomeJitter(x, z) {
    return (hash2D(x, z) - 0.5) * 0.08
}

function getBiomeValue(x, z) {
    const SEED = (window.WORLD_SEED | 0) >>> 0

    const nx = (x + SEED) / BIOME_SCALE
    const nz = (z + SEED * 2) / BIOME_SCALE

    return (
        Math.sin(nx) +
        Math.cos(nz * 1.3) +
        0.5 * Math.sin((nx + nz) * 0.7)
    ) * 0.4
}

function getBiomeType(x, z) {
    let v = getBiomeValue(x, z) + biomeJitter(x, z)

    const blueBeg   = -0.2 - BIOME_TRANSITION * 0.5
    const blueEnd   = -0.2 + BIOME_TRANSITION * 0.5
    const yellowBeg =  0.2 - BIOME_TRANSITION * 0.5

    if (v < blueBeg) return "blue"
    if (v < blueEnd) return "green-blue"
    if (v < yellowBeg) return "green"
    if (v < yellowBeg + BIOME_TRANSITION) return "green-yellow"

    return "yellow"
}

// -----------------------------------------------------------------------------
// ПОИСК ПОВЕРХНОСТИ
// -----------------------------------------------------------------------------

function findSurface(noa, x, z, cy, size) {
    for (let y = cy + size - 1; y >= cy; y--) {
        if (noa.world.getBlockID(x, y, z) !== 0) {
            return y
        }
    }
    return null
}

// -----------------------------------------------------------------------------
// УСТАНОВКА КУСТА
// -----------------------------------------------------------------------------

function placeBush(noa, blockID, x, y, z) {
    if (noa.world.getBlockID(x, y + 1, z) !== 0) return
    noa.world.setBlockID(blockID, x, y + 1, z)
}

// -----------------------------------------------------------------------------
// ГЕНЕРАЦИЯ КУСТОВ ПОСЛЕ ДОБАВЛЕНИЯ ЧАНКА
// -----------------------------------------------------------------------------

noa.world.on("chunkAdded", (chunk) => {
    if (!chunk || chunk.isDisposed) return

    const size = chunk.size
    const cx = chunk.x
    const cy = chunk.y
    const cz = chunk.z

    for (let attempt = 0; attempt < BUSHES_PER_CHUNK; attempt++) {

        const x = cx + ((Math.random() * size) | 0)
        const z = cz + ((Math.random() * size) | 0)

        const biome = getBiomeType(x, z)

        if (Math.random() > BUSH_SPAWN_CHANCE) continue

        const y = findSurface(noa, x, z, cy, size)
        if (y === null) continue

        const below = noa.world.getBlockID(x, y, z)

        // разрешённые травяные блоки (включая переходы)
        const isGrass =
            below === blockIDs.grassGreen ||
            below === blockIDs.grassBlue ||
            below === blockIDs.grassYellow ||
            below === blockIDs.grassGreenBlue1 ||
            below === blockIDs.grassGreenBlue2 ||
            below === blockIDs.grassGreenBlue3 ||
            below === blockIDs.grassGreenBlue4 ||
            below === blockIDs.grassGreenBlue5 ||
            below === blockIDs.grassGreenYellow1 ||
            below === blockIDs.grassGreenYellow2 ||
            below === blockIDs.grassGreenYellow3 ||
            below === blockIDs.grassGreenYellow4 ||
            below === blockIDs.grassGreenYellow5

        if (!isGrass) continue

        // выбираем куст по биому
        let bushID = blockIDs.bushGreen

        if (biome === "blue") bushID = blockIDs.bushBlue
        else if (biome === "yellow") bushID = blockIDs.bushYellow
        else if (biome === "green-blue") bushID = blockIDs.bushGreen
        else if (biome === "green-yellow") bushID = blockIDs.bushGreen

        placeBush(noa, bushID, x, y, z)
    }
})
