import { Html, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ArrowLeft, CheckCircle2, Eye, Sparkles, Wrench } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { evaluatePartCompatibility, getAnchorGrades } from '../../engine/compatibility';
import { useGameStore } from '../../store/useGameStore';
import { AccessoryGroupId, PartItem, StandardSlotId, VisualStyle } from '../../types/parts';
import { formatDisguise, formatFrame, formatGrade, formatHeartType } from '../../utils/formatters';

import { InfoTip } from '../common/InfoTip';

type LayerId = 'core_network' | 'skeleton' | 'limbs_base' | 'bionic_skin' | 'accessories';

interface SubSlotDef {
  id: StandardSlotId | AccessoryGroupId | 'custom';
  label: string;
  tip: string;
  isAccessoryGroup?: boolean;
  isCustom?: boolean;
}

interface SlotClusterMeta {
  id: string;
  label: string;
  layer: LayerId;
  anchor: [number, number, number];
  side: 'left' | 'right';
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  highlightZone: 'head' | 'torso' | 'core' | 'arm_left' | 'arm_right' | 'legs' | 'waist';
  slots: SubSlotDef[];
}

const LAYER_META: {
  id: LayerId;
  label: string;
  sub: string;
  anchor: [number, number, number];
  side: 'left' | 'right';
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  xrayOuter?: boolean;
}[] = [
  {
    id: 'core_network',
    label: '核心与管网',
    sub: '心核 · 动力 · 魔导回路',
    anchor: [0.06, 0.22, 0.22],
    side: 'right',
    cameraPos: [0.65, 0.28, 2.25],
    cameraTarget: [0, 0.16, 0],
    xrayOuter: true,
  },
  {
    id: 'skeleton',
    label: '主体骨架',
    sub: '体型尺度 · 承重钢骨',
    anchor: [-0.08, -0.05, 0.16],
    side: 'left',
    cameraPos: [-0.55, 0.05, 2.45],
    cameraTarget: [0, -0.05, 0],
    xrayOuter: true,
  },
  {
    id: 'limbs_base',
    label: '躯干与四肢',
    sub: '机械肢体 · 武装基底',
    anchor: [0.34, 0.08, 0.06],
    side: 'right',
    cameraPos: [0.85, 0.15, 2.35],
    cameraTarget: [0.08, 0.08, 0],
  },
  {
    id: 'bionic_skin',
    label: '仿生表皮',
    sub: '拟真蒙皮 · 曲线体态',
    anchor: [-0.22, 0.56, 0.16],
    side: 'left',
    cameraPos: [-0.45, 0.42, 2.2],
    cameraTarget: [0, 0.3, 0],
  },
  {
    id: 'accessories',
    label: '外置配件',
    sub: '屏蔽器 · 备用储能盒',
    anchor: [-0.26, -0.22, 0.18],
    side: 'left',
    cameraPos: [-0.6, -0.1, 2.35],
    cameraTarget: [0, -0.1, 0],
  },
];

