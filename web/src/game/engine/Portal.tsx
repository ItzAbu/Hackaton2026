import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { DoubleSide, ShaderMaterial } from "three";

/** id "virtuale" restituito dal mirino quando punta il piano del portale */
export const PORTAL_ID = "__portal__";
export const PORTAL_W = 0.9;
export const PORTAL_H = 2.1;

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

/** Portale nel vano: piano con shader a vortice.
 *  Si trova nel sistema locale della porta (fronte verso +z). */
export function PortalView({ z = -0.04 }: { z?: number }) {
  const matRef = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ time: { value: 0 } }), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (matRef.current) matRef.current.uniforms.time.value = t;
  });

  return (
    <group position={[0, 0, z]}>
      <mesh position={[0, PORTAL_H / 2, 0]} userData={{ portal: true }}>
        <planeGeometry args={[PORTAL_W, PORTAL_H]} />
        <shaderMaterial ref={matRef} uniforms={uniforms} vertexShader={VERT} fragmentShader={FRAG} side={DoubleSide} />
      </mesh>
    </group>
  );
}
