import { Html, OrbitControls } from '@react-three/drei';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { ArrowLeft, ChevronDown, RotateCcw, Wrench } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { evaluateInstallChecks } from '../../engine/actionResolver';
import { evaluatePartCompatibility, getAnchorGrades } from '../../engine/compatibility';
import { useGameStore } from '../../store/useGameStore';
import {
  AccessoryGroupId,
  getBodyFrameScale,
  PartItem,
  StandardSlotId,
  VisualStyle,
} from '../../types/parts';
import { formatDisguise, formatFrame, formatGrade, formatHeartType } from '../../utils/formatters';

/** 纯粹 1 对 1 的由外而内 5 层剥洋葱深度（Shift + 向上滚往里潜入） */
type DepthLayer = 1 | 2 | 3 | 4 | 5;

const DEPTH_LABELS: Record<DepthLayer, { code: string; short: string; title: string }> = {
  1: { code: 'L1', short: '表皮与外置', title: '仿生表皮 · 发丝 · 外置配件' },
  2: { code: 'L2', short: '柔体填充', title: '胸/下躯感官柔体填充 · 四肢软组织' },
  3: { code: 'L3', short: '机械基底', title: '三段主内构 · 头颅手足 · 前后亲密总成' },
  4: { code: 'L4', short: '全身管网', title: '电控 · 传动 · 魔导 · 散热 · 微循环' },
  5: { code: 'L5', short: '深层核心', title: '颅腔核心/编码器 · 胸腔心核 · 骨盆分泌泵' },
};

interface DirectSlotAnchor {
  slotId: StandardSlotId | AccessoryGroupId | 'custom';
  layer: DepthLayer;
  slotLabel: string;
  anchor: [number, number, number];
  side: 'left' | 'right';
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  isAccessoryGroup?: boolean;
  isCustom?: boolean;
}

