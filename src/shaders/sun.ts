import {
  AdditiveBlending,
  BackSide,
  Color,
  DoubleSide,
  ShaderMaterial,
  Vector3,
} from 'three';

const sunVertex = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying float vDisplacement;

  float waveNoise(vec3 p) {
    float a = sin(p.x * 3.1 + uTime * 0.72);
    float b = sin(p.y * 4.2 - uTime * 0.54);
    float c = sin(p.z * 5.3 + uTime * 0.39);
    float d = sin((p.x + p.y + p.z) * 7.4 - uTime * 0.81);
    return (a + b + c + d) * 0.25;
  }

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPosition = position;
    float displacement = waveNoise(normalize(position) * 2.5);
    vDisplacement = displacement;
    vec3 displaced = position + normal * displacement * 0.34;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const sunFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uCoreColor;
  uniform vec3 uEdgeColor;
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying float vDisplacement;

  void main() {
    vec3 viewDirection = normalize(cameraPosition - vPosition);
    float fresnel = pow(1.0 - abs(dot(vNormal, viewDirection)), 2.2);
    float bands = sin(vPosition.y * 5.8 + sin(vPosition.x * 4.0 + uTime) + uTime * 0.8) * 0.5 + 0.5;
    float cells = sin(vPosition.x * 9.0 + uTime) * sin(vPosition.z * 8.0 - uTime * 0.7) * 0.5 + 0.5;
    float heat = clamp(0.42 + bands * 0.34 + cells * 0.18 + vDisplacement * 0.2, 0.0, 1.0);
    vec3 color = mix(uEdgeColor, uCoreColor, heat);
    color += fresnel * vec3(1.0, 0.32, 0.04) * 0.45;
    gl_FragColor = vec4(color, 1.0);
  }
`;

const atmosphereVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPosition;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const atmosphereFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec3 vNormal;
  varying vec3 vWorldPosition;
  void main() {
    vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
    float rim = pow(1.0 - abs(dot(vNormal, viewDirection)), 2.6);
    gl_FragColor = vec4(uColor, rim * uIntensity);
  }
`;

export const createSunMaterial = (): ShaderMaterial =>
  new ShaderMaterial({
    vertexShader: sunVertex,
    fragmentShader: sunFragment,
    uniforms: {
      uTime: { value: 0 },
      uCoreColor: { value: new Color(0xffdd82) },
      uEdgeColor: { value: new Color(0xe64b1c) },
    },
    side: DoubleSide,
  });

export const createAtmosphereMaterial = (
  color: number,
  intensity = 0.72,
  backSide = true,
): ShaderMaterial =>
  new ShaderMaterial({
    vertexShader: atmosphereVertex,
    fragmentShader: atmosphereFragment,
    uniforms: {
      uColor: { value: new Color(color) },
      uIntensity: { value: intensity },
      uLightDirection: { value: new Vector3(0, 0, 1) },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: backSide ? BackSide : DoubleSide,
  });
