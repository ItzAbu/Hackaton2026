import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, ShaderMaterial, type Points } from "three";

/** id "virtuale" restituito dal mirino quando punta il piano del portale */
export const PORTAL_ID = "__portal__";
export const PORTAL_W = 0.9;
export const PORTAL_H = 2.1;
const N = 22;

const VERT = `varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const FRAG = `precision mediump float;
uniform float time;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * vec2(0.9, 2.1);
  float r = length(p);
  float a = atan(p.y, p.x);
  float sw = 0.5 + 0.5 * sin(a * 3.0 + r * 7.0 - time * 2.2);
  float ring = 0.5 + 0.5 * sin(r * 12.0 - time * 3.0);
  vec3 blue = vec3(0.25, 0.65, 1.0);
  vec3 warm = vec3(1.0, 0.85, 0.35);
  vec3 col = mix(blue, warm, sw * 0.8 + ring * 0.2);
  col = mix(col, vec3(1.0), exp(-r * 2.6) * 0.85);
  float e = min(min(vUv.x, 1.0 - vUv.x) * 2.3, min(vUv.y, 1.0 - vUv.y));
  col += vec3(0.5, 0.7, 1.0) * (1.0 - smoothstep(0.0, 0.1, e)) * 0.6;
  gl_FragColor = vec4(col, 1.0);
}`;

function hash(i: number, k: number) {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Portale nel vano: piano con shader a vortice e qualche particella che fluttua verso la stanza.
 *  Si trova nel sistema locale della porta (fronte verso +z). */
export function PortalView({ z = -0.04 }: { z?: number }) {
  const matRef = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ time: { value: 0 } }), []);
  const geo = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(N * 3), 3));
    return g;
  }, []);
  const pts = useRef<Points>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (matRef.current) matRef.current.uniforms.time.value = t;
    const arr = geo.getAttribute("position").array as Float32Array;
    for (let i = 0; i < N; i++) {
      const life = (t * (0.18 + hash(i, 1) * 0.15) + hash(i, 2)) % 1;
      arr[i * 3] = (hash(i, 3) - 0.5) * PORTAL_W * 0.8 + Math.sin(t + i) * 0.04;
      arr[i * 3 + 1] = 0.2 + hash(i, 4) * (PORTAL_H - 0.4) + Math.sin(t * 1.3 + i * 2) * 0.05;
      arr[i * 3 + 2] = 0.05 + life * 1.3;
    }
    geo.getAttribute("position").needsUpdate = true;
  });

  return (
    <group position={[0, 0, z]}>
      <mesh position={[0, PORTAL_H / 2, 0]} userData={{ portal: true }}>
        <planeGeometry args={[PORTAL_W, PORTAL_H]} />
        <shaderMaterial ref={matRef} uniforms={uniforms} vertexShader={VERT} fragmentShader={FRAG} side={DoubleSide} />
      </mesh>
      <points ref={pts} geometry={geo} raycast={() => null} frustumCulled={false}>
        <pointsMaterial color="#fff1b0" size={0.05} transparent opacity={0.8} blending={AdditiveBlending} depthWrite={false} />
      </points>
      <pointLight position={[0, 1.2, 0.9]} color="#9fd0ff" intensity={1.2} distance={4} />
    </group>
  );
}