const SLOT_CLUSTERS: SlotClusterMeta[] = [
  // 层 1：核心与管网（9 槽全覆盖）
  {
    id: 'cl_core_elec',
    label: '中枢与电控管网 (3槽)',
    layer: 'core_network',
    anchor: [0, 0.68, 0.14],
    side: 'left',
    cameraPos: [-0.4, 0.62, 1.9],
    cameraTarget: [0, 0.6, 0],
    highlightZone: 'head',
    slots: [
      { id: 'processing_core', label: '处理核心', tip: '决定总算力上限与核心层固件严苛度，更换须动用意识流转装置。' },
      { id: 'electronic_battery', label: '内置电子供电单元', tip: '为大脑与传感器提供精密弱电，触及5%红线触发保命休眠。' },
      { id: 'elec_bus', label: '全身电控总线', tip: '弱电供电与数据信号复合线束，决定电控承载锚点档位。' },
    ],
  },
  {
    id: 'cl_core_power',
    label: '主动力心脏与传动 (3槽)',
    layer: 'core_network',
    anchor: [0, 0.2, -0.22],
    side: 'right',
    cameraPos: [0.75, 0.26, -2.0],
    cameraTarget: [0, 0.18, 0],
    highlightZone: 'core',
    slots: [
      { id: 'power_heart', label: '主动力心脏', tip: '单主动力槽（发条/电池/蒸汽炉/魔导炉/静默炉），决定出力、续航与产热。' },
      { id: 'cooling_system', label: '散热与排压系统', tip: '决定每回合自然降温速率，压制高温喷汽与防烤坏蒙皮。' },
      { id: 'power_transmission', label: '动力传导系统', tip: '连杆、传动轴与导管，挂载全身综合润滑度（0~100%）。' },
    ],
  },
  {
    id: 'cl_core_magic_erotic',
    label: '魔导与感官中枢 (3槽)',
    layer: 'core_network',
    anchor: [0.16, 0.04, 0.2],
    side: 'right',
    cameraPos: [0.55, 0.16, 2.05],
    cameraTarget: [0, 0.12, 0],
    highlightZone: 'core',
    slots: [
      { id: 'magic_circuit', label: '全身魔导回路', tip: '本土工坊加装的魔力血管，决定魔力传导上限；安装即推高保管所检出率。' },
      { id: 'magic_core', label: '魔导能源核心', tip: '魔力流转与承载心脏，决定魔力上限与自然回魔基数。' },
      { id: 'erotic_base_system', label: '情色基础系统', tip: '含中枢感官编码器、模拟液循环泵与亲密反射控制，按四级十二档演进。' },
    ],
  },

  // 层 2：主体骨架（7 槽全覆盖）
  {
    id: 'cl_skel_axis',
    label: '中轴主骨架 (3槽)',
    layer: 'skeleton',
    anchor: [0, 0.12, 0.16],
    side: 'right',
    cameraPos: [0.55, 0.16, 2.1],
    cameraTarget: [0, 0.12, 0],
    highlightZone: 'torso',
    slots: [
      { id: 'skel_head_neck', label: '头颈骨架', tip: '承载头部基底与颈部转向伺服。' },
      { id: 'skel_torso', label: '躯干核心骨架', tip: '决定主角整体体型尺度（娇小萝莉/标准少女/高挑御姐）与核心承重。' },
      { id: 'skel_pelvis', label: '胯部（骨盆）骨架', tip: '衔接上下肢力学重心与腰臀基础比例。' },
    ],
  },
  {
    id: 'cl_skel_arms',
    label: '双上肢钢骨 (2槽)',
    layer: 'skeleton',
    anchor: [-0.32, 0.12, 0.06],
    side: 'left',
    cameraPos: [-0.95, 0.2, 2.1],
    cameraTarget: [0, 0.12, 0],
    highlightZone: 'arm_left',
    slots: [
      { id: 'skel_arm_left', label: '左上肢骨架', tip: '决定左臂/左手重装或轻量化承载锚点。' },
      { id: 'skel_arm_right', label: '右上肢骨架', tip: '决定右臂/右手重装或轻量化承载锚点。' },
    ],
  },
  {
    id: 'cl_skel_legs',
    label: '双下肢钢骨 (2槽)',
    layer: 'skeleton',
    anchor: [-0.14, -0.55, 0.1],
    side: 'left',
    cameraPos: [-0.45, -0.35, 2.2],
    cameraTarget: [0, -0.5, 0],
    highlightZone: 'legs',
    slots: [
      { id: 'skel_leg_left', label: '左下肢骨架', tip: '支撑机动、跳跃与负重承压的左腿主骨。' },
      { id: 'skel_leg_right', label: '右下肢骨架', tip: '支撑机动、跳跃与负重承压的右腿主骨。' },
    ],
  },

  // 层 3：躯干与四肢基底（17 槽全覆盖）
  {
    id: 'cl_base_head',
    label: '头颈与感官基底 (4槽)',
    layer: 'limbs_base',
    anchor: [0, 0.72, 0.22],
    side: 'left',
    cameraPos: [-0.4, 0.7, 1.8],
    cameraTarget: [0, 0.68, 0],
    highlightZone: 'head',
    slots: [
      { id: 'base_head', label: '头部机械基底', tip: '面部骨骼结构与微表情驱动基底。' },
      { id: 'base_eye_left', label: '左眼光学模块', tip: '决定视觉感知、光学变焦与数据流光隐蔽性。' },
      { id: 'base_eye_right', label: '右眼光学模块', tip: '支持左右眼独立特化改装（如魔导解析眼）。' },
      { id: 'base_voice_audio', label: '发声与听觉模块', tip: '决定声线自然度、消除机械腔与听觉敏锐度。' },
    ],
  },
  {
    id: 'cl_base_torso',
    label: '胸腹与私密基底 (5槽)',
    layer: 'limbs_base',
    anchor: [0.1, 0.08, 0.22],
    side: 'right',
    cameraPos: [0.55, 0.14, 1.95],
    cameraTarget: [0, 0.1, 0],
    highlightZone: 'torso',
    slots: [
      { id: 'base_torso', label: '躯干胸腹基底', tip: '胸腹外部机械结构与护板闭合基底。' },
      { id: 'base_chest', label: '胸部（乳房）基底', tip: '决定胸部基础形态轮廓与触感缓冲内构。' },
      { id: 'base_waist_pelvis', label: '腰胯与骨盆基底', tip: '影响纤细腰身或重装护腰体态。' },
      { id: 'base_hip', label: '臀部基底', tip: '决定臀部形态体积与柔韧弹性。' },
      { id: 'base_intimate', label: '基础私密器官基底', tip: '低级为简陋封板或冷硬接口，中高级可升级为精密柔性模拟腔体。' },
    ],
  },
  {
    id: 'cl_base_arms',
    label: '双臂与双手基底 (4槽)',
    layer: 'limbs_base',
    anchor: [0.34, 0.08, 0.06],
    side: 'right',
    cameraPos: [1.05, 0.18, 2.05],
    cameraTarget: [0.15, 0.1, 0],
    highlightZone: 'arm_right',
    slots: [
      { id: 'base_arm_left', label: '左臂基底', tip: '支持与右臂不对称混搭（如左仿生、右重甲）。' },
      { id: 'base_hand_left', label: '左手基底', tip: '影响精细操作、工具拆装与指节拟真度。' },
      { id: 'base_arm_right', label: '右臂基底', tip: '常用主武装挂载与近战出力基底。' },
      { id: 'base_hand_right', label: '右手基底', tip: '决定握持稳定与精细指尖触感。' },
    ],
  },
  {
    id: 'cl_base_legs',
    label: '双腿与双足基底 (4槽)',
    layer: 'limbs_base',
    anchor: [0.14, -0.55, 0.1],
    side: 'right',
    cameraPos: [0.55, -0.35, 2.2],
    cameraTarget: [0, -0.5, 0],
    highlightZone: 'legs',
    slots: [
      { id: 'base_leg_left', label: '左腿基底', tip: '影响奔跑机动与下肢静音减震。' },
      { id: 'base_foot_left', label: '左足基底', tip: '影响落地脚步声轻重与地面抓地力。' },
      { id: 'base_leg_right', label: '右腿基底', tip: '成对独立磨损与改造。' },
      { id: 'base_foot_right', label: '右足基底', tip: '成对独立磨损与改造。' },
    ],
  },

  // 层 4：仿生表皮覆层（7 槽全覆盖）
  {
    id: 'cl_skin_core',
    label: '头颈与躯干覆层 (3槽)',
    layer: 'bionic_skin',
    anchor: [-0.14, 0.56, 0.22],
    side: 'left',
    cameraPos: [-0.45, 0.4, 1.9],
    cameraTarget: [0, 0.35, 0],
    highlightZone: 'torso',
    slots: [
      { id: 'skin_head_neck', label: '头颈覆层', tip: '遮蔽颈侧缝隙，提供自然面色泛红与细腻肤质。' },
      { id: 'skin_torso', label: '躯干胸腹覆层', tip: '驱动胸腹体态曲线（纤腰/丰腴）与恒温触感。' },
      { id: 'skin_pelvis_intimate', label: '腰臀私密覆层', tip: '高拟真亲密接触与模拟液透出必备覆层。' },
    ],
  },
  {
    id: 'cl_skin_limbs',
    label: '四肢分片覆层 (4槽)',
    layer: 'bionic_skin',
    anchor: [0.3, -0.05, 0.12],
    side: 'right',
    cameraPos: [0.85, 0.05, 2.2],
    cameraTarget: [0, 0, 0],
    highlightZone: 'arm_right',
    slots: [
      { id: 'skin_arm_left', label: '左上肢覆层', tip: '可局部裸露机械呈现不对称混搭美学。' },
      { id: 'skin_arm_right', label: '右上肢覆层', tip: '掩盖右臂关节接缝与连杆。' },
      { id: 'skin_leg_left', label: '左下肢覆层', tip: '掩盖左腿膝踝活动缝隙。' },
      { id: 'skin_leg_right', label: '右下肢覆层', tip: '掩盖右腿膝踝活动缝隙。' },
    ],
  },

  // 层 5：外置配件与自定义扩展槽（6 组全覆盖）
  {
    id: 'cl_acc_stealth_power',
    label: '感官、隐匿与动力挂件 (3组)',
    layer: 'accessories',
    anchor: [-0.24, -0.18, 0.2],
    side: 'left',
    cameraPos: [-0.65, -0.05, 1.95],
    cameraTarget: [0, -0.1, 0],
    highlightZone: 'waist',
    slots: [
      { id: 'acc_sensory_erotic', label: '感官与情色配件槽', tip: '挂载特化感官插件、拘束饰品或情色共鸣模块（每组 2–3 槽）。', isAccessoryGroup: true },
      { id: 'acc_stealth_anti_detect', label: '隐匿与反检测配件槽', tip: '挂载灰市信号欺骗器或保守派顶级屏蔽件，压低强制检测检出率。', isAccessoryGroup: true },
      { id: 'acc_power_cooling', label: '动力与散热辅助槽', tip: '挂载备用发条盒、消音冷凝器、高压泄压阀或外部抽能接口。', isAccessoryGroup: true },
    ],
  },
  {
    id: 'cl_acc_weapon_custom',
    label: '武装、储物与自定义槽 (3组)',
    layer: 'accessories',
    anchor: [0.24, -0.18, 0.2],
    side: 'right',
    cameraPos: [0.65, -0.05, 1.95],
    cameraTarget: [0, -0.1, 0],
    highlightZone: 'waist',
    slots: [
      { id: 'acc_weapon_exotic', label: '武装与奇异功能槽', tip: '挂载隐藏武装或西幻奇异功能组件，直接解锁战斗技能。', isAccessoryGroup: true },
      { id: 'acc_utility_storage', label: '通用挂件与储物槽', tip: '挂载拟真进食囊、随身暗袋或扩容行囊。', isAccessoryGroup: true },
      { id: 'custom', label: '自定义扩展槽位 (Custom)', tip: '无固定形态限制的动态槽位，兼容机械兽耳、尾巴、折叠魔导翼或剧情专属奇物。', isCustom: true },
    ],
  },
];

