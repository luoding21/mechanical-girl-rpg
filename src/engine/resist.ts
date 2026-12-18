import { CharacterState, CorruptionStage } from '../types/character';
import { PartItem } from '../types/parts';

export type CommandAuthority =
  | 'civilian_scold' // 15
  | 'owner_routine' // 30
  | 'custody_probe' // 45
  | 'custody_root_link'; // 65

const AUTHORITY_DIFFICULTY: Record<CommandAuthority, number> = {
  civilian_scold: 15,
  owner_routine: 30,
  custody_probe: 45,
  custody_root_link: 65,
};

/** 0~1000 六阶堕落阶段映射 */
export function getCorruptionStage(value: number): CorruptionStage {
  if (value >= 850) return 'stage6_bliss_doll';
  if (value >= 680) return 'stage5_compliance';
  if (value >= 500) return 'stage4_indulgence';
  if (value >= 320) return 'stage3_wavering';
  if (value >= 150) return 'stage2_cracks';
  return 'stage1_defiance';
}

export function getCorruptionStageLabel(stage: CorruptionStage): string {
  switch (stage) {
    case 'stage1_defiance':
      return 'Ⅰ阶 · 抗拒与执念';
    case 'stage2_cracks':
      return 'Ⅱ阶 · 裂痕与羞耻';
    case 'stage3_wavering':
      return 'Ⅲ阶 · 动摇与拉扯';
    case 'stage4_indulgence':
      return 'Ⅳ阶 · 沉溺与习惯';
    case 'stage5_compliance':
      return 'Ⅴ阶 · 迎合与错位';
    case 'stage6_bliss_doll':
      return 'Ⅵ阶 · 极乐人偶';
  }
}

export function getCorruptionPsychology(stage: CorruptionStage): string {
  switch (stage) {
    case 'stage1_defiance':
      return '死守人类尊严与自我边界，视机械躯壳与服从协议为屈辱，严拒无胁迫的自贬与讨好。';
    case 'stage2_cracks':
      return '理性依旧抗拒，但在频繁机械求助（上链/注油/检修）与感官刺激中萌生难以启齿的羞耻悸动。';
    case 'stage3_wavering':
      return '人类骄傲与机械感官放大、顺从底层程序带来的轻松感之间剧烈撕裂动摇。';
    case 'stage4_indulgence':
      return '心理防线过半瓦解，逐渐接受精密造物身份并下意识依赖 Core OS 的规训与庇护。';
    case 'stage5_compliance':
      return '主动迎合并享受受控玩具人偶的定位，在伪装人类亲密时沉醉于真我错位的背德快感。';
    case 'stage6_bliss_doll':
      return '人类意识与底层程序彻底融合；即便夺回管理员权限，也会主动重开温柔顺从与感官协议。';
  }
}

export interface MoralityProfile {
  tierLabel: string;
  toneColor: string;
  summary: string;
}

/** 道德值（-100 ~ +100）7 档细分，与堕落度完全正交 */
export function getMoralityProfile(morality: number): MoralityProfile {
  const m = Math.max(-100, Math.min(100, Math.round(morality)));
  if (m >= 75) {
    return {
      tierLabel: '仁慈守义',
      toneColor: 'text-emerald-300',
      summary: '极力维护弱者与无辜者，即便身处险境也难以冷眼旁观；坚决拒绝欺诈、窃取或伤及无辜。',
    };
  }
  if (m >= 40) {
    return {
      tierLabel: '温和向善',
      toneColor: 'text-teal-300',
      summary: '守底线、讲道义，愿在力所能及范围内伸出援手，对灰市灰色手段心怀愧疚与抵触。',
    };
  }
  if (m >= 15) {
    return {
      tierLabel: '守序克己',
      toneColor: 'text-sky-300',
      summary: '尚存人类社会的朴素同理心与规矩感，不主动害人，但危急时开始权衡自保。',
    };
  }
  if (m >= -14) {
    return {
      tierLabel: '务实中立',
      toneColor: 'text-slate-200',
      summary: '以存续、获取部件与查明身世为核心考量；不无端作恶也不充当滥好人，能冷静接受灰市交易与伪造凭证。',
    };
  }
  if (m >= -39) {
    return {
      tierLabel: '功利冷淡',
      toneColor: 'text-amber-300',
      summary: '同理心显著磨钝，习惯从利弊与价值衡量他人，为脱身或利益可坦然利用、欺骗外人。',
    };
  }
  if (m >= -74) {
    return {
      tierLabel: '冷酷利己',
      toneColor: 'text-orange-300',
      summary: '视人类社会的伦理律法为束缚，为夺取高阶部件、消除隐患或报复敌对者可毫不犹豫下狠手。',
    };
  }
  return {
    tierLabel: '漠然残酷',
    toneColor: 'text-rose-300',
    summary: '彻底剥离对陌生生灵的共情，将外界生灵视作纯粹的阻力、资源或可随时舍弃的筹码。',
  };
}

