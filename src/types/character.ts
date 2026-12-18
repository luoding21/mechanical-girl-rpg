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
  minute: number;
}

/** 三轨轻量化状态计时 */
export type StatusDuration =
  | { kind: 'permanent' }
  | { kind: 'world_minutes'; remainingMinutes: number }
  | { kind: 'combat_turns'; remainingTurns: number }
  | { kind: 'until_maintenance'; actionHint: string };

/** 统一中性状态条目（含持续时间与悬停详情） */
export interface StatusEffect {
  id: string;
  name: string;
  category: 'chassis' | 'sensory' | 'protocol' | 'alert';
  source: string;
  impact: string;
  duration: StatusDuration;
}

/** 结构化拟真破绽详情（区分结构常驻 vs 实时动态，附 AI 权重） */
export interface BionicFlawDetail {
  id: string;
  name: string;
  level: 'yellow' | 'red';
  kind: 'structural' | 'dynamic';
  aiWeight: 'must_describe' | 'intimate_reveal' | 'close_notice';
  penalty: number;
  source: string;
  remedy: string;
}

/** 各部位实时体征与留痕（严格同步当前部件，防止 AI 按血肉人类惯性描写） */
export interface BodyPartDynamicRow {
  partKey:
    | 'mouth_voice'
    | 'neck_back_ports'
    | 'chest_cavity'
    | 'waist_core'
    | 'intimate_front'
    | 'intimate_rear';
  label: string;
  statusText: string;
  metaText: string;
}

export interface BodyDynamicState {
  /** 护板是否因检修或受创微敞（整理护板 10 分钟可复原） */
  hatchOpen: boolean;
  /** 表层是否残留机油/冷却液/干涸痕迹（消耗除油拭布 + 15 分钟可擦净） */
  surfaceStain: string | null;
  /** 各部位即时外挂饰物/拘束件/插件（AI 与剧情可读写） */
  attachments: {
    mouth?: string;
    chest?: string;
    intimateFront?: string;
    intimateRear?: string;
  };
  /** 亲密总成累计运行/调教经验 */
  experience: {
    front: number;
    rear: number;
  };
  /** 机械人偶专属感官与条件反射倾向 */
  mechTendencies: {
    label: string;
    level: '低' | '中' | '高';
  }[];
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
  /** 道德值 -100 ~ +100（7 档细分，与堕落度完全正交） */
  morality: number;
  /** 动态性格标签（随原身世与经历动态增减演化） */
  personalityTraits: string[];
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
  /** 实时破绽警示灯列表（兼容快捷字段） */
  flawAlerts: { level: 'yellow' | 'red'; source: string }[];
  /** 结构化拟真破绽详情（结构常驻 + 实时动态，附 AI 权重与消除指引） */
  flawDetails: BionicFlawDetail[];
  /** 统一中性当前状态列表（三轨计时 + 悬停详情） */
  activeStatuses: StatusEffect[];
  /** 各部位实时体征与留痕快照（严格读取当前部件与留痕状态） */
  bodyPartRows: BodyPartDynamicRow[];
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
  /** 当前装配激活的正面奇异功能与特性清单 */
  activePositives: string[];
  /** 跨级适配不良汇总出的非数值负面状态 */
  activeNegatives: string[];
  /** 当前大观状态速写（看上去怎样 / 感受到怎样） */
  macroOverview: {
    appearance: string;
    sensation: string;
  };
  /** 随身物品栏容积占用与上限 */
  carryUsed: number;
  carryMax: number;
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
    cleaningCloths: number;
    fakePermits?: number;
  };
  /** 定时/保养解除类动态状态（随世界时间或维护流逝） */
  timedStatuses: StatusEffect[];
  /** 各部位实时体征、留痕与机械化倾向 */
  bodyDynamics: BodyDynamicState;
  /** 仓库闲置部件 */
  warehouseParts: PartItem[];
  identities: IdentityTrack[];
  memories: MemoryArchive;
}
