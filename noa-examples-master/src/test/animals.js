// animals.js — full creature AI + custom mesh visuals
// FIX: social slimes now follow with a comfortable distance (like curious around player)
// so they stop "bumping" rapidly into the target. Overlap resolver still exists and
// still has priority over normal movement (fight ignores overlap resolver as before).

import { noa } from "./engine"
import { blockIDs } from "./registration"
import { createAnimalMesh } from "./animalMesh"
import { plantBiomeSapling } from "./saplings"

// HUNTER (V only)
import { initHunter, tickHunter } from "./hunter"

const MIN_ACTIVE = 5
const MAX_ANIMALS = 70

const MIN_SPAWN_DIST = 20
const MAX_SPAWN_DIST = 30

const SPAWN_CHECK_EVERY = 2.0
const MIN_SEPARATION = 6

const SEPARATION_RADIUS = 2.2
const SEPARATION_PUSH = 0.9

const PAUSE_MIN = 0.15
const PAUSE_MAX = 0.35
const PAUSE_COOLDOWN_MIN = 3.2
const PAUSE_COOLDOWN_MAX = 6.0

const ACTIVE_RADIUS = 60

const BIOME_SCALE = 180
const BIOME_TRANSITION = 0.12
const SEED_VALUE = (window.WORLD_SEED | 0) >>> 0

const FIGHT_RADIUS = 5.0
const FIGHT_RADIUS2 = FIGHT_RADIUS * FIGHT_RADIUS
const FIGHT_BUMPS = 3
const FIGHT_BUMP_TIME = 0.28
const FIGHT_SPEED = 7.0

const OVERLAP_RADIUS = 0.85
const OVERLAP_RADIUS2 = OVERLAP_RADIUS * OVERLAP_RADIUS
const OVERLAP_PUSH_SPEED = 3.2
const OVERLAP_SIDE_TURN = 0.75

const SOCIAL_FOLLOW_RANGE2 = 25
const SOCIAL_MIN_D = 2.6
const SOCIAL_MAX_D = 3.6
const SOCIAL_HYST = 0.35

function rand(min, max) { return min + Math.random() * (max - min) }
function dist2(a, b) {
    const dx = a[0] - b[0]
    const dz = a[2] - b[2]
    return dx * dx + dz * dz
}
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v) }

function hash2D(x, z) {
    x = (x + SEED_VALUE * 13) | 0
    z = (z + SEED_VALUE * 17) | 0
    let n = x * 374761393 + z * 668265263
    n = (n ^ (n >>> 13)) * 1274126177
    n = n ^ (n >>> 16)
    return (n >>> 0) / 4294967295
}

function biomeJitter(x, z) {
    return (hash2D(x, z) - 0.5) * 0.08
}

function getBiomeValue(x, z) {
    const nx = (x + SEED_VALUE) / BIOME_SCALE
    const nz = (z + SEED_VALUE * 2) / BIOME_SCALE
    return (
        Math.sin(nx) +
        Math.cos(nz * 1.3) +
        0.5 * Math.sin((nx + nz) * 0.7)
    ) * 0.4
}

function getPureBiome(x, z) {
    let v = getBiomeValue(x, z) + biomeJitter(x, z)
    const blueBeg = -0.2 - BIOME_TRANSITION * 0.5
    const blueEnd = -0.2 + BIOME_TRANSITION * 0.5
    const yellowBeg = 0.2 - BIOME_TRANSITION * 0.5
    if (v < blueBeg) return "blue"
    if (v < blueEnd) return null
    if (v < yellowBeg) return "green"
    if (v < yellowBeg + BIOME_TRANSITION) return null
    return "yellow"
}

function isWater(id) { return id === blockIDs.water }
function isSolid(x, y, z) { return !!noa.world.getBlockSolidity(x, y, z) }
function getBlock(x, y, z) { return noa.world.getBlockID(x, y, z) }

function buildIgnoredGroundIds() {
    const s = new Set()
    if (!blockIDs || typeof blockIDs !== "object") return s

    for (const k in blockIDs) {
        const id = blockIDs[k]
        if (typeof id !== "number") continue
        const name = String(k).toLowerCase()

        if (name.includes("leaves") || name.includes("leaf")) s.add(id)
        if (name.includes("log") || name.includes("trunk")) s.add(id)
        if (name.includes("mushroom")) s.add(id)
    }

    return s
}
const IGNORED_GROUND_IDS = buildIgnoredGroundIds()

