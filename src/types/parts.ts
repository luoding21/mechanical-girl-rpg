/** 四级十二档大类 */
export type PartTier = 'low' | 'mid' | 'high' | 'apex';
/** 1=初, 2=中, 3=精/极 */
export type SubGrade = 1 | 2 | 3;
/** 统一整数档位索引 G ∈ [1, 12] */
export type GradeIndex = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export type PartCategory =
  | 'core'
  | 'coprocessor'
  | 'network'
  | 'chassis'
  | 'base'
  | 'intimate_assembly'
  | 'padding'
  | 'bionic_skin'
  | 'accessory'
  | 'custom';

export type Specialization =
  | 'combat'
  | 'agility'
  | 'bionic'
  | 'sensory'
  | 'magic'
  | 'durable'
  | 'stealth';

/** 视觉样式族：用于驱动 3D 材质槽位替换与视觉表现 */
export type VisualStyle =
  | 'raw_brass'
  | 'heavy_armor'
  | 'sleek_alloy'
  | 'magic_arcane'
  | 'bionic_low'
  | 'bionic_high';

/** 主流二次元 5 档黄金体型尺度（由 L3 机械基底承载） */
export type BodyFrame =
  | 'tiny_loli' // 1档：娇小幼态 138cm
  | 'petite_loli' // 2档：纤巧萝莉 152cm
  | 'standard_girl' // 3档：标准少女 162cm
  | 'tall_maiden' // 4档：修长少女 170cm
  | 'mature_tall'; // 5档：高挑御姐 178cm

export const BODY_FRAME_RANK: Record<BodyFrame, number> = {
  tiny_loli: 1,
  petite_loli: 2,
  standard_girl: 3,
  tall_maiden: 4,
  mature_tall: 5,
};

export function getBodyFrameScale(frame: BodyFrame): number {
  switch (frame) {
    case 'tiny_loli':
      return 0.83;
    case 'petite_loli':
      return 0.92;
    case 'standard_girl':
      return 1.0;
    case 'tall_maiden':
      return 1.07;
    case 'mature_tall':
      return 1.14;
  }
}

/**
 * 机械基底外部预留空间构型（真实物理体积博弈）：
 * - slim_fillable: 纤细预留型，可安装厚柔体填充与无缝仿生表皮
 * - standard_thin: 常规紧凑型，仅能贴薄硅胶蒙皮
 * - heavy_no_fill: 重装粗壮型，物理空间已满，禁止安装厚柔体填充
 */
export type ClearanceProfile = 'slim_fillable' | 'standard_thin' | 'heavy_no_fill';

/** 局部体态形态键权重修正（-1.0 极纤瘦 ~ 0 匀称 ~ +1.0 极丰腴/厚实） */
export interface BodyVolume {
  chest: number;
  waist: number;
  hip: number;
  limb: number;
}

/** 拆装门槛 */
export type InstallRequirement =
  | 'self'
  | 'large_rig_craftsman'
  | 'consciousness_transfer';

/** 主动力心脏类型 */
export type PowerHeartType =
  | 'clockwork'
  | 'battery'
  | 'steam_combustion'
  | 'magic_core_furnace'
  | 'apex_silent_furnace';

/** 所属承载锚点类型 */
export type AnchorSystem = 'elec' | 'power' | 'skeleton' | 'magic';

