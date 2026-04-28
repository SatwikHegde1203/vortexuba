import { Line, OrbitControls, Text } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';

function buildPositions(nodes = []) {
  const userNodes = nodes.filter((n) => n.type === 'user');
  const fileNodes = nodes.filter((n) => n.type === 'file');
  const deviceNodes = nodes.filter((n) => n.type === 'device');

  const pos = new Map();
  userNodes.forEach((n, i) => {
    const a = (i / Math.max(userNodes.length, 1)) * Math.PI * 2;
    pos.set(n.id, [Math.cos(a) * 2.3, Math.sin(a) * 2.3, 0.62 * Math.sin(a * 2)]);
  });
  fileNodes.forEach((n, i) => {
    const a = (i / Math.max(fileNodes.length, 1)) * Math.PI * 2;
    pos.set(n.id, [Math.cos(a) * 1.24, Math.sin(a) * 1.24, 1.9]);
  });
  deviceNodes.forEach((n, i) => {
    const a = (i / Math.max(deviceNodes.length, 1)) * Math.PI * 2;
    pos.set(n.id, [Math.cos(a) * 1.38, Math.sin(a) * 1.38, -1.9]);
  });
  return pos;
}

function DriftNode({ position, color, radius, pulsing = false, offset = 0 }) {
  const ref = useRef();
  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime + offset;
    ref.current.position.x = position[0] + Math.sin(t * 0.5) * 0.05;
    ref.current.position.y = position[1] + Math.cos(t * 0.6) * 0.05;
    ref.current.position.z = position[2] + Math.sin(t * 0.4) * 0.04;

    const pulse = pulsing ? 1 + Math.sin(t * 2.8) * 0.13 : 1;
    ref.current.scale.set(pulse, pulse, pulse);
  });

  return (
    <mesh ref={ref} position={position}>
      <sphereGeometry args={[radius, 16, 16]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={pulsing ? 0.45 : 0.14} />
    </mesh>
  );
}

export function RelationshipGraph3D({ graph }) {
  const nodes = graph?.nodes || [];
  const edges = graph?.edges || [];
  const positions = useMemo(() => buildPositions(nodes), [nodes]);

  return (
    <div className="h-[500px] rounded-[20px] border border-slate-200 bg-white/80 shadow-soft">
      <Canvas camera={{ position: [0, 0, 7.2], fov: 48 }}>
        <ambientLight intensity={0.82} />
        <directionalLight position={[4, 4, 3]} intensity={1.1} />

        {edges.slice(0, 280).map((edge, idx) => {
          const s = positions.get(edge.source);
          const t = positions.get(edge.target);
          if (!s || !t) return null;
          return <Line key={`${edge.source}-${edge.target}-${idx}`} points={[s, t]} color="#cbd5e1" lineWidth={0.7} />;
        })}

        {nodes.slice(0, 140).map((node, idx) => {
          const p = positions.get(node.id);
          if (!p) return null;

          const color =
            node.type === 'user'
              ? node.risk >= 75
                ? '#EF4444'
                : node.risk >= 55
                  ? '#F59E0B'
                  : '#06B6D4'
              : node.type === 'file'
                ? '#6366F1'
                : '#10B981';
          const radius = node.type === 'user' ? 0.09 + (node.risk || 0) / 1000 : 0.06;

          return (
            <DriftNode
              key={node.id}
              position={p}
              color={color}
              radius={radius}
              pulsing={node.type === 'user' && node.risk >= 75}
              offset={idx * 0.12}
            />
          );
        })}

        <Text position={[0, 3.0, 0]} fontSize={0.18} color="#64748b">
          Users • Files • Devices Relationship Graph
        </Text>
        <OrbitControls enablePan enableZoom autoRotate autoRotateSpeed={0.14} />
      </Canvas>
    </div>
  );
}
