import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const CHARS = ['A', 'B', 'C', 'Aa', 'Z', 'W', 'Q', 'E', 'ABC', 'Hi', 'R', 'S'];
const COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b'];

function tex(ch: string, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(8, 8, 112, 112, 28);
  g.fill();
  g.fillStyle = '#fff';
  g.font = `800 ${ch.length > 2 ? 44 : 64}px Sora, Inter, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(ch, 64, 68);
  return new THREE.CanvasTexture(c);
}

function Scene({ count }: { count: number }) {
  const group = useRef<THREE.Group>(null);
  const planet = useRef<THREE.Mesh>(null);
  const cards = useRef<(THREE.Mesh | null)[]>([]);
  const items = useMemo(() => CHARS.map((ch, i) => ({ map: tex(ch, COLORS[i % 4]!), a: (i / CHARS.length) * Math.PI * 2, r: 2.2 + (i % 3) * 0.35, y: ((i % 5) - 2) * 0.42 })), []);
  const pts = useMemo(() => {
    const a = new Float32Array(count * 3);
    for (let i = 0; i < a.length; i++) a[i] = (Math.random() - 0.5) * 9;
    return a;
  }, [count]);
  useFrame(({ pointer, clock }) => {
    const t = clock.elapsedTime;
    const g = group.current;
    if (g) {
      g.rotation.x += (-pointer.y * 0.35 - g.rotation.x) * 0.05;
      g.rotation.y += (pointer.x * 0.6 - g.rotation.y) * 0.05;
    }
    if (planet.current) planet.current.rotation.y = t * 0.15;
    items.forEach((it, i) => {
      const m = cards.current[i];
      if (m) m.position.set(Math.cos(it.a + t * 0.18) * it.r, it.y + Math.sin(t * 0.9 + i) * 0.12, Math.sin(it.a + t * 0.18) * it.r);
    });
  });
  return (
    <group ref={group}>
      <ambientLight intensity={0.6} />
      <pointLight position={[4, 3, 4]} intensity={60} color="#60a5fa" />
      <pointLight position={[-4, -2, 3]} intensity={40} color="#a78bfa" />
      <mesh ref={planet}>
        <sphereGeometry args={[1.35, 48, 48]} />
        <meshStandardMaterial color="#2563eb" emissive="#1e1b4b" roughness={0.45} metalness={0.2} />
      </mesh>
      <mesh scale={1.02}>
        <sphereGeometry args={[1.35, 20, 14]} />
        <meshBasicMaterial color="#34d399" wireframe transparent opacity={0.22} />
      </mesh>
      <mesh rotation={[1.25, 0.2, 0]}>
        <torusGeometry args={[1.95, 0.025, 12, 120]} />
        <meshBasicMaterial color="#fde68a" transparent opacity={0.7} />
      </mesh>
      {items.map((it, i) => (
        <mesh key={i} ref={(el) => { cards.current[i] = el; }} scale={0.55}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial map={it.map} transparent side={THREE.DoubleSide} />
        </mesh>
      ))}
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[pts, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.035} color="#93c5fd" transparent opacity={0.8} sizeAttenuation />
      </points>
    </group>
  );
}

export default function HeroPlanet() {
  const mobile = typeof window !== 'undefined' && window.innerWidth < 640;
  return (
    // Out of flow (absolute) so the canvas can never widen the hero grid column —
    // on some phones a mis-sized canvas used to stretch the whole page sideways.
    <div className="absolute inset-0">
      <Canvas camera={{ position: [0, 0, 6.2], fov: 45 }} dpr={[1, mobile ? 1.25 : 1.75]} gl={{ alpha: true, antialias: true }} style={{ background: 'transparent' }}>
        <Scene count={mobile ? 120 : 260} />
      </Canvas>
    </div>
  );
}
