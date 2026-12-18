import { REGION_RULE_CARDS } from '../data/regions';
import { CharacterState, DerivedCharacterStats } from '../types/character';
import { BODY_FRAME_RANK, PartItem } from '../types/parts';
import { WorldState } from '../types/world';
import { evaluatePartCompatibility, getAnchorGrades } from './compatibility';

export type ResourceAnchor = 'integrity' | 'ep' | 'pp' | 'lubrication';

export type ContextActionCommand =
  | { type: 'maintenance'; action: 'wind_or_charge' | 'lubricate' | 'repair' | 'recharge_ep' | 'bionic_fluid' | 'tidy_hatches' | 'wipe_clean' }
  | { type: 'equip_clothing'; slot: 'top' }
  | { type: 'open_tab'; tab: 'rig_3d' | 'world_map' };

export interface ContextActionOption {
  id: string;
  label: string;
  costText: string;
  effectText: string;
  available: boolean;
  blockReason?: string;
  /** 预留给阶段三 AI 叙事的一句话场景钩子 */
  aiNarrativeHook: string;
  command: ContextActionCommand;
}

export interface InstallCheckItem {
  label: string;
  status: 'pass' | 'warn' | 'block';
  detail: string;
}

/** 根据当前携带耗材、动力心脏类型与所处地点，动态解析 HUD 资源条点击后的可用行动 */
export function resolveResourceActions(
  anchor: ResourceAnchor,
  character: CharacterState,
  derived: DerivedCharacterStats,
  world: WorldState
): ContextActionOption[] {
  const inDungeon = world.activeInterior?.kind === 'explore_dungeon';
  const hasPowerOutlet = !inDungeon;
  const hasCurrentNpc = world.npcs.some((n) => n.scope === 'current');

  if (anchor === 'ep') {
    return [
      {
        id: 'ep_spare_battery',
        label: '更换随身备用弱电池',
        costText: `耗 1 个备用电池（余 ${character.consumables.spareBatteries}）· 5 分钟`,
        effectText: '电子电力回满 100%，无待机脆弱期',
        available: character.consumables.spareBatteries > 0,
        blockReason: '随身备用弱电池已耗尽',
        aiNarrativeHook: '取出备用弱电池快速接入颈后隐蔽接口，思维回路瞬间清澈。',
        command: { type: 'maintenance', action: 'recharge_ep' },
      },
      {
        id: 'ep_civil_outlet',
        label: '接入据点民用电源慢充',
        costText: '免费/低价 · 20 分钟（充能期低算力）',
        effectText: '电子电力回满 100%',
        available: hasPowerOutlet,
        blockReason: '当前身处野外/探索迷宫，附近没有民用电源接口',
        aiNarrativeHook: '寻了一处僻静民用插座接入充电线，在微微嗡鸣的低算力待机中静候电量回满。',
        command: { type: 'maintenance', action: 'recharge_ep' },
      },
    ];
  }

  if (anchor === 'pp') {
    const heart = character.systems.powerHeartType;
    if (heart === 'clockwork') {
      return [
        {
          id: 'pp_self_wind',
          label: '反手自行上发条',
          costText: '无耗材 · 10 分钟',
          effectText: '机身动力回满，炉温略降',
          available: true,
          aiNarrativeHook: '略显费力地反手旋紧背部黄铜发条钥匙，齿轮咔哒咬合重新绷紧。',
          command: { type: 'maintenance', action: 'wind_or_charge' },
        },
        {
          id: 'pp_npc_wind',
          label: '求助在场人物帮忙上发条',
          costText: '无耗材 · 5 分钟（易触发机械羞耻互动）',
          effectText: '机身动力迅速满格',
          available: hasCurrentNpc,
          blockReason: '当前场景暂无可求助的在场人物',
          aiNarrativeHook: '微红着脸转过身掀开后背衣物，请求在场人物帮忙旋紧发条钥匙。',
          command: { type: 'maintenance', action: 'wind_or_charge' },
        },
      ];
    }
    if (heart === 'steam_combustion' || heart === 'magic_core_furnace') {
      return [
        {
          id: 'pp_fuel_bottle',
          label: '灌注精炼炼金燃料瓶',
          costText: `耗 1 瓶燃料（余 ${character.consumables.fuelBottles}）· 10 分钟`,
          effectText: '核心炉动力回满 100%',
          available: character.consumables.fuelBottles > 0,
          blockReason: '随身炼金燃料瓶已空',
          aiNarrativeHook: '掀开腰侧加注口灌入精炼燃料，胸腹深处重新传来沉稳如心跳的活塞律动。',
          command: { type: 'maintenance', action: 'wind_or_charge' },
        },
      ];
    }
    return [
      {
        id: 'pp_battery_charge',
        label: '接入动力电源待机充能',
        costText: '需据点电源 · 20 分钟（脆弱待机期）',
        effectText: '动力蓄电池回满 100%',
        available: hasPowerOutlet,
        blockReason: '探索迷宫内无可用充电设施',
        aiNarrativeHook: '接上动力充能线进入短暂待机，等待蓄电池静默充满。',
        command: { type: 'maintenance', action: 'wind_or_charge' },
      },
    ];
  }

  if (anchor === 'lubrication') {
    return [
      {
        id: 'lub_apply',
        label: '自主敞开护板注油保养',
        costText: `耗 1 罐机械润滑油（余 ${character.consumables.lubricantCans}）· 15 分钟`,
        effectText: '全身传动润滑度恢复至 100%，消除齿轮异响',
        available: character.consumables.lubricantCans > 0,
        blockReason: '随身机械润滑油已耗尽，请前往城镇杂货行补购',
        aiNarrativeHook: '掀开肩胛与膝踝护板，缓缓注入琥珀色机械润滑油，关节干涩感彻底消散。',
        command: { type: 'maintenance', action: 'lubricate' },
      },
    ];
  }

  // integrity
  return [
    {
      id: 'int_field_repair',
      label: '使用便携修补套压平修整',
      costText: `耗 1 套修补工具（余 ${character.consumables.repairKits}）· 30 分钟`,
      effectText: `全身部件磨损 -35%（当前完整度 ${derived.structuralIntegrity}%）`,
      available: character.consumables.repairKits > 0,
      blockReason: '随身便携修补套不足',
      aiNarrativeHook: '取出便携修补工具仔细校准松动接缝，压平翘起的蒙皮裂口。',
      command: { type: 'maintenance', action: 'repair' },
    },
    {
      id: 'int_tidy_hatches',
      label: '整理闭合微敞护板',
      costText: '无耗材 · 10 分钟',
      effectText: '闭合胸背检修装甲卡扣，消除外露齿轮破绽',
      available: Boolean(character.bodyDynamics?.hatchOpen),
      blockReason: '当前所有检修护板均已完好闭合',
      aiNarrativeHook: '逐一扣紧胸腹与背部微敞的检修护板卡扣，恢复平整外观。',
      command: { type: 'maintenance', action: 'tidy_hatches' },
    },
  ];
}

