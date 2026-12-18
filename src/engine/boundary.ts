import { CharacterState } from '../types/character';
import { BODY_FRAME_RANK, PartItem } from '../types/parts';
import { evaluatePartCompatibility, getAnchorGrades } from './compatibility';

export type BoundaryDecision =
  | { allowed: true }
  | {
      allowed: false;
      source: 'core_os_lock' | 'cognitive_filter' | 'survival_instinct' | 'will_dignity' | 'world_rule';
      /** 是否允许玩家在绝境中强行二次覆盖 */
      canForceOverride: boolean;
      monologue: string;
      hint: string;
    };

/**
 * 检查部件安装是否触犯“四维沉浸式边界约束”
 */
export function checkInstallBoundary(params: {
  character: CharacterState;
  part: PartItem;
  hasLargeRig: boolean;
  craftsmanTrust: number;
  hasTransferDevice: boolean;
  forceOverride?: boolean;
}): BoundaryDecision {
  const { character, part, hasLargeRig, craftsmanTrust, hasTransferDevice, forceOverride } = params;

  // 1. 世界法则与场地硬约束（绝不允许凭空强改）
  if (part.installRequirement === 'consciousness_transfer' && (!hasLargeRig || !hasTransferDevice)) {
    return {
      allowed: false,
      source: 'world_rule',
      canForceOverride: false,
      monologue:
        '「更换处理核心必须动用专用的意识流转装置……在这里强行拔掉主控核，我的意识会当场散逸在断电的黑箱里。」',
      hint: '需要同时具备【大型专业改装台】、【高水平工匠】与【意识流转装置】。',
    };
  }

  if (part.installRequirement === 'large_rig_craftsman' && (!hasLargeRig || craftsmanTrust < 20)) {
    return {
      allowed: false,
      source: 'world_rule',
      canForceOverride: false,
      monologue: !hasLargeRig
        ? '「这种深层结构件需要敞开胸腹装甲并用吊架固定，靠我手里这点便携工具根本拆不动。」'
        : '「这位工匠看我的眼神还带着防备……把最脆弱的内部回路交给他，现在还太危险了。」',
      hint: !hasLargeRig
        ? '前往配备大型专业改装台的保管所、民间魔导工坊或异族工坊。'
        : '先通过委托、交易或情报交换将工匠信任度提升至 20 以上。',
    };
  }

  // 2. 物理空间几何约束：重装粗壮型基底无法承载厚柔体填充
  if (part.requiresSlimClearance) {
    const clearanceMap: Partial<Record<string, string | undefined>> = {
      pad_chest: character.parts.skel_torso?.clearanceProfile,
      pad_hip: character.parts.skel_pelvis?.clearanceProfile,
      pad_arm_left: character.parts.base_arm_left?.clearanceProfile,
      pad_arm_right: character.parts.base_arm_right?.clearanceProfile,
      pad_leg_left: character.parts.base_leg_left?.clearanceProfile,
      pad_leg_right: character.parts.base_leg_right?.clearanceProfile,
    };
    if (clearanceMap[part.slot] === 'heavy_no_fill') {
      return {
        allowed: false,
        source: 'world_rule',
        canForceOverride: false,
        monologue:
          '「不行……这套重装机械基底本身就已经和真人一样粗壮了，外层根本没有预留给柔体填充的物理空间，硬包上去只会显得极度臃肿畸形。」',
        hint: '请先将对应部位更换为「纤细预留型」或轻量机械基底，以腾出柔体填充空间。',
      };
    }
  }

  // 2.5 L3 机械基底体型约束：中轴 4 件须统一体型，四肢/末端按档差 ΔF 三级渐进约束
  if (part.bodyFrame) {
    const coreFrame = character.parts.skel_torso?.bodyFrame ?? 'standard_girl';
    const deltaF = Math.abs(BODY_FRAME_RANK[part.bodyFrame] - BODY_FRAME_RANK[coreFrame]);
    const isSecondaryAxis =
      part.slot === 'base_head' || part.slot === 'chassis_waist' || part.slot === 'skel_pelvis';
    const isLimbOrExtremity =
      part.slot === 'base_arm_left' ||
      part.slot === 'base_arm_right' ||
      part.slot === 'base_hand_left' ||
      part.slot === 'base_hand_right' ||
      part.slot === 'base_leg_left' ||
      part.slot === 'base_leg_right' ||
      part.slot === 'base_foot_left' ||
      part.slot === 'base_foot_right';

    if (isSecondaryAxis && deltaF > 0) {
      return {
        allowed: false,
        source: 'world_rule',
        canForceOverride: false,
        monologue:
          '「不行……头颅、胸腔、腰腹和骨盆共同构成脊柱承力中轴，必须保持完全统一的体型档位，单独塞入异档件根本拼不拢主干管网！」',
        hint: '核心中轴 4 件基底必须统一体型；若要整体切换身高体型，请先在工坊更换对应档位的「胸腔主底盘」以同步中轴尺码。',
      };
    }

    if (isLimbOrExtremity && deltaF >= 3) {
      return {
        allowed: false,
        source: 'world_rule',
        canForceOverride: false,
        monologue: `「【${part.name}】与我现有中轴体型相差整整 ${deltaF} 个档位！关节法兰盘和力矩根本对不上，强行挂载会当场扯断承力卡槽的！」`,
        hint: '四肢与末端基底最多允许跨 2 档强装，跨 3 档及以上物理接口不兼容、明确禁止装配。',
      };
    }

    if (isLimbOrExtremity && deltaF === 2 && !forceOverride) {
      return {
        allowed: false,
        source: 'survival_instinct',
        canForceOverride: true,
        monologue: `「【${part.name}】和我当前中轴体型足足跨了 2 档……硬装上去不仅会严重失衡、露出一眼反常的比例破绽，活动起来也会十分吃力，真的非装不可吗？」`,
        hint: '跨 2 档装配十分艰难（将引发严重比例破绽与机动受罚）；若执意采用极端构型，可在危急或高意志下反复坚持强装。',
      };
    }
  }

  // 3. 柔性跨级极限强装（ΔG >= 5）触发求生本能拦截
  const anchors = getAnchorGrades(character);
  const compat = evaluatePartCompatibility(part, anchors);
  if (compat.deltaG >= 5 && !forceOverride) {
    return {
      allowed: false,
      source: 'survival_instinct',
      canForceOverride: true,
      monologue: `「等一下……【${part.name}】的输出规格高出我现有底座整整 ${compat.deltaG} 档！自检警报已经红成一片了，强行塞进去我会被当场撕裂或烧毁回路的……我不想就这么报废！」`,
      hint: '建议先升级对应的内构底盘/总线/动力底座；若身处危急境地，可反复坚持尝试突破心理防线。',
    };
  }

  return { allowed: true };
}

