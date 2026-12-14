# aframe-lensflare-component

Lens flares for [A-Frame](https://aframe.io), with an optional built-in light.
The flare is a screen-space effect with occlusion: it fades when geometry covers
the light source.

- A-Frame 1.7+ (tested on 1.8)
- WebGL renderer (the flare reads the framebuffer, so WebGPU is not supported)
- Works in flat mode and in immersive WebXR

**Live demo:** https://mokargas.github.io/aframe-lensflare-component/

[Basic example](https://mokargas.github.io/aframe-lensflare-component/examples/basic/)

## Install

### Script tag

```html
<script src="https://aframe.io/releases/1.8.0/aframe.min.js"></script>
<script src="https://unpkg.com/aframe-lensflare-component/dist/aframe-lensflare-component.min.js"></script>
```

### npm

```bash
npm install aframe aframe-lensflare-component
```

```js
import 'aframe'
import 'aframe-lensflare-component'
```

## Usage

```html
<a-scene renderer="toneMapping: ACESFilmic">
  <a-assets>
    <img id="flare" src="./images/flare.jpg" crossorigin="anonymous" />
  </a-assets>

  <a-sphere
    radius="0.05"
    material="color: #ffcc66; shader: flat"
    position="2 2 -4"
    lensflare="src: #flare; size: 280; position: 0 0 0.06; lightColor: #ffcc66; intensity: 40">
  </a-sphere>
</a-scene>
```

The entity positions the flare. With `relative: true` (the default) the flare and
its light sit at the entity's local `position` offset; with `relative: false`
the `position` value is an absolute scene coordinate and the light is added to
the scene root.

## API

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `src` | asset | none | Flare texture. Use a selector (`#flare`) or a URL. Required. |
| `size` | number | `500` | Flare size in pixels. Power-of-two textures work best. |
| `position` | vec3 | `0 0 0` | Offset from the entity origin, or an absolute position when `relative` is false. |
| `relative` | boolean | `true` | Attach the flare and light to the entity instead of the scene root. |
| `createLight` | boolean | `true` | Create a light at the flare position. |
| `lightType` | string | `spot` | `spot`, `point` or `directional`. |
| `intensity` | number | `5` | Light intensity. Physical units apply since three r155; use values around 20-60 for point/spot lights at a few metres. |
| `lightColor` | color | `#ffffff` | Light colour. Also tints the flare unless `flareColor` is set. |
| `flareColor` | color | `''` | Optional flare tint, independent of the light. Empty follows `lightColor`. |
| `lightDistance` | number | `4` | Light range for spot and point lights. |
| `lightAngle` | number | `PI / 3` | Spotlight cone angle, in radians. |
| `lightPenumbra` | number | `0.077` | Spotlight penumbra, 0-1. |
| `lightDecay` | number | `1` | Light falloff exponent. Two is physically correct; one matches the original component. |
| `target` | selector | `''` | Entity the spotlight points at. Without one, the light aims at the scene origin. |

All properties are reactive. Structural changes (`src`, `createLight`, `relative`,
`lightType`, `target`) rebuild the flare; size, colour, intensity and light
parameters update in place.

## Events

| Event | Detail | When |
| --- | --- | --- |
| `lensflare-loaded` | `{ flare, light, texture }` | The texture has loaded and the flare is in the scene. |
| `lensflare-error` | `{ message }` | A missing or unloadable texture, or an unknown target selector. |

## Notes

- Three removed the legacy light mode in r155 and moved `Lensflare` out of the
  core build. The component ships its own flare built on `AFRAME.THREE`, so a
  script-tag page does not need `three/addons` and does not load a second copy
  of three.
- The flare reads the framebuffer, so it needs a real WebGLRenderer. It is
  skipped in WebGPU mode.
- Prefer a handful of flares per scene. Each one renders a few extra quads plus
  a framebuffer read per frame.
- `intensity` used to be a legacy-light value. Old scenes should scale it by
  roughly ten (5 becomes about 50).

## Development

```bash
npm install
npm run dev       # examples at http://localhost:5173
npm test
npm run lint
npm run build     # dist/aframe-lensflare-component{,.min}.js
```

## Licence

MIT. Lensflare geometry and shaders are derived from three.js (MIT).