/** 点击可消除的「拟真破绽」或「当前状态」标签时，返回对应解决动作 */
export function resolveFlawOrStatusActions(
  itemId: string,
  character: CharacterState
): ContextActionOption[] {
  if (itemId === 'dyn_hatch_open' || itemId === 'st_hatch_open') {
    return [
      {
        id: 'fix_hatch',
        label: '整理闭合检修护板',
        costText: '无耗材 · 10 分钟',
        effectText: '立即消除护板微敞破绽（拟真度 +16）',
        available: true,
        aiNarrativeHook: '按压卡扣重新锁紧微敞的检修护板，隐去内部黄铜连杆。',
        command: { type: 'maintenance', action: 'tidy_hatches' },
      },
    ];
  }
  if (itemId === 'dyn_surface_stain' || itemId === 'st_surface_stain') {
    const cloths = character.consumables.cleaningCloths ?? 0;
    return [
      {
        id: 'fix_stain',
        label: '使用专用除油拭布彻底擦拭',
        costText: `耗 1 份除油拭布（余 ${cloths}）· 15 分钟`,
        effectText: '彻底清除表层油渍/水痕，消除对应拟真破绽',
        available: cloths > 0,
        blockReason: '缺少专用除油拭布（普通清水无法擦净工业机油）',
        aiNarrativeHook: '取出专用除油拭布仔细擦拭表皮与衣襟边缘，直到油光残留彻底消失。',
        command: { type: 'maintenance', action: 'wipe_clean' },
      },
    ];
  }
  if (itemId === 'dyn_dry_gear' || itemId === 'st_lub_dry') {
    return [
      {
        id: 'fix_lub',
        label: '立即注油保养',
        costText: `耗 1 罐机械润滑油（余 ${character.consumables.lubricantCans}）· 15 分钟`,
        effectText: '润滑度恢复 100%，平息齿轮异响',
        available: character.consumables.lubricantCans > 0,
        blockReason: '随身机械润滑油不足',
        aiNarrativeHook: '紧急掀开护板注入机械润滑油，刺耳的齿轮摩擦声终于平息。',
        command: { type: 'maintenance', action: 'lubricate' },
      },
    ];
  }
  if (itemId === 'dyn_heat_yellow' || itemId === 'dyn_heat_red' || itemId === 'st_warm_core' || itemId === 'st_overheat') {
    return [
      {
        id: 'fix_cool_fluid',
        label: '注入仿生模拟液辅助循环降温',
        costText: `耗 1 瓶模拟液（余 ${character.consumables.bionicFluidVials}）· 10 分钟`,
        effectText: '炉温 -8 并获得 4 小时温润循环状态',
        available: character.consumables.bionicFluidVials > 0,
        blockReason: '随身仿生模拟液不足',
        aiNarrativeHook: '向微循环泵补注一瓶微凉的仿生模拟液，体表灼热感渐渐缓和。',
        command: { type: 'maintenance', action: 'bionic_fluid' },
      },
    ];
  }
  if (itemId === 'struct_clockwork_keyhole') {
    return [
      {
        id: 'fix_wear_top',
        label: '穿戴默认上衣/斗篷遮蔽背部',
        costText: '无耗材 · 即刻穿戴',
        effectText: '掩盖背部外露发条孔，消除红灯破绽',
        available: !character.clothing.top,
        blockReason: '已穿戴上衣',
        aiNarrativeHook: '拉紧旅人斗篷盖住背部黄铜发条孔，隐去最显眼的机械破绽。',
        command: { type: 'equip_clothing', slot: 'top' },
      },
    ];
  }
  if (itemId === 'dyn_oil_leak') {
    return [
      {
        id: 'fix_repair',
        label: '使用便携修补套压平裂口',
        costText: `耗 1 套修补工具（余 ${character.consumables.repairKits}）· 30 分钟`,
        effectText: '修复全身结构磨损 -35%，止住渗油',
        available: character.consumables.repairKits > 0,
        blockReason: '随身修补工具不足',
        aiNarrativeHook: '用便携工具压紧翘起的装甲缝隙，暂时止住了琥珀色润滑油的渗漏。',
        command: { type: 'maintenance', action: 'repair' },
      },
    ];
  }
  return [];
}

