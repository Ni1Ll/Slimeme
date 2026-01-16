// sky.js — простейшее однотонное светло-синее небо

import { noa } from './engine'
import { Color4 } from '@babylonjs/core/Maths/math.color'

export function createSky() {
    const scene = noa.rendering.getScene()

    // самое стабильное небо (можно менять оттенок)
    scene.clearColor = new Color4(0.55, 0.80, 1.00, 1.0)
}