const STYLE_COLOR: Record<VisualStyle, string> = {
  raw_brass: '#c49646',
  heavy_armor: '#475569',
  sleek_alloy: '#94a3b8',
  magic_arcane: '#7dd3fc',
  bionic_low: '#e5c6b3',
  bionic_high: '#f7d7c4',
};

/** 丝滑相机聚焦控制器 */
function CameraRig({
  targetPos,
  lookAt,
  isCustomizing,
}: {
  targetPos: [number, number, number];
  lookAt: [number, number, number];
  isCustomizing: boolean;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<any>(null);
  const desiredPos = useMemo(() => new THREE.Vector3(...targetPos), [targetPos]);
  const desiredLook = useMemo(() => new THREE.Vector3(...lookAt), [lookAt]);

  useFrame((_, delta) => {
    const speed = Math.min(1, delta * 4.5);
    if (isCustomizing) {
      camera.position.lerp(desiredPos, speed);
      if (controlsRef.current) {
        controlsRef.current.target.lerp(desiredLook, speed);
        controlsRef.current.update();
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      minDistance={1.55}
      maxDistance={4.4}
      enableDamping
      dampingFactor={0.08}
    />
  );
}

/** 3D 空间牵引指线标签 */
function CalloutPin({
  position,
  label,
  sub,
  side,
  active,
  onClick,
}: {
  position: [number, number, number];
  label: string;
  sub?: string;
  side: 'left' | 'right';
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <Html position={position} center zIndexRange={[20, 0]}>
      <div
        className={`flex items-center select-none pointer-events-auto ${
          side === 'left' ? 'flex-row-reverse -translate-x-[52%]' : 'flex-row translate-x-[52%]'
        }`}
      >
        {/* 锚点光珠 */}
        <span
          className={`w-2.5 h-2.5 rounded-full shrink-0 border ${
            active
              ? 'bg-sky-300 border-white shadow-[0_0_12px_#38bdf8]'
              : 'bg-brass-300 border-brass-500 shadow-[0_0_8px_rgba(212,168,79,0.8)]'
          }`}
        />
        {/* 细黄铜/青光引导线 */}
        <span
          className={`h-[1px] w-10 shrink-0 ${
            active ? 'bg-sky-300/90' : 'bg-gradient-to-r from-brass-400/90 to-brass-400/35'
          }`}
        />
        {/* 典雅文字铭牌 */}
        <button
          type="button"
          onClick={onClick}
          className={`px-2.5 py-1.5 rounded border backdrop-blur-md text-left whitespace-nowrap transition hover:scale-105 ${
            active
              ? 'border-sky-400 bg-[#0d1929]/90 text-sky-100 shadow-[0_0_14px_rgba(56,189,248,0.28)]'
              : 'border-brass-500/60 bg-[#121623]/88 text-brass-100 hover:border-brass-300'
          }`}
        >
          <div className="text-[11px] font-semibold tracking-wide">{label}</div>
          {sub && <div className="text-[9px] text-slate-400 mt-0.5">{sub}</div>}
        </button>
      </div>
    </Html>
  );
}

function InteractiveDollModel({
  inspectMode,
  selectedLayer,
  selectedCluster,
  onSelectLayer,
  onSelectCluster,
}: {
  inspectMode: 'view' | 'layers' | 'slots' | 'slot_detail';
  selectedLayer: LayerId | null;
  selectedCluster: SlotClusterMeta | null;
  onSelectLayer: (id: LayerId) => void;
  onSelectCluster: (cluster: SlotClusterMeta) => void;
}) {
  const { character, derived } = useGameStore();
  const rootRef = useRef<THREE.Group>(null);
  const chestGroupRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const hairBackRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const windKeyRef = useRef<THREE.Group>(null);
  const magicRingRef = useRef<THREE.Mesh>(null);

  const frameScale =
    derived.dominantFrame === 'petite' ? 0.87 : derived.dominantFrame === 'tall' ? 1.12 : 1.0;

  const { chest, waist, hip, limb } = derived.bodyVolume;
  const torsoStyle =
    character.parts.skin_torso?.visualStyle ??
    character.parts.skel_torso?.visualStyle ??
    'raw_brass';
  const headStyle = character.parts.skin_head_neck?.visualStyle ?? 'bionic_low';
  const leftArmStyle = character.parts.base_arm_left?.visualStyle ?? 'raw_brass';
  const rightArmStyle = character.parts.base_arm_right?.visualStyle ?? 'raw_brass';
  const legStyle = character.parts.skel_leg_left?.visualStyle ?? 'raw_brass';

  const isStiff = derived.isConsciousStiff;
  const isOverclock = character.coreOs.mode === 'combat_overclock';
  const heat = character.systems.heat;
  const hasMagic = character.systems.magicInstalled;
  const isClockwork = character.systems.powerHeartType === 'clockwork';

  // 是否开启外层 X-Ray 蓝图透视（当选中深层心核或骨架时自动触发！）
  const isXrayActive =
    selectedLayer === 'core_network' || selectedLayer === 'skeleton';

  // 根据聚焦区域计算各部位不透明度（突出选中、虚化其余）
  const getZoneOpacity = (zone: SlotClusterMeta['highlightZone']) => {
    if (inspectMode === 'view' || inspectMode === 'layers') return 1.0;
    if (selectedCluster) {
      return selectedCluster.highlightZone === zone ? 1.0 : 0.16;
    }
    if (selectedLayer === 'core_network') return zone === 'core' ? 1.0 : 0.18;
    if (selectedLayer === 'skeleton') return zone === 'torso' || zone === 'legs' ? 0.85 : 0.18;
    if (selectedLayer === 'limbs_base') return zone === 'arm_left' || zone === 'arm_right' ? 1.0 : 0.22;
    if (selectedLayer === 'bionic_skin') return zone === 'head' || zone === 'torso' ? 1.0 : 0.25;
    if (selectedLayer === 'accessories') return zone === 'waist' ? 1.0 : 0.28;
    return 1.0;
  };

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const aliveFactor = isStiff ? 0 : isOverclock ? 0.15 : 1.0;

    if (rootRef.current) {
      rootRef.current.position.y = -0.92 + Math.sin(t * 1.55) * 0.016 * aliveFactor;
    }
    if (chestGroupRef.current) {
      const breath = 1 + Math.sin(t * 2.0) * 0.024 * aliveFactor;
      chestGroupRef.current.scale.set(1, breath, breath);
    }
    if (headRef.current) {
      headRef.current.rotation.z = Math.sin(t * 0.85) * 0.04 * aliveFactor;
      headRef.current.rotation.y = Math.sin(t * 0.6) * 0.07 * aliveFactor;
    }
    if (hairBackRef.current) {
      hairBackRef.current.rotation.z = Math.sin(t * 1.35 - 0.5) * 0.055 * aliveFactor;
    }
    if (leftArmRef.current && rightArmRef.current) {
      const sway = Math.sin(t * 1.45) * 0.036 * aliveFactor;
      leftArmRef.current.rotation.z = 0.12 + sway;
      rightArmRef.current.rotation.z = -0.12 - sway;
    }
    if (windKeyRef.current && isClockwork && !isStiff) {
      windKeyRef.current.rotation.z = t * 0.8;
    }
    if (magicRingRef.current && hasMagic) {
      magicRingRef.current.rotation.y = t * 1.1;
    }
  });

  const waistScaleX = Math.max(0.68, 0.92 + waist * 0.22);
  const chestRadius = Math.max(0.11, 0.16 + chest * 0.075);
  const hipScaleX = Math.max(0.88, 1.0 + hip * 0.28);
  const limbRadius = Math.max(0.065, 0.085 + limb * 0.03);

  const headOpacity = getZoneOpacity('head');
  const torsoOpacity = getZoneOpacity('torso');
  const armLeftOpacity = getZoneOpacity('arm_left');
  const armRightOpacity = getZoneOpacity('arm_right');
  const legsOpacity = getZoneOpacity('legs');
  const coreOpacity = getZoneOpacity('core');

  const visibleClusters = useMemo(
    () => SLOT_CLUSTERS.filter((s) => s.layer === selectedLayer),
    [selectedLayer]
  );

  return (
    <group ref={rootRef} scale={[frameScale, frameScale, frameScale]}>
      {/* 头部与发丝 */}
      <group ref={headRef} position={[0, 1.68, 0]}>
        <mesh>
          <sphereGeometry args={[0.24, 24, 24]} />
          <meshToonMaterial
            color={isXrayActive && headOpacity < 0.5 ? '#38bdf8' : STYLE_COLOR[headStyle]}
            transparent
            opacity={headOpacity}
            wireframe={isXrayActive && headOpacity < 0.5}
          />
        </mesh>
        <mesh position={[-0.08, 0.02, 0.21]}>
          <sphereGeometry args={[0.032, 12, 12]} />
          <meshStandardMaterial
            color={isOverclock ? '#f43f5e' : '#38bdf8'}
            emissive={isOverclock ? '#f43f5e' : '#38bdf8'}
            emissiveIntensity={1.6}
            transparent
            opacity={headOpacity}
          />
        </mesh>
        <mesh position={[0.08, 0.02, 0.21]}>
          <sphereGeometry args={[0.032, 12, 12]} />
          <meshStandardMaterial
            color={isOverclock ? '#f43f5e' : '#38bdf8'}
            emissive={isOverclock ? '#f43f5e' : '#38bdf8'}
            emissiveIntensity={1.6}
            transparent
            opacity={headOpacity}
          />
        </mesh>
        <mesh position={[0, 0.06, -0.02]}>
          <sphereGeometry args={[0.255, 20, 20, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshToonMaterial color="#1c2333" transparent opacity={headOpacity} />
        </mesh>
        <mesh ref={hairBackRef} position={[0, -0.22, -0.18]}>
          <coneGeometry args={[0.24, 0.65, 16]} />
          <meshToonMaterial color="#1c2333" transparent opacity={headOpacity} />
        </mesh>
      </group>

      {/* 颈部黄铜关节环 */}
      <mesh position={[0, 1.4, 0]}>
        <cylinderGeometry args={[0.065, 0.075, 0.14, 16]} />
        <meshStandardMaterial color="#c49646" metalness={0.75} roughness={0.3} />
      </mesh>

      {/* 深层 X-Ray 透视脊柱与心核（当选中核心或骨架时熠熠生辉！） */}
      <group position={[0, 1.05, 0]}>
        <mesh position={[0, 0, 0]}>
          <cylinderGeometry args={[0.04, 0.045, 0.72, 12]} />
          <meshStandardMaterial
            color="#d4a84f"
            emissive="#b8892d"
            emissiveIntensity={isXrayActive ? 1.2 : 0.2}
            metalness={0.8}
            roughness={0.25}
            transparent
            opacity={isXrayActive ? 0.95 : 0.3}
          />
        </mesh>
        <mesh position={[0, 0.12, 0]}>
          <octahedronGeometry args={[0.11, 1]} />
          <meshStandardMaterial
            color={heat >= 75 ? '#ef4444' : '#38bdf8'}
            emissive={heat >= 75 ? '#ef4444' : '#38bdf8'}
            emissiveIntensity={isXrayActive ? 2.1 : 0.8}
            transparent
            opacity={coreOpacity}
          />
        </mesh>
      </group>

      {/* 胸腹躯干（外层在 X-Ray 时自动变为半透明线框蓝图） */}
      <group ref={chestGroupRef} position={[0, 1.06, 0]}>
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[0.22, 0.17 * waistScaleX, 0.36, 20]} />
          <meshToonMaterial
            color={isXrayActive ? '#38bdf8' : STYLE_COLOR[torsoStyle]}
            transparent
            opacity={isXrayActive ? 0.22 : torsoOpacity}
            wireframe={isXrayActive}
          />
        </mesh>
        <mesh position={[-0.1, 0.14, 0.16]}>
          <sphereGeometry args={[chestRadius, 18, 18]} />
          <meshToonMaterial
            color={isXrayActive ? '#38bdf8' : STYLE_COLOR[torsoStyle]}
            transparent
            opacity={isXrayActive ? 0.18 : torsoOpacity}
            wireframe={isXrayActive}
          />
        </mesh>
        <mesh position={[0.1, 0.14, 0.16]}>
          <sphereGeometry args={[chestRadius, 18, 18]} />
          <meshToonMaterial
            color={isXrayActive ? '#38bdf8' : STYLE_COLOR[torsoStyle]}
            transparent
            opacity={isXrayActive ? 0.18 : torsoOpacity}
            wireframe={isXrayActive}
          />
        </mesh>
        <mesh position={[0, -0.14, 0]}>
          <cylinderGeometry args={[0.165 * waistScaleX, 0.19 * hipScaleX, 0.22, 20]} />
          <meshToonMaterial
            color={isXrayActive ? '#38bdf8' : STYLE_COLOR[torsoStyle]}
            transparent
            opacity={isXrayActive ? 0.22 : torsoOpacity}
            wireframe={isXrayActive}
          />
        </mesh>

        {/* 背部发条钥匙 */}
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

      {/* 骨盆与臀部 */}
      <mesh position={[0, 0.78, 0]} scale={[hipScaleX, 1, 1 + hip * 0.25]}>
        <sphereGeometry args={[0.23, 20, 20]} />
        <meshToonMaterial
          color={isXrayActive ? '#38bdf8' : STYLE_COLOR[torsoStyle]}
          transparent
          opacity={isXrayActive ? 0.2 : torsoOpacity}
          wireframe={isXrayActive}
        />
      </mesh>

      {/* 左右臂 */}
      <group ref={leftArmRef} position={[-0.31, 1.24, 0]}>
        <mesh position={[0, -0.26, 0]}>
          <capsuleGeometry args={[limbRadius, 0.48, 8, 16]} />
          <meshToonMaterial color={STYLE_COLOR[leftArmStyle]} transparent opacity={armLeftOpacity} />
        </mesh>
      </group>
      <group ref={rightArmRef} position={[0.31, 1.24, 0]}>
        <mesh position={[0, -0.26, 0]}>
          <capsuleGeometry args={[limbRadius, 0.48, 8, 16]} />
          <meshToonMaterial color={STYLE_COLOR[rightArmStyle]} transparent opacity={armRightOpacity} />
        </mesh>
      </group>

      {/* 左右腿 */}
      <mesh position={[-0.13, 0.32, 0]}>
        <capsuleGeometry args={[0.088, 0.68, 8, 16]} />
        <meshToonMaterial color={STYLE_COLOR[legStyle]} transparent opacity={legsOpacity} />
      </mesh>
      <mesh position={[0.13, 0.32, 0]}>
        <capsuleGeometry args={[0.088, 0.68, 8, 16]} />
        <meshToonMaterial color={STYLE_COLOR[legStyle]} transparent opacity={legsOpacity} />
      </mesh>

      {/* 魔导激活环 */}
      {hasMagic && (
        <mesh ref={magicRingRef} position={[0, 1.05, 0]} rotation={[Math.PI / 2.2, 0, 0]}>
          <torusGeometry args={[0.6, 0.012, 8, 48]} />
          <meshStandardMaterial color="#38bdf8" emissive="#a855f7" emissiveIntensity={2.0} />
        </mesh>
      )}

      {/* 底座黄铜星盘圆台 */}
      <mesh position={[0, -0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.48, 0.66, 48]} />
        <meshStandardMaterial
          color="#c49646"
          emissive="#8f661d"
          emissiveIntensity={0.45}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, -0.142, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.72, 0.75, 48]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={0.35}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 一级空间牵引指线：五大结构层级 */}
      {inspectMode === 'layers' &&
        LAYER_META.map((layer) => (
          <CalloutPin
            key={layer.id}
            position={[layer.anchor[0], layer.anchor[1] + 0.92, layer.anchor[2]]}
            label={layer.label}
            sub={layer.sub}
            side={layer.side}
            onClick={() => onSelectLayer(layer.id)}
          />
        ))}

      {/* 二/三级空间牵引指线：部位群锚点（干净无堆砌，点开后右侧展开该群下全部细分槽位） */}
      {(inspectMode === 'slots' || inspectMode === 'slot_detail') &&
        visibleClusters.map((cl) => (
          <CalloutPin
            key={cl.id}
            position={[cl.anchor[0], cl.anchor[1] + 0.92, cl.anchor[2]]}
            label={cl.label}
            side={cl.side}
            active={selectedCluster?.id === cl.id}
            onClick={() => onSelectCluster(cl)}
          />
        ))}
    </group>
  );
}

export function DollInspectionStage() {
  const { character, derived, equipPartFromWarehouse } = useGameStore();
  const [inspectMode, setInspectMode] = useState<'view' | 'layers' | 'slots' | 'slot_detail'>('view');
  const [selectedLayer, setSelectedLayer] = useState<LayerId | null>(null);
  const [selectedCluster, setSelectedCluster] = useState<SlotClusterMeta | null>(null);
  const [activeSubSlotId, setActiveSubSlotId] = useState<SubSlotDef['id'] | null>(null);

  const anchors = getAnchorGrades(character);

  // 动态计算相机聚焦点
  const { cameraPos, cameraTarget } = useMemo(() => {
    if (inspectMode === 'slot_detail' && selectedCluster) {
      return { cameraPos: selectedCluster.cameraPos, cameraTarget: selectedCluster.cameraTarget };
    }
    if (inspectMode === 'slots' && selectedLayer) {
      const lm = LAYER_META.find((l) => l.id === selectedLayer)!;
      return { cameraPos: lm.cameraPos, cameraTarget: lm.cameraTarget };
    }
    return {
      cameraPos: [0, 0.3, 3.15] as [number, number, number],
      cameraTarget: [0, 0.1, 0] as [number, number, number],
    };
  }, [inspectMode, selectedLayer, selectedCluster]);

  const handleEnterCustomize = () => {
    setInspectMode('layers');
    setSelectedLayer(null);
    setSelectedCluster(null);
    setActiveSubSlotId(null);
  };

  const handleSelectLayer = (id: LayerId) => {
    setSelectedLayer(id);
    setSelectedCluster(null);
    setActiveSubSlotId(null);
    setInspectMode('slots');
  };

  const handleSelectCluster = (cl: SlotClusterMeta) => {
    setSelectedCluster(cl);
    setActiveSubSlotId(cl.slots[0]?.id ?? null);
    setInspectMode('slot_detail');
  };

  const handleBack = () => {
    if (inspectMode === 'slot_detail') {
      setSelectedCluster(null);
      setActiveSubSlotId(null);
      setInspectMode('slots');
    } else if (inspectMode === 'slots') {
      setSelectedLayer(null);
      setInspectMode('layers');
    } else {
      setInspectMode('view');
    }
  };

  const activeSubSlot = useMemo(
    () => selectedCluster?.slots.find((s) => s.id === activeSubSlotId) ?? selectedCluster?.slots[0] ?? null,
    [selectedCluster, activeSubSlotId]
  );

  // 当前选中细分槽位的已装部件与可换备选件
  const currentEquipped: PartItem[] = useMemo(() => {
    if (!activeSubSlot) return [];
    if (activeSubSlot.isCustom) return character.customSlots;
    if (activeSubSlot.isAccessoryGroup) {
      return character.accessories[activeSubSlot.id as AccessoryGroupId] ?? [];
    }
    const p = character.parts[activeSubSlot.id as StandardSlotId];
    return p ? [p] : [];
  }, [activeSubSlot, character]);

  const candidateParts: PartItem[] = useMemo(() => {
    if (!activeSubSlot) return [];
    return character.warehouseParts.filter((p) => p.slot === activeSubSlot.id);
  }, [activeSubSlot, character.warehouseParts]);

  return (
    <div className="relative w-full h-[calc(100vh-128px)] min-h-[540px] brass-panel rounded-xl overflow-hidden">
      {/* 全幅 3D 机械少女检视主画布 */}
      <Canvas camera={{ position: [0, 0.3, 3.15], fov: 40 }}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[3, 5, 4]} intensity={1.35} color="#fde68a" />
        <directionalLight position={[-3, 2, -3]} intensity={0.75} color="#38bdf8" />
        <InteractiveDollModel
          inspectMode={inspectMode}
          selectedLayer={selectedLayer}
          selectedCluster={selectedCluster}
          onSelectLayer={handleSelectLayer}
          onSelectCluster={handleSelectCluster}
        />
        <CameraRig
          targetPos={cameraPos}
          lookAt={cameraTarget}
          isCustomizing={inspectMode !== 'view'}
        />
      </Canvas>

      {/* 左上角：常态角色体感铭文 / 改装模式层级导航面包屑 */}
      <div className="absolute top-5 left-5 max-w-xs space-y-3 pointer-events-auto">
        {inspectMode === 'view' ? (
          <div className="p-4 rounded-lg bg-[#0d111b]/80 backdrop-blur-md border border-brass-500/30 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-serif-display text-lg text-brass-200">
                {character.coreIdentity.activeName}
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                {character.coreIdentity.factoryCode}
              </span>
            </div>
            <div className="text-xs text-slate-300 leading-relaxed">
              {formatFrame(derived.dominantFrame)} · {derived.estimatedHeightCm}cm ·{' '}
              {derived.totalWeightKg}kg
              <br />
              当前外观：<span className="text-sky-300">{formatDisguise(derived.disguiseLevel)}</span>
              （拟真 {derived.overallBionic}）
            </div>
            <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-brass-500/20 text-center">
              {[
                { k: '力量', v: derived.str },
                { k: '敏捷', v: derived.agi },
                { k: '耐久', v: derived.end },
                { k: '感知', v: derived.per },
              ].map((s) => (
                <div key={s.k} className="bg-slate-950/60 rounded py-1 border border-slate-800/80">
                  <div className="text-[10px] text-slate-400">{s.k}</div>
                  <div className="text-xs font-semibold text-brass-200">{s.v}</div>
                </div>
              ))}
            </div>
            <div className="text-[11px] text-slate-400 italic pt-1">
              {derived.isConsciousStiff
                ? '「动力已经走尽……意识还醒着，四肢却一动也不能动。」'
                : character.systems.heat >= 75
                  ? '「胸口发烫得厉害，背后排压阀正嘶嘶喷着白汽……」'
                  : `「${formatHeartType(character.systems.powerHeartType)}运转平稳，${character.coreIdentity.subconsciousEchoTag}。」`}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBack}
              className="brass-btn px-3.5 py-1.5 rounded-md text-xs flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {inspectMode === 'layers' ? '退出改装模式' : '返回上层'}
            </button>
            <span className="text-xs px-3 py-1.5 rounded-md bg-[#0d121d]/85 border border-brass-500/30 text-brass-200">
              {inspectMode === 'layers'
                ? '请选择改装结构层（共 46 个独立槽位）'
                : inspectMode === 'slots'
                  ? `层级：${LAYER_META.find((l) => l.id === selectedLayer)?.label}`
                  : `特写：${selectedCluster?.label}`}
            </span>
          </div>
        )}
      </div>

      {/* 底部正中：常态下的【进入改装模式】核心拨钮 */}
      {inspectMode === 'view' && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3">
          <button
            type="button"
            onClick={handleEnterCustomize}
            className="brass-btn px-7 py-2.5 rounded-full text-sm font-semibold flex items-center gap-2 tracking-wide"
          >
            <Wrench className="w-4 h-4" />
            进入改装模式
          </button>
        </div>
      )}

      {/* 右侧：三级聚焦时滑出的部位群细分槽位与换装检验卡 */}
      {inspectMode === 'slot_detail' && selectedCluster && activeSubSlot && (
        <div className="absolute top-5 right-5 bottom-5 w-80 md:w-96 brass-panel rounded-xl p-4 flex flex-col gap-3 overflow-y-auto animate-bubble bg-[#0c101b]/92 backdrop-blur-md">
          <div className="border-b border-brass-500/25 pb-2.5 flex items-center justify-between">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-brass-400">
                {selectedCluster.label}
              </div>
              <h3 className="font-serif-display text-lg text-brass-200 flex items-center">
                {activeSubSlot.label}
                <InfoTip text={activeSubSlot.tip} align="right" />
              </h3>
            </div>
            <Eye className="w-4 h-4 text-sky-400" />
          </div>

          {/* 部位群下的全部细分槽位切换标签（零遗漏） */}
          <div className="flex flex-wrap gap-1.5">
            {selectedCluster.slots.map((sub) => {
              const isAct = sub.id === activeSubSlot.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setActiveSubSlotId(sub.id)}
                  className={`px-2 py-1 rounded text-[11px] border transition ${
                    isAct
                      ? 'border-sky-400 bg-sky-950/60 text-sky-100 font-semibold'
                      : 'border-slate-700/90 bg-slate-900/70 text-slate-400 hover:border-brass-400 hover:text-slate-200'
                  }`}
                >
                  {sub.label}
                </button>
              );
            })}
          </div>

          {/* 当前已装部件 */}
          <div className="space-y-2">
            <div className="text-xs text-slate-400">当前装配</div>
            {currentEquipped.length === 0 ? (
              <div className="p-3 rounded border border-dashed border-slate-700 text-xs text-slate-500">
                当前槽位为空，尚未安装组件。
              </div>
            ) : (
              currentEquipped.map((part) => {
                const compat = evaluatePartCompatibility(part, anchors);
                return (
                  <div
                    key={part.id}
                    className="p-3 rounded-lg bg-[#111624] border border-brass-500/35 space-y-1.5"
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-semibold text-slate-100">{part.name}</span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-brass-500/20 text-brass-300">
                        {formatGrade(part.gradeIndex)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{part.description}</p>
                    <div className="flex flex-wrap gap-2 text-[11px] text-slate-300 pt-1">
                      <span>重量 {part.weightKg}kg</span>
                      <span>算力占用 {part.computeCost}</span>
                      <span className={part.wearPercent >= 50 ? 'text-rose-400' : 'text-emerald-300'}>
                        磨损 {part.wearPercent}%
                      </span>
                    </div>
                    {compat.deltaG > 0 && (
                      <div className="text-[11px] text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded px-2 py-1">
                        跨级适配：发挥率 {Math.round(compat.efficiency * 100)}%
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* 可更换备选部件 */}
          <div className="space-y-2 flex-1">
            <div className="text-xs text-sky-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> 仓库可更换部件（{candidateParts.length}）
            </div>
            {candidateParts.length === 0 ? (
              <div className="text-xs text-slate-500 p-3 rounded bg-slate-900/50 border border-slate-800">
                仓库中暂无适配此槽位的替换件。
              </div>
            ) : (
              candidateParts.map((part) => {
                const compat = evaluatePartCompatibility(part, anchors);
                return (
                  <div
                    key={part.id}
                    className="p-3 rounded-lg bg-[#0e1320] border border-slate-800 hover:border-brass-500/50 transition space-y-1.5"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <span className="text-xs font-semibold text-slate-100">{part.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-950 text-sky-300 shrink-0">
                        {formatGrade(part.gradeIndex)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">{part.description}</p>
                    <div className="flex flex-wrap gap-2 text-[10px] text-slate-300">
                      <span>重 {part.weightKg}kg</span>
                      <span>算力 {part.computeCost}</span>
                      <span>
                        条件：
                        {part.installRequirement === 'self'
                          ? '可自主快拆'
                          : part.installRequirement === 'large_rig_craftsman'
                            ? '需大型改装台与工匠'
                            : '需意识流转装置'}
                      </span>
                    </div>
                    {compat.deltaG >= 3 && (
                      <div className="text-[10px] text-rose-300">
                        注意：高出当前底座 {compat.deltaG} 档，强装将触发过载风险
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => equipPartFromWarehouse(part.id)}
                      className="w-full mt-1 py-1.5 rounded brass-btn text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      装配此部件
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
