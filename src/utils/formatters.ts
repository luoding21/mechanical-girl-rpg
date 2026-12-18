import { CorruptionStage, DisguiseLevel } from '../types/character';
import { BodyFrame, GradeIndex, PowerHeartType } from '../types/parts';

/** 将 1~12 档位格式化为轻型直观的 RPG 品质名称 */
export function formatGrade(grade: GradeIndex): string {
  const roman = ['Ⅰ', 'Ⅱ', 'Ⅲ'];
  if (grade <= 3) return `低阶 ${roman[grade - 1]}`;
  if (grade <= 6) return `中阶 ${roman[grade - 4]}`;
  if (grade <= 9) return `高阶 ${roman[grade - 7]}`;
  return `尖端 ${roman[grade - 10]}`;
}

export function formatFrame(frame: BodyFrame): string {
  switch (frame) {
    case 'tiny_loli':
      return '娇小幼态';
    case 'petite_loli':
      return '纤巧萝莉';
    case 'standard_girl':
      return '标准少女';
    case 'tall_maiden':
      return '修长少女';
    case 'mature_tall':
      return '高挑御姐';
  }
}

export type BionicDimension = 'overall' | 'visual' | 'quiet' | 'physio' | 'touch';

/** 为总体与四分项拟真度提供四档直观言语评级短评 */
export function getBionicNarrative(dim: BionicDimension, score: number): string {
  const tier = score >= 80 ? 3 : score >= 55 ? 2 : score >= 30 ? 1 : 0;
  const table: Record<BionicDimension, [string, string, string, string]> = {
    overall: ['明显机械人偶', '远观可混、近距露馅', '日常社交足以乱真', '血肉难辨的完美仿生'],
    visual: ['裸露齿轮与蜡质硅胶', '微现接缝与过度对称', '气色自然、接缝隐匿', '吹弹可破、脉络微红'],
    quiet: ['齿轮嗡鸣清晰可闻', '寂静处偶闻伺服微响', '呼吸般轻柔几乎无声', '贴耳亦难辨机械律动'],
    physio: ['冰凉无呼吸与脉搏', '偶发机械规律假呼吸', '恒温自然呼吸微表情', '体温心跳微汗一应俱全'],
    touch: ['冷硬硅胶、深压触骨', '微有弹性但偏凉乏脂', '温润柔韧、曲线自然', '温热滑腻、仿若血肉'],
  };
  return table[dim][tier];
}

export function formatHeartType(type: PowerHeartType): string {
  switch (type) {
    case 'clockwork':
      return '发条核心';
    case 'battery':
      return '蓄电池';
    case 'steam_combustion':
      return '蒸汽核心炉';
    case 'magic_core_furnace':
      return '魔导核心炉';
    case 'apex_silent_furnace':
      return '静默核心炉';
  }
}

export function formatDisguise(level: DisguiseLevel): string {
  switch (level) {
    case 'exposed_mechanical':
      return '机械外露';
    case 'clothed_concealed':
      return '衣物遮掩';
    case 'daily_bionic':
      return '日常拟真';
    case 'deep_bionic':
      return '深度拟真';
  }
}

export function formatCorruptionShort(stage: CorruptionStage): string {
  switch (stage) {
    case 'stage1_defiance':
      return '抗拒';
    case 'stage2_cracks':
      return '裂痕';
    case 'stage3_wavering':
      return '动摇';
    case 'stage4_indulgence':
      return '沉溺';
    case 'stage5_compliance':
      return '迎合';
    case 'stage6_bliss_doll':
      return '融洽';
  }
}
