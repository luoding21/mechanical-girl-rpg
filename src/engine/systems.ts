import { CharacterState, ThreeSystemsState } from '../types/character';
import { PowerHeartType } from '../types/parts';

export type TurnIntensity = 'idle' | 'explore' | 'combat' | 'burst';

const HEART_PROFILE: Record<
  PowerHeartType,
  {
    ppCost: Record<TurnIntensity, number>;
    heatGen: Record<TurnIntensity, number>;
    epRecharge: number;
  }
> = {
  clockwork: {
    ppCost: { idle: 4, explore: 10, combat: 24, burst: 40 },
    heatGen: { idle: 0, explore: 0, combat: 2, burst: 4 },
    epRecharge: 0,
  },
  battery: {
    ppCost: { idle: 4, explore: 8, combat: 20, burst: 36 },
    heatGen: { idle: 0, explore: 1, combat: 4, burst: 8 },
    epRecharge: 0,
  },
  steam_combustion: {
    ppCost: { idle: 6, explore: 12, combat: 28, burst: 48 },
    heatGen: { idle: 2, explore: 6, combat: 16, burst: 28 },
    epRecharge: 10,
  },
  magic_core_furnace: {
    ppCost: { idle: 4, explore: 10, combat: 24, burst: 44 },
    heatGen: { idle: 2, explore: 5, combat: 14, burst: 25 },
    epRecharge: 18,
  },
  apex_silent_furnace: {
    ppCost: { idle: 4, explore: 8, combat: 20, burst: 36 },
    heatGen: { idle: 0, explore: 1, combat: 4, burst: 9 },
    epRecharge: 30,
  },
};

export interface TurnSystemTickResult {
  nextSystems: ThreeSystemsState;
  triggeredEvents: string[];
  forcedEmergencyCooldown: boolean;
  forcedHibernate: boolean;
}

/**
 * 结算单回合三大体系消耗、自然冷却、顺带回充、润滑度衰减与过载阈值
 */
export function advanceTurnSystems(params: {
  character: CharacterState;
  computeUsed: number;
  computeLoadPercent: number;
  intensity: TurnIntensity;
  ambientMagicFactor: number;
  extraMpSpent?: number;
  useOverloadPowerToMagic?: boolean;
}): TurnSystemTickResult {
  const {
    character,
    computeUsed,
    computeLoadPercent,
    intensity,
    ambientMagicFactor,
    extraMpSpent = 0,
    useOverloadPowerToMagic = false,
  } = params;

  const sys = { ...character.systems };
  const profile = HEART_PROFILE[sys.powerHeartType];
  const triggeredEvents: string[] = [];
  let forcedEmergencyCooldown = false;
  let forcedHibernate = false;

  // 1. EP 消耗
  const actionEpExtra = intensity === 'idle' ? 0 : intensity === 'explore' ? 4 : 10;
  let epSpent = 4 + Math.ceil(computeUsed * 0.05) + actionEpExtra;
  if (computeLoadPercent > 80) epSpent = Math.round(epSpent * 1.3);
  if (extraMpSpent > 0) epSpent += Math.ceil(extraMpSpent * 0.25);

  // 核心炉顺带回充 EP（仅当仍有主动力时）
  const epGain = sys.pp > 0 ? profile.epRecharge : 0;
  const epFloor = Math.ceil(sys.epMax * 0.05);
  sys.ep = Math.min(sys.epMax, Math.max(0, sys.ep - epSpent + epGain));

  if (sys.ep <= epFloor && character.coreOs.daemons.lowPowerHibernate) {
    sys.ep = epFloor;
    forcedHibernate = true;
    triggeredEvents.push('[保命红线] 电子电力触及 5% 底线，Core OS 强制锁死保底电量进入低功耗休眠！');
  } else if (sys.ep <= Math.ceil(sys.epMax * 0.25)) {
    triggeredEvents.push('[节能警示] 电子电力低于 25%，算力与拟真微表情受到压制。');
  }

  // 2. PP 消耗与热量产生
  let ppSpent = profile.ppCost[intensity];
  let heatDelta = profile.heatGen[intensity];

  // 魔力消耗与双模转化
  if (sys.magicInstalled && extraMpSpent > 0) {
    if (useOverloadPowerToMagic || sys.mp < extraMpSpent) {
      const deficit = useOverloadPowerToMagic ? extraMpSpent : extraMpSpent - sys.mp;
      sys.mp = Math.max(0, sys.mp - (extraMpSpent - deficit));
      ppSpent += Math.ceil(deficit * 1.8);
      heatDelta += Math.round((deficit / 20) * 12);
      triggeredEvents.push('[超载转魔] 强行燃烧机身动力转化为魔力，感官极度敏锐、热量飙升！');
    } else {
      sys.mp = Math.max(0, sys.mp - extraMpSpent);
    }
  }

  // 自然回魔
  if (sys.magicInstalled && sys.mpMax > 0) {
    const baseRegen = Math.max(8, Math.round(sys.mpMax * 0.08));
    sys.mp = Math.min(sys.mpMax, sys.mp + Math.round(baseRegen * ambientMagicFactor));
  }

  sys.pp = Math.max(0, sys.pp - ppSpent);
  if (sys.pp === 0 && !forcedHibernate) {
    triggeredEvents.push('[清醒僵直] 机身动力彻底耗尽！意识依然清醒，但四肢沉重锁死动弹不得。');
  }

  // 3. 散热冷却与过热阈值（纤细胸腔装高热炉时散热效率打 75 折）
  const coolingPart = character.parts.cooling_system;
  let coolingRate = coolingPart?.statsMod.coolingPerTurn ?? 6;
  if (
    character.parts.skel_torso?.clearanceProfile === 'slim_fillable' &&
    (sys.powerHeartType === 'steam_combustion' || sys.powerHeartType === 'magic_core_furnace')
  ) {
    coolingRate = Math.max(2, Math.round(coolingRate * 0.75));
  }
  sys.heat = Math.max(0, Math.min(100, sys.heat + heatDelta - coolingRate));

  if (sys.heat >= 95) {
    forcedEmergencyCooldown = true;
    sys.heat = 70;
    triggeredEvents.push('[极限炸炉红线] Core OS 强制打开泄压阀紧急喷汽降载，本回合动作中断！');
  } else if (sys.heat >= 75) {
    triggeredEvents.push('[高温过载] 肩背排压阀嘶鸣喷出滚烫白汽，伪装破绽红灯亮起！');
  }

  // 4. 全身综合润滑度消耗
  let lubCost = intensity === 'idle' ? 0 : intensity === 'explore' ? 2 : intensity === 'combat' ? 4 : 6;
  if (sys.heat >= 75) lubCost = Math.round(lubCost * 2.5);
  else if (sys.heat >= 50) lubCost = Math.round(lubCost * 1.5);
  sys.lubrication = Math.max(0, sys.lubrication - lubCost);

  if (sys.lubrication === 0) {
    triggeredEvents.push('[干磨锁死] 传动系统彻底缺油，关节发出刺耳金属摩擦声！');
  }

  return {
    nextSystems: sys,
    triggeredEvents,
    forcedEmergencyCooldown,
    forcedHibernate,
  };
}