/** 3D 改装时的实时四项安装条件判定（用于悬停/确认浮窗展示绿/黄/红灯） */
export function evaluateInstallChecks(
  part: PartItem,
  character: CharacterState,
  world: WorldState
): InstallCheckItem[] {
  const region = REGION_RULE_CARDS[world.currentRegionId];
  const loc = region.locations.find((l) => l.id === world.currentLocationId);
  const hasLargeRig = Boolean(loc?.hasLargeRig) || world.currentLocationId === 'port_underground_workshop';
  const craftsmanTrust = loc?.craftsmanTrust ?? 35;

  const checks: InstallCheckItem[] = [];

  // 1. 场地与拆装条件
  if (part.installRequirement === 'self') {
    checks.push({ label: '场地条件', status: 'pass', detail: '支持自主快拆（耗时 5 分钟）' });
  } else if (part.installRequirement === 'large_rig_craftsman') {
    checks.push({
      label: '大型改装台',
      status: hasLargeRig ? 'pass' : 'block',
      detail: hasLargeRig ? '当前工坊具备大型改装台（耗时 30 分钟）' : '缺大型专业改装台',
    });
    checks.push({
      label: '工匠信任',
      status: craftsmanTrust >= 20 ? 'pass' : 'block',
      detail: craftsmanTrust >= 20 ? `工匠信任 ${craftsmanTrust}/100（达标）` : `需信任 ≥ 20（当前 ${craftsmanTrust}）`,
    });
  } else {
    checks.push({
      label: '意识流转装置',
      status: 'block',
      detail: '需大型改装台 + 专用意识流转装置',
    });
  }

  // 2. 物理空间 & L3 基底体型档差 ΔF 判定
  if (part.requiresSlimClearance) {
    const clearanceMap: Partial<Record<string, string | undefined>> = {
      pad_chest: character.parts.skel_torso?.clearanceProfile,
      pad_hip: character.parts.skel_pelvis?.clearanceProfile,
      pad_arm_left: character.parts.base_arm_left?.clearanceProfile,
      pad_arm_right: character.parts.base_arm_right?.clearanceProfile,
      pad_leg_left: character.parts.base_leg_left?.clearanceProfile,
      pad_leg_right: character.parts.base_leg_right?.clearanceProfile,
    };
    const blocked = clearanceMap[part.slot] === 'heavy_no_fill';
    checks.push({
      label: '外层填充空间',
      status: blocked ? 'block' : 'pass',
      detail: blocked ? '对应基底为重装粗壮型，无空间填充' : '基底预留空间充足',
    });
  }

  if (part.bodyFrame) {
    const coreFrame = character.parts.skel_torso?.bodyFrame ?? 'standard_girl';
    const deltaF = Math.abs(BODY_FRAME_RANK[part.bodyFrame] - BODY_FRAME_RANK[coreFrame]);
    const isSecondaryAxis =
      part.slot === 'base_head' || part.slot === 'chassis_waist' || part.slot === 'skel_pelvis';
    if (part.slot === 'skel_torso') {
      checks.push({
        label: '中轴体型切换',
        status: deltaF === 0 ? 'pass' : 'warn',
        detail: deltaF === 0 ? '同档体型无缝替换' : '更换胸腔底盘将同步切换中轴 4 件体型档位',
      });
    } else if (isSecondaryAxis && deltaF > 0) {
      checks.push({
        label: '中轴体型统一',
        status: 'block',
        detail: '头/胸/腰/胯必须保持同一体型档位',
      });
    } else if (deltaF >= 3) {
      checks.push({
        label: '体型档差 ΔF',
        status: 'block',
        detail: `跨 ${deltaF} 档，物理接口尺寸不兼容（明确禁止）`,
      });
    } else if (deltaF === 2) {
      checks.push({
        label: '体型档差 ΔF',
        status: 'warn',
        detail: '跨 2 档十分艰难（将引发严重比例破绽与机动受罚）',
      });
    } else if (deltaF === 1) {
      checks.push({
        label: '体型档差 ΔF',
        status: 'pass',
        detail: '跨 1 档允许混搭（轻度特色比例）',
      });
    }
  }

  // 3. 柔性跨级适配度 ΔG
  const anchors = getAnchorGrades(character);
  const compat = evaluatePartCompatibility(part, anchors);
  checks.push({
    label: '跨级适配 ΔG',
    status: compat.deltaG >= 5 ? 'warn' : compat.deltaG >= 3 ? 'warn' : 'pass',
    detail:
      compat.deltaG === 0
        ? '完美适配（发挥 100%）'
        : compat.deltaG >= 5
          ? `极限越级 Δ${compat.deltaG}（触发求生本能防线）`
          : `跨 ${compat.deltaG} 档（发挥 ${Math.round(compat.efficiency * 100)}%）`,
  });

  return checks;
}
