export const vignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0.28 },
    uTint: { value: [0.005, 0.015, 0.035] },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uStrength;
    uniform vec3 uTint;
    varying vec2 vUv;
    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      vec2 centered = vUv - 0.5;
      float vignette = smoothstep(0.24, 0.78, dot(centered, centered) * 1.6);
      color.rgb = mix(color.rgb, uTint, vignette * uStrength);
      gl_FragColor = color;
    }
  `,
};