function getGroundY(x, z, topY, bottomY) {
    for (let y = topY; y >= bottomY; y--) {
        const id = getBlock(x, y, z)
        if (id === 0) continue
        if (isWater(id)) return null
        if (IGNORED_GROUND_IDS.has(id)) continue
        if (isSolid(x, y, z)) return y
    }
    return null
}

function hasClearance(x, y, z) {
    if (isWater(getBlock(x, y, z))) return false
    if (isWater(getBlock(x, y + 1, z))) return false
    if (isSolid(x, y, z)) return false
    if (isSolid(x, y + 1, z)) return false
    return true
}

const ents = noa.entities
const scene = noa.rendering.getScene()
const creatures = []
const byId = new Map()

const hunter = initHunter(noa, scene)

function pickBehavior() {
    const r = Math.random()
    if (r < 0.60) return "wander"
    if (r < 0.80) return "curious"
    if (r < 0.92) return "shy"
    return "social"
}

function disposeCreatureMesh(c) {
    if (!c) return
    const m = c.mesh
    if (!m) return
    try {
        if (m.material) {
            try { m.material.dispose(false, true) } catch (_) {}
        }
        if (!m.isDisposed()) m.dispose(false, true)
    } catch (_) {}
    c.mesh = null
}

function removeCreature(i) {
    const c = creatures[i]
    if (!c) return
    try { ents.removeEntity(c.id) } catch (_) {}
    disposeCreatureMesh(c)
    byId.delete(c.id)
    creatures.splice(i, 1)
}

function removeCreatureById(id) {
    const c = byId.get(id)
    if (!c) return
    const idx = creatures.findIndex(o => o.id === id)
    if (idx >= 0) removeCreature(idx)
}

function isFarFromOthers(x, z) {
    const min2 = MIN_SEPARATION * MIN_SEPARATION
    for (const c of creatures) {
        const p = ents.getPosition(c.id)
        if (!p) continue
        const dx = (x + 0.5) - p[0]
        const dz = (z + 0.5) - p[2]
        if (dx * dx + dz * dz < min2) return false
    }
    return true
}

function spawnCreatureAt(x, groundY, z, biome) {
    const y = groundY + 1

    let size = rand(0.7, 1.2)
    if (Math.random() < 0.05) {
        size = (Math.random() < 0.5) ? rand(0.35, 0.55) : rand(1.85, 2.65)
    }

    let color = [0.3, 0.9, 0.3]
    if (biome === "yellow") color = [0.95, 0.85, 0.25]
    if (biome === "blue") color = [0.25, 0.65, 0.95]

    const mesh = createAnimalMesh(scene, { size, bodyColor: color })

    const id = ents.add(
        [x, y, z],
        0, 0,
        mesh,
        [0, size / 2, 0],
        false,
        false
    )

    const c = {
        id,
        mesh,
        biome,
        speedBase: rand(0.70, 1.25),
        speed: 1,
        angle: rand(0, Math.PI * 2),
        timer: rand(0.45, 0.95),
        behavior: pickBehavior(),
        pause: 0,
        pauseCooldown: rand(PAUSE_COOLDOWN_MIN, PAUSE_COOLDOWN_MAX),
        fight: null,
    }

    creatures.push(c)
    byId.set(id, c)
    return true
}

function trySpawn(player, topY, bottomY, tries = 30) {
    for (let i = 0; i < tries; i++) {
        const ang = rand(0, Math.PI * 2)
        const d = rand(MIN_SPAWN_DIST, MAX_SPAWN_DIST)
        const x = Math.floor(player[0] + Math.cos(ang) * d)
        const z = Math.floor(player[2] + Math.sin(ang) * d)

        const biome = getPureBiome(x, z)
        if (!biome) continue

        const gy = getGroundY(x, z, topY, bottomY)
        if (gy == null) continue

        const groundId = noa.world.getBlockID(x, gy, z)
        if (biome === "green" && groundId !== blockIDs.grassGreen) continue
        if (biome === "yellow" && groundId !== blockIDs.grassYellow) continue
        if (biome === "blue" && groundId !== blockIDs.grassBlue) continue

        if (!hasClearance(x, gy + 1, z)) continue
        if (!isFarFromOthers(x, z)) continue

        if (spawnCreatureAt(x + 0.5, gy, z + 0.5, biome)) return true
    }
    return false
}

