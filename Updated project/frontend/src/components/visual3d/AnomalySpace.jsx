import { OrbitControls, Sparkles, Text } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useMemo, useState } from 'react';

function normalize(users) {
  const maxLogin = Math.max(...users.map((u) => u.login_deviation || 1), 1);
  const maxData = Math.max(...users.map((u) => u.data_deviation || 1), 1);
  const maxSens = 4;

  return users.map((u) => ({
    ...u,
    x: ((u.login_deviation || 0) / maxLogin) * 4 - 2,
    y: ((u.data_deviation || 0) / maxData) * 4 - 2,
    z: ((u.file_sensitivity || 1) / maxSens) * 4 - 2,
  }));
}

export function AnomalySpace({ users = [] }) {
  const [hovered, setHovered] = useState(null);
  const points = useMemo(() => normalize(users.slice(0, 180)), [users]);

  return (
    <div className="relative h-[470px] w-full overflow-hidden rounded-[20px] border border-slate-200 bg-white/80 shadow-soft">
      <Canvas camera={{ position: [4.8, 4.1, 5.4], fov: 48 }}>
        <ambientLight intensity={0.64} />
        <directionalLight position={[5, 6, 5]} intensity={1.2} />
        <Sparkles count={110} scale={[5.3, 5.3, 5.3]} size={1.35} speed={0.25} color="#93c5fd" />

        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[4.6, 4.6, 4.6]} />
          <meshStandardMaterial color="#c7d2fe" wireframe opacity={0.12} transparent />
        </mesh>

        <Text position={[2.7, -2.4, -2.2]} fontSize={0.2} color="#64748b">Login Deviation</Text>
        <Text position={[-2.5, 2.5, -2.2]} fontSize={0.2} color="#64748b">Data Usage Deviation</Text>
        <Text position={[-2.2, -2.4, 2.5]} fontSize={0.2} color="#64748b">File Sensitivity</Text>

        {points.map((point) => {
          let color = '#06B6D4';
          if (point.risk_score >= 75) color = '#EF4444';
          else if (point.risk_score >= 55) color = '#F59E0B';

          return (
            <mesh
              key={point.user_id}
              position={[point.x, point.y, point.z]}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHovered(point);
              }}
              onPointerOut={() => setHovered(null)}
            >
              <sphereGeometry args={[0.1, 18, 18]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.24} />
            </mesh>
          );
        })}

        <OrbitControls enableZoom autoRotate autoRotateSpeed={0.1} />
      </Canvas>

      {hovered ? (
        <div className="pointer-events-none absolute right-4 top-4 w-64 rounded-[20px] border border-white/80 bg-white/95 p-4 text-sm shadow-soft backdrop-blur">
          <p className="font-semibold text-slate-900">{hovered.user_id}</p>
          <p className="text-slate-600">Risk: {hovered.risk_score.toFixed(1)}</p>
          <p className="text-slate-600">Role: {hovered.role}</p>
          <p className="mt-1 text-slate-500">{hovered.explanation}</p>
        </div>
      ) : null}
    </div>
  );
}
