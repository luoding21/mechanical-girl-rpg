import { CharacterState, DerivedCharacterStats } from '../types/character';
import { WorldState } from '../types/world';
import {
  formatDisguise,
  formatFrame,
  formatHeartType,
} from '../utils/formatters';
import { getCorruptionStageLabel, getMoralityProfile } from './resist';

/**
 * 确定性 AI 上下文快照编译器（阶段三酒馆式 Prompt 编排栈直接调用）
 * 采用【P0–P3 防幻觉权重分级协议】，严防大模型惯性将主角按血肉人类描写！
 */
export function buildAiContextPacket(
  character: CharacterState,
  derived: DerivedCharacterStats,
  world: WorldState
): string {
  const currentNpcs = world.npcs.filter((n) => n.scope === 'current');
  const activeQuests = world.quests.filter((q) => q.status === 'active');
  const moralityVal = character.consciousness.morality ?? 0;
  const moralityProfile = getMoralityProfile(moralityVal);
  const traits = character.consciousness.personalityTraits ?? [];
  const tendencies = character.bodyDynamics?.mechTendencies ?? [];

  const mustFlaws = derived.flawDetails
    .filter((f) => f.aiWeight === 'must_describe')
    .map((f) => `${f.name}(${f.source})`);
  const intimateFlaws = derived.flawDetails
    .filter((f) => f.aiWeight === 'intimate_reveal')
    .map((f) => f.name);

  const boundaries: string[] = [];
  if (character.coreOs.activeLocks.custodyAbsoluteObey) {
    boundaries.push('核心层硬锁：无法违抗或袭击机械人偶保管所人员');
  }
  if (!character.consciousness.knowsHumanOrigin) {
    boundaries.push('认知滤镜：主角尚未确信自己曾是人类，禁止主动剧透活人改造真相');
  }
  if (
    character.corruption.stage === 'stage1_defiance' ||
    character.corruption.stage === 'stage2_cracks'
  ) {
    boundaries.push('低堕落尊严底线：无胁迫时严拒主动自贬或充当玩物，须以第一人称抗拒拒绝');
  }
  if (character.consciousness.morality >= 40) {
    boundaries.push(`道德底线(${moralityProfile.tierLabel})：拒绝无故伤害无辜或恶意欺诈弱者`);
  }

  const timeStr = `${world.time.year}-${world.time.month}-${world.time.day} ${String(world.time.hour).padStart(2, '0')}:${String(world.time.minute ?? 0).padStart(2, '0')}`;

  return [
    '=== [P0 绝对机械物理事实与必写破绽（严禁按血肉人类惯性描写！）] ===',
    `全身无血肉机械少女 | 双轨身份：真实=${character.coreIdentity.activeName}[${character.coreIdentity.factoryCode}](${character.coreIdentity.statusTag}) / 表象=${character.activeDisguiseLabel} | 伪装档位=${formatDisguise(derived.disguiseLevel)}(拟真${derived.overallBionic}/100)`,
    `体型体态：${formatFrame(derived.dominantFrame)} ${derived.estimatedHeightCm}cm / ${derived.totalWeightKg}kg | 完整度=${derived.structuralIntegrity}% | 电力=${character.systems.ep}/${character.systems.epMax}(算力${derived.computeLoadPercent}%) | ${formatHeartType(character.systems.powerHeartType)}=${character.systems.pp}/${character.systems.ppMax}(炉温${character.systems.heat}) | 润滑=${character.systems.lubrication}%`,
    `必写破绽(P0)：${mustFlaws.join('；') || '当前无外显红灯破绽'} | 亲密接触必露破绽：${intimateFlaws.join('、') || '无'}`,
    '',
    '=== [P1 各部位实时体征、留痕与当前状态] ===',
    ...derived.bodyPartRows.map((r) => `• ${r.label}：${r.statusText}（${r.metaText}）`),
    `• 机械化倾向：${tendencies.map((t) => `${t.label}(${t.level})`).join('、') || '暂无显著倾向'}`,
    `• 当前生效状态：${(derived.activeStatuses ?? []).map((s) => s.name).join('、')}`,
    '',
    '=== [P2 人格底色、道德、六阶堕落与不可违背边界] ===',
    `性格标签：${traits.join('、') || '暂无'} | 道德=${moralityVal}(${moralityProfile.tierLabel}) | WILL=${character.consciousness.will}/100`,
    `堕落阶段：${getCorruptionStageLabel(character.corruption.stage)} (${character.corruption.value}/1000, 不可逆底线=${character.corruption.floorAnchor})`,
    `硬性行为边界：${boundaries.join('；') || '无硬锁限制'}`,
    '',
    '=== [P3 当前时空、在场 NPC 与活跃任务] ===',
    `时间=${timeStr} | 地点=${world.currentRegionId}/${world.currentCityId}/${world.currentDistrictId}/${world.currentLocationId} | 当地警戒=${world.regionalExposure[world.currentRegionId]}% | 资金=${character.funds}银币`,
    `在场NPC：${currentNpcs.map((n) => `${n.name}(${n.title}, 信任${n.trust}, 认知:${n.awareness})`).join('；') || '无'}`,
    `活跃任务：${activeQuests.map((q) => `${q.title}@${q.targetLocationCode}`).join('；') || '无'}`,
  ].join('\n');
}
