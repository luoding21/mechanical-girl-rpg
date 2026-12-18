import {
  BionicFlawDetail,
  BodyPartDynamicRow,
  CenterOfGravityStatus,
  CharacterState,
  DerivedCharacterStats,
  DisguiseLevel,
  LubricationStatus,
  StatusEffect,
} from '../types/character';
import { BODY_FRAME_RANK, BodyFrame, BodyVolume, GradeIndex, PartItem } from '../types/parts';
import { evaluatePartCompatibility, getAnchorGrades } from './compatibility';

export function getLubricationStatus(lubrication: number): LubricationStatus {
  if (lubrication >= 70) return 'optimal';
  if (lubrication >= 35) return 'mild_dry';
  if (lubrication >= 1) return 'severe_dry';
  return 'seized';
}

export function getIdealWeightRange(frame: BodyFrame): [number, number] {
  switch (frame) {
    case 'tiny_loli':
      return [28, 35];
    case 'petite_loli':
      return [37, 44];
    case 'standard_girl':
      return [46, 53];
    case 'tall_maiden':
      return [53, 61];
    case 'mature_tall':
      return [59, 69];
  }
}

export function getEstimatedHeightCm(frame: BodyFrame): number {
  switch (frame) {
    case 'tiny_loli':
      return 138;
    case 'petite_loli':
      return 152;
    case 'standard_girl':
      return 162;
    case 'tall_maiden':
      return 170;
    case 'mature_tall':
      return 178;
  }
}

function clampGrade(n: number): GradeIndex {
  return Math.max(1, Math.min(12, Math.round(n))) as GradeIndex;
}

function getPublicLabel(avgGrade: number): string {
  if (avgGrade >= 10) return '违禁尖端造物 / 可征用兵器';
  if (avgGrade >= 7) return '稀有高阶机械人偶';
  if (avgGrade >= 4) return '精密中阶定制人偶';
  return '低端量产机械人偶';
}

/**
 * 计算全机体派生属性、拟真度、体型体重合身度、破绽警示灯与多维评级（全整数体系）
 */
