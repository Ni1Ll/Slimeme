import { Engine } from 'noa-engine'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { Color4 } from '@babylonjs/core'
import * as BABYLON from '@babylonjs/core/Legacy/legacy'



// ========== ИНИЦИАЛИЗАЦИЯ ДВИЖКА ==========
var noa = new Engine({
    debug: true,
    showFPS: true,
    chunkSize: 16,
    chunkAddDistance: 6,
    chunkRemoveDistance: 15,
})

var scene = noa.rendering.getScene()
scene.clearColor = new Color4(0.05, 0.05, 0.1, 1)



// ========== РЕГИСТРАЦИЯ МАТЕРИАЛОВ ==========
noa.registry.registerMaterial('dirt',  { color:[0.45,0.36,0.2] })
noa.registry.registerMaterial('grass', { color:[0.1,0.8,0.1] })
noa.registry.registerMaterial('wood',  { color:[0.55,0.27,0.07] })
noa.registry.registerMaterial('leaves',{ color:[0.0,0.6,0.0] })
noa.registry.registerMaterial('yellow',{ color:[1,1,0] })

// невидимые материалы
noa.registry.registerMaterial('mushroomHitbox', { color:[1,1,1,0.01] })
noa.registry.registerMaterial('grassHitbox',    { color:[1,1,1,0.01] })



// ========== РЕГИСТРАЦИЯ БЛОКОВ ==========
var dirtID   = noa.registry.registerBlock(1,{ material:'dirt' })
var grassID  = noa.registry.registerBlock(2,{ material:'grass' })
var woodID   = noa.registry.registerBlock(3,{ material:'wood' })
var leavesID = noa.registry.registerBlock(4,{ material:'leaves' })
var yellowID = noa.registry.registerBlock(5,{ material:'yellow' })

// декоративный блок гриба (без коллизии)
var mushroomBlockID = noa.registry.registerBlock(6,{
    material: 'mushroomHitbox',
    opaque: false,
    solidity: false,
    blockCollision: false
})

// декоративный блок травы (без коллизии)
var grassStickBlockID = noa.registry.registerBlock(7,{
    material: 'grassHitbox',
    opaque: false,
    solidity: false,
    blockCollision: false
})




// ========== ГЕНЕРАЦИЯ РЕЛЬЕФА ==========
function getVoxelID(x,y,z){
    if (y < -3) return dirtID
    let h = 2 * Math.sin(x/10) + 8 * Math.cos(z/20)
    if (y < h) return grassID
    return 0
}



// ========== ПЛАТФОРМА НАД СПАВНОМ ==========
let platformPlaced = false
const platformY = 5



// ========== ОЧЕРЕДИ ДЕКОРАЦИЙ ==========
let pendingMushrooms = []
let pendingGrassSticks = []

let activeMushrooms = {}
let activeGrass = {}



