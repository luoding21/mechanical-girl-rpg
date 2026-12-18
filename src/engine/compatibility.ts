import { CharacterState } from '../types/character';
import { AnchorSystem, GradeIndex, PartItem } from '../types/parts';

export interface AnchorGrades {
  elec: GradeIndex;
  power: GradeIndex;
  magic: GradeIndex;
  skeletons: Record<string, GradeIndex>;
}

export interface PartCompatibilityResult {
  partId: string;
  partName: string;
  deltaG: number;
  efficiency: number; // 0.50 ~ 1.00
  costMultiplier: number; // 1.00 ~ 2.38+
  wearMultiplier: number; // 1.00 ~ 3.25+
  negativeEffects: string[];
  overloadFuseChance: number; // 0 ~ 0.25
}

/** 计算当前机体的四大承载锚点档位 */
export function getAnchorGrades(character: CharacterState): AnchorGrades {
  const coreG = character.parts.processing_core?.gradeIndex ?? 1;
  const busG = character.parts.elec_bus?.gradeIndex ?? 1;
  const heartG = character.parts.power_heart?.gradeIndex ?? 1;
  const transG = character.parts.power_transmission?.gradeIndex ?? 1;
  const magicCircuitG = character.parts.magic_circuit?.gradeIndex ?? 1;
  const magicCoreG = character.parts.magic_core?.gradeIndex ?? 1;

  const skeletons: Record<string, GradeIndex> = {
    skel_torso: character.parts.skel_torso?.gradeIndex ?? 1,
    chassis_waist: character.parts.chassis_waist?.gradeIndex ?? 1,
    skel_pelvis: character.parts.skel_pelvis?.gradeIndex ?? 1,
  };

  return {
    elec: Math.min(coreG, busG) as GradeIndex,
    power: Math.min(heartG, transG) as GradeIndex,
    magic: Math.min(magicCircuitG, magicCoreG) as GradeIndex,
    skeletons,
  };
}

/** 查出某个部件对应的承载锚点档位 */
export function resolveAnchorForPart(part: PartItem, anchors: AnchorGrades): GradeIndex {
  const sys: AnchorSystem = part.anchorSystem;
  if (sys === 'elec') return anchors.elec;
  if (sys === 'power') return anchors.power;
  if (sys === 'magic') return anchors.magic;
  if (part.linkedSkeletonSlot && anchors.skeletons[part.linkedSkeletonSlot]) {
    return anchors.skeletons[part.linkedSkeletonSlot];
  }
  return anchors.skeletons.skel_torso ?? 1;
}

/**
 * 柔性跨级适配度连续惩罚公式（严格遵循阶段一定稿）
 * Eff = max(0.50, 1 - 0.08*ΔG - 0.005*ΔG^2)
 * CostMult = 1 + 0.15*ΔG + 0.025*ΔG^2
 * WearMult = 1 + 0.20*ΔG + 0.05*ΔG^2
 */
export function evaluatePartCompatibility(
  part: PartItem,
  anchors: AnchorGrades
): PartCompatibilityResult {
  // 锚点本体不与自己产生跨级惩罚
  if (
    part.slot === 'processing_core' ||
    part.slot === 'power_heart' ||
    part.category === 'chassis'
  ) {
    return {
      partId: part.id,
      partName: part.name,
      deltaG: 0,
      efficiency: 1,
      costMultiplier: 1,
      wearMultiplier: 1,
      negativeEffects: [],
      overloadFuseChance: 0,
    };
  }

  const anchorG = resolveAnchorForPart(part, anchors);
  const deltaG = Math.max(0, part.gradeIndex - anchorG);

  if (deltaG === 0) {
    return {
      partId: part.id,
      partName: part.name,
      deltaG: 0,
      efficiency: 1,
      costMultiplier: 1,
      wearMultiplier: 1,
      negativeEffects: [],
      overloadFuseChance: 0,
    };
  }

  const efficiency = Math.max(0.5, Number((1 - 0.08 * deltaG - 0.005 * deltaG * deltaG).toFixed(2)));
  const costMultiplier = Number((1 + 0.15 * deltaG + 0.025 * deltaG * deltaG).toFixed(2));
  const wearMultiplier = Number((1 + 0.2 * deltaG + 0.05 * deltaG * deltaG).toFixed(2));

  const negativeEffects: string[] = [];
  if (deltaG === 1) {
    negativeEffects.push(`${part.name}：轻微跨档吃力`);
  } else if (deltaG === 2) {
    negativeEffects.push(`${part.name}：高负载偶发异响/微热`);
  } else if (deltaG >= 3) {
    const sysTag =
      part.anchorSystem === 'elec'
        ? '思考偶发卡顿'
        : part.anchorSystem === 'power'
          ? '高频齿轮异响/易喷汽'
          : part.anchorSystem === 'magic'
            ? '魔纹外泄'
            : '关节承重异响';
    negativeEffects.push(`${part.name}：${deltaG >= 4 ? '常驻' : ''}${sysTag}`);
  }

  if (deltaG >= 5) {
    negativeEffects.push(`${part.name}：极限越级，高负载存在过载熔断/感官紊乱风险`);
  }

  return {
    partId: part.id,
    partName: part.name,
    deltaG,
    efficiency,
    costMultiplier,
    wearMultiplier,
    negativeEffects,
    overloadFuseChance: deltaG >= 5 ? 0.25 : 0,
  };
}
