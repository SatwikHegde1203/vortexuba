import { Billboard, Float, MeshDistortMaterial, OrbitControls, Sparkles, Text } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useTheme } from '../../context/ThemeContext';

function BackgroundGeometry({ isDark }) {
  const a = useRef();
  const b = useRef();

  useFrame((_, delta) => {
    if (a.current) {
      a.current.rotation.x += delta * 0.06;
      a.current.rotation.y += delta * 0.09;
    }
    if (b.current) {
      b.current.rotation.x -= delta * 0.05;
      b.current.rotation.z += delta * 0.07;
    }
  });

  return (
    <>
      <mesh ref={a} position={[-9, 5, -16]}>
        <dodecahedronGeometry args={[2.6, 0]} />
        <meshStandardMaterial color={isDark ? '#64748b' : '#cbd5ff'} wireframe transparent opacity={isDark ? 0.22 : 0.15} />
      </mesh>
      <mesh ref={b} position={[9, -4, -18]}>
        <torusKnotGeometry args={[2.2, 0.5, 120, 14]} />
        <meshStandardMaterial color={isDark ? '#0ea5e9' : '#b9eaf4'} wireframe transparent opacity={isDark ? 0.18 : 0.12} />
      </mesh>
    </>
  );
}

function CameraRig({ activeModuleId, positionsRef, zoomLevel, mouseRef }) {
  const { camera } = useThree();
  const lookAt = useRef(new THREE.Vector3(0, 0, 0));

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const activePos = activeModuleId ? positionsRef.current[activeModuleId] : null;

    const defaultOrbit = new THREE.Vector3(
      Math.cos(t * 0.08) * 11.5,
      3 + Math.sin(t * 0.18) * 0.8,
      Math.sin(t * 0.08) * 11.5
    );

    let desiredPos = defaultOrbit;
    let desiredLookAt = new THREE.Vector3(0, 0, 0);

    if (activePos) {
      const target = new THREE.Vector3(activePos.x, activePos.y, activePos.z);
      const angle = t * 0.24;
      const offset = new THREE.Vector3(Math.cos(angle), 0.35 + Math.sin(t * 0.25) * 0.1, Math.sin(angle)).normalize();
      desiredPos = target.clone().add(offset.multiplyScalar(zoomLevel));
      desiredLookAt = target.clone();
    }

    desiredPos.x += mouseRef.current.x * 0.45;
    desiredPos.y += mouseRef.current.y * 0.25;

    camera.position.lerp(desiredPos, 0.04);
    lookAt.current.lerp(desiredLookAt, 0.045);
    camera.lookAt(lookAt.current);
  });

  return null;
}

function OrbitRing({ module }) {
  return (
    <group rotation={module.ringTilt}>
      <mesh>
        <torusGeometry args={[module.radius, 0.012, 8, 220]} />
        <meshBasicMaterial color="#c7d2fe" transparent opacity={0.22} />
      </mesh>
    </group>
  );
}

function PlanetSystem({ modules, activeModuleId, hoveredId, setHoveredId, onSelect, positionsRef, isDark }) {
  const refs = useRef({});

  useFrame((state) => {
    const t = state.clock.elapsedTime;

    modules.forEach((module) => {
      const ref = refs.current[module.id];
      if (!ref) return;

      const hoverSlow = hoveredId === module.id ? 0.2 : 1;
      const ang = t * module.speed * hoverSlow + module.phase;

      const x = Math.cos(ang) * module.radius;
      const z = Math.sin(ang) * module.radius;
      const y = Math.sin(ang * 1.7) * 0.65;

      ref.position.set(x, y, z);
      ref.rotation.y += 0.0028;
      positionsRef.current[module.id] = { x, y, z };

      const scaleTarget = activeModuleId === module.id ? 1.26 : hoveredId === module.id ? 1.12 : 1;
      ref.scale.lerp(new THREE.Vector3(scaleTarget, scaleTarget, scaleTarget), 0.08);
    });
  });

  return (
    <>
      {modules.map((module) => {
        const active = activeModuleId === module.id;
        const hovered = hoveredId === module.id;

        return (
          <group
            key={module.id}
            ref={(el) => {
              refs.current[module.id] = el;
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredId(module.id);
            }}
            onPointerOut={() => setHoveredId(null)}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(module.id);
            }}
          >
            <mesh>
              <sphereGeometry args={[module.size, 32, 32]} />
              <meshStandardMaterial
                color={module.color}
                emissive={module.color}
                emissiveIntensity={active ? 0.78 : hovered ? 0.42 : 0.2}
                roughness={0.25}
                metalness={0.12}
              />
            </mesh>
            {!active ? (
              <Billboard position={[0, module.size + 0.35, 0]} follow>
                <Text
                  fontSize={0.13}
                  color={isDark ? '#cbd5e1' : hovered ? '#111827' : '#64748b'}
                  anchorX="center"
                  anchorY="middle"
                >
                  {module.label}
                </Text>
              </Billboard>
            ) : null}
          </group>
        );
      })}
    </>
  );
}