// ========== ГЕНЕРАЦИЯ ЧАНКОВ ==========
noa.world.on('worldDataNeeded', (id, data, x, y, z) => {

    // рельеф
    for (let i=0;i<data.shape[0];i++)
        for (let j=0;j<data.shape[1];j++)
            for (let k=0;k<data.shape[2];k++)
                data.set(i,j,k, getVoxelID(x+i,y+j,z+k))

    const rand = ()=>Math.random()



    // ===== ДЕРЕВЬЯ =====
    for (let i=2;i<data.shape[0]-2;i++)
        for (let k=2;k<data.shape[2]-2;k++){

            if (rand() < 0.02){

                let surfaceY = -1
                for (let j=data.shape[1]-1;j>=0;j--){
                    if (data.get(i,j,k) === grassID){
                        surfaceY = j
                        break
                    }
                }
                if (surfaceY <= 0) continue

                let treeHeight = 3 + Math.floor(rand()*3)
                if (surfaceY + treeHeight + 4 >= data.shape[1]) continue

                // ствол
                for (let h=1;h<=treeHeight;h++)
                    data.set(i, surfaceY+h, k, woodID)

                // округлая крона
                let radius = 2 + Math.floor(rand()*2)
                let topY = surfaceY + treeHeight

                for (let dx=-radius;dx<=radius;dx++)
                    for (let dy=-radius;dy<=radius;dy++)
                        for (let dz=-radius;dz<=radius;dz++){
                            if (dx*dx + dy*dy + dz*dz <= radius*radius){
                                let lx=i+dx, ly=topY+dy, lz=k+dz
                                if (lx>=0 && lx<data.shape[0] &&
                                    ly>=0 && ly<data.shape[1] &&
                                    lz>=0 && lz<data.shape[2] &&
                                    data.get(lx,ly,lz)===0)
                                    data.set(lx,ly,lz, leavesID)
                            }
                        }
            }
        }



    // ===== ПЛАТФОРМА 5×5 =====
    if (!platformPlaced){

        const p = noa.entities.getPositionData(noa.playerEntity).position
        const px = Math.floor(p[0])
        const pz = Math.floor(p[2])

        for (let i=-2;i<=2;i++)
            for (let k=-2;k<=2;k++){
                let bx = px+i-x
                let bz = pz+k-z
                let by = platformY-y
                if (bx>=0 && bx<data.shape[0] &&
                    by>=0 && by<data.shape[1] &&
                    bz>=0 && bz<data.shape[2])
                    data.set(bx,by,bz,yellowID)
            }

        platformPlaced = true
    }



    // ===== СПАВН ГРИБОВ =====
    if (rand() < 0.1){
        for (let n=0;n<3;n++){
            const lx = Math.floor(rand()*data.shape[0])
            const lz = Math.floor(rand()*data.shape[2])
            let ly = -1

            for (let j=data.shape[1]-1;j>=0;j--){
                if (data.get(lx,j,lz) === grassID){
                    ly = j
                    break
                }
            }

            if (ly >= 0){
                pendingMushrooms.push([
                    x + lx + 0.5,
                    y + ly,
                    z + lz + 0.5
                ])
            }
        }
    }



    // ===== СПАВН ТРАВЫ =====
    if (rand() < 0.2){
        for (let n=0;n<5;n++){
            const lx = Math.floor(rand()*data.shape[0])
            const lz = Math.floor(rand()*data.shape[2])
            let ly = -1

            for (let j=data.shape[1]-1;j>=0;j--){
                if (data.get(lx,j,lz) === grassID){
                    ly = j
                    break
                }
            }

            if (ly >= 0){
                pendingGrassSticks.push([
                    x + lx + 0.5,
                    y + ly,
                    z + lz + 0.5
                ])
            }
        }
    }


    noa.world.setChunkData(id,data)
})




