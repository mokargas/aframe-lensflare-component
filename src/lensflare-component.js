import { createLensflare } from './lensflare.js'

if (typeof AFRAME === 'undefined') {
  throw new Error('aframe-lensflare-component must be loaded after A-Frame')
}

const THREE = AFRAME.THREE
const { Lensflare, LensflareElement } = createLensflare(THREE)

const STRUCTURAL_KEYS = ['src', 'createLight', 'relative', 'lightType', 'target']

function resolveTextureSource (src) {
  if (!src) return null
  if (typeof src === 'string') return src
  if (src.currentSrc) return src.currentSrc
  if (src.src) return src.src
  return null
}

function hasStructuralChange (next, previous) {
  if (!previous) return true
  return STRUCTURAL_KEYS.some(key => next[key] !== previous[key])
}

/**
 * Configurable lens flare, optionally with a built-in light.
 *
 * Positions are relative to the entity when `relative` is true (the default) and
 * absolute scene coordinates when it is false. The flare is drawn from the light
 * position, so `position` is an offset from the entity origin in relative mode.
 */
AFRAME.registerComponent('lensflare', {
  schema: {
    src: { type: 'asset' },
    createLight: { type: 'boolean', default: true },
    position: { type: 'vec3', default: { x: 0, y: 0, z: 0 } },
    target: { type: 'string', default: '' },
    intensity: { type: 'number', default: 5 },
    relative: { type: 'boolean', default: true },
    size: { type: 'number', default: 500 },
    lightColor: { type: 'color', default: '#ffffff' },
    flareColor: { type: 'color', default: '' },
    lightDistance: { type: 'number', default: 4.0 },
    lightAngle: { type: 'number', default: Math.PI / 3 },
    lightPenumbra: { type: 'number', default: 0.077 },
    lightDecay: { type: 'number', default: 1 },
    lightType: { type: 'string', default: 'spot', oneOf: ['directional', 'point', 'spot'] }
  },

  multiple: true,

  init: function () {
    this.flare = null
    this.flareElement = null
    this.texture = null
    this.light = null
    this.ownedTarget = null
    this.loadToken = 0
  },

  update: function (previousData) {
    const source = resolveTextureSource(this.data.src)

    if (!source) {
      this.disposeObjects()
      this.el.emit('lensflare-error', { message: 'lensflare needs a src' })
      return
    }

    if (hasStructuralChange(this.data, previousData)) {
      this.rebuild(source)
      return
    }

    this.applyData()
  },

  rebuild: function (source) {
    this.disposeObjects()

    const token = ++this.loadToken

    new THREE.TextureLoader().load(
      source,
      texture => {
        if (token !== this.loadToken) {
          texture.dispose()
          return
        }

        texture.colorSpace = THREE.SRGBColorSpace
        this.texture = texture

        this.flare = new Lensflare()
        this.flareElement = new LensflareElement(
          texture,
          this.data.size,
          0,
          new THREE.Color(this.data.flareColor || this.data.lightColor)
        )
        this.flare.addElement(this.flareElement)
        this.flare.frustumCulled = false

        this.attach()

        this.el.emit('lensflare-loaded', {
          flare: this.flare,
          light: this.light,
          texture
        })
      },
      undefined,
      () => {
        if (token !== this.loadToken) return
        this.el.emit('lensflare-error', { message: `could not load lens flare texture: ${source}` })
      }
    )
  },

  attach: function () {
    if (!this.flare) return

    const sceneObject = this.el.sceneEl.object3D
    const offset = this.data.position
    const relative = this.data.relative

    if (this.data.createLight) {
      const light = this.createLight()

      if (this.data.target) {
        const targetEl = this.el.sceneEl.querySelector(this.data.target)
        if (targetEl) {
          light.target = targetEl.object3D
        } else {
          this.el.emit('lensflare-error', { message: `target "${this.data.target}" not found` })
        }
      } else {
        this.ownedTarget = new THREE.Object3D()
        sceneObject.add(this.ownedTarget)
        light.target = this.ownedTarget
      }

      light.position.set(offset.x, offset.y, offset.z)
      light.add(this.flare)

      if (relative) {
        this.el.object3D.add(light)
      } else {
        sceneObject.add(light)
      }

      this.light = light
    } else {
      this.flare.position.set(offset.x, offset.y, offset.z)

      if (relative) {
        this.el.object3D.add(this.flare)
      } else {
        sceneObject.add(this.flare)
      }
    }

    this.applyData()
  },

  createLight: function () {
    const { intensity, lightColor, lightDistance, lightAngle, lightPenumbra, lightDecay } = this.data
    const color = new THREE.Color(lightColor)

    switch (this.data.lightType) {
      case 'point':
        return new THREE.PointLight(color, intensity, lightDistance, lightDecay)
      case 'directional':
        return new THREE.DirectionalLight(color, intensity)
      case 'spot':
      default:
        return new THREE.SpotLight(color, intensity, lightDistance, lightAngle, lightPenumbra, lightDecay)
    }
  },

  applyData: function () {
    const offset = this.data.position

    if (this.flareElement) {
      this.flareElement.size = this.data.size
      this.flareElement.color.set(this.data.flareColor || this.data.lightColor)
    }

    if (this.light) {
      this.light.intensity = this.data.intensity
      this.light.color.set(this.data.lightColor)
      this.light.position.set(offset.x, offset.y, offset.z)

      if (this.light.isSpotLight) {
        this.light.distance = this.data.lightDistance
        this.light.angle = this.data.lightAngle
        this.light.penumbra = this.data.lightPenumbra
        this.light.decay = this.data.lightDecay
      } else if (this.light.isPointLight) {
        this.light.distance = this.data.lightDistance
        this.light.decay = this.data.lightDecay
      }
    } else if (this.flare) {
      this.flare.position.set(offset.x, offset.y, offset.z)
    }
  },

  disposeObjects: function () {
    if (this.light) {
      const target = this.light.target
      this.light.removeFromParent()

      if (target === this.ownedTarget) {
        this.ownedTarget.removeFromParent()
      }
      this.light = null
    }

    if (this.ownedTarget) {
      this.ownedTarget.removeFromParent()
      this.ownedTarget = null
    }

    if (this.flare) {
      this.flare.removeFromParent()
      this.flare.dispose()
      this.flare = null
      this.flareElement = null
      this.texture = null
      return
    }

    if (this.texture) {
      this.texture.dispose()
      this.texture = null
    }
  },

  remove: function () {
    this.loadToken++
    this.disposeObjects()
  }
})

