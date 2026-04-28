import { OrbitControls, Sparkles, Text } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useMemo, useState } from 'react';

function normalize(users) {
  const maxLogin = Math.max(...users.map((u) => u.login_deviation || 1), 1);
  const maxData = Math.max(...users.map((u) => u.data_deviation || 1), 1);
  const maxSens = 4;

  return users.map((u) => ({
    ...u,
    x: ((u.login_deviation || 0) / maxLogin) * 3.2 - 1.6,
    y: ((u.data_deviation || 0) / maxData) * 3.2 - 1.6,
    z: ((u.file_sensitivity || 1) / maxSens) * 3.2 - 1.6,
  }));
}

export function AnomalyScatterPanel3D({ users = [] }) {
  const [hovered, setHovered] = useState(null);
  const points = useMemo(() => normalize(users.slice(0, 120)), [users]);

  return (
    <div className="relative h-[340px] rounded-[20px] border border-slate-200 bg-white/80">
      <Canvas camera={{ position: [3.8, 3.2, 4.2], fov: 50 }}>
        <ambientLight intensity={0.65} />
        <directionalLight position={[4, 4, 5]} intensity={1.0} />
        <Sparkles count={70} size={1.1} speed={0.25} scale={[5, 5, 5]} color="#bfdbfe" />

        <mesh>
          <boxGeometry args={[3.4, 3.4, 3.4]} />
          <meshStandardMaterial color="#cbd5ff" wireframe transparent opacity={0.15} />
        </mesh>

        <Text position={[2.0, -1.7, -1.6]} fontSize={0.16} color="#64748b">Login</Text>
        <Text position={[-1.8, 1.8, -1.6]} fontSize={0.16} color="#64748b">Data</Text>
        <Text position={[-1.5, -1.7, 2.0]} fontSize={0.16} color="#64748b">Sensitivity</Text>

        {points.map((p) => {
          let color = '#06B6D4';
          if (p.risk_score >= 75) color = '#EF4444';
          else if (p.risk_score >= 55) color = '#F59E0B';

          return (
            <mesh
              key={p.user_id}
              position={[p.x, p.y, p.z]}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHovered(p);
              }}
              onPointerOut={() => setHovered(null)}
            >
              <sphereGeometry args={[0.07, 16, 16]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.22} />
            </mesh>
          );
        })}

        <OrbitControls autoRotate autoRotateSpeed={0.12} />
      </Canvas>

      {hovered ? (
        <div className="pointer-events-none absolute right-3 top-3 w-56 rounded-xl2 border border-slate-200 bg-white/95 p-3 text-xs shadow-soft">
          <p className="font-semibold text-slate-900">{hovered.user_id}</p>
          <p className="text-slate-600">Risk {hovered.risk_score.toFixed(1)}</p>
          <p className="text-slate-500">{hovered.explanation}</p>
        </div>
      ) : null}
    </div>
  );
}