function CoreEngine() {
  const coreRef = useRef();

  useFrame((_, delta) => {
    if (!coreRef.current) return;
    coreRef.current.rotation.y += delta * 0.18;
  });

  return (
    <group>
      <pointLight intensity={1.9} distance={28} color="#6366F1" />
      <Float speed={1.0} rotationIntensity={0.3} floatIntensity={0.7}>
        <mesh ref={coreRef}>
          <sphereGeometry args={[1.15, 42, 42]} />
          <MeshDistortMaterial color="#6366F1" distort={0.28} speed={1.35} roughness={0.2} metalness={0.3} />
        </mesh>
      </Float>
      <Text position={[0, -1.95, 0]} fontSize={0.25} color="#111827" anchorX="center" anchorY="middle">
        Behavior Intelligence Engine
      </Text>
    </group>
  );
}

export function UniverseCanvas({ modules, activeModuleId, onPlanetSelect, zoomLevel, hoveredId, setHoveredId }) {
  const { isDark } = useTheme();
  const positionsRef = useRef({});
  const mouseRef = useRef({ x: 0, y: 0 });

  const onPointerMove = (event) => {
    const x = (event.clientX / window.innerWidth - 0.5) * 2;
    const y = (event.clientY / window.innerHeight - 0.5) * 2;
    mouseRef.current = { x, y };
  };

  const rings = useMemo(() => modules.map((m) => ({ ...m })), [modules]);

  const backgroundColor = isDark ? '#0b1220' : '#f3f6ff';
  const fogFar = isDark ? 44 : 38;
  const sparkColor = isDark ? '#60a5fa' : '#a5b4fc';

  return (
    <div className="relative h-[84vh] w-full overflow-hidden rounded-[28px] border border-white/80 bg-white/35 shadow-lift backdrop-blur-2xl" onMouseMove={onPointerMove}>
      <Canvas camera={{ position: [10, 5, 10], fov: 45 }}>
        <color attach="background" args={[backgroundColor]} />
        <fog attach="fog" args={[backgroundColor, 13, fogFar]} />

        <ambientLight intensity={isDark ? 0.58 : 0.78} />
        <directionalLight intensity={isDark ? 0.85 : 1.0} position={[8, 10, 8]} />

        <Sparkles count={230} size={2.0} speed={0.18} scale={[38, 22, 32]} color={sparkColor} />
        <BackgroundGeometry isDark={isDark} />

        <CoreEngine />
        {rings.map((ring) => (
          <OrbitRing key={`ring-${ring.id}`} module={ring} />
        ))}

        <PlanetSystem
          modules={modules}
          activeModuleId={activeModuleId}
          hoveredId={hoveredId}
          setHoveredId={setHoveredId}
          onSelect={onPlanetSelect}
          positionsRef={positionsRef}
          isDark={isDark}
        />

        <CameraRig
          activeModuleId={activeModuleId}
          positionsRef={positionsRef}
          zoomLevel={zoomLevel}
          mouseRef={mouseRef}
        />

        <OrbitControls enablePan={false} enableRotate={false} enableZoom={false} />
      </Canvas>
    </div>
  );
}
