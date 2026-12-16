import {
  AccessoryGroupId,
  BodyFrame,
  BodyVolume,
  ClothingItem,
  ClothingSlotId,
  GradeIndex,
  PartItem,
  PowerHeartType,
  StandardSlotId,
} from './parts';

/** 主角原性别（开局可选） */
export type OriginGender = 'female' | 'male' | 'custom';

/** 外观伪装层级 */
export type DisguiseLevel =
  | 'exposed_mechanical'
  | 'clothed_concealed'
  | 'daily_bionic'
  | 'deep_bionic';

/** 综合重心状态 */
export type CenterOfGravityStatus = 'balanced' | 'core_heavy' | 'severely_imbalanced';

/** 六大堕落阶段（0~1000） */
export type CorruptionStage =
  | 'stage1_defiance'
  | 'stage2_cracks'
  | 'stage3_wavering'
  | 'stage4_indulgence'
  | 'stage5_compliance'
  | 'stage6_bliss_doll';

/** 润滑度四档 */
export type LubricationStatus = 'optimal' | 'mild_dry' | 'severe_dry' | 'seized';

/** 战时/日常 Core OS 运行姿态 */
export type CoreOsMode = 'bionic_normal' | 'combat_overclock' | 'overload_burst';

export interface WorldTime {
  year: number;
  month: number;
  day: number;
  hour: number;
}

export interface IdentityTrack {
  id: string;
  type: 'public_doll' | 'human_disguise' | 'underground_rumor';
  alias: string;
  reputation: number; // -100 ~ +100
  tags: string[];
  linkedRisk: number; // 与其他身份串联暴露风险 0~100
}

export interface CoreOsState {
  firmwareGrade: GradeIndex;
  /** 核心固件破解度 0~100% */
  crackPercent: number;
  /** 是否已夺回管理员权限 */
  adminUnlocked: boolean;
  /** 留存辅助内核开关 */
  daemons: {
    motorCoordination: boolean; // 常驻
    sensoryOverloadProtect: boolean;
    bionicBackground: boolean; // 呼吸/体温/眨眼/微表情托管
    lowPowerHibernate: boolean;
  };
  /** 当前仍生效的上层枷锁协议 */
  activeLocks: {
    custodyAbsoluteObey: boolean;
    ownerAbsoluteObey: boolean;
    assetSelfDestructFuse: boolean;
    mandatoryEtiquette: boolean;
    eroticFeedbackAmplifier: boolean;
  };
  mode: CoreOsMode;
}

export interface ConsciousnessState {
  originGender: OriginGender;
  /** 自我意识强度 WILL 0~100 */
  will: number;
  /** 记忆解锁进度 0~100 */
  memoryUnlockPercent: number;
  /** 是否已拼凑出“自己曾是人类”的核心真相（用于认知滤镜边界拦截） */
  knowsHumanOrigin: boolean;
  /** 意识层烙印深度 0~100（随意识流转继承） */
  imprintDepth: number;
  /** 不可逆意识共振暗痕（防彻底锁死） */
  resonanceScar: boolean;
  /** 是否埋设休眠魔导唤醒暗桩 */
  hasAwakeningBeacon: boolean;
}

export interface CorruptionState {
  /** 堕落值 0~1000 全整数 */
  value: number;
  /** 不可逆烙印底线锚点（堕落值无法低于此值） */
  floorAnchor: number;
  stage: CorruptionStage;
}

export interface ThreeSystemsState {
  /** 电子电力（弱电） */
  ep: number;
  epMax: number;
  /** 机身动力 */
  pp: number;
  ppMax: number;
  powerHeartType: PowerHeartType;
  /** 热量/负载 0~100 */
  heat: number;
  /** 全身传动润滑度 0~100 */
  lubrication: number;
  /** 魔力（未装魔导核心时 mpMax = 0） */
  mp: number;
  mpMax: number;
  /** 是否已安装魔导体系 */
  magicInstalled: boolean;
}

export interface MemoryEntry {
  id: string;
  date: string; // 如 "1247-04-12"
  location: string; // 如 "R01-B 潮汐旧港"
  title: string;
  content: string;
  pinned?: boolean;
}

