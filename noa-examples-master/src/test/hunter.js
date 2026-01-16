// hunter.js — Black Hunter (V only) that hunts ALL slimes, cannot be killed

import { createAnimalMesh } from "./animalMesh"
import { blockIDs } from "./registration"
import { Color3 } from "@babylonjs/core/Maths/math.color"
import { Color4 } from "@babylonjs/core/Maths/math.color"
import { Scene } from "@babylonjs/core/scene"

const HUNTER_VISION = 170.0
const HUNTER_VISION2 = HUNTER_VISION * HUNTER_VISION

const HUNTER_SPEED = 10.5

const HUNTER_ATTACK_TRIGGER = 5.25
const HUNTER_ATTACK_TRIGGER2 = HUNTER_ATTACK_TRIGGER * HUNTER_ATTACK_TRIGGER

const ATTACK_WINDUP_TIME = 0.22
const ATTACK_WINDUP_BACK_SPEED = 4.2
const ATTACK_DASH_TIME = 0.10
const ATTACK_DASH_SPEED = 56.0

const HUNTER_KILL_DIST = 1.05
const HUNTER_KILL_DIST2 = HUNTER_KILL_DIST * HUNTER_KILL_DIST

const HOTKEY_ACTION = "spawn-black-hunter"
const HOTKEY_CODE = "KeyV"

const HUNTER_KILL_SFX_URL = "sfx/hunter_kill.ogg"
const HUNTER_MUSIC_URL = "sfx/hunter_music.ogg"

const SFX_MASTER_VOL = 0.70
const KILL_SFX_VOL = 0.85

const KILL_SFX_REF_DISTANCE = 8.0
const KILL_SFX_MAX_DISTANCE = 30.0
const KILL_SFX_ROLLOFF = 1.25

const COMP_THRESHOLD_DB = -14
const COMP_KNEE_DB = 18
const COMP_RATIO = 10
const COMP_ATTACK = 0.003
const COMP_RELEASE = 0.20

const MUSIC_VOL = 0.42
const MUSIC_REF_DISTANCE = 14.0
const MUSIC_MAX_DISTANCE = 120.0
const MUSIC_ROLLOFF = 1.0

const LOG_SFX = false

const SKY_TINT_ON_HUNTER = {
    clear: new Color4(0.25, 0.02, 0.02, 1.0),
    ambient: new Color3(0.35, 0.06, 0.06),
    fog: new Color3(0.35, 0.04, 0.04),
    fogStart: 0.0,
    fogEnd: 220.0,
}
const SKY_TINT_SPEED = 0.1

const BRIDGE_BLOCK_ID = blockIDs.stone || blockIDs.dirt || 1
const BRIDGE_COOLDOWN = 1.25
const BRIDGE_MAX_SCAN = 150
const BRIDGE_MAX_LEN = 100

const BRIDGE_HALF_WIDTH = 1
const BRIDGE_BUILD_RATE = 0.01

const BRIDGE_GOAL_REACH2 = 1.15 * 1.15

function dist2XZ(a, b) {
    const dx = a[0] - b[0]
    const dz = a[2] - b[2]
    return dx * dx + dz * dz
}

function dist3(a, b) {
    const dx = a[0] - b[0]
    const dy = a[1] - b[1]
    const dz = a[2] - b[2]
    return Math.sqrt(dx * dx + dy * dy + dz * dz)
}

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v) }

function isWater(id) { return id === blockIDs.water }
function getBlock(noa, x, y, z) { return noa.world.getBlockID(x, y, z) }

