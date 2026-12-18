import { GradeIndex } from './parts';

export type RegionId =
  | 'port_nation'
  | 'empire'
  | 'federation'
  | 'dwarf_mountains'
  | 'elf_forest'
  | 'orc_wasteland';

/** 第 5 层：大型建筑内部图（剧情功能向 vs 探索战斗向） */
export type InteriorMapKind = 'story_facility' | 'explore_dungeon';

export interface InteriorRoomNode {
  id: string;
  code: string;
  title: string;
  role: 'entrance' | 'service' | 'inspection' | 'workshop_rig' | 'secret' | 'combat' | 'elite' | 'scavenge' | 'camp' | 'boss';
  depth: number;
  nextIds: string[];
  enemyId?: string;
  cleared: boolean;
  description: string;
  actionHint?: string;
}

export interface InteriorMap {
  id: string;
  regionId: RegionId;
  buildingId: string;
  kind: InteriorMapKind;
  name: string;
  recommendedGrade?: GradeIndex;
  description: string;
  nodes: InteriorRoomNode[];
  currentNodeId: string;
}

/** 第 4 层：街道与建筑（中小型功能单元 vs 大型内部图建筑） */
export type BuildingCategory =
  | 'utility_shop' // 商店/杂货/耗材
  | 'utility_inn' // 安全屋/旅馆/充电
  | 'utility_tavern' // 酒馆/情报/委托
  | 'interior_story' // 大型剧情功能向建筑（保管所/工造枢纽/暗坊）
  | 'interior_explore'; // 大型探索战斗向地点（迷宫/废墟/矿坑）

export interface BuildingNode {
  id: string;
  code: string;
  name: string;
  category: BuildingCategory;
  /** 在街区相对坐标 (0~100 百分比) */
  px: number;
  py: number;
  description: string;
  functionalNote: string;
  hasLargeRig?: boolean;
  craftsmanTrust?: number;
  /** 若为大型建筑，对应第 5 层内部图模板 ID */
  interiorTemplateId?: string;
}

/** 第 3 层：区级 / 聚落片区 */
export interface DistrictNode {
  id: string;
  code: string;
  name: string;
  roleTag: string; // 如 "中心商贸区" / "旧港灰市片区"
  summary: string;
  /** 在市级视角相对位置 (0~100 百分比) */
  px: number;
  py: number;
  canStartHere?: boolean;
  buildings: BuildingNode[];
}

/** 第 2 层：市级 / 异族核心聚落 */
export interface CityNode {
  id: string;
  code: string;
  name: string;
  cityTierTag: string; // 如 "中心市·首都" / "贸易港口市" / "边境要塞市" / "矮人炉心主堡"
  summary: string;
  /** 在 atlas 坐标系中的位置 */
  x: number;
  y: number;
  canStartHere?: boolean;
  districts: DistrictNode[];
}

/** 第 1 层：国家 / 种族领地 */
export interface RegionRuleCard {
  id: RegionId;
  code: string; // R01 ~ R06
  name: string;
  faction: 'human_south' | 'nonhuman_north';
  canStartHere?: boolean;
  summary: string;
  spreadFactor: number;
  ambientMagicFactor: number;
  custodyPresence: number;
  ruleTags: string[];
  cities: CityNode[];
  /** 扁平兼容所有第 4 层建筑（供引擎快速查改装台与信任度） */
  locations: BuildingNode[];
}

/** 任务页顶部：当前状态 & 触发可能性简报（参照酒馆状态栏格式） */
export interface NarrativeBrief {
  stageTitle: string; // 如 "【休整阶段】—— 落脚潮汐巷暗坊"
  statusPoints: string[]; // 3 条菱形要点：刚做了什么 / 随身与身体状态 / 精神体感
  nextStageTitle: string; // 如 "【下一阶段展开】潮汐船坞拾荒或保管所例行抽检"
  intelSummary: string; // 情报概要
}

/** 三轨任务条目（主线 / 支线 / 短期委托） */
export interface QuestItem {
  id: string;
  category: 'main' | 'side' | 'short_term';
  title: string;
  status: 'active' | 'completed' | 'failed';
  giverNpcName: string;
  targetLocationCode: string;
  summary: string;
  objective: string;
  rewardHint: string;
}

export type NpcAwarenessStatus =
  | 'believes_human'
  | 'knows_doll'
  | 'suspects_anomaly'
  | 'knows_awakened';

export interface NpcProfile {
  id: string;
  scope: 'current' | 'long_term';
  name: string;
  title: string;
  raceFaction: string;
  locationCode: string;
  appearance: string;
  trust: number;
  awareness: NpcAwarenessStatus;
  personalityTags: string[];
  workshopRigSpec?: string;
  notes: string;
  canCombat?: boolean;
  combatEnemyId?: string;
}

export interface WorldState {
  time: { year: number; month: number; day: number; hour: number; minute: number };
  currentRegionId: RegionId;
  currentCityId: string;
  currentDistrictId: string;
  currentLocationId: string;
  regionalExposure: Record<RegionId, number>;
  /** 第 5 层当前进入的大型建筑内部图（剧情功能向或探索战斗向） */
  activeInterior: InteriorMap | null;
  worldEvents: string[];
  narrativeBrief: NarrativeBrief;
  quests: QuestItem[];
  npcs: NpcProfile[];
}