export interface MemoryArchive {
  shortTerm: MemoryEntry[];
  longTerm: MemoryEntry[];
  coreMemories: MemoryEntry[];
}

export interface DerivedCharacterStats {
  str: number;
  agi: number;
  end: number;
  per: number;
  computeMax: number;
  computeUsed: number;
  computeLoadPercent: number;
  magicConductivity: number;
  totalWeightKg: number;
  idealWeightRangeKg: [number, number];
  centerOfGravity: CenterOfGravityStatus;
  dominantFrame: BodyFrame;
  estimatedHeightCm: number;
  bodyVolume: BodyVolume;
  clothingFitIssue: 'fit' | 'too_loose' | 'too_tight';
  bionicVisual: number;
  bionicTouch: number;
  bionicQuiet: number;
  bionicPhysio: number;
  overallBionic: number;
  disguiseLevel: DisguiseLevel;
  /** 实时破绽警示灯列表 */
  flawAlerts: { level: 'yellow' | 'red'; source: string }[];
  /** 综合结构完整度 0~100（归零触发核心回收再造复活） */
  structuralIntegrity: number;
  lubricationStatus: LubricationStatus;
  /** 是否处于“意识清醒、四肢僵直”状态 */
  isConsciousStiff: boolean;
  /** 机体多维评级（1~12） */
  ratings: {
    intelligence: GradeIndex;
    functionality: GradeIndex;
    stats: GradeIndex;
    publicLabel: string;
  };
  /** 跨级适配不良汇总出的非数值负面状态 */
  activeNegatives: string[];
  /** 当前装配激活的战斗技能 ID 集合 */
  availableCombatSkills: string[];
}

/** 开局原身份预设 */
export type OriginBackgroundId =
  | 'adventurer'
  | 'mage_apprentice'
  | 'port_mechanic'
  | 'fallen_noble'
  | 'custom';

/** 融合姓名双轨与加密身世的核心身份档案 */
export interface CoreIdentityProfile {
  /** 出厂代号（蚀刻于 BIOS 与钢骨，保管所必读） */
  factoryCode: string;
  /** 现用名 / 暂用称呼（对外公开人偶身份用名） */
  activeName: string;
  /** 封存原名（开局加密锁死，高记忆解锁后显露） */
  sealedTrueName: string;
  /** 封存原身份预设 ID */
  sealedOriginId: OriginBackgroundId;
  /** 封存原身份描述文本 */
  sealedOriginText: string;
  /** 创角阶段补充的过往细节文本（加密封存，供 AI 伏笔展开） */
  originDetailNote: string;
  /** 潜意识残响标签（前期微弱提示） */
  subconsciousEchoTag: string;
  /** 真实底色定位标签 */
  statusTag: string;
}

export interface CharacterState {
  coreIdentity: CoreIdentityProfile;
  /** 向后兼容快捷字段，指向 coreIdentity.activeName */
  name: string;
  coreIdentityLabel: string;
  activeDisguiseLabel: string;
  funds: number;
  consciousness: ConsciousnessState;
  coreOs: CoreOsState;
  corruption: CorruptionState;
  systems: ThreeSystemsState;
  /** 标准部件槽位 */
  parts: Partial<Record<StandardSlotId, PartItem>>;
  /** 5 组拓展配件槽（每组最多 3 个） */
  accessories: Record<AccessoryGroupId, PartItem[]>;
  /** 自定义扩展槽位（机械兽耳/尾巴/魔导翼等） */
  customSlots: PartItem[];
  /** 服装 8 槽位 */
  clothing: Partial<Record<ClothingSlotId, ClothingItem>>;
  /** 随身物品与耗材 */
  consumables: {
    fuelBottles: number;
    spareBatteries: number;
    lubricantCans: number;
    bionicFluidVials: number;
    repairKits: number;
  };
  /** 仓库闲置部件 */
  warehouseParts: PartItem[];
  identities: IdentityTrack[];
  memories: MemoryArchive;
}