function buildTreeMushroomIds() {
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

const IGNORED_GROUND_IDS = buildTreeMushroomIds()
const PASS_THROUGH_IDS = IGNORED_GROUND_IDS

function getGroundY(noa, x, z, topY, bottomY) {
    for (let y = topY; y >= bottomY; y--) {
        const id = getBlock(noa, x, y, z)
        if (id === 0) continue
        if (isWater(id)) return null
        if (IGNORED_GROUND_IDS.has(id)) continue
        if (!!noa.world.getBlockSolidity(x, y, z)) return y
    }
    return null
}

function getSurfaceYAndId(noa, x, z, topY, bottomY) {
    for (let y = topY; y >= bottomY; y--) {
        const id = getBlock(noa, x, y, z)
        if (id === 0) continue
        if (IGNORED_GROUND_IDS.has(id)) continue
        return { y, id }
    }
    return null
}

function isBlockingForHunter(noa, x, y, z) {
    const id = getBlock(noa, x, y, z)
    if (id === 0) return false
    if (isWater(id)) return true
    if (PASS_THROUGH_IDS.has(id)) return false
    return !!noa.world.getBlockSolidity(x, y, z)
}

function hasClearanceHunter(noa, x, y, z) {
    if (isBlockingForHunter(noa, x, y, z)) return false
    if (isBlockingForHunter(noa, x, y + 1, z)) return false
    return true
}

function rotateEntityToAngle(noa, id, ang) {
    const md = noa.ents.getMeshData(id)
    if (md && md.mesh) md.mesh.rotation.y = Math.atan2(Math.cos(ang), Math.sin(ang))
}

function getAudioContext() {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    return new AC()
}

async function loadAudioBuffer(ctx, url) {
    const res = await fetch(url, { cache: "no-store" })
    if (!res.ok) throw new Error("fetch failed " + res.status + " " + res.statusText)
    const arr = await res.arrayBuffer()
    return await ctx.decodeAudioData(arr.slice(0))
}

function setListenerPos(ctx, x, y, z) {
    const L = ctx.listener
    const t = ctx.currentTime

    if (L.positionX) {
        L.positionX.setValueAtTime(x, t)
        L.positionY.setValueAtTime(y, t)
        L.positionZ.setValueAtTime(z, t)
    } else if (L.setPosition) {
        L.setPosition(x, y, z)
    }

    if (L.forwardX) {
        L.forwardX.setValueAtTime(0, t)
        L.forwardY.setValueAtTime(0, t)
        L.forwardZ.setValueAtTime(1, t)
        L.upX.setValueAtTime(0, t)
        L.upY.setValueAtTime(1, t)
        L.upZ.setValueAtTime(0, t)
    } else if (L.setOrientation) {
        L.setOrientation(0, 0, 1, 0, 1, 0)
    }
}

function unlockWebAudio(hunter) {
    if (!hunter || !hunter.audioCtx) return
    if (hunter.__audioUnlocked) return
    hunter.__audioUnlocked = true
    const ctx = hunter.audioCtx
    if (ctx.state === "suspended") ctx.resume().catch(() => {})
}

function buildMasterAudioGraph(hunter) {
    const ctx = hunter.audioCtx
    if (!ctx) return

    const master = ctx.createGain()
    master.gain.value = SFX_MASTER_VOL

    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = COMP_THRESHOLD_DB
    comp.knee.value = COMP_KNEE_DB
    comp.ratio.value = COMP_RATIO
    comp.attack.value = COMP_ATTACK
    comp.release.value = COMP_RELEASE

    master.connect(comp)
    comp.connect(ctx.destination)

    hunter._sfxMaster = master
    hunter._sfxComp = comp
}

function computeAttenuation(dist, ref, maxD, rolloff) {
    if (dist >= maxD) return 0
    if (dist <= ref) return 1
    const denom = ref + rolloff * (dist - ref)
    if (denom <= 0.0001) return 1
    return clamp(ref / denom, 0, 1)
}

function playKillSound2D(hunter, worldPos) {
    if (!hunter || !hunter.audioCtx || !hunter.killBuf || !hunter._sfxMaster) return
    if (!hunter._listenerPos || !worldPos) return

    const d = dist3(worldPos, hunter._listenerPos)
    if (d >= KILL_SFX_MAX_DISTANCE) return

    const att = computeAttenuation(d, KILL_SFX_REF_DISTANCE, KILL_SFX_MAX_DISTANCE, KILL_SFX_ROLLOFF)
    if (att <= 0) return

    const ctx = hunter.audioCtx
    unlockWebAudio(hunter)

    try {
        const src = ctx.createBufferSource()
        src.buffer = hunter.killBuf

        const gain = ctx.createGain()
        gain.gain.value = KILL_SFX_VOL * att

        src.connect(gain)
        gain.connect(hunter._sfxMaster)

        src.start(0)

        src.onended = () => {
            try { src.disconnect() } catch (_) {}
            try { gain.disconnect() } catch (_) {}
        }
    } catch (_) {}
}

function ensureMusicStarted(hunter) {
    if (!hunter || !hunter.audioCtx || !hunter.musicBuf || !hunter._sfxMaster) return
    if (!hunter.id) return
    if (hunter._musicPlaying) return

    unlockWebAudio(hunter)

    try {
        const ctx = hunter.audioCtx

        const src = ctx.createBufferSource()
        src.buffer = hunter.musicBuf
        src.loop = true

        const baseGain = ctx.createGain()
        baseGain.gain.value = MUSIC_VOL

        const distGain = ctx.createGain()
        distGain.gain.value = 0

        src.connect(baseGain)
        baseGain.connect(distGain)
        distGain.connect(hunter._sfxMaster)

        src.start(0)

        hunter._musicSrc = src
        hunter._musicBaseGain = baseGain
        hunter._musicDistGain = distGain
        hunter._musicPlaying = true
    } catch (_) {}
}

function updateMusicDistance(hunter, hunterPos, listenerPos) {
    if (!hunter || !hunter.audioCtx) return
    if (!hunter._musicPlaying || !hunter._musicDistGain) return

    const ctx = hunter.audioCtx
    const d = dist3(hunterPos, listenerPos)
    const att = computeAttenuation(d, MUSIC_REF_DISTANCE, MUSIC_MAX_DISTANCE, MUSIC_ROLLOFF)

    const t = ctx.currentTime
    if (hunter._musicDistGain.gain.setTargetAtTime) {
        hunter._musicDistGain.gain.setTargetAtTime(att, t, 0.035)
    } else {
        hunter._musicDistGain.gain.setValueAtTime(att, t)
    }
}

function lerp(a, b, t) { return a + (b - a) * t }
function lerpColor3(out, a, b, t) {
    out.r = lerp(a.r, b.r, t)
    out.g = lerp(a.g, b.g, t)
    out.b = lerp(a.b, b.b, t)
    return out
}
function lerpColor4(out, a, b, t) {
    out.r = lerp(a.r, b.r, t)
    out.g = lerp(a.g, b.g, t)
    out.b = lerp(a.b, b.b, t)
    out.a = lerp(a.a, b.a, t)
    return out
}

function captureSkyOriginals(hunter) {
    if (hunter._skyCaptured) return
    const scene = hunter.scene
    hunter._skyCaptured = true

    hunter._skyOrig = {
        clear: scene.clearColor ? new Color4(scene.clearColor.r, scene.clearColor.g, scene.clearColor.b, scene.clearColor.a) : new Color4(0, 0, 0, 1),
        ambient: scene.ambientColor ? new Color3(scene.ambientColor.r, scene.ambientColor.g, scene.ambientColor.b) : new Color3(0, 0, 0),
        fogEnabled: !!scene.fogEnabled,
        fogMode: (scene.fogMode != null) ? scene.fogMode : Scene.FOGMODE_NONE,
        fogStart: (scene.fogStart != null) ? scene.fogStart : 0,
        fogEnd: (scene.fogEnd != null) ? scene.fogEnd : 0,
        fogColor: scene.fogColor ? new Color3(scene.fogColor.r, scene.fogColor.g, scene.fogColor.b) : new Color3(0, 0, 0),
        skyMats: [],
    }

    const meshes = scene.meshes || []
    for (const m of meshes) {
        const n = (m && m.name) ? String(m.name).toLowerCase() : ""
        if (!n) continue
        if (n.includes("sky") || n.includes("skybox") || n.includes("skydome")) {
            const mat = m.material
            if (mat) {
                const rec = { mesh: m, mat }
                if (mat.diffuseColor) rec.diffuse = new Color3(mat.diffuseColor.r, mat.diffuseColor.g, mat.diffuseColor.b)
                if (mat.emissiveColor) rec.emissive = new Color3(mat.emissiveColor.r, mat.emissiveColor.g, mat.emissiveColor.b)
                hunter._skyOrig.skyMats.push(rec)
            }
        }
    }
}

function forceFogOnMaterial(mat) {
    if (!mat) return
    if (mat.subMaterials && Array.isArray(mat.subMaterials)) {
        for (const sm of mat.subMaterials) forceFogOnMaterial(sm)
    }
    if ("fogEnabled" in mat) mat.fogEnabled = true
}

function forceFogOnAll(hunter) {
    const scene = hunter.scene
    if (!scene) return
    scene.fogEnabled = true

    const mats = scene.materials || []
    for (const mat of mats) forceFogOnMaterial(mat)

    const meshes = scene.meshes || []
    for (const m of meshes) {
        if (!m) continue
        if (m.material) forceFogOnMaterial(m.material)
    }
}

function installFogHooks(hunter) {
    if (hunter._fogHooksInstalled) return
    hunter._fogHooksInstalled = true

    const scene = hunter.scene
    if (!scene) return

    if (scene.onNewMaterialAddedObservable) {
        hunter._fogMatObs = scene.onNewMaterialAddedObservable.add((mat) => {
            if (!hunter._redSkyOn) return
            forceFogOnMaterial(mat)
        })
    }

    if (scene.onNewMeshAddedObservable) {
        hunter._fogMeshObs = scene.onNewMeshAddedObservable.add((m) => {
            if (!hunter._redSkyOn) return
            if (m && m.material) forceFogOnMaterial(m.material)
        })
    }
}

function enableRedSky(hunter) {
    captureSkyOriginals(hunter)
    hunter._redSkyOn = true
    hunter._redSkyT = 0

    installFogHooks(hunter)

    const scene = hunter.scene
    if (!scene) return

    if (!scene.fogColor) scene.fogColor = new Color3(0, 0, 0)
    scene.fogEnabled = true
    scene.fogMode = Scene.FOGMODE_LINEAR
    scene.fogStart = SKY_TINT_ON_HUNTER.fogStart
    scene.fogEnd = SKY_TINT_ON_HUNTER.fogEnd

    forceFogOnAll(hunter)
}

function tickRedSky(hunter, dts) {
    if (!hunter._redSkyOn) return
    const scene = hunter.scene
    if (!scene) return

    hunter._redSkyT = Math.min(1, hunter._redSkyT + dts * SKY_TINT_SPEED)
    const t = hunter._redSkyT

    const tgtClear = SKY_TINT_ON_HUNTER.clear
    const tgtAmb = SKY_TINT_ON_HUNTER.ambient
    const tgtFog = SKY_TINT_ON_HUNTER.fog
    const tgtFogStart = SKY_TINT_ON_HUNTER.fogStart
    const tgtFogEnd = SKY_TINT_ON_HUNTER.fogEnd

    const o = hunter._skyOrig
    if (!o) return

    if (!scene.clearColor) scene.clearColor = new Color4(0, 0, 0, 1)
    if (!scene.ambientColor) scene.ambientColor = new Color3(0, 0, 0)
    if (!scene.fogColor) scene.fogColor = new Color3(0, 0, 0)

    lerpColor4(scene.clearColor, o.clear, tgtClear, t)
    lerpColor3(scene.ambientColor, o.ambient, tgtAmb, t)

    scene.fogEnabled = true
    scene.fogMode = Scene.FOGMODE_LINEAR
    lerpColor3(scene.fogColor, o.fogColor, tgtFog, t)

    const os = (o.fogStart != null) ? o.fogStart : 0
    const oe = (o.fogEnd != null) ? o.fogEnd : 0
    scene.fogStart = lerp(os, tgtFogStart, t)
    scene.fogEnd = lerp(oe, tgtFogEnd, t)

    hunter._fogFullScanT = (hunter._fogFullScanT || 0) - t
    if (hunter._fogFullScanT <= 0) {
        hunter._fogFullScanT = 0.25
        forceFogOnAll(hunter)
    }
}

function ensureHotkey(hunter) {
    if (window.__noaHunterHotkeyInstalled1) return
    window.__noaHunterHotkeyInstalled1 = true

    const noa = hunter.noa
    noa.inputs.bind(HOTKEY_ACTION, HOTKEY_CODE)

    noa.inputs.down.on(HOTKEY_ACTION, () => {
        hunter.pendingForcedSpawn = true
        unlockWebAudio(hunter)
    })
}

function spawnHunterInsidePlayer(hunter, topY, bottomY) {
    if (hunter.id) return false

    const noa = hunter.noa
    const ents = noa.entities

    const player = ents.getPosition(noa.playerEntity)
    if (!player) return false

    const x = player[0]
    const z = player[2]

    const gx = Math.floor(x)
    const gz = Math.floor(z)

    const gy = getGroundY(noa, gx, gz, topY, bottomY)
    if (gy == null) return false
    if (!hasClearanceHunter(noa, gx, gy + 1, gz)) return false

    const size = 1.25
    const bodyColor = [0.02, 0.02, 0.02]
    const eyeColor = [1.0, 0.0, 0.0]

    const mesh = createAnimalMesh(hunter.scene, { size, bodyColor, eyeColor, hatType: "none" })

    const id = ents.add(
        [x, gy + 1, z],
        0, 0,
        mesh,
        [0, size / 2, 0],
        false,
        false
    )

    hunter.id = id
    hunter.mesh = mesh
    hunter.angle = 0

    hunter.targetId = 0
    hunter.targetLockT = 0

    hunter.attackPhase = 0
    hunter.attackT = 0
    hunter.attackVictimId = 0

    hunter._musicPlaying = false

    hunter.bridge = null
    hunter.bridgeCooldown = 0
    hunter.bridgeGoal = null

    enableRedSky(hunter)

    return true
}

function pickTarget(hunter, creatures) {
    const noa = hunter.noa
    const ents = noa.entities

    const hpos = ents.getPosition(hunter.id)
    if (!hpos) return 0

    let bestId = 0
    let bestD2 = 999999999

    for (const c of creatures) {
        if (!c || !c.id) continue
        const p2 = ents.getPosition(c.id)
        if (!p2) continue

        const d2 = dist2XZ(hpos, p2)
        if (d2 > HUNTER_VISION2) continue
        if (d2 < bestD2) {
            bestD2 = d2
            bestId = c.id
        }
    }

    return bestId
}

function moveToward(hunter, dts, topY, bottomY, targetPos, speed) {
    const noa = hunter.noa
    const ents = noa.entities

    const hpos = ents.getPosition(hunter.id)
    if (!hpos) return false

    const dx = targetPos[0] - hpos[0]
    const dz = targetPos[2] - hpos[2]
    const d2 = dx * dx + dz * dz

    if (d2 > 0.000001) {
        hunter.angle = Math.atan2(dz, dx)
        rotateEntityToAngle(noa, hunter.id, hunter.angle)
    }

    const dist = Math.sqrt(d2) || 0.00001
    const step = speed * dts

    const nx = hpos[0] + (dx / dist) * step
    const nz = hpos[2] + (dz / dist) * step

    const gx = Math.floor(nx)
    const gz = Math.floor(nz)
    const gy = getGroundY(noa, gx, gz, topY, bottomY)

    if (gy != null && hasClearanceHunter(noa, gx, gy + 1, gz)) {
        ents.setPosition(hunter.id, [nx, gy + 1, nz])
        return true
    }

    hunter.angle += Math.PI * 0.55
    rotateEntityToAngle(noa, hunter.id, hunter.angle)
    return false
}

function moveAwayFrom(hunter, dts, topY, bottomY, fromPos, speed) {
    const noa = hunter.noa
    const ents = noa.entities

    const hpos = ents.getPosition(hunter.id)
    if (!hpos) return false

    let dx = hpos[0] - fromPos[0]
    let dz = hpos[2] - fromPos[2]
    let d2 = dx * dx + dz * dz

    if (d2 < 0.000001) {
        dx = 1
        dz = 0
        d2 = 1
    }

    const dist = Math.sqrt(d2) || 0.00001
    const nxv = dx / dist
    const nzv = dz / dist

    hunter.angle = Math.atan2(fromPos[2] - hpos[2], fromPos[0] - hpos[0])
    rotateEntityToAngle(noa, hunter.id, hunter.angle)

    const step = speed * dts
    const nx = hpos[0] + nxv * step
    const nz = hpos[2] + nzv * step

    const gx = Math.floor(nx)
    const gz = Math.floor(nz)
    const gy = getGroundY(noa, gx, gz, topY, bottomY)

    if (gy != null && hasClearanceHunter(noa, gx, gy + 1, gz)) {
        ents.setPosition(hunter.id, [nx, gy + 1, nz])
        return true
    }

    return false
}

function findCreatureById(creatures, id) {
    for (const c of creatures) if (c && c.id === id) return c
    return null
}

function startAttack(hunter, victimId) {
    hunter.attackPhase = 1
    hunter.attackT = 0
    hunter.attackVictimId = victimId
}

function cancelAttack(hunter) {
    hunter.attackPhase = 0
    hunter.attackT = 0
    hunter.attackVictimId = 0
}

function doKill(hunter, victim, victimPos, removeCreatureById, plantBiomeSapling) {
    playKillSound2D(hunter, victimPos)
    try { plantBiomeSapling(victim.biome, victimPos.slice(0)) } catch (_) {}
    try { removeCreatureById(victim.id) } catch (_) {}
}

function makeBridgePlan(noa, fromPos, toPos, topY, bottomY) {
    const fx = Math.floor(fromPos[0])
    const fz = Math.floor(fromPos[2])

    const dx = toPos[0] - fromPos[0]
    const dz = toPos[2] - fromPos[2]
    const len = Math.sqrt(dx * dx + dz * dz) || 0.00001
    const dirX = dx / len
    const dirZ = dz / len

    const stepX = (Math.abs(dirX) >= Math.abs(dirZ)) ? Math.sign(dirX || 1) : 0
    const stepZ = (Math.abs(dirZ) > Math.abs(dirX)) ? Math.sign(dirZ || 1) : 0

    let perpX = 0, perpZ = 0
    if (stepX !== 0) { perpX = 0; perpZ = 1 }
    else { perpX = 1; perpZ = 0 }

    let sawWater = false
    let waterRun = 0
    const plan = []

    const addRow = (sx, y, sz) => {
        for (let w = 0; w <= BRIDGE_HALF_WIDTH; w++) {
            if (w === 0) {
                plan.push([sx, y, sz])
            } else {
                plan.push([sx + perpX * w, y, sz + perpZ * w])
                plan.push([sx - perpX * w, y, sz - perpZ * w])
            }
        }
    }

    for (let i = 1; i <= BRIDGE_MAX_SCAN; i++) {
        const sx = Math.floor(fromPos[0] + dirX * i)
        const sz = Math.floor(fromPos[2] + dirZ * i)

        if (sx === fx && sz === fz) continue

        const surf = getSurfaceYAndId(noa, sx, sz, topY, bottomY)
        if (!surf) return null

        const id = surf.id
        const y = surf.y

        if (isWater(id)) {
            sawWater = true
            waterRun++
            if (waterRun > BRIDGE_MAX_LEN) return null
            addRow(sx, y, sz)
            continue
        }

        if (!sawWater) {
            if (!hasClearanceHunter(noa, sx, y + 1, sz)) return null
            continue
        }

        if (!hasClearanceHunter(noa, sx, y + 1, sz)) return null
        if (plan.length <= 0) return null

        const goalPos = [sx + 0.5, y + 1, sz + 0.5]
        return { plan, goalPos }
    }

    return null
}

function tickBridgeBuild(hunter, dts, topY, bottomY) {
    if (!hunter.bridge) return false
    const noa = hunter.noa
    const ents = noa.entities

    hunter.bridge.t -= dts
    if (hunter.bridge.t > 0) return true
    hunter.bridge.t = BRIDGE_BUILD_RATE

    const idx = hunter.bridge.i
    if (idx >= hunter.bridge.plan.length) {
        hunter.bridge = null
        hunter.bridgeCooldown = BRIDGE_COOLDOWN
        return false
    }

    const p = hunter.bridge.plan[idx]
    hunter.bridge.i++

    const x = p[0]
    const y = p[1]
    const z = p[2]

    if (getBlock(noa, x, y, z) !== blockIDs.water) return true
    if (getBlock(noa, x, y + 1, z) !== 0) return true

    try { noa.world.setBlockID(BRIDGE_BLOCK_ID, x, y, z) } catch (_) {}

    const hpos = ents.getPosition(hunter.id)
    if (hpos) {
        const ax = x + 0.5
        const az = z + 0.5
        const dx = ax - hpos[0]
        const dz = az - hpos[2]
        if (dx * dx + dz * dz > 0.000001) {
            hunter.angle = Math.atan2(dz, dx)
            rotateEntityToAngle(noa, hunter.id, hunter.angle)
        }
    }

    return true
}

export function initHunter(noa, scene) {
    const hunter = {
        noa,
        scene,
        id: 0,
        mesh: null,
        angle: 0,

        pendingForcedSpawn: false,

        targetId: 0,
        targetLockT: 0,

        attackPhase: 0,
        attackT: 0,
        attackVictimId: 0,

        audioCtx: null,
        killBuf: null,
        musicBuf: null,
        __audioUnlocked: false,

        _sfxMaster: null,
        _sfxComp: null,

        _musicPlaying: false,
        _musicSrc: null,
        _musicBaseGain: null,
        _musicDistGain: null,

        _listenerPos: null,

        _skyCaptured: false,
        _skyOrig: null,
        _redSkyOn: false,
        _redSkyT: 0,

        _fogHooksInstalled: false,
        _fogMatObs: null,
        _fogMeshObs: null,
        _fogFullScanT: 0,

        bridge: null,
        bridgeCooldown: 0,
        bridgeGoal: null,
    }

    hunter.audioCtx = getAudioContext()
    if (hunter.audioCtx) {
        buildMasterAudioGraph(hunter)

        loadAudioBuffer(hunter.audioCtx, HUNTER_KILL_SFX_URL).then((buf) => {
            hunter.killBuf = buf
        }).catch(() => {})

        loadAudioBuffer(hunter.audioCtx, HUNTER_MUSIC_URL).then((buf) => {
            hunter.musicBuf = buf
        }).catch(() => {})
    } else {
        if (LOG_SFX) console.warn("[hunter:sfx] WebAudio not supported")
    }

    ensureHotkey(hunter)

    if (LOG_SFX) console.log("[hunter] init done")
    return hunter
}

export function tickHunter(hunter, dts, creatures, removeCreatureById, plantBiomeSapling) {
    if (!hunter) return
    const noa = hunter.noa
    const ents = noa.entities

    const player = ents.getPosition(noa.playerEntity)
    if (!player) return

    hunter._listenerPos = [player[0], player[1], player[2]]
    if (hunter.audioCtx) setListenerPos(hunter.audioCtx, player[0], player[1], player[2])

    const topY = Math.floor(player[1] + 50)
    const bottomY = Math.floor(player[1] - 80)

    if (!hunter.id) {
        if (hunter.pendingForcedSpawn) {
            hunter.pendingForcedSpawn = false
            spawnHunterInsidePlayer(hunter, topY, bottomY)
        }
        return
    }

    tickRedSky(hunter, dts)

    const hpos = ents.getPosition(hunter.id)
    if (!hpos) return

    ensureMusicStarted(hunter)
    updateMusicDistance(hunter, hpos, player)

    if (hunter.bridgeCooldown > 0) hunter.bridgeCooldown -= dts

    if (hunter.bridge) {
        if (tickBridgeBuild(hunter, dts, topY, bottomY)) return
    }

    if (hunter.bridgeGoal) {
        const hposNow0 = ents.getPosition(hunter.id)
        if (!hposNow0) return
        const d2g = dist2XZ(hposNow0, hunter.bridgeGoal)
        if (d2g <= BRIDGE_GOAL_REACH2) {
            hunter.bridgeGoal = null
        } else {
            moveToward(hunter, dts, topY, bottomY, hunter.bridgeGoal, HUNTER_SPEED)
            return
        }
    }

    if (hunter.attackPhase !== 0) {
        const victim = findCreatureById(creatures, hunter.attackVictimId)
        if (!victim) {
            cancelAttack(hunter)
            hunter.targetId = 0
            return
        }

        const vpos = ents.getPosition(victim.id)
        if (!vpos) {
            cancelAttack(hunter)
            hunter.targetId = 0
            return
        }

        hunter.attackT += dts

        if (hunter.attackPhase === 1) {
            moveAwayFrom(hunter, dts, topY, bottomY, vpos, ATTACK_WINDUP_BACK_SPEED)
            if (hunter.attackT >= ATTACK_WINDUP_TIME) {
                hunter.attackPhase = 2
                hunter.attackT = 0
            }
            return
        }

        if (hunter.attackPhase === 2) {
            moveToward(hunter, dts, topY, bottomY, vpos, ATTACK_DASH_SPEED)

            const hpos2 = ents.getPosition(hunter.id)
            if (hpos2) {
                const d2 = dist2XZ(hpos2, vpos)
                if (d2 <= HUNTER_KILL_DIST2 || hunter.attackT >= ATTACK_DASH_TIME) {
                    doKill(hunter, victim, vpos, removeCreatureById, plantBiomeSapling)
                    cancelAttack(hunter)
                    hunter.targetId = 0
                }
            } else {
                cancelAttack(hunter)
                hunter.targetId = 0
            }
            return
        }

        cancelAttack(hunter)
    }

    hunter.targetLockT -= dts

    const hposNow = ents.getPosition(hunter.id)
    if (!hposNow) return

    if (hunter.targetId) {
        const cur = findCreatureById(creatures, hunter.targetId)
        if (!cur) {
            hunter.targetId = 0
            hunter.targetLockT = 0
        } else {
            const p2 = ents.getPosition(cur.id)
            if (!p2 || dist2XZ(hposNow, p2) > HUNTER_VISION2) {
                hunter.targetId = 0
                hunter.targetLockT = 0
            }
        }
    }

    if (!hunter.targetId || hunter.targetLockT <= 0) {
        hunter.targetId = pickTarget(hunter, creatures)
        hunter.targetLockT = 0.35
    }

    if (!hunter.targetId) {
        hunter.angle += dts * 0.9
        rotateEntityToAngle(noa, hunter.id, hunter.angle)
        return
    }

    const target = findCreatureById(creatures, hunter.targetId)
    if (!target) {
        hunter.targetId = 0
        return
    }

    const tpos = ents.getPosition(target.id)
    if (!tpos) {
        hunter.targetId = 0
        return
    }

    const d2 = dist2XZ(hposNow, tpos)
    if (d2 <= HUNTER_ATTACK_TRIGGER2) {
        startAttack(hunter, target.id)
        return
    }

    const ok = moveToward(hunter, dts, topY, bottomY, tpos, HUNTER_SPEED)
    if (!ok && !hunter.bridge && !hunter.bridgeGoal && hunter.bridgeCooldown <= 0) {
        const info = makeBridgePlan(noa, hposNow, tpos, topY, bottomY)
        if (info && info.plan && info.plan.length > 0 && info.goalPos) {
            hunter.bridgeGoal = info.goalPos.slice(0)
            hunter.bridge = { plan: info.plan, i: 0, t: 0 }
            hunter.targetId = 0
            hunter.targetLockT = 0
            cancelAttack(hunter)
            return
        }
    }
}

export function forceSpawnHunter(hunter) {
    if (!hunter || hunter.id) return false
    hunter.pendingForcedSpawn = true
    return true
}
