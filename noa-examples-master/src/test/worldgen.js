// ======================================================================
//   SEEDED RANDOM FOR WORLD GENERATION
// ======================================================================

// надежный PRNG
function mulberry32(a) {
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// сид получаем из index.js
const SEED_VALUE = (window.WORLD_SEED | 0) >>> 0;

// PRNG
const rand = mulberry32(SEED_VALUE);


// ======================================================================
//   СИДИРУЕМЫЕ ФАЗЫ РЕЛЬЕФА
// ======================================================================

const PHASE1 = rand() * Math.PI * 2;
const PHASE2 = rand() * Math.PI * 2;
const PHASE3 = rand() * Math.PI * 2;
const PHASE4 = rand() * Math.PI * 2;
const PHASE5 = rand() * Math.PI * 2;
const PHASE6 = rand() * Math.PI * 2;


// ======================================================================
//   IMPORTS
// ======================================================================

import { noa } from './engine'
import { blockIDs } from './registration'
import { encode, decode } from 'voxel-crunch'


// ======================================================================
//   CHUNK STORAGE
// ======================================================================

const storage = {};
const chunkIsStored = id => !!storage[id];
const storeChunk = (id, arr) => { storage[id] = encode(arr.data) };
const retrieveChunk = (id, arr) => { decode(storage[id], arr.data) };

noa.world.on("chunkBeingRemoved", (id, array) => {
    storeChunk(id, array);
});


// ======================================================================
//   GENERATION QUEUE
// ======================================================================

let requestQueue = [];

noa.world.on("worldDataNeeded", (id, array, x, y, z) => {
    requestQueue.push({ id, array, x, y, z });
});

setInterval(() => {
    for (let i = 0; i < 12; i++) {
        if (requestQueue.length === 0) return;

        const req = requestQueue.shift();

        if (chunkIsStored(req.id)) {
            retrieveChunk(req.id, req.array);
        } else {
            generateChunk(req.array, req.x, req.y, req.z);
        }

        noa.world.setChunkData(req.id, req.array);
    }
}, 5);


// ======================================================================
//   SETTINGS
// ======================================================================

const BIOME_SCALE = 180;
const BIOME_TRANSITION = 0.12;
const WATER_LEVEL = 4;


// ======================================================================
//   MAIN CHUNK GENERATOR
// ======================================================================

function generateChunk(array, cx, cy, cz) {
    const size = array.shape[0];

    for (let i = 0; i < size; i++) {
        const x = cx + i;

        for (let k = 0; k < size; k++) {
            const z = cz + k;

            const h = Math.floor(getPlainsHeight(x, z));
            const biomeValue = getBiomeValue(x, z);

            for (let j = 0; j < size; j++) {
                const y = cy + j;

                const block = decideBlock(x, y, z, h, biomeValue);
                if (block) array.set(i, j, k, block);
            }
        }
    }
}


// ======================================================================
//   BLOCK SELECTION
// ======================================================================

function decideBlock(x, y, z, h, biomeValue) {

    if (y < h - 4) return blockIDs.stone;
    if (y < h) return blockIDs.dirt;

    if (y === h) {
        if (h >= WATER_LEVEL) {
            return pickGrassByBiome(x, z, biomeValue);
        }
        return blockIDs.dirt;
    }

    // 2D трава
    if (y === h + 1 && y > WATER_LEVEL) {

        const dens =
            (y < h + 1.5) ? 0.08 :
                (y < h + 2.5) ? 0.15 :
                    0.25;

        if (rand() < dens) {
            return pickGrassDecoByBiome(x, z, biomeValue);
        }
    }

    if (y > h && y <= WATER_LEVEL) return blockIDs.water;

    return 0;
}


// ======================================================================
//   RELIEF — ТВОЙ, НО СИДИРУЕМЫЙ
// ======================================================================

function getPlainsHeight(x, z) {

    const nx1 = x / 60;
    const nz1 = z / 60;
    const nx2 = x / 32;
    const nz2 = z / 32;
    const nx3 = x / 18;
    const nz3 = z / 18;

    let h =
        Math.sin(nx1 + PHASE1) * 2.6 +
        Math.cos(nz1 + PHASE2) * 2.4 +
        Math.sin(nx2 + nz2 + PHASE3) * 1.9 +
        Math.cos(nx2 - nz2 + PHASE4) * 1.6 +
        Math.sin(nx3 + PHASE5) * 0.9 +
        Math.cos(nz3 + PHASE6) * 0.8;

    if (h > 7) h = 7 + (h - 7) * 0.3;
    if (h < -7) h = -7 + (h + 7) * 0.3;

    return 4 + h;
}


// ======================================================================
//   BIOMES (СИДИРУЕМЫЕ)
// ======================================================================

function getBiomeValue(x, z) {
    const nx = (x + SEED_VALUE) / BIOME_SCALE;
    const nz = (z + SEED_VALUE * 2) / BIOME_SCALE;

    return (
        Math.sin(nx) +
        Math.cos(nz * 1.3) +
        0.5 * Math.sin((nx + nz) * 0.7)
    ) * 0.4;
}

function biomeJitter(x, z) {
    return (hash2D(x, z) - 0.5) * 0.08;
}


// ======================================================================
//   BIOME BLOCK PICKING
// ======================================================================

function pickGrassByBiome(x, z, v) {
    v += biomeJitter(x, z);

    const blueBeg   = -0.2 - BIOME_TRANSITION * 0.5;
    const blueEnd   = -0.2 + BIOME_TRANSITION * 0.5;
    const yellowBeg =  0.2 - BIOME_TRANSITION * 0.5;

    if (v < blueBeg) return blockIDs.grassBlue;

    if (v < blueEnd) {
        const t = (v - blueBeg) / BIOME_TRANSITION;
        if (t < 1/6) return blockIDs.grassGreenBlue5;
        if (t < 2/6) return blockIDs.grassGreenBlue4;
        if (t < 3/6) return blockIDs.grassGreenBlue3;
        if (t < 4/6) return blockIDs.grassGreenBlue2;
        return blockIDs.grassGreenBlue1;
    }

    if (v < yellowBeg) return blockIDs.grassGreen;

    const ty = (v - yellowBeg) / BIOME_TRANSITION;
    if (ty < 1/6) return blockIDs.grassGreenYellow1;
    if (ty < 2/6) return blockIDs.grassGreenYellow2;
    if (ty < 3/6) return blockIDs.grassGreenYellow3;
    if (ty < 4/6) return blockIDs.grassGreenYellow4;
    if (ty < 5/6) return blockIDs.grassGreenYellow5;

    return blockIDs.grassYellow;
}

function pickGrassDecoByBiome(x, z, v) {
    v += biomeJitter(x, z);

    const blueBeg   = -0.2 - BIOME_TRANSITION * 0.5;
    const blueEnd   = -0.2 + BIOME_TRANSITION * 0.5;
    const yellowBeg =  0.2 - BIOME_TRANSITION * 0.5;

    if (v < blueBeg) return blockIDs.grassDecoBlue;

    if (v < blueEnd) {
        const t = (v - blueBeg) / BIOME_TRANSITION;
        if (t < 1/6) return blockIDs.grassDecoGreenBlue5;
        if (t < 2/6) return blockIDs.grassDecoGreenBlue4;
        if (t < 3/6) return blockIDs.grassDecoGreenBlue3;
        if (t < 4/6) return blockIDs.grassDecoGreenBlue2;
        return blockIDs.grassDecoGreenBlue1;
    }

    if (v < yellowBeg) return blockIDs.grassDecoGreen;

    const ty = (v - yellowBeg) / BIOME_TRANSITION;
    if (ty < 1/6) return blockIDs.grassDecoGreenYellow1;
    if (ty < 2/6) return blockIDs.grassDecoGreenYellow2;
    if (ty < 3/6) return blockIDs.grassDecoGreenYellow3;
    if (ty < 4/6) return blockIDs.grassDecoGreenYellow4;
    if (ty < 5/6) return blockIDs.grassDecoGreenYellow5;

    return blockIDs.grassDecoYellow;
}


// ======================================================================
//   HASH — полностью сидируемый
// ======================================================================

function hash2D(x, z) {
    x = (x + SEED_VALUE * 13) | 0;
    z = (z + SEED_VALUE * 17) | 0;

    let n = x * 374761393 + z * 668265263;
    n = (n ^ (n >>> 13)) * 1274126177;
    n = n ^ (n >>> 16);

    return (n >>> 0) / 4294967295;
}


// ======================================================================
//   BIOME TYPE DETECTION  ← ДОБАВЛЕННЫЙ КОД
// ======================================================================

function getBiomeType(x, z) {

    let v = getBiomeValue(x, z) + biomeJitter(x, z);

    const blueBeg   = -0.2 - BIOME_TRANSITION * 0.5;
    const blueEnd   = -0.2 + BIOME_TRANSITION * 0.5;
    const yellowBeg =  0.2 - BIOME_TRANSITION * 0.5;

    if (v < blueBeg) return "blue";
    if (v < blueEnd) return "green-blue";  // переход
    if (v < yellowBeg) return "green";
    if (v < yellowBeg + BIOME_TRANSITION) return "green-yellow"; // переход

    return "yellow";
}


// ======================================================================

console.log("WORLDGEN LOADED WITH SEED =", SEED_VALUE);