function spawnForcedInsidePlayer(player, topY, bottomY, forcedBiome) {
    if (creatures.length >= MAX_ANIMALS) return false

    const x = player[0]
    const z = player[2]

    const gx = Math.floor(x)
    const gz = Math.floor(z)
    const gy = getGroundY(gx, gz, topY, bottomY)
    if (gy == null) return false
    if (!hasClearance(gx, gy + 1, gz)) return false

    return spawnCreatureAt(x, gy, z, forcedBiome)
}

function countNear(player) {
    const r2 = ACTIVE_RADIUS * ACTIVE_RADIUS
    let n = 0
    for (const c of creatures) {
        const p = ents.getPosition(c.id)
        if (!p) continue
        if (dist2(p, player) <= r2) n++
    }
    return n
}

function ensureNearPlayer(player, topY, bottomY) {
    if (creatures.length >= MAX_ANIMALS) return

    const near = countNear(player)
    if (near >= MIN_ACTIVE) return

    let needed = clamp(MIN_ACTIVE - near, 0, MAX_ANIMALS - creatures.length)
    let safety = 0
    while (needed > 0 && creatures.length < MAX_ANIMALS && safety++ < 60) {
        if (!trySpawn(player, topY, bottomY, 40)) break
        needed--
    }
}

function computeSeparationAngle(selfId, selfPos) {
    const r2 = SEPARATION_RADIUS * SEPARATION_RADIUS
    let best = null
    let bestD2 = 999999
    for (const c of creatures) {
        if (c.id === selfId) continue
        const p2 = ents.getPosition(c.id)
        if (!p2) continue
        const dx = selfPos[0] - p2[0]
        const dz = selfPos[2] - p2[2]
        const d2 = dx * dx + dz * dz
        if (d2 < r2 && d2 < bestD2 && d2 > 0.00001) {
            bestD2 = d2
            best = [dx, dz]
        }
    }
    if (!best) return null
    return Math.atan2(best[1], best[0])
}

function findOverlapNeighbor(selfId, selfPos) {
    let best = null
    let bestD2 = 999999
    for (const o of creatures) {
        if (o.id === selfId) continue
        const p2 = ents.getPosition(o.id)
        if (!p2) continue
        const dx = selfPos[0] - p2[0]
        const dz = selfPos[2] - p2[2]
        const d2 = dx * dx + dz * dz
        if (d2 <= OVERLAP_RADIUS2 && d2 < bestD2) {
            bestD2 = d2
            best = { other: o, p2, dx, dz, d2 }
        }
    }
    return best
}

function resolveOverlap(c, pos, dts, topY, bottomY) {
    if (c.fight) return false

    const hit = findOverlapNeighbor(c.id, pos)
    if (!hit) return false

    let dx = hit.dx
    let dz = hit.dz
    let d2 = hit.d2

    if (d2 < 0.000001) {
        const s = ((c.id ^ hit.other.id) & 1) ? 1 : -1
        dx = s
        dz = 0
        d2 = 1
    }

    const dist = Math.sqrt(d2) || 0.00001
    const nx = dx / dist
    const nz = dz / dist

    const sideSign = ((c.id + hit.other.id) & 1) ? 1 : -1
    const sx = -nz * sideSign
    const sz = nx * sideSign

    const overlapDepth = clamp((OVERLAP_RADIUS - dist) / OVERLAP_RADIUS, 0, 1)

    const ax = sx * 0.75 + nx * 0.25
    const az = sz * 0.75 + nz * 0.25
    const avoidAng = Math.atan2(az, ax)

    c.angle += (avoidAng - c.angle) * OVERLAP_SIDE_TURN

    const push = OVERLAP_PUSH_SPEED * overlapDepth * dts
    const tx = pos[0] + ax * push
    const tz = pos[2] + az * push

    const gx = Math.floor(tx)
    const gz = Math.floor(tz)
    const gy = getGroundY(gx, gz, topY, bottomY)
    if (gy != null && hasClearance(gx, gy + 1, gz)) {
        ents.setPosition(c.id, [tx, gy + 1, tz])
        return true
    }

    return true
}

