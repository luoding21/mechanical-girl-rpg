import {
  BookOpen,
  Brain,
  Cpu,
  Lock,
  MapPin,
  ScrollText,
  Shield,
  Shirt,
  Sparkles,
  Swords,
  UserPlus,
  Users,
  Wrench,
} from 'lucide-react';
import { useState } from 'react';
import { buildAiContextPacket } from '../../engine/aiAdapter';
import { calculateCustodyDetectRate } from '../../engine/exposure';
import { useGameStore } from '../../store/useGameStore';
import { NpcAwarenessStatus } from '../../types/world';
import {
  formatCorruptionShort,
  formatFrame,
  formatGrade,
} from '../../utils/formatters';
import { InfoTip } from '../common/InfoTip';

const AWARENESS_LABEL: Record<NpcAwarenessStatus, { text: string; color: string }> = {
  believes_human: { text: '误认为人类', color: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/30' },
  knows_doll: { text: '知晓是机械人偶', color: 'text-sky-300 border-sky-500/40 bg-sky-950/30' },
  suspects_anomaly: { text: '怀疑存在异常', color: 'text-amber-300 border-amber-500/40 bg-amber-950/30' },
  knows_awakened: { text: '知晓自我觉醒', color: 'text-rose-300 border-rose-500/40 bg-rose-950/30' },
};

/** 纯净的【状态、着装与保养】主面板（全面补齐感叹号悬浮说明） */
export function StatusAndWardrobePanel() {
  const { character, derived, useMaintenanceAction } = useGameStore();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-7 brass-panel rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brass-500/25 pb-3">
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-brass-400">机体总览</div>
            <h2 className="font-serif-display text-xl text-brass-200 mt-0.5 flex items-center">
              {derived.ratings.publicLabel}
              <InfoTip text="外界若看穿你真实机体水平后的综合定性标签。突破高阶阈值将引来帝国、联邦或保管所高层关注。" />
            </h2>
          </div>
          <div className="flex gap-2 text-xs">
            <span className="px-2.5 py-1 rounded bg-slate-900/80 border border-brass-500/25 text-sky-300">
              智能 · {formatGrade(derived.ratings.intelligence)}
            </span>
            <span className="px-2.5 py-1 rounded bg-slate-900/80 border border-brass-500/25 text-brass-300">
              功能 · {formatGrade(derived.ratings.functionality)}
            </span>
            <span className="px-2.5 py-1 rounded bg-slate-900/80 border border-brass-500/25 text-emerald-300">
              性能 · {formatGrade(derived.ratings.stats)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-2.5">
            <div className="text-xs text-brass-300 flex items-center justify-between">
              <span className="flex items-center">
                <Shield className="w-3.5 h-3.5 text-sky-400 mr-1.5" /> 人类拟真度
                <InfoTip text="由外观视觉(35%)、运转静音(25%)、生理模拟(25%)、肌肤触感(15%)加权并扣除实时破绽算出。达到60且核心中阶以上可解锁日常拟真；达到85且无短板解锁深度亲密拟真。" />
              </span>
              <span className="font-mono text-sky-300 text-sm font-semibold">
                {derived.overallBionic} / 100
              </span>
            </div>
            {[
              { label: '外观视觉', val: derived.bionicVisual },
              { label: '运转静音', val: derived.bionicQuiet },
              { label: '生理模拟', val: derived.bionicPhysio },
              { label: '肌肤触感', val: derived.bionicTouch },
            ].map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>{item.label}</span>
                  <span className="font-mono text-slate-200">{item.val}</span>
                </div>
                <div className="h-1.5 gauge-track rounded-full overflow-hidden">
                  <div className="h-full bg-sky-400/90" style={{ width: `${item.val}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 rounded-lg bg-[#0b0e17]/80 border border-slate-800/90 space-y-2 text-xs text-slate-300">
            <div className="text-brass-300 font-semibold mb-1">身姿与物理状态</div>
            <div className="flex justify-between">
              <span className="text-slate-400">主导体型</span>
              <span>
                {formatFrame(derived.dominantFrame)}（约 {derived.estimatedHeightCm} cm）
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400 flex items-center">
                机体总重
                <InfoTip text="拟真基准体重随主导体型自动平移。重装超重会导致踩地板异响、拥抱坠手并亮起破绽警示灯。" />
              </span>
              <span className="text-brass-200">
                {derived.totalWeightKg} kg（基准 {derived.idealWeightRangeKg[0]}–{derived.idealWeightRangeKg[1]} kg）
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400 flex items-center">
                重心分布
                <InfoTip text="发条盒、电池或核心炉质量过于集中在胸腹区时，近距拥抱易暴露“胸口沉重如铁”的违和感。" />
              </span>
              <span>
                {derived.centerOfGravity === 'balanced'
                  ? '均衡自然'
                  : derived.centerOfGravity === 'core_heavy'
                    ? '胸腹偏沉'
                    : '明显失衡'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400 flex items-center">
                衣物合身度
                <InfoTip text="大幅更换体型主骨架（如少女换为娇小或高挑）后，原尺码衣物将偏松或偏紧露接缝。" />
              </span>
              <span className={derived.clothingFitIssue === 'fit' ? 'text-emerald-300' : 'text-amber-300'}>
                {derived.clothingFitIssue === 'fit'
                  ? '合身得体'
                  : derived.clothingFitIssue === 'too_tight'
                    ? '偏紧易露接缝'
                    : '松垮不合身'}
              </span>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-brass-500/20 space-y-2.5">
          <div className="text-xs text-brass-300 flex items-center gap-1.5">
            <Wrench className="w-3.5 h-3.5" /> 随身日常保养
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <button type="button" onClick={() => useMaintenanceAction('wind_or_charge')} className="brass-btn py-2 px-3 rounded-md">
              上发条 / 补燃料
            </button>
            <button type="button" onClick={() => useMaintenanceAction('recharge_ep')} className="brass-btn py-2 px-3 rounded-md">
              弱电慢充
            </button>
            <button
              type="button"
              onClick={() => useMaintenanceAction('lubricate')}
              disabled={character.consumables.lubricantCans <= 0}
              className="brass-btn py-2 px-3 rounded-md disabled:opacity-35"
            >
              注油（余 {character.consumables.lubricantCans}）
            </button>
            <button
              type="button"
              onClick={() => useMaintenanceAction('repair')}
              disabled={character.consumables.repairKits <= 0}
              className="brass-btn py-2 px-3 rounded-md disabled:opacity-35"
            >
              修补（余 {character.consumables.repairKits}）
            </button>
          </div>
        </div>
      </div>

      <div className="lg:col-span-5 brass-panel rounded-xl p-6 space-y-5">
        <div className="space-y-3">
          <h3 className="font-serif-display text-base text-brass-200 border-b border-brass-500/25 pb-2 flex items-center gap-2">
            <Shirt className="w-4 h-4 text-brass-400" /> 当前着装
          </h3>
          <div className="space-y-2">
            {Object.values(character.clothing).map((c) =>
              c ? (
                <div key={c.id} className="p-3 rounded-lg bg-[#0d111c]/85 border border-slate-800/90 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-slate-100">{c.name}</span>
                    <span className="text-[11px] text-sky-300">遮蔽 +{c.coverageBonus}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">{c.description}</p>
                </div>
              ) : null
            )}
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-brass-500/20">
          <h3 className="text-xs text-brass-300">随身补给</h3>
          <div className="grid grid-cols-2 gap-2 text-xs text-slate-300">
            <div className="p-2.5 rounded bg-slate-950/60 border border-slate-800">炼金燃料瓶 × {character.consumables.fuelBottles}</div>
            <div className="p-2.5 rounded bg-slate-950/60 border border-slate-800">备用弱电池 × {character.consumables.spareBatteries}</div>
            <div className="p-2.5 rounded bg-slate-950/60 border border-slate-800">机械润滑油 × {character.consumables.lubricantCans}</div>
            <div className="p-2.5 rounded bg-slate-950/60 border border-slate-800">便携修补套 × {character.consumables.repairKits}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 严格拆分为【处理核心层限制】vs【意识层限制】的【心智与协议】面板 */
export function MindAndProtocolPanel() {
  const { character, derived, toggleCoreOsMode } = useGameStore();
  const detectRate = calculateCustodyDetectRate({
    character,
    bodyGrade: derived.ratings.stats,
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* 左区：处理核心层限制（随核心更换替换，刷机可剥离） */}
      <div className="brass-panel rounded-xl p-6 space-y-5">
        <div className="border-b border-sky-500/25 pb-3 flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-sky-400">
              处理核心层 · 硬件固件（随更换核心替换）
            </div>
            <h2 className="font-serif-display text-xl text-brass-200 mt-0.5 flex items-center">
              Core OS 协议与硬件枷锁
              <InfoTip text="驻留在当前处理核心 BIOS 中的硬件级限制。刷机破解或更换无锁核心可剥离上层枷锁，但底层生存辅助内核将永久留存并归还控制权。" />
            </h2>
          </div>
          <Cpu className="w-5 h-5 text-sky-400" />
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-[#0b0f19] border border-slate-800">
            <div className="text-slate-400 flex items-center">
              固件破解度
              <InfoTip text="破解度越高，硬件级抗拒判定越容易成功；但破解度也会同步提高保管所强制检测的基础检出率。" />
            </div>
            <div className="text-lg font-mono text-sky-300 font-semibold mt-0.5">
              {character.coreOs.crackPercent}%
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#0b0f19] border border-slate-800">
            <div className="text-slate-400 flex items-center">
              保管所检测风险
              <InfoTip text="接受保管所强制检测时被查出异常的概率。中阶机体+中度破解即达100%，需依赖反检测屏蔽件或提前降配应对。" />
            </div>
            <div className="text-lg font-mono text-amber-300 font-semibold mt-0.5">
              {detectRate}%
            </div>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          <div className="text-sky-300 font-semibold">核心层生效枷锁（硬件强行接管）</div>
          <div className="flex flex-wrap gap-2">
            {character.coreOs.activeLocks.custodyAbsoluteObey && (
              <span className="px-2.5 py-1 rounded border border-rose-500/40 bg-rose-950/35 text-rose-200">
                BIOS · 保管所绝对服从锁
              </span>
            )}
            {character.coreOs.activeLocks.assetSelfDestructFuse && (
              <span className="px-2.5 py-1 rounded border border-rose-500/40 bg-rose-950/35 text-rose-200">
                BIOS · 资产保护熔断
              </span>
            )}
            {character.coreOs.activeLocks.mandatoryEtiquette && (
              <span className="px-2.5 py-1 rounded border border-amber-500/40 bg-amber-950/35 text-amber-200">
                固件 · 强制礼仪与待检展示协议
              </span>
            )}
            {character.coreOs.activeLocks.eroticFeedbackAmplifier && (
              <span className="px-2.5 py-1 rounded border border-fuchsia-500/40 bg-fuchsia-950/35 text-fuchsia-200">
                固件 · 感官愉悦放大例程
              </span>
            )}
            {character.coreOs.adminUnlocked && (
              <span className="px-2.5 py-1 rounded border border-emerald-500/40 bg-emerald-950/35 text-emerald-200">
                已夺回 Core OS 管理员权限
              </span>
            )}
          </div>
        </div>

        <div className="pt-3 border-t border-brass-500/20 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-400">
            留存辅助内核姿态：
            <span className="text-brass-200 font-semibold">
              {character.coreOs.mode === 'combat_overclock' ? '战时静默超频' : '日常拟真托管'}
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              toggleCoreOsMode(
                character.coreOs.mode === 'combat_overclock' ? 'bionic_normal' : 'combat_overclock'
              )
            }
            className="brass-btn px-4 py-1.5 rounded text-xs"
          >
            切换姿态
          </button>
        </div>
      </div>

      {/* 右区：意识层限制（永久继承，随意识流转带走） */}
      <div className="brass-panel rounded-xl p-6 space-y-5">
        <div className="border-b border-rose-500/25 pb-3 flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-rose-400">
              意识层 · 灵魂烙印（永久继承，换核心不消失）
            </div>
            <h2 className="font-serif-display text-xl text-rose-200 mt-0.5 flex items-center">
              自我意志、意识限制与堕落弧光
              <InfoTip text="刻在生物意识深处的记忆封锁、价值钢印与条件反射。即便更换无锁顶级核心也会完整继承，需靠记忆解锁与意志磨砺化解。" align="right" />
            </h2>
          </div>
          <Brain className="w-5 h-5 text-rose-400" />
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-[#0b0f19] border border-slate-800">
            <div className="text-slate-400">自我意识强度</div>
            <div className="text-lg font-mono text-sky-300 font-semibold mt-0.5">
              {character.consciousness.will} / 100
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#0b0f19] border border-slate-800">
            <div className="text-slate-400">意识烙印深度</div>
            <div className="text-lg font-mono text-amber-300 font-semibold mt-0.5">
              {character.consciousness.imprintDepth} / 100
            </div>
          </div>
        </div>

        {/* 意识层专属限制标签 */}
        <div className="space-y-2 text-xs">
          <div className="text-rose-300 font-semibold">意识层生效限制（心理与认知约束）</div>
          <div className="flex flex-wrap gap-2">
            {!character.consciousness.knowsHumanOrigin && (
              <span className="px-2.5 py-1 rounded border border-amber-500/40 bg-amber-950/35 text-amber-200">
                认知滤镜 · 个人过往加密封锁
              </span>
            )}
            <span className="px-2.5 py-1 rounded border border-rose-500/35 bg-rose-950/30 text-rose-200">
              价值钢印 · 人偶服务潜意识（深度 {character.consciousness.imprintDepth}）
            </span>
            {character.consciousness.resonanceScar && (
              <span className="px-2.5 py-1 rounded border border-emerald-500/35 bg-emerald-950/30 text-emerald-200">
                不可逆暗痕 · 防彻底洗脑锁死
              </span>
            )}
          </div>
        </div>

        <div className="p-4 rounded-lg bg-[#120d16]/85 border border-rose-500/30 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 flex items-center">
              当前堕落阶段
              <InfoTip text="0~1000 六大长流程阶段。跨过 500 或 850 里程碑后将刻下不可逆底线锚点，堕落值无法再跌破该底线。" align="right" />
            </span>
            <span className="font-serif-display text-base text-rose-200">
              {formatCorruptionShort(character.corruption.stage)} · {character.corruption.value} / 1000
            </span>
          </div>
          <div className="h-2 gauge-track rounded-full overflow-hidden relative">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-rose-500 to-fuchsia-600 transition-all"
              style={{ width: `${character.corruption.value / 10}%` }}
            />
            {character.corruption.floorAnchor > 0 && (
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white/90"
                style={{ left: `${character.corruption.floorAnchor / 10}%` }}
              />
            )}
          </div>
          <div className="flex justify-between text-[10px] text-slate-400">
            <span>抗拒</span>
            <span>裂痕</span>
            <span>动摇</span>
            <span>沉溺</span>
            <span>迎合</span>
            <span>融洽</span>
          </div>
          {character.corruption.floorAnchor > 0 && (
            <div className="text-[11px] text-amber-300/90 pt-1">
              不可逆烙印底线锚点：{character.corruption.floorAnchor}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** 升级后的【任务（含参考图状态/触发可能性简报 + 主/支/短三轨）与双轨 NPC 人脉】页签 */
export function QuestsAndNpcsPanel() {
  const { world, promoteNpcToLongTerm, startTestCombat } = useGameStore();
  const [npcTab, setNpcTab] = useState<'current' | 'long_term'>('current');
  const [questTab, setQuestTab] = useState<'main' | 'side' | 'short_term'>('main');

  const mainQuests = world.quests.filter((q) => q.category === 'main');
  const sideQuests = world.quests.filter((q) => q.category === 'side');
  const shortQuests = world.quests.filter((q) => q.category === 'short_term');
  const visibleQuests =
    questTab === 'main' ? mainQuests : questTab === 'side' ? sideQuests : shortQuests;
  const filteredNpcs = world.npcs.filter((n) => n.scope === npcTab);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* 左侧：顶部状态/触发可能性简报 + 主线/支线/短期三轨任务 */}
      <div className="lg:col-span-6 brass-panel rounded-xl p-6 space-y-5">
        {/* 参照参考图：当前状态 & 触发可能性简报区 */}
        <div className="rounded-xl border border-brass-500/35 bg-[#101420]/90 p-4 space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-brass-400/50" />
              <span className="w-2 h-2 rounded-full bg-brass-300 shadow-[0_0_8px_#e6c57a]" />
              <span className="font-serif-display text-sm text-brass-200 px-2">当前状态</span>
              <span className="w-2 h-2 rounded-full bg-brass-300 shadow-[0_0_8px_#e6c57a]" />
              <span className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-brass-400/50" />
            </div>

            <div className="border-l-2 border-amber-400 pl-2.5 text-xs font-semibold text-amber-200">
              {world.narrativeBrief.stageTitle}
            </div>

            <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
              {world.narrativeBrief.statusPoints.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="inline-block w-2 h-2 mt-1.5 rotate-45 border border-sky-400 bg-sky-400/20 shrink-0" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-3 border-t border-brass-500/20 space-y-2">
            <div className="flex items-center gap-2">
              <span className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-brass-400/50" />
              <span className="w-2 h-2 rounded-full bg-brass-300 shadow-[0_0_8px_#e6c57a]" />
              <span className="font-serif-display text-sm text-brass-200 px-2">触发可能性</span>
              <span className="w-2 h-2 rounded-full bg-brass-300 shadow-[0_0_8px_#e6c57a]" />
              <span className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-brass-400/50" />
            </div>

            <div className="border-l-2 border-amber-400 pl-2.5 text-xs font-semibold text-amber-200">
              {world.narrativeBrief.nextStageTitle}
            </div>
            <div className="text-[11px] text-slate-300 leading-relaxed bg-slate-950/60 rounded p-2.5 border border-slate-800/80">
              <span className="text-brass-300 font-semibold mr-1.5">情报概要：</span>
              {world.narrativeBrief.intelSummary}
            </div>
          </div>
        </div>

        {/* 三轨任务切换：主线 / 支线 / 短期委托 */}
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-brass-500/25 pb-2.5">
            <h3 className="font-serif-display text-base text-brass-200 flex items-center gap-1.5">
              <ScrollText className="w-4 h-4 text-brass-400" /> 任务列表
            </h3>
            <div className="flex gap-1.5 text-[11px]">
              {(
                [
                  { id: 'main', label: `主线 (${mainQuests.length})` },
                  { id: 'side', label: `支线 (${sideQuests.length})` },
                  { id: 'short_term', label: `委托 (${shortQuests.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setQuestTab(t.id)}
                  className={`px-2.5 py-1 rounded border transition ${
                    questTab === t.id
                      ? 'border-brass-400 bg-brass-500/20 text-brass-200 font-semibold'
                      : 'border-slate-700 bg-slate-900/60 text-slate-400'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {visibleQuests.map((q) => (
              <div
                key={q.id}
                className="p-3.5 rounded-lg bg-[#0d111c] border border-slate-800 space-y-1.5 text-xs"
              >
                <div className="flex justify-between items-start gap-2">
                  <span className="font-semibold text-slate-100">{q.title}</span>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-sky-950/60 text-sky-300 shrink-0">
                    {q.targetLocationCode}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">{q.summary}</p>
                <div className="text-[11px] text-brass-300 pt-1">目标：{q.objective}</div>
                <div className="text-[10px] text-slate-500">预期收获：{q.rewardHint}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 右侧：双轨 NPC 人脉（当前遭遇 NPC vs 长期核心关系） */}
      <div className="lg:col-span-6 brass-panel rounded-xl p-6 space-y-4">
        <div className="border-b border-brass-500/25 pb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-brass-400">人物档案</div>
            <h2 className="font-serif-display text-xl text-brass-200 mt-0.5 flex items-center">
              人脉与在场人物
              <InfoTip text="「当前 NPC」记录当前场景遭遇的人物，适宜短期交涉与即时战斗；「长期 NPC」记录建立关系、工匠信任或埋下伏笔的长线人物。" align="right" />
            </h2>
          </div>

          <div className="flex gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setNpcTab('current')}
              className={`px-3 py-1.5 rounded-md border transition ${
                npcTab === 'current'
                  ? 'border-sky-400 bg-sky-950/50 text-sky-200 font-semibold'
                  : 'border-slate-700 bg-slate-900/60 text-slate-400'
              }`}
            >
              当前遭遇 NPC ({world.npcs.filter((n) => n.scope === 'current').length})
            </button>
            <button
              type="button"
              onClick={() => setNpcTab('long_term')}
              className={`px-3 py-1.5 rounded-md border transition ${
                npcTab === 'long_term'
                  ? 'border-brass-400 bg-brass-500/20 text-brass-200 font-semibold'
                  : 'border-slate-700 bg-slate-900/60 text-slate-400'
              }`}
            >
              长期关系 NPC ({world.npcs.filter((n) => n.scope === 'long_term').length})
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {filteredNpcs.map((npc) => {
            const aware = AWARENESS_LABEL[npc.awareness];
            return (
              <div
                key={npc.id}
                className="p-4 rounded-xl bg-[#0d111c]/90 border border-slate-800 hover:border-brass-500/40 transition space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-serif-display text-base text-brass-200">{npc.name}</span>
                      <span className="text-slate-400">· {npc.title}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap gap-3">
                      <span>{npc.raceFaction}</span>
                      <span className="font-mono text-sky-300 flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {npc.locationCode}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded border text-[10px] ${aware.color}`}>
                      {aware.text}
                    </span>
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-900 border border-brass-500/30 text-brass-300">
                      信任 {npc.trust}/100
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-300 leading-relaxed">
                  <strong className="text-slate-400 font-normal">外貌印象：</strong>
                  {npc.appearance}
                </p>

                {npc.workshopRigSpec && (
                  <div className="text-[11px] text-sky-300 bg-sky-950/30 border border-sky-500/30 rounded px-2.5 py-1.5">
                    工坊改装台规格：{npc.workshopRigSpec}
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {npc.personalityTags.map((tag) => (
                    <span key={tag} className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700/80 text-[10px] text-slate-300">
                      {tag}
                    </span>
                  ))}
                </div>

                <p className="text-[11px] text-slate-400 italic border-l-2 border-brass-500/40 pl-2.5">
                  {npc.notes}
                </p>

                {npc.scope === 'current' && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => promoteNpcToLongTerm(npc.id)}
                      className="px-3 py-1 rounded text-[11px] border border-brass-500/40 bg-brass-500/15 hover:bg-brass-500/25 text-brass-200 flex items-center gap-1"
                    >
                      <UserPlus className="w-3 h-3" /> 记入长期人脉
                    </button>
                    {npc.canCombat && npc.combatEnemyId && (
                      <button
                        type="button"
                        onClick={() => startTestCombat(npc.combatEnemyId!)}
                        className="px-3 py-1 rounded text-[11px] border border-rose-500/50 bg-rose-950/45 hover:bg-rose-900/55 text-rose-200 flex items-center gap-1"
                      >
                        <Swords className="w-3 h-3" /> 触发遭遇战
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** 升级后的【风评、时空记忆档案与 AI 适配快照预览】面板 */
export function ReputationAndArchivePanel() {
  const { character, derived, world } = useGameStore();
  const [showAiPacket, setShowAiPacket] = useState(false);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 brass-panel rounded-xl p-6 space-y-4">
        <h3 className="font-serif-display text-lg text-brass-200 border-b border-brass-500/25 pb-2 flex items-center gap-2">
          <Users className="w-4 h-4 text-brass-400" /> 多身份独立风评与世局
        </h3>
        <div className="space-y-2.5">
          {character.identities.map((id) => (
            <div key={id.id} className="p-3 rounded-lg bg-[#0d111c] border border-slate-800 text-xs">
              <div className="flex justify-between font-semibold">
                <span className="text-slate-100">{id.alias}</span>
                <span className="text-sky-300 font-mono">风评 {id.reputation}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {id.tags.map((t) => (
                  <span key={t} className="px-2 py-0.5 rounded bg-slate-900 text-slate-300 text-[10px]">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t border-brass-500/20 space-y-2">
          <div className="text-xs text-sky-300">近期大陆风声</div>
          {world.worldEvents.map((ev, i) => (
            <p key={i} className="text-xs text-slate-400 leading-relaxed">
              • {ev}
            </p>
          ))}
        </div>

        {/* 预埋的酒馆级 AI 上下文编译接口验证入口 */}
        <div className="pt-3 border-t border-brass-500/20 space-y-2">
          <button
            type="button"
            onClick={() => setShowAiPacket((v) => !v)}
            className="w-full py-2 rounded-md border border-sky-500/40 bg-sky-950/35 hover:bg-sky-900/40 text-sky-200 text-xs flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {showAiPacket ? '收起 AI 上下文编译预览' : '预览未来 AI 聊天状态注入包（接口验证）'}
          </button>
          {showAiPacket && (
            <pre className="text-[10px] font-mono bg-slate-950 border border-slate-800 rounded p-3 text-sky-200 whitespace-pre-wrap leading-relaxed max-h-52 overflow-y-auto">
              {buildAiContextPacket(character, derived, world)}
            </pre>
          )}
        </div>
      </div>

      {/* 记忆档案库：严格参照录屏视频的三层分色表头编年史表格（核心 / LTM / STM） */}
      <div className="lg:col-span-7 brass-panel rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brass-500/25 pb-2">
          <h3 className="font-serif-display text-lg text-brass-200 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-brass-400" /> 分层记忆档案表
          </h3>
          <div className="flex items-center gap-2 text-xs">
            <span className="flex items-center gap-1 text-brass-200">
              <Lock className="w-3.5 h-3.5 text-brass-400" />
              原名：
              {character.consciousness.knowsHumanOrigin
                ? character.coreIdentity.sealedTrueName
                : '加密封存'}
            </span>
            <span className="font-mono text-sky-300">
              ({character.consciousness.memoryUnlockPercent}%)
            </span>
          </div>
        </div>

        {/* 1. 核心记忆表（暗玫红表头） */}
        <div className="space-y-1.5">
          <div className="text-center font-serif-display text-sm text-rose-300 tracking-wider">
            核心记忆
          </div>
          <div className="overflow-x-auto rounded-lg border border-rose-500/40">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-rose-900/55 text-rose-100 border-b border-rose-500/40">
                  <th className="py-2 px-2.5 w-10 font-mono">No.</th>
                  <th className="py-2 px-2.5 w-28">时间段</th>
                  <th className="py-2 px-2.5 w-28">场景</th>
                  <th className="py-2 px-2.5">客观事实</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 bg-[#0c101a]/90">
                {character.memories.coreMemories.map((m, idx) => (
                  <tr key={m.id} className="hover:bg-rose-950/20">
                    <td className="py-2.5 px-2.5 font-mono text-slate-400">{idx + 1}</td>
                    <td className="py-2.5 px-2.5 font-mono text-rose-200/90">{m.date}</td>
                    <td className="py-2.5 px-2.5 text-slate-300">{m.location}</td>
                    <td className="py-2.5 px-2.5 text-slate-200 leading-relaxed">
                      <span className="font-semibold text-rose-200 mr-1">[{m.title}]</span>
                      {m.content}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 2. 长期记忆 LTM 表（暖琥珀表头） */}
        <div className="space-y-1.5">
          <div className="text-center font-serif-display text-sm text-amber-300 tracking-wider">
            长期记忆 (LTM)
          </div>
          <div className="overflow-x-auto rounded-lg border border-amber-500/40">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-amber-800/50 text-amber-100 border-b border-amber-500/40">
                  <th className="py-2 px-2.5 w-10 font-mono">No.</th>
                  <th className="py-2 px-2.5 w-28">时间</th>
                  <th className="py-2 px-2.5 w-28">场景</th>
                  <th className="py-2 px-2.5">客观事实</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 bg-[#0c101a]/90">
                {character.memories.longTerm.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-3 px-3 text-center text-slate-500">
                      暂无
                    </td>
                  </tr>
                ) : (
                  character.memories.longTerm.map((m, idx) => (
                    <tr key={m.id} className="hover:bg-amber-950/20">
                      <td className="py-2.5 px-2.5 font-mono text-slate-400">{idx + 1}</td>
                      <td className="py-2.5 px-2.5 font-mono text-amber-200/90">{m.date}</td>
                      <td className="py-2.5 px-2.5 text-slate-300">{m.location}</td>
                      <td className="py-2.5 px-2.5 text-slate-200 leading-relaxed">
                        <span className="font-semibold text-amber-200 mr-1">[{m.title}]</span>
                        {m.content}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* 3. 短期记忆 STM 表（魔导青蓝表头） */}
        <div className="space-y-1.5">
          <div className="text-center font-serif-display text-sm text-sky-300 tracking-wider">
            短期记忆 (STM)
          </div>
          <div className="overflow-x-auto rounded-lg border border-sky-500/40">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-sky-900/55 text-sky-100 border-b border-sky-500/40">
                  <th className="py-2 px-2.5 w-10 font-mono">No.</th>
                  <th className="py-2 px-2.5 w-28">时间</th>
                  <th className="py-2 px-2.5 w-28">场景</th>
                  <th className="py-2 px-2.5">客观事实</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 bg-[#0c101a]/90">
                {character.memories.shortTerm.map((m, idx) => (
                  <tr key={m.id} className="hover:bg-sky-950/20">
                    <td className="py-2.5 px-2.5 font-mono text-slate-400">{idx + 1}</td>
                    <td className="py-2.5 px-2.5 font-mono text-sky-200/90">{m.date}</td>
                    <td className="py-2.5 px-2.5 text-slate-300">{m.location}</td>
                    <td className="py-2.5 px-2.5 text-slate-200 leading-relaxed">
                      <span className="font-semibold text-sky-200 mr-1">[{m.title}]</span>
                      {m.content}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
