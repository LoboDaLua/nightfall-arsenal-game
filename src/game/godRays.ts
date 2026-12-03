import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Bright pixels near the projected light act as an occlusion mask; this is not true volumetric lighting.
const raysShader = {
  uniforms: {
    tDiffuse: { value: null },
    lightPosition: { value: new THREE.Vector2(0.5, 0.5) },
    strength: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 lightPosition;
    uniform float strength;
    varying vec2 vUv;
    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec2 stepUv = (lightPosition - vUv) / 16.0;
      vec2 uv = vUv;
      vec3 rays = vec3(0.0);
      for (int i = 0; i < 16; i++) {
        uv += stepUv;
        vec3 sampleColor = texture2D(tDiffuse, uv).rgb;
        float brightness = max(max(sampleColor.r, sampleColor.g), sampleColor.b);
        float sourceMask = 1.0 - smoothstep(0.015, 0.09, distance(uv, lightPosition));
        rays += sampleColor * smoothstep(0.65, 1.1, brightness) * sourceMask;
      }
      gl_FragColor = vec4(base.rgb + rays * strength / 16.0, base.a);
    }
  `,
};

export class GodRays {
  private readonly composer: EffectComposer;
  private readonly pass: ShaderPass;
  private readonly projected = new THREE.Vector3();

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.pass = new ShaderPass(raysShader);
    this.composer.addPass(this.pass);
    this.composer.addPass(new OutputPass());
  }

  setSize(width: number, height: number): void {
    this.composer.setSize(width, height);
  }

  render(camera: THREE.Camera, lights: THREE.PointLight[]): void {
    camera.updateMatrixWorld();
    let bestDistance = Infinity;
    this.pass.uniforms.strength.value = 0;
    for (const light of lights) {
      light.getWorldPosition(this.projected);
      this.projected.project(camera);
      const { x, y, z } = this.projected;
      if (z < -1 || z > 1 || Math.abs(x) > 0.9 || Math.abs(y) > 0.9) continue;
      const distance = x * x + y * y;
      if (distance < bestDistance) {
        bestDistance = distance;
        this.pass.uniforms.lightPosition.value.set(x * 0.5 + 0.5, y * 0.5 + 0.5);
        this.pass.uniforms.strength.value = 0.32;
      }
    }
    this.composer.render();
  }

  dispose(): void {
    for (const pass of this.composer.passes) pass.dispose();
    this.composer.dispose();
  }
}