function startFight(a, b) {
    const fid = (Math.random() * 2147483647) | 0
    a.fight = { id: fid, other: b.id, bumps: FIGHT_BUMPS, t: 0 }
    b.fight = { id: fid, other: a.id, bumps: FIGHT_BUMPS, t: 0 }
    a.pause = 0
    b.pause = 0
}

function findFightTarget(c, pos) {
    if (c.fight) return null
    let best = null
    let bestD2 = 999999
    for (const o of creatures) {
        if (o === c) continue
        if (o.fight) continue
        if (o.biome === c.biome) continue
        const p2 = ents.getPosition(o.id)
        if (!p2) continue
        const d2 = dist2(pos, p2)
        if (d2 <= FIGHT_RADIUS2 && d2 < bestD2) {
            bestD2 = d2
            best = o
        }
    }
    return best
}

function rotateToAngle(id, ang) {
    const md = noa.ents.getMeshData(id)
    if (md && md.mesh) md.mesh.rotation.y = Math.atan2(Math.cos(ang), Math.sin(ang))
}

function setupHotkeys() {
    if (window.__animalsNoaHotkeysInstalled3) return
    window.__animalsNoaHotkeysInstalled3 = true

    noa.inputs.bind("spawn-green-slime", "KeyZ")
    noa.inputs.bind("spawn-yellow-slime", "KeyX")
    noa.inputs.bind("spawn-blue-slime", "KeyC")

    const spawnNow = (forcedBiome) => {
        const player = ents.getPosition(noa.playerEntity)
        if (!player) return
        const topY = Math.floor(player[1] + 50)
        const bottomY = Math.floor(player[1] - 80)
        spawnForcedInsidePlayer(player, topY, bottomY, forcedBiome)
    }

    noa.inputs.down.on("spawn-green-slime", () => spawnNow("green"))
    noa.inputs.down.on("spawn-yellow-slime", () => spawnNow("yellow"))
    noa.inputs.down.on("spawn-blue-slime", () => spawnNow("blue"))
}

setupHotkeys()

let spawnTimer = 0

