import { Float, MeshDistortMaterial, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useRef } from 'react';

function Blob({ position, color, scale = 1 }) {
  const ref = useRef();
  useFrame((_, delta) => {
    if (!ref.current) return;
    ref.current.rotation.x += delta * 0.16;
    ref.current.rotation.y += delta * 0.11;
  });

  return (
    <Float speed={1.3} rotationIntensity={0.55} floatIntensity={1.3}>
      <mesh ref={ref} position={position} scale={scale}>
        <icosahedronGeometry args={[1, 8]} />
        <MeshDistortMaterial color={color} distort={0.36} speed={1.6} roughness={0.28} metalness={0.12} />
      </mesh>
    </Float>
  );
}

export function HeroShapes() {
  return (
    <Canvas camera={{ position: [0, 0, 8], fov: 42 }}>
      <ambientLight intensity={0.8} />
      <directionalLight position={[5, 3, 4]} intensity={1.1} />
      <Blob position={[-2.5, 1.1, 0]} color="#6366F1" scale={1.2} />
      <Blob position={[1.2, -0.6, 0.3]} color="#06B6D4" scale={1.5} />
      <Blob position={[2.7, 1.6, -0.4]} color="#F59E0B" scale={0.95} />
      <OrbitControls enableZoom={false} autoRotate autoRotateSpeed={0.45} />
    </Canvas>
  );
}