/** 每一个 3D 空间直点部位严格 1 对 1 映射至单个独立槽位 */
const SLOT_ANCHORS: Record<string, DirectSlotAnchor> = {
  // === L1 · 表皮、发丝与外置挂件 ===
  bionic_hair: {
    slotId: 'bionic_hair',
    layer: 1,
    slotLabel: '仿生发丝',
    anchor: [-0.22, 0.85, -0.05],
    side: 'left',
    cameraPos: [-0.55, 0.78, 1.75],
    cameraTarget: [0, 0.72, 0],
  },
  skin_head_neck: {
    slotId: 'skin_head_neck',
    layer: 1,
    slotLabel: '头颈表皮',
    anchor: [0.16, 0.72, 0.2],
    side: 'right',
    cameraPos: [0.4, 0.7, 1.65],
    cameraTarget: [0, 0.7, 0],
  },
  skin_torso: {
    slotId: 'skin_torso',
    layer: 1,
    slotLabel: '胸腹表皮',
    anchor: [0.2, 0.2, 0.2],
    side: 'right',
    cameraPos: [0.45, 0.22, 1.75],
    cameraTarget: [0, 0.16, 0],
  },
  skin_pelvis_intimate: {
    slotId: 'skin_pelvis_intimate',
    layer: 1,
    slotLabel: '腰臀表皮',
    anchor: [-0.2, -0.14, 0.22],
    side: 'left',
    cameraPos: [-0.45, -0.12, 1.75],
    cameraTarget: [0, -0.14, 0],
  },
  skin_arm_left: {
    slotId: 'skin_arm_left',
    layer: 1,
    slotLabel: '左上肢表皮',
    anchor: [-0.36, 0.12, 0.06],
    side: 'left',
    cameraPos: [-0.95, 0.18, 1.8],
    cameraTarget: [-0.3, 0.1, 0],
  },
  skin_arm_right: {
    slotId: 'skin_arm_right',
    layer: 1,
    slotLabel: '右上肢表皮',
    anchor: [0.36, 0.12, 0.06],
    side: 'right',
    cameraPos: [0.95, 0.18, 1.8],
    cameraTarget: [0.3, 0.1, 0],
  },
  skin_leg_left: {
    slotId: 'skin_leg_left',
    layer: 1,
    slotLabel: '左下肢表皮',
    anchor: [-0.18, -0.52, 0.1],
    side: 'left',
    cameraPos: [-0.7, -0.45, 1.9],
    cameraTarget: [-0.14, -0.52, 0],
  },
  skin_leg_right: {
    slotId: 'skin_leg_right',
    layer: 1,
    slotLabel: '右下肢表皮',
    anchor: [0.18, -0.52, 0.1],
    side: 'right',
    cameraPos: [0.7, -0.45, 1.9],
    cameraTarget: [0.14, -0.52, 0],
  },
  acc_stealth_anti_detect: {
    slotId: 'acc_stealth_anti_detect',
    layer: 1,
    slotLabel: '隐匿屏蔽配件',
    anchor: [-0.26, -0.02, 0.18],
    side: 'left',
    cameraPos: [-0.75, 0.02, 1.7],
    cameraTarget: [-0.18, -0.02, 0],
    isAccessoryGroup: true,
  },
  acc_power_cooling: {
    slotId: 'acc_power_cooling',
    layer: 1,
    slotLabel: '动力辅助挂件',
    anchor: [0.26, -0.02, -0.14],
    side: 'right',
    cameraPos: [0.75, 0.02, -1.7],
    cameraTarget: [0.18, -0.02, 0],
    isAccessoryGroup: true,
  },
  acc_sensory_erotic: {
    slotId: 'acc_sensory_erotic',
    layer: 1,
    slotLabel: '感官情色配件',
    anchor: [0.22, 0.12, 0.18],
    side: 'right',
    cameraPos: [0.6, 0.14, 1.75],
    cameraTarget: [0, 0.1, 0],
    isAccessoryGroup: true,
  },
  acc_weapon_exotic: {
    slotId: 'acc_weapon_exotic',
    layer: 1,
    slotLabel: '武装奇异配件',
    anchor: [0.36, 0.04, 0.12],
    side: 'right',
    cameraPos: [0.85, 0.08, 1.85],
    cameraTarget: [0.2, 0.05, 0],
    isAccessoryGroup: true,
  },
  acc_utility_storage: {
    slotId: 'acc_utility_storage',
    layer: 1,
    slotLabel: '通用储物挂件',
    anchor: [-0.26, -0.14, 0.16],
    side: 'left',
    cameraPos: [-0.7, -0.1, 1.8],
    cameraTarget: [-0.15, -0.12, 0],
    isAccessoryGroup: true,
  },
  custom: {
    slotId: 'custom',
    layer: 1,
    slotLabel: '自定义奇异槽位',
    anchor: [0.18, 0.88, -0.05],
    side: 'right',
    cameraPos: [0.55, 0.82, 1.85],
    cameraTarget: [0, 0.72, 0],
    isCustom: true,
  },

  // === L2 · 柔体填充层（表皮下独立一层） ===
  pad_chest: {
    slotId: 'pad_chest',
    layer: 2,
    slotLabel: '胸部感官填充',
    anchor: [0.14, 0.28, 0.22],
    side: 'right',
    cameraPos: [0.42, 0.28, 1.6],
    cameraTarget: [0, 0.24, 0],
  },
  pad_hip: {
    slotId: 'pad_hip',
    layer: 2,
    slotLabel: '下躯感官柔体填充',
    anchor: [0.16, -0.14, -0.22],
    side: 'right',
    cameraPos: [0.5, -0.12, -1.65],
    cameraTarget: [0, -0.14, 0],
  },
  pad_arm_left: {
    slotId: 'pad_arm_left',
    layer: 2,
    slotLabel: '左上肢软组织',
    anchor: [-0.36, 0.12, 0.06],
    side: 'left',
    cameraPos: [-0.95, 0.18, 1.75],
    cameraTarget: [-0.3, 0.1, 0],
  },
  pad_arm_right: {
    slotId: 'pad_arm_right',
    layer: 2,
    slotLabel: '右上肢软组织',
    anchor: [0.36, 0.12, 0.06],
    side: 'right',
    cameraPos: [0.95, 0.18, 1.75],
    cameraTarget: [0.3, 0.1, 0],
  },
  pad_leg_left: {
    slotId: 'pad_leg_left',
    layer: 2,
    slotLabel: '左下肢软组织',
    anchor: [-0.18, -0.52, 0.1],
    side: 'left',
    cameraPos: [-0.7, -0.45, 1.85],
    cameraTarget: [-0.14, -0.52, 0],
  },
  pad_leg_right: {
    slotId: 'pad_leg_right',
    layer: 2,
    slotLabel: '右下肢软组织',
    anchor: [0.18, -0.52, 0.1],
    side: 'right',
    cameraPos: [0.7, -0.45, 1.85],
    cameraTarget: [0.14, -0.52, 0],
  },

  // === L3 · 机械基底、三段内构与前后分离亲密总成 ===
  base_head: {
    slotId: 'base_head',
    layer: 3,
    slotLabel: '头颅基底',
    anchor: [-0.16, 0.76, 0.18],
    side: 'left',
    cameraPos: [-0.4, 0.74, 1.6],
    cameraTarget: [0, 0.72, 0],
  },
  skel_torso: {
    slotId: 'skel_torso',
    layer: 3,
    slotLabel: '胸腔主底盘',
    anchor: [0.18, 0.24, 0.18],
    side: 'right',
    cameraPos: [0.5, 0.24, 1.7],
    cameraTarget: [0, 0.22, 0],
  },
  chassis_waist: {
    slotId: 'chassis_waist',
    layer: 3,
    slotLabel: '腰腹联动枢纽',
    anchor: [-0.15, 0.0, 0.16],
    side: 'left',
    cameraPos: [-0.45, 0.02, 1.6],
    cameraTarget: [0, 0.0, 0],
  },
  skel_pelvis: {
    slotId: 'skel_pelvis',
    layer: 3,
    slotLabel: '骨盆胯部底盘',
    anchor: [0.18, -0.14, 0.16],
    side: 'right',
    cameraPos: [0.5, -0.12, 1.65],
    cameraTarget: [0, -0.14, 0],
  },
  intimate_front: {
    slotId: 'intimate_front',
    layer: 3,
    slotLabel: '前方亲密总成',
    anchor: [0, -0.25, 0.22],
    side: 'right',
    cameraPos: [0.28, -0.24, 1.45],
    cameraTarget: [0, -0.24, 0],
  },
  intimate_rear: {
    slotId: 'intimate_rear',
    layer: 3,
    slotLabel: '后方通道总成',
    anchor: [0, -0.23, -0.22],
    side: 'left',
    cameraPos: [-0.28, -0.22, -1.45],
    cameraTarget: [0, -0.22, 0],
  },
  base_arm_left: {
    slotId: 'base_arm_left',
    layer: 3,
    slotLabel: '左臂机械基底',
    anchor: [-0.36, 0.14, 0.06],
    side: 'left',
    cameraPos: [-0.95, 0.18, 1.75],
    cameraTarget: [-0.3, 0.12, 0],
  },
  base_arm_right: {
    slotId: 'base_arm_right',
    layer: 3,
    slotLabel: '右臂机械基底',
    anchor: [0.36, 0.14, 0.06],
    side: 'right',
    cameraPos: [0.95, 0.18, 1.75],
    cameraTarget: [0.3, 0.12, 0],
  },
  base_hand_left: {
    slotId: 'base_hand_left',
    layer: 3,
    slotLabel: '左手机械基底',
    anchor: [-0.34, -0.28, 0.08],
    side: 'left',
    cameraPos: [-0.85, -0.2, 1.65],
    cameraTarget: [-0.3, -0.28, 0],
  },
  base_hand_right: {
    slotId: 'base_hand_right',
    layer: 3,
    slotLabel: '右手机械基底',
    anchor: [0.34, -0.28, 0.08],
    side: 'right',
    cameraPos: [0.85, -0.2, 1.65],
    cameraTarget: [0.3, -0.28, 0],
  },
  base_leg_left: {
    slotId: 'base_leg_left',
    layer: 3,
    slotLabel: '左腿机械基底',
    anchor: [-0.18, -0.52, 0.08],
    side: 'left',
    cameraPos: [-0.7, -0.45, 1.85],
    cameraTarget: [-0.14, -0.52, 0],
  },
  base_leg_right: {
    slotId: 'base_leg_right',
    layer: 3,
    slotLabel: '右腿机械基底',
    anchor: [0.18, -0.52, 0.08],
    side: 'right',
    cameraPos: [0.7, -0.45, 1.85],
    cameraTarget: [0.14, -0.52, 0],
  },
  base_foot_left: {
    slotId: 'base_foot_left',
    layer: 3,
    slotLabel: '左足机械基底',
    anchor: [-0.16, -0.96, 0.1],
    side: 'left',
    cameraPos: [-0.65, -0.82, 1.75],
    cameraTarget: [-0.12, -0.94, 0],
  },
  base_foot_right: {
    slotId: 'base_foot_right',
    layer: 3,
    slotLabel: '右足机械基底',
    anchor: [0.16, -0.96, 0.1],
    side: 'right',
    cameraPos: [0.65, -0.82, 1.75],
    cameraTarget: [0.12, -0.94, 0],
  },

  // === L4 · 全身管网与微循环 ===
  elec_bus: {
    slotId: 'elec_bus',
    layer: 4,
    slotLabel: '全身电控总线',
    anchor: [-0.12, 0.36, 0.12],
    side: 'left',
    cameraPos: [-0.55, 0.3, 1.85],
    cameraTarget: [0, 0.25, 0],
  },
  magic_circuit: {
    slotId: 'magic_circuit',
    layer: 4,
    slotLabel: '全身魔导回路',
    anchor: [0.16, 0.14, 0.14],
    side: 'right',
    cameraPos: [0.55, 0.16, 1.85],
    cameraTarget: [0, 0.12, 0],
  },
  power_transmission: {
    slotId: 'power_transmission',
    layer: 4,
    slotLabel: '动力传导与润滑管网',
    anchor: [-0.14, -0.28, 0.12],
    side: 'left',
    cameraPos: [-0.55, -0.22, 1.9],
    cameraTarget: [0, -0.25, 0],
  },
  cooling_system: {
    slotId: 'cooling_system',
    layer: 4,
    slotLabel: '散热与排压管路',
    anchor: [0.14, 0.28, -0.14],
    side: 'right',
    cameraPos: [0.55, 0.26, -1.8],
    cameraTarget: [0, 0.22, 0],
  },
  bionic_micro_circulation: {
    slotId: 'bionic_micro_circulation',
    layer: 4,
    slotLabel: '仿生微循环管网',
    anchor: [0.12, -0.08, 0.12],
    side: 'right',
    cameraPos: [0.5, -0.08, 1.8],
    cameraTarget: [0, -0.08, 0],
  },

  // === L5 · 深层核心与协处理器 ===
  processing_core: {
    slotId: 'processing_core',
    layer: 5,
    slotLabel: '主处理核心（大脑）',
    anchor: [0, 0.78, 0.08],
    side: 'right',
    cameraPos: [0.35, 0.76, 1.55],
    cameraTarget: [0, 0.74, 0],
  },
  coproc_motor: {
    slotId: 'coproc_motor',
    layer: 5,
    slotLabel: '运动控制协处理器（小脑）',
    anchor: [0, 0.68, -0.14],
    side: 'left',
    cameraPos: [-0.4, 0.68, -1.55],
    cameraTarget: [0, 0.68, 0],
  },
  power_heart: {
    slotId: 'power_heart',
    layer: 5,
    slotLabel: '主动力心脏',
    anchor: [0, 0.24, -0.16],
    side: 'right',
    cameraPos: [0.55, 0.24, -1.7],
    cameraTarget: [0, 0.22, 0],
  },
  electronic_battery: {
    slotId: 'electronic_battery',
    layer: 5,
    slotLabel: '内置电子供电单元',
    anchor: [-0.12, 0.12, 0.1],
    side: 'left',
    cameraPos: [-0.5, 0.12, 1.65],
    cameraTarget: [0, 0.12, 0],
  },
  magic_core: {
    slotId: 'magic_core',
    layer: 5,
    slotLabel: '魔导能源核心',
    anchor: [0.12, 0.12, 0.1],
    side: 'right',
    cameraPos: [0.5, 0.12, 1.65],
    cameraTarget: [0, 0.12, 0],
  },
  coproc_sensory: {
    slotId: 'coproc_sensory',
    layer: 5,
    slotLabel: '感知融合协处理器',
    anchor: [-0.1, 0.74, 0.06],
    side: 'left',
    cameraPos: [-0.45, 0.74, 1.55],
    cameraTarget: [0, 0.72, 0],
  },
  erotic_base_system: {
    slotId: 'erotic_base_system',
    layer: 5,
    slotLabel: '中枢感官编码器（颅腔）',
    anchor: [0.1, 0.72, 0.06],
    side: 'right',
    cameraPos: [0.45, 0.72, 1.55],
    cameraTarget: [0, 0.72, 0],
  },
  erotic_pump: {
    slotId: 'erotic_pump',
    layer: 5,
    slotLabel: '仿生温控与分泌泵（骨盆腔）',
    anchor: [0, -0.14, 0.1],
    side: 'right',
    cameraPos: [0.45, -0.14, 1.6],
    cameraTarget: [0, -0.14, 0],
  },
};