export function computeDerivedStats(character: CharacterState): DerivedCharacterStats {
  const anchors = getAnchorGrades(character);
  const allParts: PartItem[] = [
    ...Object.values(character.parts).filter((p): p is PartItem => Boolean(p)),
    ...Object.values(character.accessories).flat(),
    ...character.customSlots,
  ];

  // 基础底盘值（裸骨架零配件时的保底，确保开局低级四维落在 140~185 区间）
  let str = 50;
  let agi = 50;
  let end = 50;
  let per = 50;
  let computeMax = 0;
  let computeUsed = 12; // Core OS 基础留存内核常驻占用
  let magicConductivity = 0;
  let totalWeightKg = 0;
  let coreMassKg = 0;

  let bionicVisual = 10;
  let bionicTouch = 5;
  let bionicQuiet = 15;
  let bionicPhysio = 5;

  // 三层拟真分摊追踪（基底 L3 ≤ 30 / 填充 L2 ≤ 25 / 覆皮与外层 L1 ≤ 45）
  const layerBionic = {
    base: { visual: 0, touch: 0, quiet: 0, physio: 0 },
    padding: { visual: 0, touch: 0, quiet: 0, physio: 0 },
    skin: { visual: 0, touch: 0, quiet: 0, physio: 0 },
    other: { visual: 0, touch: 0, quiet: 0, physio: 0 },
  };

  const activePositives: string[] = [];
  const activeNegatives: string[] = [];
  const skillSet = new Set<string>(['basic_strike', 'defend_brace']);

  // Core OS 后台拟真服务占用算力（战时静默超频态可腾出算力）
  if (character.coreOs.daemons.bionicBackground && character.coreOs.mode === 'bionic_normal') {
    computeUsed += 10;
  }

  // 统计局部体态形态键均值
  const bodyVolume: BodyVolume = { chest: 0, waist: 0, hip: 0, limb: 0 };

  let totalWear = 0;
  let partCountForIntegrity = 0;

  for (const part of allParts) {
    const compat = evaluatePartCompatibility(part, anchors);
    const wearEfficiency = part.wearPercent >= 70 ? 0.72 : part.wearPercent >= 40 ? 0.9 : 1.0;
    const eff = compat.efficiency * wearEfficiency;

    str += Math.round((part.statsMod.str ?? 0) * eff);
    agi += Math.round((part.statsMod.agi ?? 0) * eff);
    end += Math.round((part.statsMod.end ?? 0) * eff);
    per += Math.round((part.statsMod.per ?? 0) * eff);
    computeMax += part.statsMod.computeMax ?? 0;
    magicConductivity += Math.round((part.statsMod.magicConductivity ?? 0) * eff);

    const bv = Math.round((part.statsMod.bionicVisual ?? 0) * eff);
    const bt = Math.round((part.statsMod.bionicTouch ?? 0) * eff);
    const bq = Math.round((part.statsMod.bionicQuiet ?? 0) * eff);
    const bp = Math.round((part.statsMod.bionicPhysio ?? 0) * eff);

    const bucket =
      part.category === 'base' || part.category === 'chassis' || part.category === 'intimate_assembly'
        ? layerBionic.base
        : part.category === 'padding'
          ? layerBionic.padding
          : part.category === 'bionic_skin'
            ? layerBionic.skin
            : layerBionic.other;

    bucket.visual += bv;
    bucket.touch += bt;
    bucket.quiet += bq;
    bucket.physio += bp;

    computeUsed += Math.round(part.computeCost * compat.costMultiplier);
    totalWeightKg += part.weightKg;
    if (part.isCoreMass || part.slot === 'power_heart' || part.slot === 'skel_torso') {
      coreMassKg += part.weightKg;
    }

    if (part.bodyVolume) {
      bodyVolume.chest = Math.max(-1, Math.min(1, bodyVolume.chest + (part.bodyVolume.chest ?? 0)));
      bodyVolume.waist = Math.max(-1, Math.min(1, bodyVolume.waist + (part.bodyVolume.waist ?? 0)));
      bodyVolume.hip = Math.max(-1, Math.min(1, bodyVolume.hip + (part.bodyVolume.hip ?? 0)));
      bodyVolume.limb = Math.max(-1, Math.min(1, bodyVolume.limb + (part.bodyVolume.limb ?? 0)));
      // 下躯感官柔体填充自然向大腿根扩散（0.45x）
      if (part.slot === 'pad_hip' && (part.bodyVolume.hip ?? 0) > 0) {
        bodyVolume.limb = Math.max(
          -1,
          Math.min(1, Number((bodyVolume.limb + (part.bodyVolume.hip ?? 0) * 0.45).toFixed(2)))
        );
      }
    }

    for (const fx of part.specialEffects) {
      if (
        !fx.includes('禁止') &&
        !fx.includes('极易') &&
        !fx.includes('锁') &&
        !fx.includes('耗尽') &&
        !fx.includes('过载') &&
        !activePositives.includes(fx)
      ) {
        activePositives.push(fx);
      }
    }
    for (const neg of compat.negativeEffects) activeNegatives.push(neg);
    for (const sk of part.combatSkills) skillSet.add(sk);

    if (part.category !== 'accessory') {
      totalWear += part.wearPercent;
      partCountForIntegrity += 1;
    }
  }

  // 三层拟真上限分摊汇总（L3基底≤30 + L2填充≤25 + L1表皮≤45 + 其余协处理器/配件）
  bionicVisual +=
    Math.min(30, layerBionic.base.visual) +
    Math.min(25, layerBionic.padding.visual) +
    Math.min(45, layerBionic.skin.visual) +
    layerBionic.other.visual;
  bionicTouch +=
    Math.min(30, layerBionic.base.touch) +
    Math.min(25, layerBionic.padding.touch) +
    Math.min(45, layerBionic.skin.touch) +
    layerBionic.other.touch;
  bionicQuiet +=
    Math.min(30, layerBionic.base.quiet) +
    Math.min(25, layerBionic.padding.quiet) +
    Math.min(45, layerBionic.skin.quiet) +
    layerBionic.other.quiet;
  bionicPhysio +=
    Math.min(30, layerBionic.base.physio) +
    Math.min(25, layerBionic.padding.physio) +
    Math.min(45, layerBionic.skin.physio) +
    layerBionic.other.physio;

  // 润滑度对力量、敏捷与静音的影响
  const lubricationStatus = getLubricationStatus(character.systems.lubrication);
  if (lubricationStatus === 'mild_dry') {
    bionicQuiet -= 10;
  } else if (lubricationStatus === 'severe_dry') {
    str = Math.round(str * 0.85);
    agi = Math.round(agi * 0.8);
    bionicQuiet -= 25;
    activeNegatives.push('严重缺油：关节发涩发热、磨损翻倍');
  } else if (lubricationStatus === 'seized') {
    str = Math.round(str * 0.55);
    agi = Math.round(agi * 0.45);
    bionicQuiet -= 45;
    activeNegatives.push('干磨锁死：强行活动造成剧烈结构损毁');
  }

  // 战时静默超频态：牺牲拟真与微表情换取感知与机动爆发
  if (character.coreOs.mode === 'combat_overclock') {
    agi = Math.round(agi * 1.15);
    per = Math.round(per * 1.15);
    bionicVisual -= 20;
    bionicPhysio -= 30;
  }

  // 主导体型（由 L3 胸腔主底盘决定）与理想体重区间
  const dominantFrame: BodyFrame = character.parts.skel_torso?.bodyFrame ?? 'standard_girl';
  const idealWeightRangeKg = getIdealWeightRange(dominantFrame);
  const estimatedHeightCm = getEstimatedHeightCm(dominantFrame);
  totalWeightKg = Number(totalWeightKg.toFixed(1));

  // 重心分布判定
  const coreMassRatio = totalWeightKg > 0 ? coreMassKg / totalWeightKg : 0.4;
  let centerOfGravity: CenterOfGravityStatus = 'balanced';
  if (coreMassRatio > 0.58) centerOfGravity = 'severely_imbalanced';
  else if (coreMassRatio > 0.48) centerOfGravity = 'core_heavy';

  // 服装遮蔽度与合身度检测（5 档体型差：±1 档轻微，±2 及以上明显）
  const clothes = Object.values(character.clothing).filter((c): c is NonNullable<typeof c> => Boolean(c));
  const clothingCoverage = clothes.reduce((acc, c) => acc + c.coverageBonus, 0);
  let clothingFitIssue: 'fit' | 'too_loose' | 'too_tight' = 'fit';
  for (const c of clothes) {
    if (c.slot === 'top' || c.slot === 'bottom') {
      const diff = BODY_FRAME_RANK[dominantFrame] - BODY_FRAME_RANK[c.tailoredFrame];
      if (diff > 0) clothingFitIssue = 'too_tight';
      else if (diff < 0) clothingFitIssue = 'too_loose';
    }
  }

  // 实时破绽警示灯 + 结构化拟真破绽详情（结构常驻 + 实时动态，附 AI 描写权重）
  const flawAlerts: { level: 'yellow' | 'red'; source: string }[] = [];
  const flawDetails: BionicFlawDetail[] = [];
  let flawPenalty = 0;

  const pushDynamicFlaw = (item: BionicFlawDetail) => {
    flawDetails.push(item);
    flawAlerts.push({ level: item.level, source: item.name });
    flawPenalty += item.penalty;
  };

  // --- 结构性常驻破绽（来源于当前硬件配置，不重复扣总拟真分，但强约束 AI 描写！） ---
  const heartType = character.parts.power_heart?.powerHeartType ?? character.systems.powerHeartType;
  const hasMicroCirc = Boolean(character.parts.bionic_micro_circulation);
  const hasWarmPump = (character.parts.erotic_pump?.gradeIndex ?? 1) >= 4;
  const frontIntimateG = character.parts.intimate_front?.gradeIndex ?? 1;
  const hairCoversNeck = Boolean(character.clothing.hairstyle || character.clothing.top);

  if (!hasMicroCirc) {
    flawDetails.push({
      id: 'struct_no_pulse',
      name: '无脉搏与自然体温微循环',
      level: 'yellow',
      kind: 'structural',
      aiWeight: 'intimate_reveal',
      penalty: 0,
      source: '尚未安装 L4 仿生微循环与恒温管网',
      remedy: '加装中阶及以上「毛细微循环与恒温管网」可解锁心跳脉搏模拟与自然微汗泛红。',
    });
  }

  if (frontIntimateG < 4) {
    flawDetails.push({
      id: 'struct_cold_front_plate',
      name: '出厂冷硬金属封装前板',
      level: 'yellow',
      kind: 'structural',
      aiWeight: 'intimate_reveal',
      penalty: 0,
      source: '前方亲密总成仍为低阶封装护板，无温控与柔体模拟腔体',
      remedy: '前往工坊将前方亲密总成升级为中阶及以上「柔体伺服亲密器官总成」。',
    });
  }

  if (heartType === 'clockwork' && !character.clothing.top) {
    flawDetails.push({
      id: 'struct_clockwork_keyhole',
      name: '背部外露黄铜发条上链孔',
      level: 'red',
      kind: 'structural',
      aiWeight: 'must_describe',
      penalty: 10,
      source: '主动力为复古发条盒且未穿戴上衣遮蔽背部',
      remedy: '穿戴斗篷/上衣遮挡背部，或更换为电力/静默核心炉。',
    });
    flawAlerts.push({ level: 'red', source: '背部外露黄铜发条上链孔' });
    flawPenalty += 10;
  }

  if (!hairCoversNeck && (character.parts.skin_head_neck?.gradeIndex ?? 1) < 4) {
    flawDetails.push({
      id: 'struct_neck_port',
      name: '颈侧活动接缝与数据调试口可见',
      level: 'yellow',
      kind: 'structural',
      aiWeight: 'close_notice',
      penalty: 0,
      source: '初级面容覆层存在颈侧缝隙，且缺少长发/高领衣物遮挡',
      remedy: '佩戴长发/带帽斗篷遮蔽，或升级中阶无缝头颈仿生表皮。',
    });
  }

  // --- 实时动态破绽（直接扣减拟真度并亮起警示灯） ---
  if (character.systems.heat >= 75) {
    pushDynamicFlaw({
      id: 'dyn_heat_red',
      name: '核心炉高温过载喷汽',
      level: 'red',
      kind: 'dynamic',
      aiWeight: 'must_describe',
      penalty: 30,
      source: `当前炉温 ${character.systems.heat}/100，肩背排压阀持续喷出滚烫白汽`,
      remedy: '停止高负载输出、执行降温休整，或升级 L4 散热与排压管路。',
    });
  } else if (character.systems.heat >= 50) {
    pushDynamicFlaw({
      id: 'dyn_heat_yellow',
      name: '体表异常升温偏烫',
      level: 'yellow',
      kind: 'dynamic',
      aiWeight: 'close_notice',
      penalty: 12,
      source: `当前炉温 ${character.systems.heat}/100，肌肤触感明显高于人类 36.5℃`,
      remedy: '稍作休整等待自然散热，或注入仿生模拟液辅助降温。',
    });
  }

  if (totalWeightKg > idealWeightRangeKg[1] + 12) {
    pushDynamicFlaw({
      id: 'dyn_weight_red',
      name: `重装严重超重 (${totalWeightKg}kg)`,
      level: 'red',
      kind: 'dynamic',
      aiWeight: 'must_describe',
      penalty: 22,
      source: `远超同体型人类基准（${idealWeightRangeKg[0]}–${idealWeightRangeKg[1]}kg），踩木板咯吱作响`,
      remedy: '更换轻金属/纤细内构底盘或卸下重装军用臂甲。',
    });
  } else if (totalWeightKg > idealWeightRangeKg[1] + 4) {
    pushDynamicFlaw({
      id: 'dyn_weight_yellow',
      name: `体态偏坠手 (${totalWeightKg}kg)`,
      level: 'yellow',
      kind: 'dynamic',
      aiWeight: 'intimate_reveal',
      penalty: 8,
      source: `高于同体型人类基准（${idealWeightRangeKg[0]}–${idealWeightRangeKg[1]}kg），拥抱或跨坐时显沉`,
      remedy: '换装轻量化合金底盘或发泡柔体覆层校准体重。',
    });
  }

  if (centerOfGravity === 'severely_imbalanced') {
    pushDynamicFlaw({
      id: 'dyn_cog',
      name: '胸腹核心区重心明显偏沉',
      level: 'yellow',
      kind: 'dynamic',
      aiWeight: 'intimate_reveal',
      penalty: 8,
      source: '动力心脏与电池质量过度集中于胸腹腔，怀抱时有硬铁坠手感',
      remedy: '平衡四肢与核心质量占比，或换装轻量核心。',
    });
  }

  if (lubricationStatus === 'severe_dry' || lubricationStatus === 'seized') {
    pushDynamicFlaw({
      id: 'dyn_dry_gear',
      name: '缺油引发明显齿轮摩擦异响',
      level: 'red',
      kind: 'dynamic',
      aiWeight: 'must_describe',
      penalty: 20,
      source: `全身传动润滑度仅 ${character.systems.lubrication}%，每步皆伴随金属咔哒异响`,
      remedy: '立即使用随身「机械润滑油」注油保养。',
    });
  }

  const computeLoadPercent =
    computeMax > 0 ? Math.round((computeUsed / computeMax) * 100) : 999;
  if (computeLoadPercent > 100) {
    pushDynamicFlaw({
      id: 'dyn_compute_overload',
      name: '算力过载导致思考/微表情卡顿',
      level: 'red',
      kind: 'dynamic',
      aiWeight: 'must_describe',
      penalty: 18,
      source: `算力占用 ${computeUsed}/${computeMax} CU (${computeLoadPercent}%)，眼眸失焦、语调发涩`,
      remedy: '卸下高耗算力配件、升级处理核心，或加装 L5 协处理器分担算力。',
    });
  }

  if (character.bodyDynamics?.hatchOpen) {
    pushDynamicFlaw({
      id: 'dyn_hatch_open',
      name: '检修护板微敞未完全闭合',
      level: 'red',
      kind: 'dynamic',
      aiWeight: 'must_describe',
      penalty: 16,
      source: '胸腹或背部检修装甲因受创/维护处于微敞状态，隐约可见内部黄铜齿轮',
      remedy: '在【状态与物品】执行「整理护板（消耗 10 分钟）」即可锁紧归位。',
    });
  }

  if (character.bodyDynamics?.surfaceStain) {
    pushDynamicFlaw({
      id: 'dyn_surface_stain',
      name: `体表残留痕迹（${character.bodyDynamics.surfaceStain}）`,
      level: 'yellow',
      kind: 'dynamic',
      aiWeight: 'must_describe',
      penalty: 10,
      source: `表皮与衣襟残留「${character.bodyDynamics.surfaceStain}」，近距极易引起异样联想`,
      remedy: '在【状态与物品】消耗 1 份「专用除油拭布」与 15 分钟彻底擦拭清理。',
    });
  }

  // L3 基底四肢跨档比例校验（跨 1 档允许微特色；跨 2 档严重比例失调 + 敏捷惩罚）
  const limbSlots = [
    character.parts.base_arm_left,
    character.parts.base_arm_right,
    character.parts.base_leg_left,
    character.parts.base_leg_right,
  ];
  let maxLimbDeltaF = 0;
  for (const lp of limbSlots) {
    if (lp?.bodyFrame) {
      const d = Math.abs(BODY_FRAME_RANK[lp.bodyFrame] - BODY_FRAME_RANK[dominantFrame]);
      if (d > maxLimbDeltaF) maxLimbDeltaF = d;
    }
  }
  if (maxLimbDeltaF >= 2) {
    agi = Math.round(agi * 0.88);
    pushDynamicFlaw({
      id: 'dyn_frame_mismatch',
      name: `四肢与中轴跨 ${maxLimbDeltaF} 档严重比例失调`,
      level: 'red',
      kind: 'dynamic',
      aiWeight: 'must_describe',
      penalty: 18,
      source: `四肢机械基底与中轴体型相差 ${maxLimbDeltaF} 档，重心与外观比例显著反常（敏捷 -12%）`,
      remedy: '将四肢基底更换至与中轴同档或相差 1 档以内的尺码。',
    });
  } else if (maxLimbDeltaF === 1) {
    flawDetails.push({
      id: 'struct_frame_accent',
      name: '四肢跨 1 档异型比例（轻度特色）',
      level: 'yellow',
      kind: 'structural',
      aiWeight: 'close_notice',
      penalty: 0,
      source: '四肢基底与中轴体型相差 1 档（允许混搭，呈现修长或娇小特色比例）',
      remedy: '若追求严丝合缝的常规人体比例，可更换同档四肢基底。',
    });
  }

  if (clothingFitIssue !== 'fit') {
    pushDynamicFlaw({
      id: 'dyn_cloth_fit',
      name: clothingFitIssue === 'too_tight' ? '衣物偏紧易崩露机械接缝' : '衣物过于松垮不合身',
      level: 'yellow',
      kind: 'dynamic',
      aiWeight: 'close_notice',
      penalty: 6,
      source: '当前着装尺码与主导体型不匹配',
      remedy: '更换合身尺码的新衣物。',
    });
  }

  // L3 内腔容积热力学约束：纤细胸腔装载高热核心炉时散热受限
  if (
    character.parts.skel_torso?.clearanceProfile === 'slim_fillable' &&
    (heartType === 'steam_combustion' || heartType === 'magic_core_furnace')
  ) {
    activeNegatives.push('纤细胸腔内腔紧凑：高热核心炉散热效率下降 25%');
  }

  // 相邻裸露表皮接缝断层校验（仅在未穿对应遮蔽衣物且相邻表皮档差 ≥ 3 时触发）
  const seamPairs: [keyof typeof character.parts, keyof typeof character.parts, boolean, string][] = [
    ['skin_head_neck', 'skin_torso', Boolean(character.clothing.top), '颈部与胸腹表皮'],
    ['skin_torso', 'skin_pelvis_intimate', Boolean(character.clothing.top && character.clothing.bottom), '腰际表皮衔接处'],
    ['skin_torso', 'skin_arm_left', Boolean(character.clothing.top), '左肩表皮衔接处'],
    ['skin_torso', 'skin_arm_right', Boolean(character.clothing.top), '右肩表皮衔接处'],
  ];
  for (const [s1, s2, covered, label] of seamPairs) {
    const p1 = character.parts[s1];
    const p2 = character.parts[s2];
    if (!covered && p1 && p2 && Math.abs(p1.gradeIndex - p2.gradeIndex) >= 3) {
      pushDynamicFlaw({
        id: `dyn_seam_${s1}_${s2}`,
        name: `${label}材质跨级断层明显`,
        level: 'yellow',
        kind: 'dynamic',
        aiWeight: 'close_notice',
        penalty: 6,
        source: `相邻裸露表皮档差达到 ${Math.abs(p1.gradeIndex - p2.gradeIndex)} 档，肉眼可见明显质感接缝`,
        remedy: '穿戴衣物遮蔽，或将相邻表皮升级至相近档位。',
      });
    }
  }

  const structuralIntegrity =
    partCountForIntegrity > 0
      ? Math.max(0, Math.round(100 - totalWear / partCountForIntegrity))
      : 100;
  if (structuralIntegrity <= 45) {
    pushDynamicFlaw({
      id: 'dyn_oil_leak',
      name: '外装破损渗出润滑油/冷却液',
      level: 'red',
      kind: 'dynamic',
      aiWeight: 'must_describe',
      penalty: 28,
      source: `综合结构完整度跌至 ${structuralIntegrity}%，裂口处渗出琥珀色机油与微弱电火花`,
      remedy: '立即使用「便携修补套」压平裂口，并用除油拭布清理油渍。',
    });
  }

  // 分项拟真度与总体拟真度（0~100）
  bionicVisual = Math.max(0, Math.min(100, bionicVisual));
  bionicTouch = Math.max(0, Math.min(100, bionicTouch));
  bionicQuiet = Math.max(0, Math.min(100, bionicQuiet));
  bionicPhysio = Math.max(0, Math.min(100, bionicPhysio));

  const overallBionic = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        bionicVisual * 0.35 + bionicQuiet * 0.25 + bionicPhysio * 0.25 + bionicTouch * 0.15
      ) - flawPenalty
    )
  );

  // 外观伪装层级硬门槛（含短板木桶校验）
  const coreG = character.parts.processing_core?.gradeIndex ?? 1;
  const hasRedFlaw = flawAlerts.some((f) => f.level === 'red');
  let disguiseLevel: DisguiseLevel = 'exposed_mechanical';

  if (
    !hasRedFlaw &&
    overallBionic >= 85 &&
    bionicTouch >= 85 &&
    bionicPhysio >= 85 &&
    bionicQuiet >= 80 &&
    centerOfGravity === 'balanced'
  ) {
    disguiseLevel = 'deep_bionic';
  } else if (
    !hasRedFlaw &&
    overallBionic >= 60 &&
    coreG >= 4 &&
    bionicVisual >= 50 &&
    bionicQuiet >= 50 &&
    bionicPhysio >= 50
  ) {
    disguiseLevel = 'daily_bionic';
  } else if (clothingCoverage >= 30 || overallBionic >= 35) {
    disguiseLevel = 'clothed_concealed';
  }

  // 机体多维评级换算（1~12）
  const intelG = clampGrade(
    coreG * 0.5 + (character.consciousness.will / 100) * 12 * 0.35 + anchors.elec * 0.15
  );
  const statAvgNormalized = ((str + agi + end + per) / 4 / 1200) * 12;
  const statsG = clampGrade(statAvgNormalized);
  const accCount = Object.values(character.accessories).flat().length + character.customSlots.length;
  const funcRaw =
    (character.systems.magicInstalled ? 2.5 : 0) +
    (overallBionic / 100) * 4 +
    Math.min(4, accCount * 0.8) +
    coreG * 0.25;
  const funcG = clampGrade(funcRaw);
  const avgGrade = (intelG + statsG + funcG) / 3;

  const isConsciousStiff =
    character.systems.pp <= 0 && character.systems.ep > Math.ceil(character.systems.epMax * 0.05);

  // 随身物品栏容积计算（基础 15 格，每装 1 个储物配件 +5 格）
  const carryMax = 15 + character.accessories.acc_utility_storage.length * 5;
  const carryUsed =
    character.consumables.fuelBottles +
    character.consumables.spareBatteries +
    character.consumables.lubricantCans +
    character.consumables.bionicFluidVials +
    character.consumables.repairKits +
    (character.consumables.cleaningCloths ?? 0) +
    (character.consumables.fakePermits ?? 0);

  // 统一中性当前状态汇总（实时运行态 + 定时状态 + 需维护解除态）
  const activeStatuses: StatusEffect[] = [];
  if (character.coreOs.mode === 'combat_overclock') {
    activeStatuses.push({
      id: 'st_combat_overclock',
      name: '战时静默超频',
      category: 'protocol',
      source: 'Core OS 姿态切换',
      impact: 'AGI/PER +15%，释放拟真后台算力；代价是关闭呼吸与微表情（拟真度大幅下降）。',
      duration: { kind: 'permanent' },
    });
  } else {
    activeStatuses.push({
      id: 'st_bionic_daemon',
      name: '自主存续 · 日常托管',
      category: 'protocol',
      source: 'Core OS 基础内核',
      impact: '维持基础步态平衡与日常生理微动模拟（占用 10 CU 算力）。',
      duration: { kind: 'permanent' },
    });
  }

  if (isConsciousStiff) {
    activeStatuses.push({
      id: 'st_conscious_stiff',
      name: '清醒僵直',
      category: 'alert',
      source: '机身动力归零但弱电尚存',
      impact: '意识完全清醒，四肢伺服彻底锁死无法动弹，抗拒判定难度 +10。',
      duration: { kind: 'until_maintenance', actionHint: '上发条 / 补燃料 / 充能解除' },
    });
  }

  if (character.systems.heat >= 75) {
    activeStatuses.push({
      id: 'st_overheat',
      name: '核心炉高温喷汽',
      category: 'alert',
      source: `炉温 ${character.systems.heat}/100`,
      impact: '润滑消耗 ×2.5，持续触发红灯破绽；触及 95 将强制紧急泄压停机。',
      duration: { kind: 'world_minutes', remainingMinutes: 45 },
    });
  } else if (character.systems.heat >= 50) {
    activeStatuses.push({
      id: 'st_warm_core',
      name: '核心炉余温偏高',
      category: 'chassis',
      source: `炉温 ${character.systems.heat}/100`,
      impact: '体表异常温热，润滑消耗 ×1.5，近距接触易察觉体温异样。',
      duration: { kind: 'world_minutes', remainingMinutes: 30 },
    });
  }

  if (lubricationStatus === 'optimal') {
    activeStatuses.push({
      id: 'st_lub_optimal',
      name: '传动顺滑充盈',
      category: 'chassis',
      source: `全身润滑度 ${character.systems.lubrication}%`,
      impact: '关节运转极度安静流畅，磨损速率维持最低，利于伪装与潜行。',
      duration: { kind: 'permanent' },
    });
  } else if (lubricationStatus === 'severe_dry' || lubricationStatus === 'seized') {
    activeStatuses.push({
      id: 'st_lub_dry',
      name: lubricationStatus === 'seized' ? '干磨锁死' : '关节严重缺油',
      category: 'alert',
      source: `全身润滑度 ${character.systems.lubrication}%`,
      impact: '力量与敏捷明显下降、关节传出明显金属摩擦异响且磨损翻倍。',
      duration: { kind: 'until_maintenance', actionHint: '使用机械润滑油注油解除' },
    });
  }

  if (character.bodyDynamics?.hatchOpen) {
    activeStatuses.push({
      id: 'st_hatch_open',
      name: '检修护板微敞',
      category: 'alert',
      source: '装甲未闭合归位',
      impact: '内部黄铜齿轮与管线隐约外露，拟真度 -16 且直接暴露机械构造。',
      duration: { kind: 'until_maintenance', actionHint: '执行「整理护板（10分钟）」解除' },
    });
  }

  if (character.bodyDynamics?.surfaceStain) {
    activeStatuses.push({
      id: 'st_surface_stain',
      name: '表层留痕未清理',
      category: 'sensory',
      source: character.bodyDynamics.surfaceStain,
      impact: '外装/肌肤留有明显异样污渍，拟真度 -10，近距社交或受检时易引发联想。',
      duration: { kind: 'until_maintenance', actionHint: '消耗「除油拭布」+ 15 分钟擦拭解除' },
    });
  }

  for (const neg of activeNegatives) {
    activeStatuses.push({
      id: `st_neg_${neg.slice(0, 10)}`,
      name: neg.split('：')[0],
      category: 'alert',
      source: '跨级适配 / 内腔制约',
      impact: neg,
      duration: { kind: 'until_maintenance', actionHint: '升级底座或更换兼容部件解除' },
    });
  }

  for (const ts of character.timedStatuses ?? []) {
    activeStatuses.push(ts);
  }

  // 各部位实时体征与留痕快照（严格读取当前部件，防 AI 幻觉！）
  const dyn = character.bodyDynamics ?? {
    hatchOpen: false,
    surfaceStain: null,
    attachments: {},
    experience: { front: 0, rear: 0 },
    mechTendencies: [],
  };
  const chestDesc =
    bodyVolume.chest >= 0.5
      ? '丰腴饱满（含活性感官填充）'
      : bodyVolume.chest <= -0.25
        ? '娇小平缓'
        : '匀称少女曲线';
  const frontName = character.parts.intimate_front?.name ?? '出厂封装前板';
  const rearName = character.parts.intimate_rear?.name ?? '出厂封闭后置护板';
  const rearG = character.parts.intimate_rear?.gradeIndex ?? 1;

  const bodyPartRows: BodyPartDynamicRow[] = [
    {
      partKey: 'mouth_voice',
      label: '口腔与发声',
      statusText: `${character.parts.base_voice_audio?.name ?? '基础声带模块'}，声线平稳，未装拟真进食囊（不可自然吞咽食物）`,
      metaText: `挂载：${dyn.attachments.mouth ?? '无'}`,
    },
    {
      partKey: 'neck_back_ports',
      label: '颈后与背部接口',
      statusText: `${heartType === 'clockwork' ? '背部黄铜发条孔' : '背部充能与调试接口'}${
        dyn.hatchOpen ? '处于微敞未锁紧状态' : '闭合完好'
      }${character.clothing.top ? '（衣物遮蔽中）' : '（当前直接外露）'}${
        dyn.surfaceStain ? `；边缘残留${dyn.surfaceStain}` : ''
      }`,
      metaText: `排压炉温：${character.systems.heat}/100`,
    },
    {
      partKey: 'chest_cavity',
      label: '胸部与胸腔',
      statusText: `${chestDesc}，${
        character.parts.pad_chest ? '内嵌压感神经网与恒温柔体' : '表皮偏凉、深压可触及内构金属轮廓'
      }${dyn.hatchOpen ? '，胸腹检修闭合线微张' : ''}`,
      metaText: `饰物/插件：${dyn.attachments.chest ?? '无'}`,
    },
    {
      partKey: 'waist_core',
      label: '腰腹与核心舱',
      statusText: `${character.parts.chassis_waist?.name ?? '腰腹联动枢纽'}，${
        character.parts.pad_hip ? '外覆下躯柔体填充（小腹至大腿根柔和过渡）' : '腰侧可见细微交叉连杆接缝'
      }；${heartType === 'steam_combustion' ? '胸腹深处传来低沉活塞律动' : '核心运转安静平稳'}`,
      metaText: `微循环：${hasMicroCirc ? '已启用恒温微汗' : '未安装'}`,
    },
    {
      partKey: 'intimate_front',
      label: '前方亲密总成',
      statusText:
        frontIntimateG >= 4
          ? `${frontName}，${hasWarmPump ? '37℃ 恒温与模拟液循环就绪' : '柔体腔体就绪（尚未接通温控分泌泵）'}${
              dyn.surfaceStain ? `，外缘可见${dyn.surfaceStain}` : '，腔体洁净'
            }`
          : `${frontName}——冰冷平整金属封装板（无腔体、无温控、无分泌）`,
      metaText: `累计运行经验：${dyn.experience.front} · 插件：${dyn.attachments.intimateFront ?? '无'}`,
    },
    {
      partKey: 'intimate_rear',
      label: '后方通道总成',
      statusText:
        rearG >= 4
          ? `${rearName}，柔性伺服内壁待机${dyn.surfaceStain ? `，残留${dyn.surfaceStain}` : '，洁净干燥'}`
          : `${rearName}——出厂封闭护板（未升级柔体通道与代谢模拟）`,
      metaText: `累计运行经验：${dyn.experience.rear} · 插件：${dyn.attachments.intimateRear ?? '无'}`,
    },
  ];

  // 当前大观状态速写（看上去怎样 / 感受到怎样）
  const frameWord =
    dominantFrame === 'tiny_loli'
      ? '娇小幼态'
      : dominantFrame === 'petite_loli'
        ? '纤巧萝莉'
        : dominantFrame === 'tall_maiden'
          ? '修长清冷'
          : dominantFrame === 'mature_tall'
            ? '高挑成熟御姐'
            : '匀称标准少女';
  const curveWord =
    bodyVolume.chest >= 0.45 && bodyVolume.hip >= 0.45
      ? '曲线丰腴曼妙'
      : bodyVolume.chest >= 0.45
        ? '胸前饱满柔和'
        : bodyVolume.hip >= 0.45
          ? '下躯腰臀圆润柔美'
          : '体态轻盈纤细';
  const disguiseWord =
    disguiseLevel === 'deep_bionic'
      ? '肌肤温润柔和、呼吸起伏自然，近距凝视亦难辨真假。'
      : disguiseLevel === 'daily_bionic'
        ? '表面已具备自然气色与微表情，日常交谈足可乱真。'
        : disguiseLevel === 'clothed_concealed'
          ? '借衣物遮掩住关节接缝与接口，远看宛如寻常少女，近距仍有微弱机械破绽。'
          : '裸露的黄铜连杆、关节接缝与冰冷硅胶光泽清晰可辨，一眼即知是精密机械人偶。';
  const appearance = `呈现${frameWord}身姿，${curveWord}；${disguiseWord}${
    flawAlerts.length > 0 ? `（当前存在 ${flawAlerts.length} 处破绽：${flawAlerts[0].source}）` : ''
  }`;

  const sensationParts: string[] = [];
  if (isConsciousStiff) {
    sensationParts.push('思维清晰却四肢沉重锁死，陷入动弹不得的无力僵直');
  } else if (character.systems.heat >= 75) {
    sensationParts.push('胸腹核心炉滚烫灼热，肩背排压阀嘶鸣喷出白汽');
  } else if (character.systems.heat >= 50) {
    sensationParts.push('体内散发偏高余温，关节处隐约发烫');
  } else {
    sensationParts.push(overallBionic >= 60 ? '体温恒定温润，呼吸模拟平稳' : '机壳微凉，胸腹间传来低沉规律的机械律动');
  }
  if (computeLoadPercent > 100) {
    sensationParts.push('算力吃紧，思绪略带迟滞卡顿');
  } else {
    sensationParts.push('神经总线清澈流畅');
  }
  if (lubricationStatus === 'severe_dry' || lubricationStatus === 'seized') {
    sensationParts.push('关节干涩发紧，每一步都伴随细微齿轮摩擦声');
  }
  const sensation = `${sensationParts.join('；')}。`;

  return {
    str: Math.max(10, str),
    agi: Math.max(10, agi),
    end: Math.max(10, end),
    per: Math.max(10, per),
    computeMax: Math.max(20, computeMax),
    computeUsed,
    computeLoadPercent,
    magicConductivity,
    totalWeightKg,
    idealWeightRangeKg,
    centerOfGravity,
    dominantFrame,
    estimatedHeightCm,
    bodyVolume,
    clothingFitIssue,
    bionicVisual,
    bionicTouch,
    bionicQuiet,
    bionicPhysio,
    overallBionic,
    disguiseLevel,
    flawAlerts,
    flawDetails,
    activeStatuses,
    bodyPartRows,
    structuralIntegrity,
    lubricationStatus,
    isConsciousStiff,
    ratings: {
      intelligence: intelG,
      functionality: funcG,
      stats: statsG,
      publicLabel: getPublicLabel(avgGrade),
    },
    activePositives,
    activeNegatives,
    macroOverview: { appearance, sensation },
    carryUsed,
    carryMax,
    availableCombatSkills: Array.from(skillSet),
  };
}
