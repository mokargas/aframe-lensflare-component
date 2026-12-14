import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { createLensflare } from '../src/lensflare.js'

describe('createLensflare', () => {
  const { Lensflare, LensflareElement } = createLensflare(THREE)

  it('builds a full-screen quad in the flare mesh', () => {
    const flare = new Lensflare()

    expect(flare.isLensflare).toBe(true)
    expect(flare.frustumCulled).toBe(false)
    expect(flare.renderOrder).toBe(Infinity)

    const position = flare.geometry.getAttribute('position')
    const uv = flare.geometry.getAttribute('uv')

    expect(position.count).toBe(4)
    expect(uv.count).toBe(4)
    expect(Array.from(flare.geometry.index.array)).toEqual([0, 1, 2, 0, 2, 3])
    expect(position.getX(0)).toBe(-1)
    expect(uv.getX(3)).toBe(0)
    expect(uv.getY(3)).toBe(1)
  })

  it('stores element size, distance and colour', () => {
    const texture = new THREE.Texture()
    const element = new LensflareElement(texture, 128, 0.5, new THREE.Color('#ff0000'))

    expect(element.texture).toBe(texture)
    expect(element.size).toBe(128)
    expect(element.distance).toBe(0.5)
    expect(element.color.getHexString()).toBe('ff0000')
  })

  it('adds elements to the flare and disposes their textures', () => {
    const flare = new Lensflare()
    const texture = new THREE.Texture()
    const dispose = texture.dispose.bind(texture)
    let disposed = false
    texture.dispose = () => {
      disposed = true
      dispose()
    }

    flare.addElement(new LensflareElement(texture, 64, 0, new THREE.Color('#ffffff')))
    flare.dispose()

    expect(disposed).toBe(true)
  })
})
