import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'

const registered = {}
const loadedUrls = []

class FakeTextureLoader {
  load (url, onLoad) {
    loadedUrls.push(url)
    const texture = new THREE.Texture()
    texture.image = { width: 32, height: 32 }
    onLoad(texture)
  }
}

const stubThree = { ...THREE, TextureLoader: FakeTextureLoader }

const defaults = {
  src: '#flare',
  createLight: true,
  position: { x: 0, y: 0, z: 0.06 },
  target: '',
  intensity: 5,
  relative: true,
  size: 500,
  lightColor: '#ffffff',
  flareColor: '',
  lightDistance: 4,
  lightAngle: Math.PI / 3,
  lightPenumbra: 0.077,
  lightDecay: 1,
  lightType: 'spot'
}

let sceneObject
let targetGroup
let sceneEl

beforeAll(async () => {
  vi.stubGlobal('AFRAME', {
    THREE: stubThree,
    registerComponent: (name, definition) => {
      registered[name] = definition
    }
  })

  await import('../index.js')
})

beforeEach(() => {
  loadedUrls.length = 0
  sceneObject = new THREE.Group()
  targetGroup = new THREE.Group()
  sceneEl = {
    object3D: sceneObject,
    querySelector: selector => (selector === '#target' ? { object3D: targetGroup } : null)
  }
})

function createComponent (overrides = {}) {
  const definition = registered.lensflare
  if (!definition) throw new Error('lensflare component was not registered')

  const el = {
    object3D: new THREE.Group(),
    sceneEl,
    emit: vi.fn()
  }

  const component = Object.create(definition)
  component.el = el
  component.data = { ...defaults, ...overrides }

  definition.init.call(component)
  definition.update.call(component, {})

  return { component, el, definition }
}

describe('lensflare', () => {
  it('creates a flare with a spot light by default', () => {
    const { component, el } = createComponent()

    expect(component.flare).toBeInstanceOf(THREE.Mesh)
    expect(component.flare.isLensflare).toBe(true)
    expect(component.flareElement.size).toBe(500)
    expect(component.light).toBeInstanceOf(THREE.SpotLight)
    expect(component.light.parent).toBe(el.object3D)
    expect(component.flare.parent).toBe(component.light)
    expect(component.light.position.toArray()).toEqual([0, 0, 0.06])
    expect(component.texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(el.emit).toHaveBeenCalledWith('lensflare-loaded', expect.objectContaining({ flare: component.flare }))
  })

  it('uses the target entity object and never re-parents it', () => {
    const { component } = createComponent({ target: '#target' })

    expect(component.light.target).toBe(targetGroup)
    expect(sceneObject.children).not.toContain(targetGroup)
  })

  it('creates its own target when none is supplied', () => {
    const { component, definition } = createComponent()

    expect(component.ownedTarget).toBeInstanceOf(THREE.Object3D)
    expect(sceneObject.children).toContain(component.ownedTarget)
    expect(component.light.target).toBe(component.ownedTarget)

    definition.remove.call(component)
    expect(sceneObject.children).not.toContain(component.light)
    expect(sceneObject.children).toHaveLength(0)
  })

  it('places an absolute light in the scene when relative is false', () => {
    const { component } = createComponent({ relative: false })

    expect(component.light.parent).toBe(sceneObject)
    expect(component.light.position.toArray()).toEqual([0, 0, 0.06])
  })

  it('attaches a bare flare to the entity when createLight is false', () => {
    const { component, el } = createComponent({ createLight: false })

    expect(component.light).toBeNull()
    expect(component.flare.parent).toBe(el.object3D)
    expect(component.flare.position.toArray()).toEqual([0, 0, 0.06])
  })

  it('updates size, colour and light intensity without rebuilding', () => {
    const { component, definition } = createComponent()
    const flare = component.flare

    component.data = {
      ...component.data,
      size: 120,
      lightColor: '#ff0000',
      intensity: 9,
      lightAngle: 1.1
    }
    definition.update.call(component, { ...defaults })

    expect(component.flare).toBe(flare)
    expect(component.flareElement.size).toBe(120)
    expect(component.flareElement.color.getHexString()).toBe('ff0000')
    expect(component.light.intensity).toBe(9)
    expect(component.light.angle).toBe(1.1)
  })

  it('lets flareColor override the flare tint without changing the light colour', () => {
    const { component, definition } = createComponent({ flareColor: '#00ff00' })

    component.data = { ...component.data, flareColor: '#0000ff' }
    definition.update.call(component, { ...defaults, flareColor: '#00ff00' })

    expect(component.flareElement.color.getHexString()).toBe('0000ff')
    expect(component.light.color.getHexString()).toBe('ffffff')
  })

  it('rebuilds when the texture source changes', () => {
    const { component, definition } = createComponent()
    const firstFlare = component.flare
    const firstTexture = component.texture
    const dispose = vi.spyOn(firstFlare, 'dispose')

    component.data = { ...component.data, src: '/other.png' }
    definition.update.call(component, { ...defaults })

    expect(dispose).toHaveBeenCalled()
    expect(component.flare).not.toBe(firstFlare)
    expect(component.texture).not.toBe(firstTexture)
    expect(loadedUrls).toEqual(['#flare', '/other.png'])
  })

  it('disposes everything on remove', () => {
    const { component, definition, el } = createComponent()
    const dispose = vi.spyOn(component.flare, 'dispose')
    const textureDispose = vi.spyOn(component.texture, 'dispose')

    definition.remove.call(component)

    expect(dispose).toHaveBeenCalled()
    expect(textureDispose).toHaveBeenCalled()
    expect(el.object3D.children).toHaveLength(0)
    expect(sceneObject.children).toHaveLength(0)
    expect(component.flare).toBeNull()
    expect(component.light).toBeNull()
  })

  it('reports a missing source instead of throwing', () => {
    const { el } = createComponent({ src: null })

    expect(el.emit).toHaveBeenCalledWith('lensflare-error', expect.any(Object))
  })
})