// ========== СПАВН ГРИБОВ И ТРАВЫ ==========
noa.on('tick', dt => {



    // ===== ГРИБЫ =====
    while (pendingMushrooms.length > 0){

        const pos = pendingMushrooms.pop()

        const legW = 0.2
        const legH = 0.4

        const legMesh = CreateCylinder('m_leg',{height:legH, diameter:legW}, scene)
        legMesh.material = noa.rendering.makeStandardMaterial()

        const capMesh = CreateBox('m_cap',{}, scene)
        capMesh.material = noa.rendering.makeStandardMaterial()
        capMesh.material.diffuseColor = new BABYLON.Color3(0.6,0.3,0.05)
        capMesh.scaling.set(0.6,0.15,0.6)
        capMesh.position.y = legH/2 + 0.1

        const mushroomMesh = BABYLON.Mesh.MergeMeshes(
            [legMesh, capMesh], true, true, undefined, false, true
        )

        const entity = noa.entities.add(null,{
            width: legW,
            height: legH + 0.2,
            collides: false
        })

        noa.entities.addComponent(entity, noa.entities.names.mesh, {
            mesh: mushroomMesh,
            offset:[0, legH/2, 0]
        })

        const groundY = pos[1]
        noa.entities.setPosition(entity,[
            pos[0],
            groundY + 0.8 + legH/2,
            pos[2]
        ])

        const bx = Math.floor(pos[0])
        const bz = Math.floor(pos[2])
        const by = Math.floor(groundY + 1)

        noa.setBlock(mushroomBlockID, bx, by, bz)
        activeMushrooms[`${bx},${by},${bz}`] = entity
    }



    // ===== ТРАВА =====
    while (pendingGrassSticks.length > 0){

        const pos = pendingGrassSticks.pop()

        // создаём маленькие "палочки"
        let sticks = []
        for (let i=0;i<5;i++){
            const stick = CreateBox('grass-stick', {}, scene)
            stick.material = noa.rendering.makeStandardMaterial()
            stick.material.diffuseColor = new BABYLON.Color3(0.1, 0.9, 0.1)

            stick.scaling.set(0.05, 0.3, 0.05)
            stick.position.x = (Math.random()-0.5)*0.2
            stick.position.z = (Math.random()-0.5)*0.2
            stick.position.y = 0.15

            sticks.push(stick)
        }

        // объединяем в один меш
        const grassMesh = BABYLON.Mesh.MergeMeshes(
            sticks, true, true, undefined, false, true
        )

        const entity = noa.entities.add(null,{
            width: 0.3,
            height: 0.3,
            collides: false
        })

        noa.entities.addComponent(entity, noa.entities.names.mesh, {
            mesh: grassMesh,
            offset:[0,0.15,0]
        })

        noa.entities.setPosition(entity,[
            pos[0],
            pos[1] + 1.0,
            pos[2]
        ])

        const bx = Math.floor(pos[0])
        const bz = Math.floor(pos[2])
        const by = Math.floor(pos[1] + 1)

        noa.setBlock(grassStickBlockID, bx, by, bz)
        activeGrass[`${bx},${by},${bz}`] = entity
    }

})




// ========== УДАЛЕНИЕ ГРИБОВ И ТРАВЫ ПРИ КЛИКЕ ==========
noa.inputs.down.on('fire', () => {
    if (!noa.targetedBlock) return

    const pos = noa.targetedBlock.position
    const key = `${pos[0]},${pos[1]},${pos[2]}`
    const blockID = noa.getBlock(pos[0], pos[1], pos[2])


    // гриб
    if (blockID === mushroomBlockID && activeMushrooms[key]){
        const entity = activeMushrooms[key]
        noa.entities.removeComponent(entity, noa.entities.names.mesh)
        noa.entities.deleteEntity(entity)
        delete activeMushrooms[key]
        noa.setBlock(0, pos[0], pos[1], pos[2])
        return
    }

    // трава
    if (blockID === grassStickBlockID && activeGrass[key]){
        const entity = activeGrass[key]
        noa.entities.removeComponent(entity, noa.entities.names.mesh)
        noa.entities.deleteEntity(entity)
        delete activeGrass[key]
        noa.setBlock(0, pos[0], pos[1], pos[2])
        return
    }


    // обычное разрушение блока
    const bid = noa.getBlock(pos[0], pos[1], pos[2])
    if (bid !== 0){
        noa.setBlock(0, pos[0], pos[1], pos[2])
    }
})




// ========== ИГРОК ==========
var player = noa.playerEntity
var dat = noa.entities.getPositionData(player)
var w = dat.width
var h = dat.height

var playerMesh = CreateBox('player-mesh', {}, scene)
playerMesh.scaling.set(w,h,w)
playerMesh.material = noa.rendering.makeStandardMaterial()

noa.entities.addComponent(player, noa.entities.names.mesh, {
    mesh: playerMesh,
    offset: [0, h/2, 0]
})




// ========== КАМЕРА ==========
noa.on('tick', dt => {
    let scroll = noa.inputs.pointerState.scrolly
    if (scroll !== 0){
        noa.camera.zoomDistance += scroll > 0 ? 1 : -1
        noa.camera.zoomDistance = Math.max(0, Math.min(10, noa.camera.zoomDistance))
    }
})