const DEFAULT_CAM_POS: [number, number, number] = [0, 0.25, 3.15];
const DEFAULT_CAM_TARGET: [number, number, number] = [0, 0.08, 0];

const STYLE_COLOR: Record<VisualStyle, string> = {
  raw_brass: '#c49646',
  heavy_armor: '#475569',
  sleek_alloy: '#94a3b8',
  magic_arcane: '#7dd3fc',
  bionic_low: '#e8cbb9',
  bionic_high: '#fae0cf',
};

/** 平滑飞行与自动复位镜头（飞行结束后立刻释放控制权，绝不跟用户抢拖拽！） */
function SmoothCameraRig({
  goalPos,
  goalTarget,
  animToken,
}: {
  goalPos: [number, number, number];
  goalTarget: [number, number, number];
  animToken: number;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<any>(null);
  const animatingRef = useRef(false);
  const targetVecPos = useRef(new THREE.Vector3(...goalPos));
  const targetVecLook = useRef(new THREE.Vector3(...goalTarget));

  useEffect(() => {
    targetVecPos.current.set(...goalPos);
    targetVecLook.current.set(...goalTarget);
    animatingRef.current = true;
  }, [goalPos, goalTarget, animToken]);

  useFrame((_, delta) => {
    if (!animatingRef.current) return;
    const step = Math.min(1, delta * 5.2);
    camera.position.lerp(targetVecPos.current, step);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(targetVecLook.current, step);
      controlsRef.current.update();
    }
    if (
      camera.position.distanceTo(targetVecPos.current) < 0.02 &&
      (!controlsRef.current || controlsRef.current.target.distanceTo(targetVecLook.current) < 0.02)
    ) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      minDistance={1.15}
      maxDistance={4.4}
      enableDamping
      dampingFactor={0.08}
      onStart={() => {
        // 用户手动拖拽时立刻停止自动插值，手感绝对自由
        animatingRef.current = false;
      }}
    />
  );
}

/** 极简 3D 部件名称铭牌：点击名字展开纯名字下拉列表，悬停才浮现详细属性卡！ */
function MinimalSlotNameplate({
  anchorMeta,
  onClose,
}: {
  anchorMeta: DirectSlotAnchor;
  onClose: () => void;
}) {
  const { character, world, equipPartFromWarehouse } = useGameStore();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [hoveredPart, setHoveredPart] = useState<PartItem | null>(null);
  const anchors = getAnchorGrades(character);

  const equipped: PartItem | undefined = anchorMeta.isCustom
    ? character.customSlots[0]
    : anchorMeta.isAccessoryGroup
      ? character.accessories[anchorMeta.slotId as AccessoryGroupId]?.[0]
      : character.parts[anchorMeta.slotId as StandardSlotId];

  const candidates = character.warehouseParts.filter((p) => p.slot === anchorMeta.slotId);

  return (
    <Html
      position={[anchorMeta.anchor[0], anchorMeta.anchor[1] + 0.92, anchorMeta.anchor[2]]}
      center
      zIndexRange={[40, 0]}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative flex items-start select-none pointer-events-auto ${
          anchorMeta.side === 'left' ? 'flex-row-reverse -translate-x-[52%]' : 'flex-row translate-x-[52%]'
        }`}
      >
        {/* 发光锚点与极细短引线 */}
        <div className="flex items-center mt-2.5 shrink-0">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-300 border border-white shadow-[0_0_12px_#38bdf8]" />
          <span className="h-[1px] w-10 bg-gradient-to-r from-sky-300 to-brass-300" />
        </div>

        {/* 极简纯名字铭牌 + 下拉菜单 */}
        <div className="relative">
          <div className="flex items-center gap-1 rounded-md border border-brass-400/80 bg-[#0c101b]/92 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.75)]">
            <button
              type="button"
              onClick={() => setDropdownOpen((v) => !v)}
              onMouseEnter={() => equipped && setHoveredPart(equipped)}
              onMouseLeave={() => setHoveredPart(null)}
              className="px-3 py-1.5 text-left flex items-center gap-2 hover:bg-brass-500/15 transition rounded-l-md"
            >
              <div>
                <div className="text-[9px] text-brass-400 tracking-wider">{anchorMeta.slotLabel}</div>
                <div className="text-xs font-semibold text-brass-100 whitespace-nowrap">
                  {equipped ? equipped.name : '未装配（点击选装）'}
                </div>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-brass-300 transition-transform ${
                  dropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          {/* 点击部件名称后，仅在下方浮现「纯名字」可更换列表！ */}
          {dropdownOpen && (
            <div className="mt-1.5 min-w-[200px] rounded-md border border-brass-500/50 bg-[#0d121f]/95 backdrop-blur-md shadow-2xl overflow-hidden py-1">
              {candidates.length === 0 ? (
                <div className="px-3 py-2 text-[11px] text-slate-400 whitespace-nowrap">
                  仓库暂无可替换部件
                </div>
              ) : (
                candidates.map((part) => (
                  <div
                    key={part.id}
                    onMouseEnter={() => setHoveredPart(part)}
                    onMouseLeave={() => setHoveredPart(null)}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 hover:bg-brass-500/20 cursor-pointer transition"
                    onClick={() => {
                      equipPartFromWarehouse(part.id);
                      setDropdownOpen(false);
                      setHoveredPart(null);
                      onClose();
                    }}
                  >
                    <span className="text-xs text-slate-100 whitespace-nowrap">{part.name}</span>
                    <span className="w-4 h-4 rounded-full border border-sky-400/60 text-sky-300 text-[9px] inline-flex items-center justify-center shrink-0">
                      !
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 仅当鼠标悬停在部件名字/悬徽区域时，旁侧临时涌现详细属性卡 */}
          {hoveredPart && (
            <div
              className={`absolute top-0 ${
                anchorMeta.side === 'left' ? 'right-full mr-2.5' : 'left-full ml-2.5'
              } w-60 p-3 rounded-lg border border-sky-400/60 bg-[#0b101c]/96 backdrop-blur-md shadow-2xl pointer-events-none space-y-1.5 z-50`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-brass-200">{hoveredPart.name}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-950 text-sky-300 shrink-0">
                  {formatGrade(hoveredPart.gradeIndex)}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">{hoveredPart.description}</p>
              <div className="flex flex-wrap gap-2 text-[10px] font-mono text-slate-300 pt-1 border-t border-slate-800">
                <span>重 {hoveredPart.weightKg}kg</span>
                <span>算力 {hoveredPart.computeCost}</span>
                <span>磨损 {hoveredPart.wearPercent}%</span>
                {evaluatePartCompatibility(hoveredPart, anchors).deltaG > 0 && (
                  <span className="text-amber-300">
                    跨级 Δ{evaluatePartCompatibility(hoveredPart, anchors).deltaG}
                  </span>
                )}
              </div>
              {equipped && hoveredPart.id !== equipped.id && (
                <div className="flex flex-wrap gap-2 text-[10px] font-mono pt-1 border-t border-slate-800/80">
                  {(() => {
                    const dW = Number((hoveredPart.weightKg - equipped.weightKg).toFixed(1));
                    const dCu = hoveredPart.computeCost - equipped.computeCost;
                    const dDet = hoveredPart.detectionRateMod - equipped.detectionRateMod;
                    return (
                      <>
                        <span className={dW > 0 ? 'text-amber-300' : 'text-emerald-300'}>
                          Δ重 {dW >= 0 ? `+${dW}` : dW}kg
                        </span>
                        <span className={dCu > 0 ? 'text-amber-300' : 'text-emerald-300'}>
                          Δ算力 {dCu >= 0 ? `+${dCu}` : dCu}
                        </span>
                        {dDet !== 0 && (
                          <span className={dDet > 0 ? 'text-rose-300' : 'text-emerald-300'}>
                            Δ检出 {dDet >= 0 ? `+${dDet}%` : `${dDet}%`}
                          </span>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}
              <div className="space-y-1 pt-1 border-t border-slate-800">
                {evaluateInstallChecks(hoveredPart, character, world).map((chk, idx) => (
                  <div key={idx} className="flex items-start gap-1.5 text-[10px] leading-snug">
                    <span
                      className={`font-mono shrink-0 ${
                        chk.status === 'pass'
                          ? 'text-emerald-400'
                          : chk.status === 'warn'
                            ? 'text-amber-300'
                            : 'text-rose-400'
                      }`}
                    >
                      {chk.status === 'pass' ? '✓' : chk.status === 'warn' ? '!' : '✗'}
                    </span>
                    <span className="text-slate-300">
                      <strong className="text-slate-200 font-normal">{chk.label}：</strong>
                      {chk.detail}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Html>
  );
}

/** 更精细的二次元比例分段 3D 解剖机械少女模型（预留标准 GLTF/VRM 热替换槽位接口） */
function DetailedAnimeMechDoll({
  isCustomizing,
  depthLayer,
  activeSlotKey,
  onPickSlot,
}: {
  isCustomizing: boolean;
  depthLayer: DepthLayer;
  activeSlotKey: string | null;
  onPickSlot: (slotKey: string) => void;
}) {
  const { character, derived } = useGameStore();
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const rootRef = useRef<THREE.Group>(null);
  const chestRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const hairRef = useRef<THREE.Mesh>(null);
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

  // 5 层剥洋葱透明度控制
  const l1Opacity = !isCustomizing || depthLayer === 1 ? 1.0 : depthLayer === 2 ? 0.18 : 0.06;
  const l2Opacity = !isCustomizing || depthLayer <= 2 ? 1.0 : depthLayer === 3 ? 0.16 : 0.05;
  const l3Opacity = !isCustomizing || depthLayer <= 3 ? 1.0 : depthLayer === 4 ? 0.22 : 0.08;
  const l3Wire = isCustomizing && depthLayer >= 4;
  const l4Visible = isCustomizing && depthLayer >= 4;
  const l5Visible = isCustomizing && depthLayer >= 4;

  // 绑定当前层对应部位的直点交互事件
  const bindHit = (slotKey: string, layer: DepthLayer) => ({
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      if (!isCustomizing || depthLayer !== layer) return;
      e.stopPropagation();
      setHoveredKey(slotKey);
      document.body.style.cursor = 'pointer';
    },
    onPointerOut: (e: ThreeEvent<PointerEvent>) => {
      if (!isCustomizing) return;
      e.stopPropagation();
      setHoveredKey((prev) => (prev === slotKey ? null : prev));
      document.body.style.cursor = 'auto';
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (!isCustomizing || depthLayer !== layer) return;
      e.stopPropagation();
      onPickSlot(slotKey);
    },
  });

  const isGlow = (slotKey: string) => hoveredKey === slotKey || activeSlotKey === slotKey;

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const alive = isStiff ? 0 : isOverclock ? 0.15 : 1.0;

    if (rootRef.current) {
      rootRef.current.position.y = -0.92 + Math.sin(t * 1.5) * 0.015 * alive;
    }
    if (chestRef.current) {
      const b = 1 + Math.sin(t * 2.0) * 0.022 * alive;
      chestRef.current.scale.set(1, b, b);
    }
    if (headRef.current) {
      headRef.current.rotation.z = Math.sin(t * 0.85) * 0.038 * alive;
      headRef.current.rotation.y = Math.sin(t * 0.6) * 0.065 * alive;
    }
    if (hairRef.current) {
      hairRef.current.rotation.z = Math.sin(t * 1.3 - 0.45) * 0.055 * alive;
    }
    if (leftArmRef.current && rightArmRef.current) {
      const sw = Math.sin(t * 1.4) * 0.03 * alive;
      leftArmRef.current.rotation.z = 0.1 + sw;
      rightArmRef.current.rotation.z = -0.1 - sw;
    }
    if (windKeyRef.current && isClockwork && !isStiff) {
      windKeyRef.current.rotation.z = t * 0.85;
    }
    if (magicRingRef.current && hasMagic) {
      magicRingRef.current.rotation.y = t * 1.1;
    }
  });

  const waistScaleX = Math.max(0.62, 0.86 + waist * 0.22);
  const chestRadius = Math.max(0.105, 0.155 + chest * 0.075);
  const hipScaleX = Math.max(0.88, 1.02 + hip * 0.28);
  const limbRadius = Math.max(0.058, 0.078 + limb * 0.028);

  return (
    <group ref={rootRef} scale={[frameScale, frameScale, frameScale]}>
      {/* ============ 头部：精致鹅蛋脸 + 双眸 + 仿生发丝 + 颅内大脑/小脑核心 ============ */}
      <group ref={headRef} position={[0, 1.66, 0]}>
        {/* 头颅/面容基底（L1改头颈表皮 / L3改头颅基底） */}
        <mesh
          scale={[0.92, 1.04, 0.94]}
          {...bindHit(depthLayer === 1 ? 'skin_head_neck' : 'base_head', depthLayer === 1 ? 1 : 3)}
        >
          <sphereGeometry args={[0.23, 28, 28]} />
          <meshToonMaterial
            color={l3Wire ? '#38bdf8' : STYLE_COLOR[headStyle]}
            emissive={isGlow('skin_head_neck') || isGlow('base_head') ? '#d4a84f' : '#000000'}
            emissiveIntensity={0.45}
            transparent
            opacity={l3Opacity}
            wireframe={l3Wire}
          />
        </mesh>

        {/* 二次元发光双眸 */}
        <mesh position={[-0.075, 0.01, 0.2]}>
          <sphereGeometry args={[0.032, 14, 14]} />
          <meshStandardMaterial
            color={isOverclock ? '#f43f5e' : '#38bdf8'}
            emissive={isOverclock ? '#f43f5e' : '#38bdf8'}
            emissiveIntensity={1.8}
            transparent
            opacity={l3Opacity}
          />
        </mesh>
        <mesh position={[0.075, 0.01, 0.2]}>
          <sphereGeometry args={[0.032, 14, 14]} />
          <meshStandardMaterial
            color={isOverclock ? '#f43f5e' : '#38bdf8'}
            emissive={isOverclock ? '#f43f5e' : '#38bdf8'}
            emissiveIntensity={1.8}
            transparent
            opacity={l3Opacity}
          />
        </mesh>

        {/* L1 仿生发丝（顶发 + 垂肩长发） */}
        <mesh position={[0, 0.06, -0.02]} {...bindHit('bionic_hair', 1)}>
          <sphereGeometry args={[0.245, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshToonMaterial
            color="#20283a"
            emissive={isGlow('bionic_hair') ? '#d4a84f' : '#000000'}
            emissiveIntensity={0.45}
            transparent
            opacity={l1Opacity}
          />
        </mesh>
        <mesh ref={hairRef} position={[0, -0.25, -0.17]} {...bindHit('bionic_hair', 1)}>
          <coneGeometry args={[0.25, 0.72, 20]} />
          <meshToonMaterial
            color="#1c2333"
            emissive={isGlow('bionic_hair') ? '#d4a84f' : '#000000'}
            emissiveIntensity={0.45}
            transparent
            opacity={l1Opacity}
          />
        </mesh>

        {/* L5 颅内主处理核心（大脑）+ 运动/感知协处理器 + 中枢感官编码器 */}
        {l5Visible && (
          <>
            <mesh position={[0, 0.07, 0.03]} {...bindHit('processing_core', 5)}>
              <octahedronGeometry args={[0.08, 1]} />
              <meshStandardMaterial
                color="#38bdf8"
                emissive={isGlow('processing_core') ? '#facc15' : '#38bdf8'}
                emissiveIntensity={2.2}
              />
            </mesh>
            <mesh position={[0, -0.04, -0.1]} {...bindHit('coproc_motor', 5)}>
              <boxGeometry args={[0.09, 0.06, 0.07]} />
              <meshStandardMaterial
                color="#a855f7"
                emissive={isGlow('coproc_motor') ? '#facc15' : '#a855f7'}
                emissiveIntensity={1.8}
              />
            </mesh>
            <mesh position={[-0.09, 0.01, 0.04]} {...bindHit('coproc_sensory', 5)}>
              <boxGeometry args={[0.05, 0.05, 0.05]} />
              <meshStandardMaterial
                color="#22d3ee"
                emissive={isGlow('coproc_sensory') ? '#facc15' : '#06b6d4'}
                emissiveIntensity={1.8}
              />
            </mesh>
            <mesh position={[0.09, 0.0, 0.04]} {...bindHit('erotic_base_system', 5)}>
              <sphereGeometry args={[0.042, 14, 14]} />
              <meshStandardMaterial
                color="#fb7185"
                emissive={isGlow('erotic_base_system') ? '#facc15' : '#e11d48'}
                emissiveIntensity={1.9}
              />
            </mesh>
          </>
        )}
      </group>

      {/* 纤细颈部关节 */}
      <mesh position={[0, 1.39, 0]}>
        <cylinderGeometry args={[0.055, 0.068, 0.14, 16]} />
        <meshStandardMaterial color="#c49646" metalness={0.75} roughness={0.28} />
      </mesh>

      {/* ============ 胸腔、胸部柔体、腰腹交叉连杆枢纽 ============ */}
      <group ref={chestRef} position={[0, 1.05, 0]}>
        {/* 胸腔主底盘 / 胸腹表皮 */}
        <mesh
          position={[0, 0.13, 0]}
          {...bindHit(depthLayer === 1 ? 'skin_torso' : 'skel_torso', depthLayer === 1 ? 1 : 3)}
        >
          <cylinderGeometry args={[0.21, 0.15 * waistScaleX, 0.34, 24]} />
          <meshToonMaterial
            color={l3Wire ? '#38bdf8' : STYLE_COLOR[torsoStyle]}
            emissive={isGlow('skin_torso') || isGlow('skel_torso') ? '#d4a84f' : '#000000'}
            emissiveIntensity={0.45}
            transparent
            opacity={l3Opacity}
            wireframe={l3Wire}
          />
        </mesh>

        {/* L2 独立左右胸部感官柔体填充 */}
        <mesh position={[-0.095, 0.15, 0.155]} {...bindHit('pad_chest', 2)}>
          <sphereGeometry args={[chestRadius, 20, 20]} />
          <meshToonMaterial
            color={depthLayer === 2 ? '#f7c5b4' : STYLE_COLOR[torsoStyle]}
            emissive={isGlow('pad_chest') ? '#d4a84f' : '#000000'}
            emissiveIntensity={0.5}
            transparent
            opacity={l2Opacity}
          />
        </mesh>
        <mesh position={[0.095, 0.15, 0.155]} {...bindHit('pad_chest', 2)}>
          <sphereGeometry args={[chestRadius, 20, 20]} />
          <meshToonMaterial
            color={depthLayer === 2 ? '#f7c5b4' : STYLE_COLOR[torsoStyle]}
            emissive={isGlow('pad_chest') ? '#d4a84f' : '#000000'}
            emissiveIntensity={0.5}
            transparent
            opacity={l2Opacity}
          />
        </mesh>

        {/* L3 腰腹多自由度交叉连杆枢纽（明显细腰曲线 + 机械连杆美感） */}
        <group position={[0, -0.14, 0]} {...bindHit('chassis_waist', 3)}>
          <mesh>
            <cylinderGeometry args={[0.145 * waistScaleX, 0.175 * hipScaleX, 0.22, 20]} />
            <meshToonMaterial
              color={depthLayer === 3 ? '#c49646' : l3Wire ? '#38bdf8' : STYLE_COLOR[torsoStyle]}
              emissive={isGlow('chassis_waist') ? '#facc15' : '#000000'}
              emissiveIntensity={0.5}
              transparent
              opacity={l3Opacity}
              wireframe={l3Wire}
            />
          </mesh>
          {/* 精密交叉黄铜液压连杆细节 */}
          <mesh position={[-0.08, 0, 0.08]} rotation={[0, 0, 0.22]}>
            <cylinderGeometry args={[0.014, 0.014, 0.24, 8]} />
            <meshStandardMaterial color="#e6c57a" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0.08, 0, 0.08]} rotation={[0, 0, -0.22]}>
            <cylinderGeometry args={[0.014, 0.014, 0.24, 8]} />
            <meshStandardMaterial color="#e6c57a" metalness={0.85} roughness={0.2} />
          </mesh>
        </group>

        {/* L1 腰际外置挂件（左隐匿屏蔽件 / 右动力辅助盒） */}
        <mesh position={[-0.22, -0.13, 0.12]} {...bindHit('acc_stealth_anti_detect', 1)}>
          <boxGeometry args={[0.07, 0.09, 0.05]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive={isGlow('acc_stealth_anti_detect') ? '#facc15' : '#0ea5e9'}
            emissiveIntensity={0.7}
            transparent
            opacity={l1Opacity}
          />
        </mesh>
        <mesh position={[0.22, -0.13, -0.1]} {...bindHit('acc_power_cooling', 1)}>
          <cylinderGeometry args={[0.045, 0.045, 0.11, 14]} />
          <meshStandardMaterial
            color="#d4a84f"
            emissive={isGlow('acc_power_cooling') ? '#facc15' : '#8f661d'}
            emissiveIntensity={0.6}
            transparent
            opacity={l1Opacity}
          />
        </mesh>

        {/* L5 胸腔深层核心群（主动力心脏 + 电子电池 + 魔导核心 + 情色感官编码中枢） */}
        {l5Visible && (
          <>
            <mesh position={[0, 0.14, 0]} {...bindHit('power_heart', 5)}>
              <octahedronGeometry args={[0.11, 1]} />
              <meshStandardMaterial
                color={heat >= 75 ? '#ef4444' : '#e6c57a'}
                emissive={isGlow('power_heart') ? '#ffffff' : heat >= 75 ? '#ef4444' : '#d4a84f'}
                emissiveIntensity={2.3}
              />
            </mesh>
            <mesh position={[-0.1, 0.04, 0.04]} {...bindHit('electronic_battery', 5)}>
              <boxGeometry args={[0.075, 0.11, 0.06]} />
              <meshStandardMaterial
                color="#38bdf8"
                emissive={isGlow('electronic_battery') ? '#facc15' : '#0284c7'}
                emissiveIntensity={1.6}
              />
            </mesh>
            <mesh position={[0.1, 0.04, 0.04]} {...bindHit('magic_core', 5)}>
              <dodecahedronGeometry args={[0.055, 0]} />
              <meshStandardMaterial
                color="#c084fc"
                emissive={isGlow('magic_core') ? '#facc15' : '#a855f7'}
                emissiveIntensity={1.9}
              />
            </mesh>
          </>
        )}

        {/* 背部发条钥匙 */}
        {isClockwork && (
          <group ref={windKeyRef} position={[0, 0.12, -0.25]} {...bindHit('power_heart', 5)}>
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

      {/* ============ 独立骨盆胯部 + L2 臀部柔体填充 + L3 前后分离独立亲密总成 ============ */}
      <group position={[0, 0.77, 0]}>
        <mesh
          scale={[hipScaleX, 0.92, 0.96]}
          {...bindHit(depthLayer === 1 ? 'skin_pelvis_intimate' : 'skel_pelvis', depthLayer === 1 ? 1 : 3)}
        >
          <sphereGeometry args={[0.21, 24, 24]} />
          <meshToonMaterial
            color={depthLayer === 3 ? '#c49646' : l3Wire ? '#38bdf8' : STYLE_COLOR[torsoStyle]}
            emissive={isGlow('skin_pelvis_intimate') || isGlow('skel_pelvis') ? '#d4a84f' : '#000000'}
            emissiveIntensity={0.45}
            transparent
            opacity={l3Opacity}
            wireframe={l3Wire}
          />
        </mesh>

        {/* L2 独立左右臀部感官柔体填充 */}
        <mesh position={[-0.09, -0.02, -0.14]} scale={[1, 1.05, 1 + hip * 0.35]} {...bindHit('pad_hip', 2)}>
          <sphereGeometry args={[0.135, 18, 18]} />
          <meshToonMaterial
            color={depthLayer === 2 ? '#f7c5b4' : STYLE_COLOR[torsoStyle]}
            emissive={isGlow('pad_hip') ? '#d4a84f' : '#000000'}
            emissiveIntensity={0.5}
            transparent
            opacity={l2Opacity}
          />
        </mesh>
        <mesh position={[0.09, -0.02, -0.14]} scale={[1, 1.05, 1 + hip * 0.35]} {...bindHit('pad_hip', 2)}>
          <sphereGeometry args={[0.135, 18, 18]} />
          <meshToonMaterial
            color={depthLayer === 2 ? '#f7c5b4' : STYLE_COLOR[torsoStyle]}
            emissive={isGlow('pad_hip') ? '#d4a84f' : '#000000'}
            emissiveIntensity={0.5}
            transparent
            opacity={l2Opacity}
          />
        </mesh>

        {/* L5 骨盆腔：仿生温控与分泌循环泵 */}
        {l5Visible && (
          <mesh position={[0, -0.02, 0.06]} {...bindHit('erotic_pump', 5)}>
            <cylinderGeometry args={[0.055, 0.055, 0.09, 14]} />
            <meshStandardMaterial
              color="#fb7185"
              emissive={isGlow('erotic_pump') ? '#facc15' : '#e11d48'}
              emissiveIntensity={1.9}
            />
          </mesh>
        )}

        {/* L3 前后真实空间分离：正面「前方亲密总成」 & 背面「后方通道总成」 */}
        {depthLayer === 3 && (
          <>
            <mesh position={[0, -0.12, 0.16]} {...bindHit('intimate_front', 3)}>
              <boxGeometry args={[0.11, 0.1, 0.08]} />
              <meshStandardMaterial
                color="#fb7185"
                emissive={isGlow('intimate_front') ? '#facc15' : '#e11d48'}
                emissiveIntensity={1.2}
              />
            </mesh>
            <mesh position={[0, -0.1, -0.16]} {...bindHit('intimate_rear', 3)}>
              <cylinderGeometry args={[0.048, 0.048, 0.09, 14]} />
              <meshStandardMaterial
                color="#f472b6"
                emissive={isGlow('intimate_rear') ? '#facc15' : '#db2777'}
                emissiveIntensity={1.2}
              />
            </mesh>
          </>
        )}
      </group>

      {/* ============ 分段左右臂（肩球 + 上臂 + 肘球 + 前臂 + 手掌） ============ */}
      <group ref={leftArmRef} position={[-0.29, 1.24, 0]}>
        <mesh>
          <sphereGeometry args={[0.068, 14, 14]} />
          <meshStandardMaterial color="#c49646" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh
          position={[0, -0.16, 0]}
          {...bindHit(
            depthLayer === 1 ? 'skin_arm_left' : depthLayer === 2 ? 'pad_arm_left' : 'base_arm_left',
            depthLayer <= 3 ? depthLayer : 3
          )}
        >
          <capsuleGeometry args={[limbRadius, 0.24, 8, 16]} />
          <meshToonMaterial
            color={depthLayer === 2 ? '#f7c5b4' : l3Wire ? '#38bdf8' : STYLE_COLOR[leftArmStyle]}
            emissive={isGlow('skin_arm_left') || isGlow('pad_arm_left') || isGlow('base_arm_left') ? '#d4a84f' : '#000000'}
            emissiveIntensity={0.45}
            transparent
            opacity={l3Opacity}
            wireframe={l3Wire}
          />
        </mesh>
        <mesh position={[0, -0.32, 0]}>
          <sphereGeometry args={[0.056, 12, 12]} />
          <meshStandardMaterial color="#c49646" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.46, 0]}>
          <capsuleGeometry args={[limbRadius * 0.88, 0.22, 8, 16]} />
          <meshToonMaterial color={l3Wire ? '#38bdf8' : STYLE_COLOR[leftArmStyle]} transparent opacity={l3Opacity} wireframe={l3Wire} />
        </mesh>
        {/* L3 机械左手末端 */}
        <mesh position={[0, -0.62, 0.02]} {...bindHit('base_hand_left', 3)}>
          <sphereGeometry args={[0.046, 12, 12]} />
          <meshStandardMaterial
            color="#d4a84f"
            emissive={isGlow('base_hand_left') ? '#facc15' : '#000000'}
            emissiveIntensity={0.7}
            metalness={0.7}
            roughness={0.3}
          />
        </mesh>
      </group>

      <group ref={rightArmRef} position={[0.29, 1.24, 0]}>
        <mesh>
          <sphereGeometry args={[0.068, 14, 14]} />
          <meshStandardMaterial color="#c49646" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh
          position={[0, -0.16, 0]}
          {...bindHit(
            depthLayer === 1 ? 'skin_arm_right' : depthLayer === 2 ? 'pad_arm_right' : 'base_arm_right',
            depthLayer <= 3 ? depthLayer : 3
          )}
        >
          <capsuleGeometry args={[limbRadius, 0.24, 8, 16]} />
          <meshToonMaterial
            color={depthLayer === 2 ? '#f7c5b4' : l3Wire ? '#38bdf8' : STYLE_COLOR[rightArmStyle]}
            emissive={isGlow('skin_arm_right') || isGlow('pad_arm_right') || isGlow('base_arm_right') ? '#d4a84f' : '#000000'}
            emissiveIntensity={0.45}
            transparent
            opacity={l3Opacity}
            wireframe={l3Wire}
          />
        </mesh>
        <mesh position={[0, -0.32, 0]}>
          <sphereGeometry args={[0.056, 12, 12]} />
          <meshStandardMaterial color="#c49646" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.46, 0]}>
          <capsuleGeometry args={[limbRadius * 0.88, 0.22, 8, 16]} />
          <meshToonMaterial color={l3Wire ? '#38bdf8' : STYLE_COLOR[rightArmStyle]} transparent opacity={l3Opacity} wireframe={l3Wire} />
        </mesh>
        {/* L3 机械右手末端 */}
        <mesh position={[0, -0.62, 0.02]} {...bindHit('base_hand_right', 3)}>
          <sphereGeometry args={[0.046, 12, 12]} />
          <meshStandardMaterial
            color="#d4a84f"
            emissive={isGlow('base_hand_right') ? '#facc15' : '#000000'}
            emissiveIntensity={0.7}
            metalness={0.7}
            roughness={0.3}
          />
        </mesh>
      </group>

      {/* ============ 分段左右腿（大腿 + 膝球 + 小腿 + 足部） ============ */}
      <group position={[-0.125, 0.56, 0]}>
        <mesh
          position={[0, -0.12, 0]}
          {...bindHit(
            depthLayer === 1 ? 'skin_leg_left' : depthLayer === 2 ? 'pad_leg_left' : 'base_leg_left',
            depthLayer <= 3 ? depthLayer : 3
          )}
        >
          <capsuleGeometry args={[0.092, 0.3, 8, 16]} />
          <meshToonMaterial
            color={depthLayer === 2 ? '#f7c5b4' : l3Wire ? '#38bdf8' : STYLE_COLOR[legStyle]}
            emissive={isGlow('skin_leg_left') || isGlow('pad_leg_left') || isGlow('base_leg_left') ? '#d4a84f' : '#000000'}
            emissiveIntensity={0.45}
            transparent
            opacity={l3Opacity}
            wireframe={l3Wire}
          />
        </mesh>
        <mesh position={[0, -0.31, 0]}>
          <sphereGeometry args={[0.068, 12, 12]} />
          <meshStandardMaterial color="#c49646" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.5, 0]}>
          <capsuleGeometry args={[0.072, 0.3, 8, 16]} />
          <meshToonMaterial color={l3Wire ? '#38bdf8' : STYLE_COLOR[legStyle]} transparent opacity={l3Opacity} wireframe={l3Wire} />
        </mesh>
        {/* L3 机械左足 */}
        <mesh position={[0, -0.68, 0.04]} {...bindHit('base_foot_left', 3)}>
          <boxGeometry args={[0.08, 0.05, 0.14]} />
          <meshStandardMaterial
            color="#d4a84f"
            emissive={isGlow('base_foot_left') ? '#facc15' : '#000000'}
            emissiveIntensity={0.7}
            metalness={0.7}
            roughness={0.3}
          />
        </mesh>
      </group>

      <group position={[0.125, 0.56, 0]}>
        <mesh
          position={[0, -0.12, 0]}
          {...bindHit(
            depthLayer === 1 ? 'skin_leg_right' : depthLayer === 2 ? 'pad_leg_right' : 'base_leg_right',
            depthLayer <= 3 ? depthLayer : 3
          )}
        >
          <capsuleGeometry args={[0.092, 0.3, 8, 16]} />
          <meshToonMaterial
            color={depthLayer === 2 ? '#f7c5b4' : l3Wire ? '#38bdf8' : STYLE_COLOR[legStyle]}
            emissive={isGlow('skin_leg_right') || isGlow('pad_leg_right') || isGlow('base_leg_right') ? '#d4a84f' : '#000000'}
            emissiveIntensity={0.45}
            transparent
            opacity={l3Opacity}
            wireframe={l3Wire}
          />
        </mesh>
        <mesh position={[0, -0.31, 0]}>
          <sphereGeometry args={[0.068, 12, 12]} />
          <meshStandardMaterial color="#c49646" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.5, 0]}>
          <capsuleGeometry args={[0.072, 0.3, 8, 16]} />
          <meshToonMaterial color={l3Wire ? '#38bdf8' : STYLE_COLOR[legStyle]} transparent opacity={l3Opacity} wireframe={l3Wire} />
        </mesh>
        {/* L3 机械右足 */}
        <mesh position={[0, -0.68, 0.04]} {...bindHit('base_foot_right', 3)}>
          <boxGeometry args={[0.08, 0.05, 0.14]} />
          <meshStandardMaterial
            color="#d4a84f"
            emissive={isGlow('base_foot_right') ? '#facc15' : '#000000'}
            emissiveIntensity={0.7}
            metalness={0.7}
            roughness={0.3}
          />
        </mesh>
      </group>

      {/* ============ L4 真实 3D 发光全身管网线缆（直点管网即改装！） ============ */}
      {l4Visible && (
        <group>
          {/* 电控总线（蓝青主干） */}
          <mesh position={[-0.04, 1.24, 0.04]} {...bindHit('elec_bus', 4)}>
            <cylinderGeometry args={[0.018, 0.018, 0.85, 10]} />
            <meshStandardMaterial color="#38bdf8" emissive={isGlow('elec_bus') ? '#facc15' : '#38bdf8'} emissiveIntensity={2.0} />
          </mesh>
          {/* 魔导回路（紫青螺旋主干） */}
          <mesh position={[0.05, 1.06, 0.06]} {...bindHit('magic_circuit', 4)}>
            <cylinderGeometry args={[0.016, 0.016, 0.72, 10]} />
            <meshStandardMaterial color="#c084fc" emissive={isGlow('magic_circuit') ? '#facc15' : '#a855f7'} emissiveIntensity={2.1} />
          </mesh>
          {/* 动力传导与润滑管网（琥珀主干） */}
          <mesh position={[-0.04, 0.62, 0.04]} {...bindHit('power_transmission', 4)}>
            <cylinderGeometry args={[0.022, 0.022, 0.72, 10]} />
            <meshStandardMaterial color="#f59e0b" emissive={isGlow('power_transmission') ? '#ffffff' : '#d97706'} emissiveIntensity={1.8} />
          </mesh>
          {/* 散热排压管路（背部橙红细管） */}
          <mesh position={[0.05, 1.18, -0.09]} {...bindHit('cooling_system', 4)}>
            <cylinderGeometry args={[0.018, 0.018, 0.45, 10]} />
            <meshStandardMaterial color="#fb923c" emissive={isGlow('cooling_system') ? '#ffffff' : '#ea580c'} emissiveIntensity={1.8} />
          </mesh>
          {/* 仿生微循环与分泌管网（粉青细管） */}
          <mesh position={[0.04, 0.86, 0.07]} {...bindHit('bionic_micro_circulation', 4)}>
            <cylinderGeometry args={[0.014, 0.014, 0.46, 10]} />
            <meshStandardMaterial color="#fb7185" emissive={isGlow('bionic_micro_circulation') ? '#facc15' : '#e11d48'} emissiveIntensity={1.8} />
          </mesh>
        </group>
      )}

      {/* 魔导悬浮环 */}
      {hasMagic && (
        <mesh ref={magicRingRef} position={[0, 1.05, 0]} rotation={[Math.PI / 2.2, 0, 0]}>
          <torusGeometry args={[0.6, 0.012, 8, 48]} />
          <meshStandardMaterial color="#38bdf8" emissive="#a855f7" emissiveIntensity={2.0} />
        </mesh>
      )}

      {/* 底座黄铜星盘 */}
      <mesh position={[0, -0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.48, 0.66, 48]} />
        <meshStandardMaterial
          color="#c49646"
          emissive="#8f661d"
          emissiveIntensity={0.45}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 仅当选中某个 3D 部位时，浮现极简「部件名称铭牌 → 纯名字下拉 → 悬停涌现详情」 */}
      {isCustomizing && activeSlotKey && SLOT_ANCHORS[activeSlotKey] && (
        <MinimalSlotNameplate
          anchorMeta={SLOT_ANCHORS[activeSlotKey]}
          onClose={() => onPickSlot('')}
        />
      )}
    </group>
  );
}

export function DollInspectionStage() {
  const { character, derived } = useGameStore();
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [depthLayer, setDepthLayer] = useState<DepthLayer>(1);
  const [activeSlotKey, setActiveSlotKey] = useState<string | null>(null);
  const [camGoal, setCamGoal] = useState<{
    pos: [number, number, number];
    target: [number, number, number];
    token: number;
  }>({ pos: DEFAULT_CAM_POS, target: DEFAULT_CAM_TARGET, token: 0 });

  const resetCamera = () => {
    setActiveSlotKey(null);
    setCamGoal((prev) => ({
      pos: DEFAULT_CAM_POS,
      target: DEFAULT_CAM_TARGET,
      token: prev.token + 1,
    }));
  };

  // Esc 键快捷跳出复位镜头
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isCustomizing) {
        if (activeSlotKey) resetCamera();
        else setIsCustomizing(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCustomizing, activeSlotKey]);

  // Shift + 向上滚深入（L1 -> L5），Shift + 向下滚浮出（L5 -> L1）并自动复位镜头
  const handleStageWheel = (e: React.WheelEvent) => {
    if (!isCustomizing || !e.shiftKey) return;
    e.preventDefault();
    e.stopPropagation();
    const goDeeper = e.deltaY < 0;
    setDepthLayer((prev) => {
      const next = (goDeeper ? Math.min(5, prev + 1) : Math.max(1, prev - 1)) as DepthLayer;
      if (next !== prev) {
        resetCamera();
      }
      return next;
    });
  };

  const handlePickSlot = (slotKey: string) => {
    if (!slotKey) {
      resetCamera();
      return;
    }
    const meta = SLOT_ANCHORS[slotKey];
    if (!meta) return;
    setActiveSlotKey(slotKey);
    setCamGoal((prev) => ({
      pos: meta.cameraPos,
      target: meta.cameraTarget,
      token: prev.token + 1,
    }));
  };

  return (
    <div
      onWheelCapture={handleStageWheel}
      className="relative w-full h-[calc(100vh-128px)] min-h-[540px] brass-panel rounded-xl overflow-hidden"
    >
      {/* 全屏纯净 3D 画布（零大弹窗遮挡！） */}
      <Canvas
        camera={{ position: DEFAULT_CAM_POS, fov: 40 }}
        onPointerMissed={() => {
          if (activeSlotKey) resetCamera();
        }}
      >
        <ambientLight intensity={0.75} />
        <directionalLight position={[3, 5, 4]} intensity={1.35} color="#fde68a" />
        <directionalLight position={[-3, 2, -3]} intensity={0.78} color="#38bdf8" />
        <DetailedAnimeMechDoll
          isCustomizing={isCustomizing}
          depthLayer={depthLayer}
          activeSlotKey={activeSlotKey}
          onPickSlot={handlePickSlot}
        />
        <SmoothCameraRig goalPos={camGoal.pos} goalTarget={camGoal.target} animToken={camGoal.token} />
      </Canvas>

      {/* 常态左下极轻盈体感铭文（不挡主体） */}
      {!isCustomizing && (
        <div className="absolute top-4 left-4 max-w-[240px] p-3.5 rounded-lg bg-[#0d111b]/75 backdrop-blur-md border border-brass-500/25 space-y-2 pointer-events-none z-10">
          <div className="flex items-center justify-between">
            <span className="font-serif-display text-base text-brass-200">
              {character.coreIdentity.activeName}
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              {character.coreIdentity.factoryCode}
            </span>
          </div>
          <div className="text-[11px] text-slate-300">
            {formatFrame(derived.dominantFrame)} · {derived.estimatedHeightCm}cm ·{' '}
            {derived.totalWeightKg}kg · {formatDisguise(derived.disguiseLevel)}
          </div>
          <div className="text-[11px] text-slate-400 italic">
            「{formatHeartType(character.systems.powerHeartType)}运转平稳。」
          </div>
        </div>
      )}

      {/* 改装模式：仅顶部正中一条极细无遮挡丝带！ */}
      {isCustomizing && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#0c101b]/88 backdrop-blur-md border border-brass-500/40 z-20 shadow-xl whitespace-nowrap">
          <button
            type="button"
            onClick={() => {
              setIsCustomizing(false);
              setDepthLayer(1);
              resetCamera();
            }}
            className="px-2.5 py-1 rounded-full text-[11px] text-brass-200 hover:bg-brass-500/20 flex items-center gap-1 transition"
          >
            <ArrowLeft className="w-3 h-3" /> 退出
          </button>

          <span className="text-slate-700">|</span>

          {([1, 2, 3, 4, 5] as DepthLayer[]).map((lv) => (
            <button
              key={lv}
              type="button"
              onClick={() => {
                setDepthLayer(lv);
                resetCamera();
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] transition ${
                depthLayer === lv
                  ? 'bg-sky-500/25 border border-sky-400/70 text-sky-100 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {DEPTH_LABELS[lv].code} {DEPTH_LABELS[lv].short}
            </button>
          ))}

          <span className="text-slate-700">|</span>

          <button
            type="button"
            onClick={resetCamera}
            title="平滑复位镜头（Esc）"
            className="px-2 py-1 rounded-full text-[11px] text-slate-300 hover:text-brass-200 hover:bg-slate-800 flex items-center gap-1 transition"
          >
            <RotateCcw className="w-3 h-3" /> 复位
          </button>
        </div>
      )}

      {/* L1 侧边轻悬浮外置配件与自定义槽（不遮挡 3D 主体，点击即弹出该配件组纯名称下拉） */}
      {isCustomizing && depthLayer === 1 && (
        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex flex-col gap-1.5 z-20">
          <div className="text-[10px] text-brass-400/90 text-right pr-1 tracking-wider">外置配件槽</div>
          {(
            [
              { id: 'acc_stealth_anti_detect', label: '隐匿屏蔽' },
              { id: 'acc_power_cooling', label: '动力辅助' },
              { id: 'acc_sensory_erotic', label: '感官特化' },
              { id: 'acc_weapon_exotic', label: '武装奇异' },
              { id: 'acc_utility_storage', label: '储物挂件' },
              { id: 'custom', label: '自定义奇异' },
            ] as const
          ).map((g) => {
            const count =
              g.id === 'custom'
                ? character.customSlots.length
                : character.accessories[g.id].length;
            const selected = activeSlotKey === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => handlePickSlot(g.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] border backdrop-blur-md transition flex items-center justify-between gap-2 ${
                  selected
                    ? 'border-sky-400 bg-sky-950/80 text-sky-100'
                    : 'border-brass-500/35 bg-[#0c101b]/75 text-slate-300 hover:border-brass-400 hover:text-brass-100'
                }`}
              >
                <span>{g.label}</span>
                <span className="font-mono text-[10px] text-brass-300">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* 底部：常态【进入改装模式】按钮 / 改装态极淡操作提示 */}
      {!isCustomizing ? (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20">
          <button
            type="button"
            onClick={() => {
              setIsCustomizing(true);
              setDepthLayer(1);
            }}
            className="brass-btn px-7 py-2.5 rounded-full text-sm font-semibold flex items-center gap-2 tracking-wide"
          >
            <Wrench className="w-4 h-4" />
            进入改装模式
          </button>
        </div>
      ) : (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#0c101b]/75 border border-brass-500/20 text-[11px] text-slate-400 pointer-events-none z-10 whitespace-nowrap">
          直接点击 3D 身体部位特写改装 · Shift + 滚轮向上深入剥层（当前：{DEPTH_LABELS[depthLayer].title}）· 点空白或 Esc 复位镜头
        </div>
      )}
    </div>
  );
}
