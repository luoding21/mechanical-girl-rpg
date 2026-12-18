import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../../store/useGameStore';
import { getBodyFrameScale, VisualStyle } from '../../types/parts';

const STYLE_COLOR: Record<VisualStyle, { color: string; emissive?: string }> = {
  raw_brass: { color: '#c49646' },
  heavy_armor: { color: '#475569' },
  sleek_alloy: { color: '#94a3b8' },
  magic_arcane: { color: '#7dd3fc', emissive: '#38bdf8' },
  bionic_low: { color: '#e5c6b3' },
  bionic_high: { color: '#f7d7c4' },
};

function ModularDollMesh() {
  const { character, derived } = useGameStore();

  const rootRef = useRef<THREE.Group>(null);
  const chestGroupRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const hairBackRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const windKeyRef = useRef<THREE.Group>(null);
  const magicRingRef = useRef<THREE.Mesh>(null);

  const frameScale = getBodyFrameScale(derived.dominantFrame);

  const { chest, waist, hip, limb } = derived.bodyVolume;
  const torsoStyle =
    character.parts.skin_torso?.visualStyle ??
    character.parts.skel_torso?.visualStyle ??
    'raw_brass';
  const headStyle = character.parts.skin_head_neck?.visualStyle ?? 'bionic_low';
  const leftArmStyle = character.parts.base_arm_left?.visualStyle ?? 'raw_brass';
  const rightArmStyle = character.parts.base_arm_right?.visualStyle ?? 'raw_brass';
  const legStyle = character.parts.base_leg_left?.visualStyle ?? 'raw_brass';

  const isStiff = derived.isConsciousStiff;
  const isOverclock = character.coreOs.mode === 'combat_overclock';
  const heat = character.systems.heat;
  const hasMagic = character.systems.magicInstalled;
  const isClockwork = character.systems.powerHeartType === 'clockwork';

  // 次级物理微动 + 状态联动呼吸起伏
  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const aliveFactor = isStiff ? 0 : isOverclock ? 0.15 : 1.0;

    if (rootRef.current) {
      rootRef.current.position.y = -0.95 + Math.sin(t * 1.6) * 0.018 * aliveFactor;
    }
    if (chestGroupRef.current) {
      const breath = 1 + Math.sin(t * 2.1) * 0.025 * aliveFactor;
      chestGroupRef.current.scale.set(1, breath, breath);
    }
    if (headRef.current) {
      headRef.current.rotation.z = Math.sin(t * 0.9) * 0.045 * aliveFactor;
      headRef.current.rotation.y = Math.sin(t * 0.65) * 0.08 * aliveFactor;
    }
    if (hairBackRef.current) {
      // 发丝延迟次级晃动
      hairBackRef.current.rotation.z = Math.sin(t * 1.4 - 0.5) * 0.06 * aliveFactor;
    }
    if (leftArmRef.current && rightArmRef.current) {
      const sway = Math.sin(t * 1.5) * 0.04 * aliveFactor;
      leftArmRef.current.rotation.z = 0.12 + sway;
      rightArmRef.current.rotation.z = -0.12 - sway;
    }
    if (windKeyRef.current && isClockwork && !isStiff) {
      windKeyRef.current.rotation.z = t * 0.8;
    }
    if (magicRingRef.current && hasMagic) {
      magicRingRef.current.rotation.y = t * 1.1;
      magicRingRef.current.rotation.z = Math.sin(t) * 0.15;
    }
  });

  const waistScaleX = Math.max(0.68, 0.92 + waist * 0.22);
  const chestRadius = Math.max(0.11, 0.16 + chest * 0.075);
  const hipScaleX = Math.max(0.88, 1.0 + hip * 0.28);
  const limbRadius = Math.max(0.065, 0.085 + limb * 0.03);

  return (
    <group ref={rootRef} scale={[frameScale, frameScale, frameScale]}>
      {/* 头部与长发（次级晃动） */}
      <group ref={headRef} position={[0, 1.68, 0]}>
        <mesh>
          <sphereGeometry args={[0.24, 24, 24]} />
          <meshToonMaterial color={STYLE_COLOR[headStyle].color} />
        </mesh>
        {/* 眼部光学刻度 */}
        <mesh position={[-0.08, 0.02, 0.21]}>
          <sphereGeometry args={[0.032, 12, 12]} />
          <meshStandardMaterial
            color={isOverclock ? '#f43f5e' : '#38bdf8'}
            emissive={isOverclock ? '#f43f5e' : '#38bdf8'}
            emissiveIntensity={1.6}
          />
        </mesh>
        <mesh position={[0.08, 0.02, 0.21]}>
          <sphereGeometry args={[0.032, 12, 12]} />
          <meshStandardMaterial
            color={isOverclock ? '#f43f5e' : '#38bdf8'}
            emissive={isOverclock ? '#f43f5e' : '#38bdf8'}
            emissiveIntensity={1.6}
          />
        </mesh>
        {/* 发冠与后发 */}
        <mesh position={[0, 0.06, -0.02]}>
          <sphereGeometry args={[0.255, 20, 20, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshToonMaterial color="#1e293b" />
        </mesh>
        <mesh ref={hairBackRef} position={[0, -0.22, -0.18]}>
          <coneGeometry args={[0.24, 0.65, 16]} />
          <meshToonMaterial color="#1e293b" />
        </mesh>
      </group>

      {/* 颈部关节环 */}
      <mesh position={[0, 1.4, 0]}>
        <cylinderGeometry args={[0.065, 0.075, 0.14, 16]} />
        <meshStandardMaterial color="#b8892d" metalness={0.75} roughness={0.3} />
      </mesh>

      {/* 胸腹躯干（随呼吸起伏 + 丰腴形态键） */}
      <group ref={chestGroupRef} position={[0, 1.06, 0]}>
        {/* 上胸腔 */}
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[0.22, 0.17 * waistScaleX, 0.36, 20]} />
          <meshToonMaterial color={STYLE_COLOR[torsoStyle].color} />
        </mesh>
        {/* 胸部曲线（受 chest 形态键驱动） */}
        <mesh position={[-0.1, 0.14, 0.16]}>
          <sphereGeometry args={[chestRadius, 18, 18]} />
          <meshToonMaterial color={STYLE_COLOR[torsoStyle].color} />
        </mesh>
        <mesh position={[0.1, 0.14, 0.16]}>
          <sphereGeometry args={[chestRadius, 18, 18]} />
          <meshToonMaterial color={STYLE_COLOR[torsoStyle].color} />
        </mesh>
        {/* 胸口核心炉能量视窗（高温泛红光） */}
        <mesh position={[0, 0.15, 0.21]}>
          <torusGeometry args={[0.055, 0.012, 10, 24]} />
          <meshStandardMaterial
            color={heat >= 75 ? '#ef4444' : '#d4a84f'}
            emissive={heat >= 50 ? '#ef4444' : '#38bdf8'}
            emissiveIntensity={heat >= 75 ? 2.2 : 0.9}
          />
        </mesh>
        {/* 纤腰段 */}
        <mesh position={[0, -0.14, 0]}>
          <cylinderGeometry args={[0.165 * waistScaleX, 0.19 * hipScaleX, 0.22, 20]} />
          <meshToonMaterial color={STYLE_COLOR[torsoStyle].color} />
        </mesh>
        {/* 背部发条钥匙（仅发条动力显示，360° 旋转可见！） */}
        {isClockwork && (
          <group ref={windKeyRef} position={[0, 0.08, -0.26]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 0.12, 12]} />
              <meshStandardMaterial color="#e6c57a" metalness={0.85} roughness={0.25} />
            </mesh>
            <mesh position={[-0.07, 0, -0.05]}>
              <torusGeometry args={[0.05, 0.014, 10, 20]} />
              <meshStandardMaterial color="#e6c57a" metalness={0.85} roughness={0.25} />
            </mesh>
            <mesh position={[0.07, 0, -0.05]}>
              <torusGeometry args={[0.05, 0.014, 10, 20]} />
              <meshStandardMaterial color="#e6c57a" metalness={0.85} roughness={0.25} />
            </mesh>
          </group>
        )}
      </group>

      {/* 骨盆与臀部（受 hip 形态键驱动） */}
      <mesh position={[0, 0.78, 0]} scale={[hipScaleX, 1, 1 + hip * 0.25]}>
        <sphereGeometry args={[0.23, 20, 20]} />
        <meshToonMaterial color={STYLE_COLOR[torsoStyle].color} />
      </mesh>

      {/* 左臂（支持不对称材质） */}
      <group ref={leftArmRef} position={[-0.31, 1.24, 0]}>
        <mesh position={[0, -0.26, 0]}>
          <capsuleGeometry args={[limbRadius, 0.48, 8, 16]} />
          <meshToonMaterial color={STYLE_COLOR[leftArmStyle].color} />
        </mesh>
      </group>

      {/* 右臂（支持不对称材质，如高阶重装炮臂） */}
      <group ref={rightArmRef} position={[0.31, 1.24, 0]}>
        <mesh position={[0, -0.26, 0]}>
          <capsuleGeometry args={[limbRadius, 0.48, 8, 16]} />
          <meshToonMaterial color={STYLE_COLOR[rightArmStyle].color} />
        </mesh>
      </group>

      {/* 左/右下肢 */}
      <mesh position={[-0.13, 0.32, 0]}>
        <capsuleGeometry args={[0.088, 0.68, 8, 16]} />
        <meshToonMaterial color={STYLE_COLOR[legStyle].color} />
      </mesh>
      <mesh position={[0.13, 0.32, 0]}>
        <capsuleGeometry args={[0.088, 0.68, 8, 16]} />
        <meshToonMaterial color={STYLE_COLOR[legStyle].color} />
      </mesh>

      {/* 魔导回路激活时的悬浮魔纹环 */}
      {hasMagic && (
        <mesh ref={magicRingRef} position={[0, 1.05, 0]} rotation={[Math.PI / 2.2, 0, 0]}>
          <torusGeometry args={[0.58, 0.012, 8, 48]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#a855f7"
            emissiveIntensity={2.0}
          />
        </mesh>
      )}

      {/* 底座黄铜法阵圆台 */}
      <mesh position={[0, -0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.45, 0.62, 36]} />
        <meshStandardMaterial
          color="#b8892d"
          emissive="#8f661d"
          emissiveIntensity={0.4}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

export function DollViewport3D() {
  const { derived, character } = useGameStore();
  return (
    <div className="relative w-full h-[460px] rounded-lg border border-brass-500/35 bg-gradient-to-b from-[#0d1424] via-[#0a0f1a] to-[#070a12] overflow-hidden">
      <Canvas camera={{ position: [0, 0.35, 3.1], fov: 42 }}>
        <ambientLight intensity={0.75} />
        <directionalLight position={[3, 5, 4]} intensity={1.3} color="#fde68a" />
        <directionalLight position={[-3, 2, -3]} intensity={0.7} color="#38bdf8" />
        <ModularDollMesh />
        <OrbitControls enablePan={false} minDistance={1.9} maxDistance={4.8} />
      </Canvas>

      {/* 左上角实时形态参数叠层 */}
      <div className="absolute top-3 left-3 text-[11px] font-mono bg-slate-950/80 border border-brass-500/30 rounded px-2.5 py-1.5 space-y-0.5 pointer-events-none">
        <div className="text-brass-300 font-semibold">3D 三渲二 · 360° 拖拽检视</div>
        <div className="text-slate-300">
          体型：{derived.estimatedHeightCm}cm · {derived.totalWeightKg}kg
        </div>
        <div className="text-sky-300">
          形态键：胸 {derived.bodyVolume.chest.toFixed(1)} / 腰 {derived.bodyVolume.waist.toFixed(1)} / 臀{' '}
          {derived.bodyVolume.hip.toFixed(1)}
        </div>
        <div className="text-slate-400">
          动态：{derived.isConsciousStiff ? '僵直锁死' : character.coreOs.mode === 'combat_overclock' ? '静默超频' : '呼吸与次级微晃开启'}
        </div>
      </div>

      {/* 高温喷汽提示角标 */}
      {character.systems.heat >= 75 && (
        <div className="absolute bottom-3 left-3 text-xs px-2.5 py-1 rounded bg-rose-950/85 border border-rose-500/60 text-rose-200 animate-pulse">
          核心炉过热 ({character.systems.heat}/100) · 肩背排压阀喷汽中
        </div>
      )}
    </div>
  );
}