/** L1~L4 由外而内 3D 剥洋葱解剖体系全部独立槽位 */
export type StandardSlotId =
  // L4 · 深层核心与协处理器
  | 'processing_core'
  | 'coproc_motor' // 运动控制协处理器（小脑）
  | 'coproc_sensory' // 感知融合协处理器
  | 'power_heart'
  | 'electronic_battery'
  | 'magic_core'
  | 'erotic_base_system' // 中枢感官编码器（颅腔神经中枢：快感转译与高潮过载保护）
  | 'erotic_pump' // 仿生温控与分泌泵（骨盆腔：模拟液泵送与局部恒温循环）
  // L4 · 全身管网与微循环
  | 'elec_bus'
  | 'power_transmission'
  | 'magic_circuit'
  | 'cooling_system'
  | 'bionic_micro_circulation' // 仿生微循环与分泌/代谢管网
  // L2 · 机械基底、三段式主内构底盘与独立亲密总成
  | 'skel_torso' // 胸腔主承力底盘（沿用键名保持兼容）
  | 'chassis_waist' // 腰腹多自由度联动枢纽
  | 'skel_pelvis' // 独立骨盆/胯部承力底盘
  | 'base_head' // 头颅基底（面容与微表情肌腱）
  | 'base_eye_left'
  | 'base_eye_right'
  | 'base_voice_audio'
  | 'base_arm_left'
  | 'base_hand_left'
  | 'base_arm_right'
  | 'base_hand_right'
  | 'base_leg_left'
  | 'base_foot_left'
  | 'base_leg_right'
  | 'base_foot_right'
  | 'intimate_front' // 前方独立亲密器官总成
  | 'intimate_rear' // 后方柔体通道总成（含分泌/排泄模拟接口）
  // L1 · 最外层：仿生发丝、表皮覆层与感官柔体填充
  | 'bionic_hair' // 仿生发丝模块
  | 'skin_head_neck'
  | 'skin_torso'
  | 'skin_pelvis_intimate'
  | 'skin_arm_left'
  | 'skin_arm_right'
  | 'skin_leg_left'
  | 'skin_leg_right'
  | 'pad_chest' // 胸部感官柔体填充（填充 + 敏感/分泌复合）
  | 'pad_hip' // 下躯感官柔体填充（覆盖小腹、胯部、臀部与大腿根扩散）
  | 'pad_arm_left' // 左上肢软组织填充
  | 'pad_arm_right' // 右上肢软组织填充
  | 'pad_leg_left' // 左下肢软组织填充
  | 'pad_leg_right'; // 右下肢软组织填充

/** 5 组外置拓展配件槽大类（位于 L1） */
export type AccessoryGroupId =
  | 'acc_sensory_erotic'
  | 'acc_stealth_anti_detect'
  | 'acc_power_cooling'
  | 'acc_weapon_exotic'
  | 'acc_utility_storage';

/** 服装栏完整 8 槽位 */
export type ClothingSlotId =
  | 'hairstyle'
  | 'headwear'
  | 'top'
  | 'bottom'
  | 'socks'
  | 'shoes'
  | 'bra'
  | 'panties';

export interface StatModifiers {
  str?: number;
  agi?: number;
  end?: number;
  per?: number;
  computeMax?: number;
  epMax?: number;
  ppMax?: number;
  mpMax?: number;
  coolingPerTurn?: number;
  epRechargePerTurn?: number;
  magicConductivity?: number;
  bionicVisual?: number;
  bionicTouch?: number;
  bionicQuiet?: number;
  bionicPhysio?: number;
}

export interface PartItem {
  id: string;
  name: string;
  description: string;
  category: PartCategory;
  slot: StandardSlotId | AccessoryGroupId | 'custom';
  tier: PartTier;
  subGrade: SubGrade;
  gradeIndex: GradeIndex;
  anchorSystem: AnchorSystem;
  linkedSkeletonSlot?: 'skel_torso' | 'chassis_waist' | 'skel_pelvis';
  /** 基底粗细构型（决定外层是否有空间安装厚柔体填充） */
  clearanceProfile?: ClearanceProfile;
  /** 若为厚柔体填充，要求对应基底不能为 heavy_no_fill */
  requiresSlimClearance?: boolean;
  specialization: Specialization[];
  visualStyle: VisualStyle;
  bodyFrame?: BodyFrame;
  bodyVolume?: Partial<BodyVolume>;
  powerHeartType?: PowerHeartType;
  isUnofficialMagic?: boolean;
  isContraband?: boolean;
  statsMod: StatModifiers;
  penalties?: string[];
  computeCost: number;
  powerDraw: number;
  weightKg: number;
  isCoreMass?: boolean;
  detectionRateMod: number;
  resistBonus?: number;
  combatSkills: string[];
  installRequirement: InstallRequirement;
  specialEffects: string[];
  wearPercent: number;
}

export interface ClothingItem {
  id: string;
  name: string;
  slot: ClothingSlotId;
  tailoredFrame: BodyFrame;
  coverageBonus: number;
  description: string;
}
