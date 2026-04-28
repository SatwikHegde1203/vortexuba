import { Float, MeshDistortMaterial, OrbitControls, Torus } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';

function FloatingBlob({ color, position, scale, speed, mouseRef }) {
  const ref = useRef();
  useFrame((state, delta) => {
    if (!ref.current) return;
    ref.current.rotation.x += delta * speed * 0.23;
    ref.current.rotation.y += delta * speed * 0.17;
    const mx = mouseRef.current.x * 0.45;
    const my = mouseRef.current.y * 0.35;
    ref.current.position.x += (position[0] + mx - ref.current.position.x) * 0.02;
    ref.current.position.y += (position[1] + my - ref.current.position.y) * 0.02;
  });

  return (
    <Float speed={speed} rotationIntensity={0.4} floatIntensity={1.0}>
      <mesh ref={ref} position={position} scale={scale}>
        <icosahedronGeometry args={[1, 6]} />
        <MeshDistortMaterial color={color} distort={0.35} speed={1.3} roughness={0.15} metalness={0.2} />
      </mesh>
    </Float>
  );
}

function Ring({ color, position, mouseRef }) {
  const ref = useRef();
  useFrame((state, delta) => {
    if (!ref.current) return;
    ref.current.rotation.z += delta * 0.16;
    ref.current.rotation.x += delta * 0.12;
    ref.current.position.x += (position[0] + mouseRef.current.x * -0.25 - ref.current.position.x) * 0.02;
    ref.current.position.y += (position[1] + mouseRef.current.y * 0.2 - ref.current.position.y) * 0.02;
  });

  return (
    <group ref={ref} position={position}>
      <Torus args={[1.0, 0.09, 24, 80]}>
        <meshStandardMaterial color={color} transparent opacity={0.8} />
      </Torus>
    </group>
  );
}

export function AmbientScene() {
  const mouseRef = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const onMove = (event) => {
      const x = (event.clientX / window.innerWidth - 0.5) * 2;
      const y = (event.clientY / window.innerHeight - 0.5) * 2;
      mouseRef.current = { x, y };
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  const blobs = useMemo(
    () => [
      { color: '#6366F1', position: [-3.2, 2.0, -1.4], scale: 1.15, speed: 1.1 },
      { color: '#06B6D4', position: [3.0, 1.5, -1.8], scale: 1.45, speed: 1.0 },
      { color: '#F59E0B', position: [1.5, -2.0, -2.2], scale: 0.95, speed: 1.3 },
      { color: '#93C5FD', position: [-2.8, -1.4, -2.0], scale: 0.8, speed: 1.05 },
    ],
    []
  );

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 opacity-70">
      <Canvas camera={{ position: [0, 0, 9], fov: 42 }}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[5, 3, 4]} intensity={1.1} />
        {blobs.map((b) => (
          <FloatingBlob key={`${b.color}-${b.position[0]}`} mouseRef={mouseRef} {...b} />
        ))}
        <Ring color="#6366F1" position={[-3.8, -0.8, -2]} mouseRef={mouseRef} />
        <Ring color="#06B6D4" position={[3.8, 0.9, -2]} mouseRef={mouseRef} />
        <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.08} />
      </Canvas>
    </div>
  );
}
