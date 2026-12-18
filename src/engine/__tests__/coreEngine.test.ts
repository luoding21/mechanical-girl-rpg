import { describe, expect, it } from 'vitest';
import { createInitialCharacter, SAMPLE_WAREHOUSE_PARTS } from '../../data/starterParts';
import { checkActionBoundary, checkInstallBoundary } from '../boundary';
import { evaluatePartCompatibility, getAnchorGrades } from '../compatibility';
import { calculateCustodyDetectRate, calculateExposureDelta, decayRegionalExposure } from '../exposure';
import { applyCorruptionDelta, getCorruptionStage, performResistCheck } from '../resist';
import { computeDerivedStats } from '../stats';
import { advanceTurnSystems } from '../systems';

describe('机械少女核心引擎单元测试（阶段一定案全验算）', () => {
  it('开局全整数属性、体重与伪装层级应严密符合设计预期', () => {
    const char = createInitialCharacter();
    const derived = computeDerivedStats(char);

    // 低级开局四维落在低级区间且全整数，算力保持在 80% 安全线内不超载
    expect(Number.isInteger(derived.str)).toBe(true);
    expect(derived.str).toBeGreaterThanOrEqual(100);
    expect(derived.str).toBeLessThanOrEqual(300);
    expect(derived.computeLoadPercent).toBeLessThanOrEqual(80);
    // 160cm 常规低级人偶体重略重于人类基准（约 50~60kg）
    expect(derived.totalWeightKg).toBeGreaterThan(48);
    expect(derived.totalWeightKg).toBeLessThan(65);
    // 有斗篷+长裙覆盖时处于衣物遮掩档位
    expect(derived.disguiseLevel).toBe('clothed_concealed');
    expect(derived.ratings.publicLabel).toBe('低端量产机械人偶');
  });

  it('柔性跨级适配度惩罚公式与极限强装（ΔG≥5）主观意志边界拦截', () => {
    const char = createInitialCharacter();
    const overkillArm = SAMPLE_WAREHOUSE_PARTS.find((p) => p.id === 'base_arm_right_apex_overkill')!;
    const anchors = getAnchorGrades(char);
    const compat = evaluatePartCompatibility(overkillArm, anchors);

    // G7 装在 G1 骨架上，ΔG = 6，效率锁底 0.50，触发 25% 熔断风险
    expect(compat.deltaG).toBe(6);
    expect(compat.efficiency).toBe(0.5);
    expect(compat.overloadFuseChance).toBe(0.25);

    // 首次尝试安装应被主角求生本能拦截，且允许绝境二次强制覆盖
    const blocked = checkInstallBoundary({
      character: char,
      part: overkillArm,
      hasLargeRig: true,
      craftsmanTrust: 50,
      hasTransferDevice: false,
      forceOverride: false,
    });
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) {
      expect(blocked.source).toBe('survival_instinct');
      expect(blocked.canForceOverride).toBe(true);
    }
  });

  it('区域暴露度纠偏：无破绽人类伪装施法增量为 0；明确人偶身份公开施法暴涨', () => {
    const cleanHumanMagic = calculateExposureDelta({
      anomaly: 'unofficial_magic',
      publicity: 'public_area',
      awareness: 'believed_human_clean',
      regionSpreadFactor: 1.2,
    });
    expect(cleanHumanMagic).toBe(0);

    const knownDollMagicInEmpire = calculateExposureDelta({
      anomaly: 'unofficial_magic',
      publicity: 'public_area',
      awareness: 'expert_or_custody',
      regionSpreadFactor: 1.6,
    });
    expect(knownDollMagicInEmpire).toBe(Math.round(30 * 1.0 * 1.8 * 1.6));

    // 自然冷却对 100 锁定追捕不生效
    expect(decayRegionalExposure(100, 10, 1.0, false)).toBe(100);
    expect(decayRegionalExposure(60, 5, 1.0, false)).toBeLessThan(60);
  });

  it('保管所强制检测铁律：中级机体(G5) + 中度破解(50%) + 魔导件 => 基础检出率 100%', () => {
    const char = createInitialCharacter();
    char.coreOs.crackPercent = 50;
    const magicPart = SAMPLE_WAREHOUSE_PARTS.find((p) => p.id === 'magic_circuit_mid_1')!;
    char.parts.magic_circuit = magicPart;

    const detectRate = calculateCustodyDetectRate({
      character: char,
      bodyGrade: 5,
      suppressEffort: 0,
    });
    expect(detectRate).toBe(100);

    // 装上灰市信号欺骗器（-28%）并压制（-15%）后降至可控区间
    const jammer = SAMPLE_WAREHOUSE_PARTS.find((p) => p.id === 'acc_stealth_jammer_1')!;
    char.accessories.acc_stealth_anti_detect = [jammer];
    const mitigatedRate = calculateCustodyDetectRate({
      character: char,
      bodyGrade: 5,
      suppressEffort: 15,
    });
    expect(mitigatedRate).toBe(67);
  });

  it('2d10 四因子抗拒判定与 0~1000 六阶堕落不可逆底线', () => {
    const char = createInitialCharacter();
    // 固定 2d10 = 11（均值）
    const midRng = () => 0.5;
    const res = performResistCheck({
      character: char,
      computeLoadPercent: 55,
      authority: 'custody_probe',
      situationPenalty: 10,
      rng: midRng,
    });
    // 开局未破锁遭遇保管所突发口令应陷入大失败
    expect(res.outcome).toBe('critical_failure');
    expect(res.corruptionDelta).toBeGreaterThanOrEqual(25);

    // 跨过 Ⅳ阶 500 门槛后，不可逆底线锚点锁死在 200，无法再降回 0
    const afterRise = applyCorruptionDelta(480, 0, 40);
    expect(afterRise.stage).toBe('stage4_indulgence');
    expect(afterRise.floorAnchor).toBe(200);
    const afterPurify = applyCorruptionDelta(afterRise.value, afterRise.floorAnchor, -500);
    expect(afterPurify.value).toBe(200);
    expect(getCorruptionStage(afterPurify.value)).toBe('stage2_cracks');
  });

  it('四维边界约束：半觉醒认知滤镜防剧透 & 机身动力归零触发清醒僵直', () => {
    const char = createInitialCharacter();
    const metaAttempt = checkActionBoundary({
      character: char,
      actionType: 'claim_human_origin',
    });
    expect(metaAttempt.allowed).toBe(false);
    if (!metaAttempt.allowed) {
      expect(metaAttempt.source).toBe('cognitive_filter');
    }

    // 消耗完发条动力但保留电子电 -> 清醒僵直
    char.systems.pp = 10;
    const tick = advanceTurnSystems({
      character: char,
      computeUsed: 60,
      computeLoadPercent: 60,
      intensity: 'combat',
      ambientMagicFactor: 1.0,
    });
    expect(tick.nextSystems.pp).toBe(0);
    expect(tick.nextSystems.ep).toBeGreaterThan(10);
    char.systems = tick.nextSystems;
    const derivedAfter = computeDerivedStats(char);
    expect(derivedAfter.isConsciousStiff).toBe(true);
  });
});
