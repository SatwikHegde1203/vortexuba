import { Line, OrbitControls, Text } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';

const stages = ['login_anomaly', 'privilege_escalation', 'sensitive_file_access', 'data_exfiltration', 'data_spike'];

function PulseNode({ position, color, active }) {
  const ref = useRef();
  useFrame((state) => {
    if (!ref.current) return;
    const pulse = active ? 1 + Math.sin(state.clock.elapsedTime * 5) * 0.12 : 1;
    ref.current.scale.set(pulse, pulse, pulse);
  });

  return (
    <mesh ref={ref} position={position}>
      <sphereGeometry args={[0.23, 24, 24]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 0.6 : 0.2} />
    </mesh>
  );
}

export function SimulationScene3D({ activeStage }) {
  const idx = useMemo(() => stages.indexOf(activeStage), [activeStage]);

  const userPos = [-1.9, 0.4, 0];
  const filePos = [0.2, 0.9, 0.6];
  const devicePos = [2.0, -0.3, -0.2];

  return (
    <div className="h-[320px] rounded-xl2 border border-slate-200 bg-white">
      <Canvas camera={{ position: [0.2, 0.6, 5.3], fov: 50 }}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[4, 4, 2]} intensity={1.0} />

        <Line
          points={[userPos, filePos]}
          color={idx >= 2 ? '#F59E0B' : '#cbd5e1'}
          lineWidth={idx >= 2 ? 2.1 : 1}
        />
        <Line
          points={[userPos, devicePos]}
          color={idx >= 0 ? '#6366F1' : '#cbd5e1'}
          lineWidth={idx >= 0 ? 2.1 : 1}
        />
        <Line
          points={[filePos, devicePos]}
          color={idx >= 3 ? '#EF4444' : '#cbd5e1'}
          lineWidth={idx >= 3 ? 2.1 : 1}
        />

        <PulseNode position={userPos} color={idx >= 0 ? '#EF4444' : '#06B6D4'} active={idx >= 0} />
        <PulseNode position={filePos} color={idx >= 2 ? '#F59E0B' : '#6366F1'} active={idx >= 2} />
        <PulseNode position={devicePos} color={idx >= 3 ? '#EF4444' : '#10B981'} active={idx >= 3} />

        <Text position={[-1.9, -0.15, 0]} fontSize={0.16} color="#64748b">User</Text>
        <Text position={[0.2, 0.35, 0.6]} fontSize={0.16} color="#64748b">Sensitive File</Text>
        <Text position={[2.0, -0.84, -0.2]} fontSize={0.16} color="#64748b">Device</Text>

        <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.4} />
      </Canvas>
    </div>
  );
}
