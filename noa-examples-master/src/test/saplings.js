// saplings.js

import { noa } from "./engine"
import { blockIDs } from "./registration"

function isWater(id) { return id === blockIDs.water }
function isSolid(x, y, z) { return !!noa.world.getBlockSolidity(x, y, z) }
function getBlock(x, y, z) { return noa.world.getBlockID(x, y, z) }

function findGroundBelow(x, z, startY, depth = 10) {
    let y = startY
    for (let i = 0; i < depth; i++) {
        const id = getBlock(x, y, z)
        if (id !== 0) {
            if (isWater(id)) return null
            if (isSolid(x, y, z)) return y
        }
        y--
    }
    return null
}

function canPlaceAir(x, y, z) {
    const id = getBlock(x, y, z)
    if (id !== 0) return false
    if (isWater(id)) return false
    return true
}

function placeIfAir(id, x, y, z) {
    if (!canPlaceAir(x, y, z)) return false
    noa.world.setBlockID(id, x, y, z)
    return true
}

export function plantBiomeSapling(biome, pos) {
    const x = Math.floor(pos[0])
    const z = Math.floor(pos[2])
    const startY = Math.floor(pos[1])

    const gy = findGroundBelow(x, z, startY, 12)
    if (gy == null) return false

    const groundId = getBlock(x, gy, z)
    if (biome === "green" && groundId !== blockIDs.grassGreen) return false
    if (biome === "yellow" && groundId !== blockIDs.grassYellow) return false
    if (biome === "blue" && groundId !== blockIDs.grassBlue) return false

    const baseY = gy + 1

    // ---------- BLUE BIOME = MUSHROOM ----------
    if (biome === "blue") {
        const stemId = blockIDs.logMushroom || blockIDs.log
        const capId = blockIDs.leavesMushroomBlue || blockIDs.leaves

        if (!canPlaceAir(x, baseY, z)) return false
        if (!canPlaceAir(x, baseY + 1, z)) return false

        noa.world.setBlockID(stemId, x, baseY, z)

        // small mushroom cap
        placeIfAir(capId, x, baseY + 1, z)
        placeIfAir(capId, x + 1, baseY + 1, z)
        placeIfAir(capId, x - 1, baseY + 1, z)
        placeIfAir(capId, x, baseY + 1, z + 1)
        placeIfAir(capId, x, baseY + 1, z - 1)

        return true
    }

    // ---------- GREEN / YELLOW = TREE ----------
    const logId = blockIDs.log
    const leavesId =
        biome === "yellow" ? blockIDs.leavesYellow : blockIDs.leaves

    if (!canPlaceAir(x, baseY, z)) return false
    if (!canPlaceAir(x, baseY + 1, z)) return false
    if (!canPlaceAir(x, baseY + 2, z)) return false

    noa.world.setBlockID(logId, x, baseY, z)
    noa.world.setBlockID(logId, x, baseY + 1, z)

    const topY = baseY + 2

    for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
            if (dx === 0 && dz === 0) continue
            placeIfAir(leavesId, x + dx, topY, z + dz)
        }
    }

    placeIfAir(leavesId, x, topY, z)
    placeIfAir(leavesId, x, topY + 1, z)

    return true
}