noa.on("tick", (dt) => {
    const dts = dt / 1000
    if (dts <= 0) return

    const player = ents.getPosition(noa.playerEntity)
    if (!player) return

    const topY = Math.floor(player[1] + 50)
    const bottomY = Math.floor(player[1] - 80)

    tickHunter(hunter, dts, creatures, removeCreatureById, plantBiomeSapling)

    spawnTimer += dts
    if (spawnTimer >= SPAWN_CHECK_EVERY) {
        spawnTimer = 0
        ensureNearPlayer(player, topY, bottomY)
    }

    const toKill = new Set()
    const plantAt = new Map()

    for (const c of creatures) {
        const pos = ents.getPosition(c.id)
        if (!pos) continue

        if (!c.fight) {
            const target = findFightTarget(c, pos)
            if (target) startFight(c, target)
        }

        if (c.fight) {
            const other = byId.get(c.fight.other)
            if (!other) {
                c.fight = null
            } else {
                const p2 = ents.getPosition(other.id)
                if (!p2) {
                    c.fight = null
                } else {
                    const dx = p2[0] - pos[0]
                    const dz = p2[2] - pos[2]
                    const dist = Math.sqrt(dx * dx + dz * dz) || 0.00001
                    const toward = Math.atan2(dz, dx)
                    c.angle = toward

                    c.fight.t += dts
                    const phase = c.fight.t / FIGHT_BUMP_TIME
                    if (phase >= 1) {
                        c.fight.t = 0
                        c.fight.bumps -= 1

                        if (c.fight.bumps <= 0) {
                            const a = c
                            const b = other

                            if (!toKill.has(a.id) && !toKill.has(b.id)) {
                                const loser = (Math.random() < 0.5) ? a : b
                                const loserPos = ents.getPosition(loser.id)
                                if (loserPos) plantAt.set(loser.id, { biome: loser.biome, pos: loserPos.slice(0) })
                                toKill.add(loser.id)
                            }

                            c.fight = null
                            if (b.fight && b.fight.other === a.id) b.fight = null
                        }
                    } else {
                        const dir = (phase < 0.5) ? 1 : -1
                        const push = dir * FIGHT_SPEED * dts
                        const nx = pos[0] + (dx / dist) * push
                        const nz = pos[2] + (dz / dist) * push

                        const gx = Math.floor(nx)
                        const gz = Math.floor(nz)
                        const gy = getGroundY(gx, gz, topY, bottomY)
                        if (gy != null && hasClearance(gx, gy + 1, gz)) {
                            ents.setPosition(c.id, [nx, gy + 1, nz])
                        }

                        rotateToAngle(c.id, c.angle)
                    }
                }
            }
            continue
        }

        c.pauseCooldown -= dts
        if (c.pauseCooldown <= 0) {
            c.pause = rand(PAUSE_MIN, PAUSE_MAX)
            c.pauseCooldown = rand(PAUSE_COOLDOWN_MIN, PAUSE_COOLDOWN_MAX)
        }

        if (c.pause > 0) {
            c.pause -= dts
            resolveOverlap(c, pos, dts, topY, bottomY)
            rotateToAngle(c.id, c.angle)
            continue
        }

        const d2p = dist2(pos, player)
        const distP = Math.sqrt(d2p)
        c.speed = c.speedBase

        let holdStill = false

        if (c.behavior === "curious") {
            if (distP < 12) {
                const dx = player[0] - pos[0]
                const dz = player[2] - pos[2]
                const toward = Math.atan2(dz, dx)

                const MIN_D = 3.0
                const MAX_D = 4.0
                const HYST = 0.35

                if (distP > MAX_D + HYST) {
                    c.angle = toward
                } else if (distP < MIN_D - HYST) {
                    c.angle = toward + Math.PI
                } else {
                    c.angle = toward
                    c.speed = 0
                    holdStill = true
                }
            }
        } else if (c.behavior === "shy") {
            if (distP < 8) {
                c.angle = Math.atan2(pos[2] - player[2], pos[0] - player[0])
                c.speed = 1.4
            }
        } else if (c.behavior === "social") {
            let chosen = null
            let bestD2 = 999999

            for (const o of creatures) {
                if (o === c) continue
                const p2 = ents.getPosition(o.id)
                if (!p2) continue
                const d2 = dist2(pos, p2)
                if (d2 < SOCIAL_FOLLOW_RANGE2 && d2 < bestD2) {
                    bestD2 = d2
                    chosen = p2
                }
            }

            if (chosen) {
                const dx = chosen[0] - pos[0]
                const dz = chosen[2] - pos[2]
                const d = Math.sqrt(dx * dx + dz * dz) || 0.00001
                const toward = Math.atan2(dz, dx)

                if (d > SOCIAL_MAX_D + SOCIAL_HYST) {
                    c.angle = toward
                } else if (d < SOCIAL_MIN_D - SOCIAL_HYST) {
                    c.angle = toward + Math.PI
                } else {
                    c.angle = toward
                    c.speed = 0
                    holdStill = true
                }
            }
        } else {
            c.timer -= dts
            if (c.timer <= 0) {
                c.timer = rand(0.45, 0.95)
                c.angle += rand(-1.05, 1.05)
            }
        }

        const sepAng = computeSeparationAngle(c.id, pos)
        if (sepAng != null) c.angle += (sepAng - c.angle) * SEPARATION_PUSH * 0.12

        resolveOverlap(c, pos, dts, topY, bottomY)

        if (c.speed <= 0) {
            rotateToAngle(c.id, c.angle)
            continue
        }

        const step = c.speed * dts * 3
        const nx = pos[0] + Math.cos(c.angle) * step
        const nz = pos[2] + Math.sin(c.angle) * step

        const gx = Math.floor(nx)
        const gz = Math.floor(nz)
        const gy = getGroundY(gx, gz, topY, bottomY)

        if (gy == null || !hasClearance(gx, gy + 1, gz)) {
            c.angle += Math.PI * 0.6
            continue
        }

        ents.setPosition(c.id, [nx, gy + 1, nz])
        rotateToAngle(c.id, c.angle)
    }

    if (toKill.size) {
        for (const [id, info] of plantAt.entries()) {
            if (toKill.has(id)) plantBiomeSapling(info.biome, info.pos)
        }
        for (const id of toKill) removeCreatureById(id)
        for (const c of creatures) {
            if (c.fight && toKill.has(c.fight.other)) c.fight = null
        }
    }
})

console.log("animals.js loaded: full AI + biome spawn + fight + saplings + hotkeys Z/X/C spawn inside player + overlap anti-stuck + social follow comfort distance + BLACK HUNTER (V only) + ground ignores leaves/logs/mushrooms")