/**
 * 检查日常剧情/自由行动意图是否触犯内在边界（同时用于生成 AI 刚性边界提示）
 */
export function checkActionBoundary(params: {
  character: CharacterState;
  actionType:
    | 'attack_custody'
    | 'self_destruct'
    | 'claim_human_origin'
    | 'voluntary_degrade'
    | 'normal';
  isCoerced?: boolean;
}): BoundaryDecision {
  const { character, actionType, isCoerced = false } = params;

  if (actionType === 'attack_custody' && character.coreOs.activeLocks.custodyAbsoluteObey) {
    return {
      allowed: false,
      source: 'core_os_lock',
      canForceOverride: false,
      monologue:
        '[Core OS 拦截：保管所最高权限锁生效] 「指尖在抬起前半寸骤然僵死，冰冷的电流沿着脊柱切断了双臂伺服……身体根本不听我的使唤！」',
      hint: '唯有破解核心层最高权限锁或更换无锁核心，方能违抗保管所人员。',
    };
  }

  if (actionType === 'self_destruct' && character.coreOs.activeLocks.assetSelfDestructFuse) {
    return {
      allowed: false,
      source: 'core_os_lock',
      canForceOverride: false,
      monologue:
        '[Core OS 拦截：资产保护熔断协议] 「关节瞬间被底层固件锁死在原地，连一毫米都无法继续施力。」',
      hint: '资产保护熔断锁仍处于激活状态。',
    };
  }

  if (actionType === 'claim_human_origin' && !character.consciousness.knowsHumanOrigin) {
    return {
      allowed: false,
      source: 'cognitive_filter',
      canForceOverride: false,
      monologue:
        '「活人改造……叛逃技术官？脑海深处骤然划过一阵刺耳的电流杂音，这几个毫无来由的词在舌尖溃散成一片空白……我只是一台失去主人的机械人偶罢了，怎么会想说出这么荒谬的话？」',
      hint: '尚未解锁对应核心记忆碎片，认知滤镜正阻止元游戏剧透。',
    };
  }

  if (
    actionType === 'voluntary_degrade' &&
    !isCoerced &&
    (character.corruption.stage === 'stage1_defiance' ||
      character.corruption.stage === 'stage2_cracks')
  ) {
    return {
      allowed: false,
      source: 'will_dignity',
      canForceOverride: false,
      monologue:
        character.consciousness.originGender === 'male'
          ? '「你究竟在让我做什么……！就算被迫困在这副娇小冰冷的机械少女躯壳里，我也绝不是任人摆布的廉价玩物！」'
          : '「不行……就算身体变成了冰冷的齿轮和硅胶，我也还有自己的尊严，绝不会在没人逼迫的情况下主动这么作践自己！」',
      hint: '当前处于低堕落阶段，主角会坚决拒绝无胁迫的自贬行为。',
    };
  }

  return { allowed: true };
}