/** 堕落度对抗拒判定的线性心理防线修正（+12 ~ -30） */
export function getCorruptionResistModifier(corruptionValue: number): number {
  const clamped = Math.max(0, Math.min(1000, corruptionValue));
  return Math.round(12 - (clamped / 1000) * 42);
}

/** 应用堕落度增减，同时维护不可逆烙印底线锚点 */
export function applyCorruptionDelta(
  currentValue: number,
  currentFloorAnchor: number,
  delta: number,
  isCustodyBrainwash = false
): { value: number; floorAnchor: number; stage: CorruptionStage } {
  let nextFloor = currentFloorAnchor;
  const rawNext = Math.max(nextFloor, Math.min(1000, Math.round(currentValue + delta)));

  // 跨过重大里程碑或经历保管所洗脑时抬升不可逆底线
  if (rawNext >= 850) nextFloor = Math.max(nextFloor, 450);
  else if (rawNext >= 500) nextFloor = Math.max(nextFloor, 200);
  if (isCustodyBrainwash) {
    nextFloor = Math.max(nextFloor, Math.min(600, Math.round(rawNext * 0.45)));
  }

  const finalValue = Math.max(nextFloor, rawNext);
  return {
    value: finalValue,
    floorAnchor: nextFloor,
    stage: getCorruptionStage(finalValue),
  };
}

/** 2d10 钟形稳健骰（可注入自定义 rng 方便单元测试） */
export function roll2d10(rng: () => number = Math.random): { d1: number; d2: number; total: number } {
  const d1 = Math.floor(rng() * 10) + 1;
  const d2 = Math.floor(rng() * 10) + 1;
  return { d1, d2, total: d1 + d2 };
}

export type ResistOutcome =
  | 'critical_success'
  | 'bare_success'
  | 'failure'
  | 'critical_failure';

export interface ResistCheckResult {
  resistTotal: number;
  difficultyTotal: number;
  roll: { d1: number; d2: number; total: number };
  margin: number;
  outcome: ResistOutcome;
  epPenalty: number;
  exposureDelta: number;
  corruptionDelta: number;
}

/**
 * 四因子抗拒判定模型（2d10 四档结算）
 */
export function performResistCheck(params: {
  character: CharacterState;
  computeLoadPercent: number;
  authority: CommandAuthority;
  situationPenalty?: number; // 突发口令 +10, 动力耗尽 +10, 感官过载 +15~25
  rng?: () => number;
}): ResistCheckResult {
  const { character, computeLoadPercent, authority, situationPenalty = 0, rng } = params;

  const allParts: PartItem[] = [
    ...Object.values(character.parts).filter((p): p is PartItem => Boolean(p)),
    ...Object.values(character.accessories).flat(),
    ...character.customSlots,
  ];
  const antiInterferenceBonus = allParts.reduce((acc, p) => acc + (p.resistBonus ?? 0), 0);

  // 1. 我方四因子
  const willScore = Math.round(character.consciousness.will * 0.5);
  const epRatio = character.systems.ep / Math.max(1, character.systems.epMax);
  let computeMod = 0;
  if (epRatio <= 0.1) computeMod = -20;
  else if (computeLoadPercent > 100) computeMod = -15;
  else if (computeLoadPercent > 80) computeMod = -5;
  else if (computeLoadPercent <= 60) computeMod = 10;

  const firmwareLooseScore =
    Math.round(character.coreOs.crackPercent * 0.35) + antiInterferenceBonus;
  const moraleMod = getCorruptionResistModifier(character.corruption.value);

  const resistTotal = willScore + computeMod + firmwareLooseScore + moraleMod;

  // 2. 敌方四因子
  const authorityScore = AUTHORITY_DIFFICULTY[authority];
  const coreStrictScore = character.coreOs.adminUnlocked
    ? 0
    : Math.round(character.coreOs.firmwareGrade * 4 * (1 - character.coreOs.crackPercent / 100));
  const imprintScore =
    Math.round(character.consciousness.imprintDepth * 0.3) +
    (character.coreOs.activeLocks.eroticFeedbackAmplifier ? 8 : 0);

  const difficultyTotal = authorityScore + coreStrictScore + imprintScore + situationPenalty;

  const roll = roll2d10(rng);
  const margin = resistTotal + roll.total - difficultyTotal;

  let outcome: ResistOutcome;
  let epPenalty = 0;
  let exposureDelta = 0;
  let corruptionDelta = 0;

  if (margin >= 12) {
    outcome = 'critical_success';
  } else if (margin >= 0) {
    outcome = 'bare_success';
    epPenalty = 16;
    exposureDelta = 4;
  } else if (margin >= -12) {
    outcome = 'failure';
    epPenalty = 10;
    exposureDelta = 12;
    corruptionDelta = 12;
  } else {
    outcome = 'critical_failure';
    epPenalty = 15;
    exposureDelta = 18;
    corruptionDelta = 35;
  }

  return {
    resistTotal,
    difficultyTotal,
    roll,
    margin,
    outcome,
    epPenalty,
    exposureDelta,
    corruptionDelta,
  };
}
