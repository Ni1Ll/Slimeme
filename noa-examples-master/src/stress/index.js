import { Engine } from 'noa-engine'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { Color4 } from '@babylonjs/core'
import * as BABYLON from '@babylonjs/core/Legacy/legacy'

// === Инициализация движка ===
var opts = {
    debug: true,
    showFPS: true,
    chunkSize: 16,
    chunkAddDistance: 6,
    chunkRemoveDistance: 15,
}
var noa = new Engine(opts)
var scene = noa.rendering.getScene()
scene.clearColor = new Color4(0.05,0.05,0.1,1)


// === Материалы и блоки ===
noa.registry.registerMaterial('dirt',{color:[0.45,0.36,0.2]})
noa.registry.registerMaterial('grass',{color:[0.1,0.8,0.1]})
noa.registry.registerMaterial('wood',{color:[0.55,0.27,0.07]})
noa.registry.registerMaterial('leaves',{color:[0.0,0.6,0.0]})
noa.registry.registerMaterial('yellow',{color:[1,1,0]})

var dirtID = noa.registry.registerBlock(1,{material:'dirt'})
var grassID = noa.registry.registerBlock(2,{material:'grass'})
var woodID = noa.registry.registerBlock(3,{material:'wood'})
var leavesID = noa.registry.registerBlock(4,{material:'leaves'})
var yellowID = noa.registry.registerBlock(5,{material:'yellow'})


// === Генерация земли ===
function getVoxelID(x,y,z){
    if(y < -3) return dirtID
    let h = 2*Math.sin(x/10) + 8*Math.cos(z/20)
    if(y < h) return grassID
    return 0
}

const platformY = 5
let platformPlaced = false

let pendingMushrooms = []


// === Генерация чанков ===
noa.world.on('worldDataNeeded', (id, data, x, y, z)=>{

    // Рельеф
    for(let i=0;i<data.shape[0];i++)
        for(let j=0;j<data.shape[1];j++)
            for(let k=0;k<data.shape[2];k++)
                data.set(i,j,k, getVoxelID(x+i,y+j,z+k))

    // Платформа
    if(!platformPlaced){
        const p = noa.entities.getPositionData(noa.playerEntity).position
        const px = Math.floor(p[0])
        const pz = Math.floor(p[2])

        for(let i=-2;i<=2;i++)
            for(let k=-2;k<=2;k++){
                let bx = px+i-x
                let bz = pz+k-z
                let by = platformY-y
                if(bx>=0 && bx<data.shape[0] &&
                    by>=0 && by<data.shape[1] &&
                    bz>=0 && bz<data.shape[2])
                    data.set(bx,by,bz,yellowID)
            }

        platformPlaced = true
    }

    // Спавн грибов
    if(Math.random() < 0.1){
        for(let n=0;n<2;n++){
            const lx = Math.floor(Math.random()*data.shape[0])
            const lz = Math.floor(Math.random()*data.shape[2])
            let ly=-1

            for(let j=data.shape[1]-1;j>=0;j--)
                if(data.get(lx,j,lz)===grassID){ ly=j; break }

            if(ly>=0){
                pendingMushrooms.push([
                    x+lx+0.5,
                    y+ly,
                    z+lz+0.5
                ])
            }
        }
    }

    noa.world.setChunkData(id,data)
})


// === СОЗДАНИЕ ГРИБА (ОБЪЕДИНЁННЫЙ МЕШ) ===
noa.on('tick', dt=>{
    while(pendingMushrooms.length>0){

        const pos = pendingMushrooms.pop()

        const legW = 0.2
        const legH = 0.4

        // 1) создаём ножку
        const legMesh = CreateCylinder("leg",{height:legH, diameter:legW}, scene)
        legMesh.material = noa.rendering.makeStandardMaterial()

        // 2) создаём шляпку
        const capMesh = CreateBox("cap",{size:0.35}, scene)
        capMesh.material = noa.rendering.makeStandardMaterial()
        capMesh.material.diffuseColor = new BABYLON.Color3(0.6,0.3,0.05)

        // позиция шляпки относительно ножки
        capMesh.position.y = legH/2 + 0.1

        // 3) объединяем в один меш
        const mushroomMesh = BABYLON.Mesh.MergeMeshes([legMesh, capMesh], true, true, undefined, false, true)

        // 4) создаём сущность NOA
        const entity = noa.entities.add(null,{
            width: legW,
            height: legH + 0.2,
            collides: true
        })

        // 5) прикрепляем объединённый меш
        noa.entities.addComponent(entity, noa.entities.names.mesh,{
            mesh: mushroomMesh,
            offset:[0, (legH/2), 0]
        })

        // 6) ставим гриб в мир
        noa.entities.setPosition(entity,[
            pos[0],
            pos[1] + 0.8 + legH/2,
            pos[2]
        ])
    }
})


// === Игрок ===
var player = noa.playerEntity
var dat = noa.entities.getPositionData(player)
var w = dat.width, h = dat.height

var mesh = CreateBox("player-mesh",{}, scene)
mesh.scaling.set(w,h,w)
mesh.material = noa.rendering.makeStandardMaterial()

noa.entities.addComponent(player,noa.entities.names.mesh,{
    mesh, offset:[0,h/2,0]
})


// === Взаимодействие ===
noa.inputs.down.on('fire',()=>{
    if(noa.targetedBlock){
        let p = noa.targetedBlock.position
        noa.setBlock(0,p[0],p[1],p[2])
    }
})

noa.inputs.down.on('alt-fire',()=>{
    if(noa.targetedBlock){
        let p = noa.targetedBlock.adjacent
        noa.setBlock(grassID,p[0],p[1],p[2])
    }
})
noa.inputs.bind('alt-fire','KeyE')


// === Камера ===
noa.on('tick',()=>{
    let scroll=noa.inputs.pointerState.scrolly
    if(scroll!==0){
        noa.camera.zoomDistance += scroll>0?1:-1
        noa.camera.zoomDistance = Math.max(0,Math.min(10,noa.camera.zoomDistance))
    }
})
