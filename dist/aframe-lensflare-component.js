var AFrameLensflare = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// src/lensflare.js
	/**
	* Lensflare, rebuilt from three/examples/jsm/objects/Lensflare.js (MIT) against the
	* THREE instance that A-Frame exposes.
	*
	* A component library cannot import three/addons/* directly: its script-tag build
	* would either bundle a second copy of three or break instanceof checks against
	* AFRAME.THREE. Everything below therefore receives THREE and stays on the same
	* instance the renderer uses.
	*/
	function createLensflare(THREE) {
		const geometry = new THREE.BufferGeometry();
		const vertices = new Float32Array([
			-1,
			-1,
			0,
			0,
			0,
			1,
			-1,
			0,
			1,
			0,
			1,
			1,
			0,
			1,
			1,
			-1,
			1,
			0,
			0,
			1
		]);
		const interleavedBuffer = new THREE.InterleavedBuffer(vertices, 5);
		geometry.setIndex([
			0,
			1,
			2,
			0,
			2,
			3
		]);
		geometry.setAttribute("position", new THREE.InterleavedBufferAttribute(interleavedBuffer, 3, 0, false));
		geometry.setAttribute("uv", new THREE.InterleavedBufferAttribute(interleavedBuffer, 2, 3, false));
		const elementShader = {
			name: "LensflareElementShader",
			uniforms: {
				map: { value: null },
				occlusionMap: { value: null },
				color: { value: null },
				scale: { value: null },
				screenPosition: { value: null }
			},
			vertexShader: `
      precision highp float;

      uniform vec3 screenPosition;
      uniform vec2 scale;

      uniform sampler2D occlusionMap;

      attribute vec3 position;
      attribute vec2 uv;

      varying vec2 vUV;
      varying float vVisibility;

      void main() {

        vUV = uv;

        vec2 pos = position.xy;

        vec4 visibility = texture2D( occlusionMap, vec2( 0.1, 0.1 ) );
        visibility += texture2D( occlusionMap, vec2( 0.5, 0.1 ) );
        visibility += texture2D( occlusionMap, vec2( 0.9, 0.1 ) );
        visibility += texture2D( occlusionMap, vec2( 0.9, 0.5 ) );
        visibility += texture2D( occlusionMap, vec2( 0.9, 0.9 ) );
        visibility += texture2D( occlusionMap, vec2( 0.5, 0.9 ) );
        visibility += texture2D( occlusionMap, vec2( 0.1, 0.9 ) );
        visibility += texture2D( occlusionMap, vec2( 0.1, 0.5 ) );
        visibility += texture2D( occlusionMap, vec2( 0.5, 0.5 ) );

        vVisibility =        visibility.r / 9.0;
        vVisibility *= 1.0 - visibility.g / 9.0;
        vVisibility *=       visibility.b / 9.0;

        gl_Position = vec4( ( pos * scale + screenPosition.xy ).xy, screenPosition.z, 1.0 );

      }`,
			fragmentShader: `
      precision highp float;

      uniform sampler2D map;
      uniform vec3 color;

      varying vec2 vUV;
      varying float vVisibility;

      void main() {

        vec4 texture = texture2D( map, vUV );
        texture.a *= vVisibility;
        gl_FragColor = texture;
        gl_FragColor.rgb *= color;

      }`
		};
		class Lensflare extends THREE.Mesh {
			constructor() {
				super(geometry, new THREE.MeshBasicMaterial({
					opacity: 0,
					transparent: true
				}));
				this.isLensflare = true;
				this.type = "Lensflare";
				this.frustumCulled = false;
				this.renderOrder = 1e400;
				const elements = [];
				const positionScreen = new THREE.Vector3();
				const positionView = new THREE.Vector3();
				const tempMap = new THREE.FramebufferTexture(16, 16);
				const occlusionMap = new THREE.FramebufferTexture(16, 16);
				let currentType = THREE.UnsignedByteType;
				const material1a = new THREE.RawShaderMaterial({
					uniforms: {
						scale: { value: null },
						screenPosition: { value: null }
					},
					vertexShader: `
          precision highp float;

          uniform vec3 screenPosition;
          uniform vec2 scale;

          attribute vec3 position;

          void main() {

            gl_Position = vec4( position.xy * scale + screenPosition.xy, screenPosition.z, 1.0 );

          }`,
					fragmentShader: `
          precision highp float;

          void main() {

            gl_FragColor = vec4( 1.0, 0.0, 1.0, 1.0 );

          }`,
					depthTest: true,
					depthWrite: false,
					transparent: false
				});
				const material1b = new THREE.RawShaderMaterial({
					uniforms: {
						map: { value: tempMap },
						scale: { value: null },
						screenPosition: { value: null }
					},
					vertexShader: `
          precision highp float;

          uniform vec3 screenPosition;
          uniform vec2 scale;

          attribute vec3 position;
          attribute vec2 uv;

          varying vec2 vUV;

          void main() {

            vUV = uv;

            gl_Position = vec4( position.xy * scale + screenPosition.xy, screenPosition.z, 1.0 );

          }`,
					fragmentShader: `
          precision highp float;

          uniform sampler2D map;

          varying vec2 vUV;

          void main() {

            gl_FragColor = texture2D( map, vUV );

          }`,
					depthTest: false,
					depthWrite: false,
					transparent: false
				});
				const mesh1 = new THREE.Mesh(geometry, material1a);
				const material2 = new THREE.RawShaderMaterial({
					name: elementShader.name,
					uniforms: {
						map: { value: null },
						occlusionMap: { value: occlusionMap },
						color: { value: new THREE.Color(0xffffff) },
						scale: { value: new THREE.Vector2() },
						screenPosition: { value: new THREE.Vector3() }
					},
					vertexShader: elementShader.vertexShader,
					fragmentShader: elementShader.fragmentShader,
					blending: THREE.AdditiveBlending,
					transparent: true,
					depthWrite: false
				});
				const mesh2 = new THREE.Mesh(geometry, material2);
				this.addElement = (element) => {
					elements.push(element);
				};
				const scale = new THREE.Vector2();
				const screenPositionPixels = new THREE.Vector2();
				const validArea = new THREE.Box2();
				const viewport = new THREE.Vector4();
				this.onBeforeRender = (renderer, scene, camera) => {
					renderer.getCurrentViewport(viewport);
					const renderTarget = renderer.getRenderTarget();
					const type = renderTarget !== null ? renderTarget.texture.type : THREE.UnsignedByteType;
					if (currentType !== type) {
						tempMap.dispose();
						occlusionMap.dispose();
						tempMap.type = type;
						occlusionMap.type = type;
						currentType = type;
					}
					const invAspect = viewport.w / viewport.z;
					const halfViewportWidth = viewport.z / 2;
					const halfViewportHeight = viewport.w / 2;
					let size = 16 / viewport.w;
					scale.set(size * invAspect, size);
					validArea.min.set(viewport.x, viewport.y);
					validArea.max.set(viewport.x + (viewport.z - 16), viewport.y + (viewport.w - 16));
					positionView.setFromMatrixPosition(this.matrixWorld);
					positionView.applyMatrix4(camera.matrixWorldInverse);
					if (positionView.z > 0) return;
					positionScreen.copy(positionView).applyMatrix4(camera.projectionMatrix);
					screenPositionPixels.x = viewport.x + positionScreen.x * halfViewportWidth + halfViewportWidth - 8;
					screenPositionPixels.y = viewport.y + positionScreen.y * halfViewportHeight + halfViewportHeight - 8;
					if (!validArea.containsPoint(screenPositionPixels)) return;
					renderer.copyFramebufferToTexture(tempMap, screenPositionPixels);
					let uniforms = material1a.uniforms;
					uniforms.scale.value = scale;
					uniforms.screenPosition.value = positionScreen;
					renderer.renderBufferDirect(camera, null, geometry, material1a, mesh1, null);
					renderer.copyFramebufferToTexture(occlusionMap, screenPositionPixels);
					uniforms = material1b.uniforms;
					uniforms.scale.value = scale;
					uniforms.screenPosition.value = positionScreen;
					renderer.renderBufferDirect(camera, null, geometry, material1b, mesh1, null);
					const vecX = -positionScreen.x * 2;
					const vecY = -positionScreen.y * 2;
					for (let i = 0; i < elements.length; i++) {
						const element = elements[i];
						const elementUniforms = material2.uniforms;
						elementUniforms.color.value.copy(element.color);
						elementUniforms.map.value = element.texture;
						elementUniforms.screenPosition.value.x = positionScreen.x + vecX * element.distance;
						elementUniforms.screenPosition.value.y = positionScreen.y + vecY * element.distance;
						size = element.size / viewport.w;
						elementUniforms.scale.value.set(size * invAspect, size);
						material2.uniformsNeedUpdate = true;
						renderer.renderBufferDirect(camera, null, geometry, material2, mesh2, null);
					}
				};
				this.dispose = () => {
					material1a.dispose();
					material1b.dispose();
					material2.dispose();
					tempMap.dispose();
					occlusionMap.dispose();
					for (let i = 0; i < elements.length; i++) elements[i].texture.dispose();
				};
			}
		}
		class LensflareElement {
			constructor(texture, size = 1, distance = 0, color = new THREE.Color(0xffffff)) {
				this.texture = texture;
				this.size = size;
				this.distance = distance;
				this.color = color;
			}
		}
		return {
			Lensflare,
			LensflareElement
		};
	}
	// src/lensflare-component.js
	if (typeof AFRAME === "undefined") throw new Error("aframe-lensflare-component must be loaded after A-Frame");
	var THREE = AFRAME.THREE;
	var { Lensflare, LensflareElement } = createLensflare(THREE);
	var STRUCTURAL_KEYS = [
		"src",
		"createLight",
		"relative",
		"lightType",
		"target"
	];
	function resolveTextureSource(src) {
		if (!src) return null;
		if (typeof src === "string") return src;
		if (src.currentSrc) return src.currentSrc;
		if (src.src) return src.src;
		return null;
	}
	function hasStructuralChange(next, previous) {
		if (!previous) return true;
		return STRUCTURAL_KEYS.some((key) => next[key] !== previous[key]);
	}
	/**
	* Configurable lens flare, optionally with a built-in light.
	*
	* Positions are relative to the entity when `relative` is true (the default) and
	* absolute scene coordinates when it is false. The flare is drawn from the light
	* position, so `position` is an offset from the entity origin in relative mode.
	*/
	AFRAME.registerComponent("lensflare", {
		schema: {
			src: { type: "asset" },
			createLight: {
				type: "boolean",
				default: true
			},
			position: {
				type: "vec3",
				default: {
					x: 0,
					y: 0,
					z: 0
				}
			},
			target: {
				type: "string",
				default: ""
			},
			intensity: {
				type: "number",
				default: 5
			},
			relative: {
				type: "boolean",
				default: true
			},
			size: {
				type: "number",
				default: 500
			},
			lightColor: {
				type: "color",
				default: "#ffffff"
			},
			flareColor: {
				type: "color",
				default: ""
			},
			lightDistance: {
				type: "number",
				default: 4
			},
			lightAngle: {
				type: "number",
				default: Math.PI / 3
			},
			lightPenumbra: {
				type: "number",
				default: .077
			},
			lightDecay: {
				type: "number",
				default: 1
			},
			lightType: {
				type: "string",
				default: "spot",
				oneOf: [
					"directional",
					"point",
					"spot"
				]
			}
		},
		multiple: true,
		init: function() {
			this.flare = null;
			this.flareElement = null;
			this.texture = null;
			this.light = null;
			this.ownedTarget = null;
			this.loadToken = 0;
		},
		update: function(previousData) {
			const source = resolveTextureSource(this.data.src);
			if (!source) {
				this.disposeObjects();
				this.el.emit("lensflare-error", { message: "lensflare needs a src" });
				return;
			}
			if (hasStructuralChange(this.data, previousData)) {
				this.rebuild(source);
				return;
			}
			this.applyData();
		},
		rebuild: function(source) {
			this.disposeObjects();
			const token = ++this.loadToken;
			new THREE.TextureLoader().load(source, (texture) => {
				if (token !== this.loadToken) {
					texture.dispose();
					return;
				}
				texture.colorSpace = THREE.SRGBColorSpace;
				this.texture = texture;
				this.flare = new Lensflare();
				this.flareElement = new LensflareElement(texture, this.data.size, 0, new THREE.Color(this.data.flareColor || this.data.lightColor));
				this.flare.addElement(this.flareElement);
				this.flare.frustumCulled = false;
				this.attach();
				this.el.emit("lensflare-loaded", {
					flare: this.flare,
					light: this.light,
					texture
				});
			}, void 0, () => {
				if (token !== this.loadToken) return;
				this.el.emit("lensflare-error", { message: `could not load lens flare texture: ${source}` });
			});
		},
		attach: function() {
			if (!this.flare) return;
			const sceneObject = this.el.sceneEl.object3D;
			const offset = this.data.position;
			const relative = this.data.relative;
			if (this.data.createLight) {
				const light = this.createLight();
				if (this.data.target) {
					const targetEl = this.el.sceneEl.querySelector(this.data.target);
					if (targetEl) light.target = targetEl.object3D;
					else this.el.emit("lensflare-error", { message: `target "${this.data.target}" not found` });
				} else {
					this.ownedTarget = new THREE.Object3D();
					sceneObject.add(this.ownedTarget);
					light.target = this.ownedTarget;
				}
				light.position.set(offset.x, offset.y, offset.z);
				light.add(this.flare);
				if (relative) this.el.object3D.add(light);
				else sceneObject.add(light);
				this.light = light;
			} else {
				this.flare.position.set(offset.x, offset.y, offset.z);
				if (relative) this.el.object3D.add(this.flare);
				else sceneObject.add(this.flare);
			}
			this.applyData();
		},
		createLight: function() {
			const { intensity, lightColor, lightDistance, lightAngle, lightPenumbra, lightDecay } = this.data;
			const color = new THREE.Color(lightColor);
			switch (this.data.lightType) {
				case "point": return new THREE.PointLight(color, intensity, lightDistance, lightDecay);
				case "directional": return new THREE.DirectionalLight(color, intensity);
				default: return new THREE.SpotLight(color, intensity, lightDistance, lightAngle, lightPenumbra, lightDecay);
			}
		},
		applyData: function() {
			const offset = this.data.position;
			if (this.flareElement) {
				this.flareElement.size = this.data.size;
				this.flareElement.color.set(this.data.flareColor || this.data.lightColor);
			}
			if (this.light) {
				this.light.intensity = this.data.intensity;
				this.light.color.set(this.data.lightColor);
				this.light.position.set(offset.x, offset.y, offset.z);
				if (this.light.isSpotLight) {
					this.light.distance = this.data.lightDistance;
					this.light.angle = this.data.lightAngle;
					this.light.penumbra = this.data.lightPenumbra;
					this.light.decay = this.data.lightDecay;
				} else if (this.light.isPointLight) {
					this.light.distance = this.data.lightDistance;
					this.light.decay = this.data.lightDecay;
				}
			} else if (this.flare) this.flare.position.set(offset.x, offset.y, offset.z);
		},
		disposeObjects: function() {
			if (this.light) {
				const target = this.light.target;
				this.light.removeFromParent();
				if (target === this.ownedTarget) this.ownedTarget.removeFromParent();
				this.light = null;
			}
			if (this.ownedTarget) {
				this.ownedTarget.removeFromParent();
				this.ownedTarget = null;
			}
			if (this.flare) {
				this.flare.removeFromParent();
				this.flare.dispose();
				this.flare = null;
				this.flareElement = null;
				this.texture = null;
				return;
			}
			if (this.texture) {
				this.texture.dispose();
				this.texture = null;
			}
		},
		remove: function() {
			this.loadToken++;
			this.disposeObjects();
		}
	});
	exports.createLensflare = createLensflare;
	return exports;
})({});
