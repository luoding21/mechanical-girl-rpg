import { CharacterState, DerivedCharacterStats } from '../types/character';
import { WorldState } from '../types/world';
import {
  formatCorruptionShort,
  formatDisguise,
  formatFrame,
  formatHeartType,
} from '../utils/formatters';

/**
 * 确定性 AI 上下文快照编译器（阶段三酒馆式 Prompt 编排栈直接调用）
 * 将全量游戏状态、四维刚性边界约束、当前 NPC 与活跃任务浓缩为低 Token、高精度的结构化文本包
 */
export function buildAiContextPacket(
  character: CharacterState,
  derived: DerivedCharacterStats,
  world: WorldState
): string {
  const currentNpcs = world.npcs.filter((n) => n.scope === 'current');
  const activeQuests = world.quests.filter((q) => q.status === 'active');

  const boundaries: string[] = [];
  if (character.coreOs.activeLocks.custodyAbsoluteObey) {
    boundaries.push('核心层硬锁：无法违抗或袭击机械人偶保管所人员');
  }
  if (!character.consciousness.knowsHumanOrigin) {
    boundaries.push('认知滤镜：主角尚未确信自己曾是人类，禁止在对话中主动剧透活人改造真相');
  }
  if (
    character.corruption.stage === 'stage1_defiance' ||
    character.corruption.stage === 'stage2_cracks'
  ) {
    boundaries.push('低堕落尊严底线：无胁迫时严拒主动自贬或充当玩物，须以第一人称抗拒拒绝');
  }

  return [
    `[时间与地点] ${world.time.year}-${world.time.month}-${world.time.day} ${world.time.hour}:00 | 国家=${world.currentRegionId} | 市=${world.currentCityId} | 区=${world.currentDistrictId} | 建筑=${world.currentLocationId}`,
    `[双轨身份] 现用名=${character.coreIdentity.activeName}(${character.coreIdentity.factoryCode}) | 伪装=${formatDisguise(derived.disguiseLevel)}(拟真${derived.overallBionic})`,
    `[实时体型与体态] ${formatFrame(derived.dominantFrame)} ${derived.estimatedHeightCm}cm / ${derived.totalWeightKg}kg | 破绽=${derived.flawAlerts.map((f) => f.source).join('、') || '无'}`,
    `[三体系状态] 完整度=${derived.structuralIntegrity}% | 电力=${character.systems.ep}/${character.systems.epMax}(算力${derived.computeLoadPercent}%) | ${formatHeartType(character.systems.powerHeartType)}=${character.systems.pp}/${character.systems.ppMax}(炉温${character.systems.heat}) | 润滑=${character.systems.lubrication}%`,
    `[心智与堕落] WILL=${character.consciousness.will} | 阶段=${formatCorruptionShort(character.corruption.stage)}(${character.corruption.value}/1000, 底线${character.corruption.floorAnchor})`,
    `[不可违背边界] ${boundaries.join('；') || '无硬锁限制'}`,
    `[当前在场NPC] ${currentNpcs.map((n) => `${n.name}(${n.title}, 信任${n.trust}, 认知:${n.awareness})`).join('；') || '无'}`,
    `[活跃任务] ${activeQuests.map((q) => `${q.title}@${q.targetLocationCode}`).join('；') || '无'}`,
  ].join('\n');
}
