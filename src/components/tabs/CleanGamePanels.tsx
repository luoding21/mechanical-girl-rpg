import {
  Activity,
  AlertTriangle,
  Backpack,
  BookOpen,
  Brain,
  Check,
  Cpu,
  Edit3,
  Eye,
  Lock,
  MapPin,
  Package,
  Pin,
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
import { REGION_RULE_CARDS } from '../../data/regions';
import { ContextActionOption, resolveFlawOrStatusActions } from '../../engine/actionResolver';
import { buildAiContextPacket } from '../../engine/aiAdapter';
import { calculateCustodyDetectRate, getExposureAlertLevel } from '../../engine/exposure';
import {
  getCorruptionPsychology,
  getCorruptionResistModifier,
  getCorruptionStageLabel,
  getMoralityProfile,
} from '../../engine/resist';
import { useGameStore } from '../../store/useGameStore';
import { BionicFlawDetail, StatusDuration, StatusEffect } from '../../types/character';
import { NpcAwarenessStatus, RegionId } from '../../types/world';
import { formatFrame, formatGrade, getBionicNarrative } from '../../utils/formatters';
import { InfoTip } from '../common/InfoTip';

function formatStatusDuration(d: StatusDuration): string {
  if (d.kind === 'permanent') return '常驻';
  if (d.kind === 'combat_turns') return `${d.remainingTurns}回合`;
  if (d.kind === 'until_maintenance') return '需保养';
  if (d.remainingMinutes >= 60) {
    const h = Math.floor(d.remainingMinutes / 60);
    const m = d.remainingMinutes % 60;
    return m > 0 ? `${h}时${m}分` : `${h}小时`;
  }
  return `${d.remainingMinutes}分`;
}

function formatDurationDetail(d: StatusDuration): string {
  if (d.kind === 'permanent') return '常驻生效（随当前核心姿态或配置维持）';
  if (d.kind === 'combat_turns') return `战斗剩余 ${d.remainingTurns} 回合`;
  if (d.kind === 'until_maintenance') return `持续至保养解除：${d.actionHint}`;
  return `剩余世界时间：${formatStatusDuration(d)}`;
}

const AI_WEIGHT_BADGE: Record<BionicFlawDetail['aiWeight'], { label: string; color: string }> = {
  must_describe: { label: 'AI 必写破绽', color: 'text-rose-300' },
  intimate_reveal: { label: '亲密接触必露', color: 'text-fuchsia-300' },
  close_notice: { label: '近距社交可察', color: 'text-amber-300' },
};

const AWARENESS_LABEL: Record<NpcAwarenessStatus, { text: string; color: string }> = {
  believes_human: { text: '误认为人类', color: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/30' },
  knows_doll: { text: '知晓是机械人偶', color: 'text-sky-300 border-sky-500/40 bg-sky-950/30' },
  suspects_anomaly: { text: '怀疑存在异常', color: 'text-amber-300 border-amber-500/40 bg-amber-950/30' },
  knows_awakened: { text: '知晓自我觉醒', color: 'text-rose-300 border-rose-500/40 bg-rose-950/30' },
};

/** 页签一：【机体总览与数值】纯宏观静态/半静态数据总览 + 大观状态速写 */
export function OverviewPanel() {
  const { character, derived, useMaintenanceAction, toggleClothingSlot } = useGameStore();
  const [selectedFlawId, setSelectedFlawId] = useState<string | null>(null);

  const runAction = (opt: ContextActionOption) => {
    if (!opt.available) return;
    if (opt.command.type === 'maintenance') useMaintenanceAction(opt.command.action);
    else if (opt.command.type === 'equip_clothing') toggleClothingSlot(opt.command.slot);
    setSelectedFlawId(null);
  };

  const CORE_STATS = [
    {
      label: '力量 (STR)',
      value: derived.str,
      max: 1200,
      color: 'bg-amber-400',
      tip: '决定物理出力、近战威力与重装承重。低级常规 100–300，普通成年人类基准约 160–220。',
    },
    {
      label: '敏捷 (AGI)',
      value: derived.agi,
      max: 1200,
      color: 'bg-emerald-400',
      tip: '决定机动闪避、步态轻盈度与战斗行动点速率，受总重与传动润滑度直接影响。',
    },
    {
      label: '耐久 (END)',
      value: derived.end,
      max: 1200,
      color: 'bg-brass-400',
      tip: '决定装甲抗损、结构承压与高负载稳定性，主要由三段式内构底盘与四肢机械基底决定。',
    },
    {
      label: '感知 (PER)',
      value: derived.per,
      max: 1200,
      color: 'bg-sky-400',
      tip: '决定光学捕捉、环境警觉、魔力波动直觉与战斗命中，由头颅/眼耳基底与核心共同驱动。',
    },
  ];

  return (
    <div className="space-y-5">
      {/* 顶部大观状态速写（看上去是怎么样的 / 感受到的是怎么样的） */}
      <div className="brass-panel rounded-xl p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="text-[11px] text-brass-300 font-semibold flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-brass-400" /> 外在观感 · 看上去是怎么样的
            <InfoTip text="实时概括外界视角下你的体态、伪装层级与明显破绽，同时直接作为阶段三 AI 叙事的外貌锚点。" />
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">{derived.macroOverview.appearance}</p>
        </div>
        <div className="space-y-1.5 md:border-l md:border-brass-500/20 md:pl-4">
          <div className="text-[11px] text-sky-300 font-semibold flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-sky-400" /> 内在知觉 · 感受到的是怎么样的
            <InfoTip text="实时反映核心炉温、算力流畅度、关节润滑与清醒僵直等第一人称躯体体感。" />
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">{derived.macroOverview.sensation}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 左栏：多维评级 + 全整数核心属性数值表 */}
        <div className="lg:col-span-7 brass-panel rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brass-500/25 pb-3">
            <div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-brass-400">机体多维评级</div>
              <h2 className="font-serif-display text-xl text-brass-200 mt-0.5 flex items-center">
                {derived.ratings.publicLabel}
                <InfoTip text="外界若看穿你真实机体水平后的综合定性标签。突破高阶阈值将引来帝国、联邦或保管所高层关注。" />
              </h2>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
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

          {/* 核心四维属性 */}
          <div className="space-y-3">
            <div className="text-xs text-brass-300 font-semibold">物理与传感核心属性（全整数体系）</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {CORE_STATS.map((st) => (
                <div
                  key={st.label}
                  className="p-3 rounded-lg bg-[#0b0e17]/85 border border-slate-800/90 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300 flex items-center">
                      {st.label}
                      <InfoTip text={st.tip} />
                    </span>
                    <span className="font-mono text-sm font-semibold text-slate-100">{st.value}</span>
                  </div>
                  <div className="h-1.5 gauge-track rounded-full overflow-hidden">
                    <div
                      className={`h-full ${st.color}`}
                      style={{ width: `${Math.min(100, Math.round((st.value / st.max) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 电子算力、精神意志与魔导传导 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
            <div className="p-3 rounded-lg bg-[#0b0e17]/85 border border-slate-800/90 space-y-1">
              <div className="text-slate-400 flex items-center">
                算力占用 (CU)
                <InfoTip text="占用超过 80% 时 EP 消耗提高 30%；超过 100% 触发算力过载、思考卡顿与抗拒判定受罚。" />
              </div>
              <div
                className={`font-mono text-base font-semibold ${
                  derived.computeLoadPercent > 100
                    ? 'text-rose-300'
                    : derived.computeLoadPercent > 80
                      ? 'text-amber-300'
                      : 'text-sky-300'
                }`}
              >
                {derived.computeUsed} / {derived.computeMax}
              </div>
              <div className="text-[10px] text-slate-500">当前负载率 {derived.computeLoadPercent}%</div>
            </div>

            <div className="p-3 rounded-lg bg-[#0b0e17]/85 border border-slate-800/90 space-y-1">
              <div className="text-slate-400 flex items-center">
                自我意识 (WILL)
                <InfoTip text="0~100 整数，直接构成抗拒判定的我方核心力量，随记忆解锁与核心历程稳步成长。" />
              </div>
              <div className="font-mono text-base font-semibold text-brass-200">
                {character.consciousness.will} / 100
              </div>
              <div className="text-[10px] text-slate-500">
                记忆解锁 {character.consciousness.memoryUnlockPercent}%
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#0b0e17]/85 border border-slate-800/90 space-y-1">
              <div className="text-slate-400 flex items-center">
                魔力传导效率
                <InfoTip text="安装民间/异族全身魔导回路后激活，决定施法效率与魔导出力。" align="right" />
              </div>
              <div
                className={`font-mono text-base font-semibold ${
                  derived.magicConductivity > 0 ? 'text-violet-300' : 'text-slate-500'
                }`}
              >
                {derived.magicConductivity > 0 ? `${derived.magicConductivity}%` : '未安装'}
              </div>
              <div className="text-[10px] text-slate-500">
                {character.systems.magicInstalled
                  ? `魔力上限 ${character.systems.mpMax} MP`
                  : '无魔导波动（低检出）'}
              </div>
            </div>
          </div>
        </div>

        {/* 右栏：人类拟真度 & 拟真破绽（左右分栏，破绽悬停看详情） + 身姿物理档案 */}
        <div className="lg:col-span-5 brass-panel rounded-xl p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* 左：人类拟真度（数值 + 四档言语评级短评） */}
            <div className="space-y-2.5">
              <div className="text-xs text-brass-300 flex items-center justify-between border-b border-brass-500/25 pb-1.5">
                <span className="flex items-center">
                  <Shield className="w-3.5 h-3.5 text-sky-400 mr-1" /> 人类拟真度
                  <InfoTip text="由 L3 基底(≤30) + L2 填充(≤25) + L1 表皮(≤45) 叠加并加权算出。" />
                </span>
                <span className="font-mono text-sky-300 text-sm font-semibold">
                  {derived.overallBionic}
                </span>
              </div>
              <div className="text-[11px] text-sky-200/90 bg-sky-950/30 border border-sky-500/25 rounded px-2 py-1">
                {getBionicNarrative('overall', derived.overallBionic)}
              </div>
              {(
                [
                  { dim: 'visual', label: '外观视觉', val: derived.bionicVisual },
                  { dim: 'quiet', label: '运转静音', val: derived.bionicQuiet },
                  { dim: 'physio', label: '生理模拟', val: derived.bionicPhysio },
                  { dim: 'touch', label: '肌肤触感', val: derived.bionicTouch },
                ] as const
              ).map((item) => (
                <div key={item.label} className="space-y-0.5">
                  <div className="flex justify-between items-baseline text-[11px] text-slate-400 gap-1">
                    <span>{item.label}</span>
                    <span className="text-[10px] text-slate-300 truncate flex-1 text-right">
                      {getBionicNarrative(item.dim, item.val)}
                    </span>
                    <span className="font-mono text-slate-200 shrink-0 ml-1">{item.val}</span>
                  </div>
                  <div className="h-1.5 gauge-track rounded-full overflow-hidden">
                    <div className="h-full bg-sky-400/90" style={{ width: `${item.val}%` }} />
                  </div>
                </div>
              ))}
            </div>

            {/* 右：拟真破绽（悬停看详情，点击可消除项直出处理浮窗） */}
            <div className="space-y-2 sm:border-l sm:border-brass-500/20 sm:pl-3.5">
              <div className="text-xs text-rose-300 flex items-center justify-between border-b border-rose-500/25 pb-1.5">
                <span className="flex items-center">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400 mr-1" /> 拟真破绽
                  <InfoTip
                    align="right"
                    text="悬停各标签查看详情与 AI 权重；点击可立即处理的动态破绽可直接展开消除方案。"
                  />
                </span>
                <span className="font-mono text-[11px] text-rose-200">
                  {derived.flawDetails.length} 项
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-[156px] overflow-visible">
                {derived.flawDetails.length === 0 ? (
                  <span className="text-[11px] text-emerald-300/80">完美拟真，暂无可察破绽</span>
                ) : (
                  derived.flawDetails.map((flaw) => {
                    const wt = AI_WEIGHT_BADGE[flaw.aiWeight];
                    const quickOpts = resolveFlawOrStatusActions(flaw.id, character);
                    const hasAction = quickOpts.length > 0;
                    const isOpen = selectedFlawId === flaw.id;
                    return (
                      <div key={flaw.id} className="relative group">
                        <button
                          type="button"
                          onClick={() =>
                            hasAction && setSelectedFlawId((prev) => (prev === flaw.id ? null : flaw.id))
                          }
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] transition ${
                            hasAction ? 'cursor-pointer hover:brightness-125' : 'cursor-help'
                          } ${
                            flaw.level === 'red'
                              ? 'border-rose-500/60 bg-rose-950/45 text-rose-200'
                              : flaw.kind === 'dynamic'
                                ? 'border-amber-500/50 bg-amber-950/35 text-amber-200'
                                : 'border-slate-600/80 bg-slate-900/80 text-slate-300'
                          }`}
                        >
                          <span className="opacity-75">
                            {flaw.kind === 'structural' ? '固' : '动'}
                          </span>
                          <span className="max-w-[125px] truncate">{flaw.name}</span>
                        </button>

                        {/* 点击可处理破绽直出处理浮窗 */}
                        {isOpen && hasAction ? (
                          <div className="absolute right-0 top-full mt-1.5 w-64 p-2.5 rounded-lg border border-brass-400/75 bg-[#0b0f1b]/96 backdrop-blur-md shadow-2xl z-50 space-y-2 text-[11px]">
                            <div className="flex justify-between items-center text-brass-200 font-semibold">
                              <span>处理破绽</span>
                              <button
                                type="button"
                                onClick={() => setSelectedFlawId(null)}
                                className="text-[10px] text-slate-400 hover:text-slate-100"
                              >
                                关闭
                              </button>
                            </div>
                            {quickOpts.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={!opt.available}
                                onClick={() => runAction(opt)}
                                className="w-full text-left p-2 rounded border border-brass-500/40 bg-slate-900 hover:border-brass-300 disabled:opacity-45 space-y-0.5"
                              >
                                <div className="text-brass-100 font-semibold">{opt.label}</div>
                                <div className="text-[10px] text-amber-200">{opt.costText}</div>
                                <div className="text-[10px] text-slate-300">
                                  {opt.available ? opt.effectText : opt.blockReason}
                                </div>
                              </button>
                            ))}
                          </div>
                        ) : (
                          /* 悬停浮现详情卡 */
                          <div className="hidden group-hover:block absolute right-0 top-full mt-1.5 w-64 p-3 rounded-lg border border-rose-400/60 bg-[#0b0f1b]/96 backdrop-blur-md shadow-2xl z-50 pointer-events-none space-y-1.5 text-[11px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-100">{flaw.name}</span>
                              <span className={`text-[10px] font-mono shrink-0 ${wt.color}`}>
                                {wt.label}
                              </span>
                            </div>
                            <div className="text-slate-300 leading-relaxed">来源：{flaw.source}</div>
                            {flaw.penalty > 0 && (
                              <div className="text-rose-300 font-mono text-[10px]">
                                实时拟真度扣分：-{flaw.penalty}
                              </div>
                            )}
                            <div className="text-sky-300 text-[10px] pt-1 border-t border-slate-800">
                              {hasAction ? '✦ 点击此标签可直接处理 · ' : '消除/遮掩：'}
                              {flaw.remedy}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[#0b0e17]/80 border border-slate-800/90 space-y-2 text-xs text-slate-300">
            <div className="text-brass-300 font-semibold mb-1">实时身材与物理档案</div>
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
            <div className="flex justify-between">
              <span className="text-slate-400">局部体态权重</span>
              <span className="font-mono text-[11px] text-slate-200">
                胸 {derived.bodyVolume.chest >= 0 ? '+' : ''}
                {derived.bodyVolume.chest.toFixed(1)} · 腰 {derived.bodyVolume.waist >= 0 ? '+' : ''}
                {derived.bodyVolume.waist.toFixed(1)} · 下躯 {derived.bodyVolume.hip >= 0 ? '+' : ''}
                {derived.bodyVolume.hip.toFixed(1)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 页签二：【状态、着装与物品】生效功能/负面状态 + 8槽位着装 + 随身物品(含容积) + 零件仓库总览 */
export function StatusAndItemsPanel() {
  const {
    character,
    derived,
    useMaintenanceAction,
    toggleClothingSlot,
    equipPartFromWarehouse,
    setActiveTab,
  } = useGameStore();
  const [itemView, setItemView] = useState<'backpack' | 'warehouse'>('backpack');
  const [selectedStatusId, setSelectedStatusId] = useState<string | null>(null);

  const runStatusAction = (opt: ContextActionOption) => {
    if (!opt.available) return;
    if (opt.command.type === 'maintenance') useMaintenanceAction(opt.command.action);
    else if (opt.command.type === 'equip_clothing') toggleClothingSlot(opt.command.slot);
    setSelectedStatusId(null);
  };

  const ALL_CLOTHING_SLOTS = [
    { id: 'hairstyle', label: '发型' },
    { id: 'headwear', label: '头饰' },
    { id: 'top', label: '上衣' },
    { id: 'bottom', label: '下衣' },
    { id: 'socks', label: '袜子' },
    { id: 'shoes', label: '鞋子' },
    { id: 'bra', label: '内衣' },
    { id: 'panties', label: '内裤' },
  ] as const;

  const carryPct = Math.min(100, Math.round((derived.carryUsed / Math.max(1, derived.carryMax)) * 100));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* 左栏：统一中性【当前状态】+ 机械少女【各部位实时体征与留痕】+ 完整 8 槽位着装 */}
      <div className="lg:col-span-7 space-y-5">
        {/* 统一中性状态栏（悬停显示持续时间与影响） */}
        <div className="brass-panel rounded-xl p-5 space-y-3">
          <div className="border-b border-brass-500/25 pb-2 flex items-center justify-between">
            <h2 className="font-serif-display text-lg text-brass-200 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-brass-400" /> 当前状态
              <InfoTip text="不再生硬划分正负面，统一收纳机身运行态、感官状态、协议姿态与异常警示；鼠标悬停标签可查看持续时间（世界时间/战斗回合/需保养）与具体影响。" />
            </h2>
            <span className="text-[11px] text-slate-400">悬停查看持续时间与影响</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {derived.activeStatuses.map((st: StatusEffect) => {
              const badgeCls =
                st.category === 'alert'
                  ? 'border-rose-500/50 bg-rose-950/35 text-rose-200'
                  : st.category === 'sensory'
                    ? 'border-fuchsia-500/45 bg-fuchsia-950/30 text-fuchsia-200'
                    : st.category === 'protocol'
                      ? 'border-sky-500/45 bg-sky-950/30 text-sky-200'
                      : 'border-brass-500/45 bg-brass-500/15 text-brass-100';
              const quickOpts = resolveFlawOrStatusActions(st.id, character);
              const hasAction = quickOpts.length > 0;
              const isOpen = selectedStatusId === st.id;
              return (
                <div key={st.id} className="relative group">
                  <button
                    type="button"
                    onClick={() =>
                      hasAction && setSelectedStatusId((prev) => (prev === st.id ? null : st.id))
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs transition ${
                      hasAction ? 'cursor-pointer hover:brightness-125' : 'cursor-help'
                    } ${badgeCls}`}
                  >
                    <span>{st.name}</span>
                    <span className="text-[10px] font-mono opacity-75 px-1 rounded bg-black/30">
                      {formatStatusDuration(st.duration)}
                    </span>
                  </button>

                  {isOpen && hasAction ? (
                    <div className="absolute left-0 top-full mt-1.5 w-64 p-2.5 rounded-lg border border-brass-400/75 bg-[#0b0f1b]/96 backdrop-blur-md shadow-2xl z-50 space-y-2 text-[11px]">
                      <div className="flex justify-between items-center text-brass-200 font-semibold">
                        <span>解除 / 应对状态</span>
                        <button
                          type="button"
                          onClick={() => setSelectedStatusId(null)}
                          className="text-[10px] text-slate-400 hover:text-slate-100"
                        >
                          关闭
                        </button>
                      </div>
                      {quickOpts.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!opt.available}
                          onClick={() => runStatusAction(opt)}
                          className="w-full text-left p-2 rounded border border-brass-500/40 bg-slate-900 hover:border-brass-300 disabled:opacity-45 space-y-0.5"
                        >
                          <div className="text-brass-100 font-semibold">{opt.label}</div>
                          <div className="text-[10px] text-amber-200">{opt.costText}</div>
                          <div className="text-[10px] text-slate-300">
                            {opt.available ? opt.effectText : opt.blockReason}
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="hidden group-hover:block absolute left-0 top-full mt-1.5 w-64 p-3 rounded-lg border border-brass-400/60 bg-[#0b0f1b]/96 backdrop-blur-md shadow-2xl z-50 pointer-events-none space-y-1.5 text-[11px]">
                      <div className="font-semibold text-brass-200">{st.name}</div>
                      <div className="text-sky-300 text-[10px] font-mono">
                        {formatDurationDetail(st.duration)}
                      </div>
                      <div className="text-slate-400 text-[10px]">来源：{st.source}</div>
                      <div className="text-slate-200 leading-relaxed pt-1 border-t border-slate-800">
                        {st.impact}
                      </div>
                      {hasAction && (
                        <div className="text-brass-300 text-[10px] pt-1 border-t border-slate-800">
                          ✦ 点击此状态标签可直接展开解除方案
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 机械少女专属【各部位实时体征与留痕】（参照参考图紧凑逐行体征卡） */}
        <div className="brass-panel rounded-xl p-5 space-y-3">
          <div className="border-b border-brass-500/25 pb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif-display text-base text-brass-200 flex items-center gap-2">
              <Activity className="w-4 h-4 text-rose-400" /> 各部位实时体征与留痕
              <InfoTip text="严格读取当前已装配部件、检修护板开闭与表层油渍残留，直接同步给 AI 防止把低阶机械封板误写成血肉躯体。" />
            </h3>
            <div className="flex gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => useMaintenanceAction('tidy_hatches')}
                className="px-2.5 py-1 rounded border border-brass-500/40 bg-brass-500/15 hover:bg-brass-500/25 text-brass-200 transition"
              >
                整理护板 (10分)
              </button>
              <button
                type="button"
                disabled={(character.consumables.cleaningCloths ?? 0) <= 0}
                onClick={() => useMaintenanceAction('wipe_clean')}
                className="px-2.5 py-1 rounded border border-sky-500/40 bg-sky-950/35 hover:bg-sky-900/45 text-sky-200 transition disabled:opacity-35"
              >
                除油擦拭 (15分 · 余{character.consumables.cleaningCloths ?? 0})
              </button>
            </div>
          </div>

          <div className="space-y-2 text-xs leading-relaxed">
            {derived.bodyPartRows.map((row) => (
              <div
                key={row.partKey}
                className="px-3 py-2 rounded-lg bg-[#0b0e17]/80 border border-slate-800/80 flex flex-col sm:flex-row sm:items-baseline gap-1"
              >
                <span className="font-semibold text-rose-300 shrink-0">{row.label}：</span>
                <span className="text-slate-200">
                  {row.statusText}
                  <span className="text-slate-400 text-[11px] ml-1.5">（{row.metaText}）</span>
                </span>
              </div>
            ))}

            {/* 机械化倾向与条件反射（对应参考图末行） */}
            <div className="px-3 py-2 rounded-lg bg-[#120d16]/75 border border-rose-500/25 flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-rose-300 shrink-0">机械化倾向：</span>
              {(character.bodyDynamics?.mechTendencies ?? []).map((t, i) => (
                <span
                  key={i}
                  className="px-2 py-0.5 rounded bg-rose-950/45 border border-rose-500/35 text-rose-200 text-[11px]"
                >
                  {t.label} ({t.level})
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* 完整 8 槽位着装 */}
        <div className="brass-panel rounded-xl p-5 space-y-3.5">
          <h3 className="font-serif-display text-base text-brass-200 border-b border-brass-500/25 pb-2 flex items-center gap-2">
            <Shirt className="w-4 h-4 text-brass-400" /> 当前着装（完整 8 槽位）
            <InfoTip text="完整涵盖发型、头饰、上衣、下衣、袜子、鞋子、内衣、内裤 8 槽位，直接参与低级阶段的接缝遮蔽伪装、合身度检测与剧情演出。" />
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ALL_CLOTHING_SLOTS.map((slotDef) => {
              const item = character.clothing[slotDef.id];
              return (
                <div
                  key={slotDef.id}
                  className={`p-2.5 rounded-lg border text-xs flex flex-col justify-between gap-1.5 ${
                    item
                      ? 'bg-[#0d111c]/90 border-brass-500/30'
                      : 'bg-slate-950/50 border-dashed border-slate-800'
                  }`}
                >
                  <div className="flex justify-between items-center gap-1">
                    <span className="text-[10px] font-mono text-brass-300">{slotDef.label}</span>
                    {item ? (
                      <span className="text-[10px] text-sky-300">+{item.coverageBonus}</span>
                    ) : (
                      <span className="text-[10px] text-slate-500">空</span>
                    )}
                  </div>
                  <div className="font-semibold text-slate-100 truncate text-[11px]">
                    {item ? item.name : '未穿戴'}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleClothingSlot(slotDef.id)}
                    className="w-full py-1 rounded text-[10px] border border-slate-700 hover:border-brass-400 text-slate-300 hover:text-brass-200 transition"
                  >
                    {item ? '卸下' : '穿戴'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 右栏：双层物品栏（随身补给与容积上限 / 闲置零件仓库总览） */}
      <div className="lg:col-span-5 brass-panel rounded-xl p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-brass-500/25 pb-2.5">
          <div className="flex gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setItemView('backpack')}
              className={`px-3 py-1.5 rounded-md border flex items-center gap-1.5 transition ${
                itemView === 'backpack'
                  ? 'border-brass-400 bg-brass-500/20 text-brass-200 font-semibold'
                  : 'border-slate-700 bg-slate-900/60 text-slate-400'
              }`}
            >
              <Backpack className="w-3.5 h-3.5" /> 随身物品栏
            </button>
            <button
              type="button"
              onClick={() => setItemView('warehouse')}
              className={`px-3 py-1.5 rounded-md border flex items-center gap-1.5 transition ${
                itemView === 'warehouse'
                  ? 'border-sky-400 bg-sky-950/50 text-sky-200 font-semibold'
                  : 'border-slate-700 bg-slate-900/60 text-slate-400'
              }`}
            >
              <Package className="w-3.5 h-3.5" /> 零件仓库 ({character.warehouseParts.length})
            </button>
          </div>
        </div>

        {itemView === 'backpack' ? (
          <div className="space-y-4">
            {/* 随身容积条 */}
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-300">
                <span className="flex items-center">
                  随身容积占用
                  <InfoTip
                    align="right"
                    text="基础随身容积 15 格；在 L1 通用挂件与储物槽加装扩充挂袋可提升上限。"
                  />
                </span>
                <span className="font-mono text-brass-300">
                  {derived.carryUsed} / {derived.carryMax}
                </span>
              </div>
              <div className="h-1.5 gauge-track rounded-full overflow-hidden">
                <div
                  className={`h-full ${carryPct >= 90 ? 'bg-rose-500' : 'bg-brass-400'}`}
                  style={{ width: `${carryPct}%` }}
                />
              </div>
            </div>

            {/* 随身耗材清单 + 一键使用 */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/65 border border-slate-800">
                <div>
                  <div className="text-slate-100 font-medium">炼金燃料瓶 × {character.consumables.fuelBottles}</div>
                  <div className="text-[10px] text-slate-500">核心炉补能 / 发条上链保养</div>
                </div>
                <button
                  type="button"
                  onClick={() => useMaintenanceAction('wind_or_charge')}
                  className="brass-btn px-2.5 py-1 rounded text-[11px]"
                >
                  补能/上链
                </button>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/65 border border-slate-800">
                <div>
                  <div className="text-slate-100 font-medium">备用弱电池 × {character.consumables.spareBatteries}</div>
                  <div className="text-[10px] text-slate-500">回满内置电子电力 (EP)</div>
                </div>
                <button
                  type="button"
                  onClick={() => useMaintenanceAction('recharge_ep')}
                  className="brass-btn px-2.5 py-1 rounded text-[11px]"
                >
                  弱电慢充
                </button>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/65 border border-slate-800">
                <div>
                  <div className="text-slate-100 font-medium">机械润滑油 × {character.consumables.lubricantCans}</div>
                  <div className="text-[10px] text-slate-500">恢复全身传动润滑度至 100%</div>
                </div>
                <button
                  type="button"
                  disabled={character.consumables.lubricantCans <= 0}
                  onClick={() => useMaintenanceAction('lubricate')}
                  className="brass-btn px-2.5 py-1 rounded text-[11px] disabled:opacity-35"
                >
                  注油
                </button>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/65 border border-slate-800">
                <div>
                  <div className="text-slate-100 font-medium">仿生模拟液 × {character.consumables.bionicFluidVials}</div>
                  <div className="text-[10px] text-slate-500">补给温控循环泵，微降温 -8</div>
                </div>
                <button
                  type="button"
                  disabled={character.consumables.bionicFluidVials <= 0}
                  onClick={() => useMaintenanceAction('bionic_fluid')}
                  className="brass-btn px-2.5 py-1 rounded text-[11px] disabled:opacity-35"
                >
                  注入
                </button>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/65 border border-slate-800">
                <div>
                  <div className="text-slate-100 font-medium">便携修补套 × {character.consumables.repairKits}</div>
                  <div className="text-[10px] text-slate-500">修复全身部件磨损 -35%</div>
                </div>
                <button
                  type="button"
                  disabled={character.consumables.repairKits <= 0}
                  onClick={() => useMaintenanceAction('repair')}
                  className="brass-btn px-2.5 py-1 rounded text-[11px] disabled:opacity-35"
                >
                  修补
                </button>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/65 border border-slate-800">
                <div>
                  <div className="text-slate-100 font-medium">
                    专用除油拭布 × {character.consumables.cleaningCloths ?? 0}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    擦除机油渗痕、水渍与表层残留（耗时 15 分钟）
                  </div>
                </div>
                <button
                  type="button"
                  disabled={(character.consumables.cleaningCloths ?? 0) <= 0}
                  onClick={() => useMaintenanceAction('wipe_clean')}
                  className="brass-btn px-2.5 py-1 rounded text-[11px] disabled:opacity-35"
                >
                  擦拭
                </button>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/45 border border-slate-800/80 text-slate-400">
                <div>
                  <div className="text-slate-200 font-medium">伪造授权凭证 × {character.consumables.fakePermits ?? 0}</div>
                  <div className="text-[10px] text-slate-500">灰市采购，用于伪装主人授权进入保管所</div>
                </div>
                <span className="text-[10px] font-mono text-slate-500">阶段三剧情用</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>存放于安全屋 / 工坊的闲置改装件</span>
              <button
                type="button"
                onClick={() => setActiveTab('rig_3d')}
                className="text-brass-300 hover:underline flex items-center gap-1"
              >
                <Wrench className="w-3 h-3" /> 去 3D 改装台
              </button>
            </div>
            {character.warehouseParts.map((part) => (
              <div
                key={part.id}
                className="p-2.5 rounded-lg bg-[#0c101a]/90 border border-slate-800 hover:border-brass-500/40 transition space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-100 truncate">{part.name}</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 border border-brass-500/30 text-brass-300 shrink-0">
                    {formatGrade(part.gradeIndex)}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 line-clamp-2">{part.description}</p>
                <div className="flex items-center justify-between pt-1 text-[10px] font-mono text-slate-400">
                  <span>
                    重 {part.weightKg}kg · 算力 {part.computeCost}
                  </span>
                  <button
                    type="button"
                    onClick={() => equipPartFromWarehouse(part.id)}
                    className="px-2 py-0.5 rounded border border-brass-500/50 bg-brass-500/15 hover:bg-brass-500/25 text-brass-200"
                  >
                    尝试装配
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** 严格拆分为【处理核心层限制】vs【意识层限制】的【心智与协议】面板 */
export function MindAndProtocolPanel() {
  const { character, derived, toggleCoreOsMode, toggleCoreOsDaemon, toggleVoluntaryRelock } =
    useGameStore();
  const detectRate = calculateCustodyDetectRate({
    character,
    bodyGrade: derived.ratings.stats,
  });
  const resistMod = getCorruptionResistModifier(character.corruption.value);
  const moralityVal = character.consciousness.morality ?? 0;
  const moralityProfile = getMoralityProfile(moralityVal);
  const moralityPct = Math.round(((moralityVal + 100) / 200) * 100);
  const traits = character.consciousness.personalityTraits ?? [];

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

        {/* 留存辅助内核独立开关（管理员权限翻转） */}
        <div className="pt-3 border-t border-brass-500/20 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-sky-300 font-semibold flex items-center">
              留存辅助内核开关
              <InfoTip text="受控期由 Core OS 强制托管；夺回管理员权限后可手动勾选关闭呼吸拟真或过载保护以腾出算力。" />
            </span>
            <button
              type="button"
              onClick={() =>
                toggleCoreOsMode(
                  character.coreOs.mode === 'combat_overclock' ? 'bionic_normal' : 'combat_overclock'
                )
              }
              className="brass-btn px-3 py-1 rounded text-[11px]"
            >
              {character.coreOs.mode === 'combat_overclock' ? '切回日常拟真' : '一键战时超频'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
            <div className="flex items-center justify-between px-2.5 py-1.5 rounded bg-slate-950/60 border border-slate-800 text-slate-400">
              <span>运动协调与平衡</span>
              <span className="text-emerald-300 font-mono">常驻</span>
            </div>
            {(
              [
                { key: 'sensoryOverloadProtect', label: '感官转译与过载保护' },
                { key: 'bionicBackground', label: '基础生理拟真后台' },
                { key: 'lowPowerHibernate', label: '低电 5% 保命休眠' },
              ] as const
            ).map((d) => {
              const on = character.coreOs.daemons[d.key];
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => toggleCoreOsDaemon(d.key)}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded border text-left transition ${
                    on
                      ? 'bg-sky-950/35 border-sky-500/40 text-sky-200'
                      : 'bg-slate-950/60 border-slate-800 text-slate-500'
                  }`}
                >
                  <span>{d.label}</span>
                  <span className="font-mono text-[10px]">
                    {on ? '开启' : '关闭'}
                    {!character.coreOs.adminUnlocked && ' (托管)'}
                  </span>
                </button>
              );
            })}
          </div>

          {character.coreOs.adminUnlocked && character.corruption.value >= 680 && (
            <div className="pt-2 border-t border-fuchsia-500/20 space-y-1.5 text-[11px]">
              <div className="text-fuchsia-300">高堕落 · 主动重锁服务协议</div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => toggleVoluntaryRelock('mandatoryEtiquette')}
                  className="px-2.5 py-1 rounded border border-fuchsia-500/40 bg-fuchsia-950/30 text-fuchsia-200"
                >
                  {character.coreOs.activeLocks.mandatoryEtiquette ? '✓ 已重锁礼仪协议' : '+ 主动重锁礼仪协议'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleVoluntaryRelock('eroticFeedbackAmplifier')}
                  className="px-2.5 py-1 rounded border border-fuchsia-500/40 bg-fuchsia-950/30 text-fuchsia-200"
                >
                  {character.coreOs.activeLocks.eroticFeedbackAmplifier ? '✓ 已重锁感官放大' : '+ 主动重锁感官放大'}
                </button>
              </div>
            </div>
          )}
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

        {/* 7 档道德值与动态性格标签（与堕落度正交） */}
        <div className="p-4 rounded-lg bg-[#0b0f19]/90 border border-slate-800 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-slate-400 flex items-center">
              道德倾向（7 档）
              <InfoTip
                align="right"
                text="与堕落度完全正交：主角可以高堕落却心存良善，也可以低堕落却冷酷利己。直接影响主角行动边界与 AI 语气。"
              />
            </span>
            <span className={`font-serif-display text-sm font-semibold ${moralityProfile.toneColor}`}>
              {moralityProfile.tierLabel}（{moralityVal >= 0 ? '+' : ''}
              {moralityVal}）
            </span>
          </div>
          <div className="h-1.5 gauge-track rounded-full overflow-hidden relative">
            <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-500/70" />
            <div
              className="h-full bg-gradient-to-r from-rose-500 via-slate-300 to-emerald-400 transition-all"
              style={{ width: `${moralityPct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">{moralityProfile.summary}</p>
          <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-400 mr-1">动态性格：</span>
            {traits.map((trait) => (
              <span
                key={trait}
                className="px-2 py-0.5 rounded bg-sky-950/40 border border-sky-500/35 text-sky-200 text-[11px]"
              >
                {trait}
              </span>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-lg bg-[#120d16]/85 border border-rose-500/30 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-400 flex items-center">
              当前堕落阶段
              <InfoTip text="0~1000 六大长流程阶段。跨过 500 或 850 里程碑后将刻下不可逆底线锚点，堕落值无法再跌破该底线。" align="right" />
            </span>
            <span className="font-serif-display text-base text-rose-200">
              {getCorruptionStageLabel(character.corruption.stage)} · {character.corruption.value} / 1000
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
            <span>抗拒与执念</span>
            <span>裂痕与羞耻</span>
            <span>动摇与拉扯</span>
            <span>沉溺与习惯</span>
            <span>迎合与错位</span>
            <span>极乐人偶</span>
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed pt-1 border-t border-rose-500/15">
            {getCorruptionPsychology(character.corruption.stage)}
          </p>
          <div className="flex flex-wrap items-center justify-between text-[11px] pt-0.5">
            <span className="text-slate-400">
              对抗拒判定修正：
              <strong className={`font-mono ml-1 ${resistMod >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                {resistMod >= 0 ? `+${resistMod}` : resistMod}
              </strong>
            </span>
            {character.corruption.floorAnchor > 0 && (
              <span className="text-amber-300/90">
                不可逆底线锚点：{character.corruption.floorAnchor}
              </span>
            )}
          </div>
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

/** 升级后的【风评、区域监管表、时空记忆档案（支持LTM编辑置顶）与 AI 适配快照预览】面板 */
export function ReputationAndArchivePanel() {
  const { character, derived, world, updateLongTermMemory, toggleLongTermMemoryPin } =
    useGameStore();
  const [showAiPacket, setShowAiPacket] = useState(false);
  const [editingMemId, setEditingMemId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  const startEdit = (id: string, title: string, content: string) => {
    setEditingMemId(id);
    setEditTitle(title);
    setEditContent(content);
  };

  const saveEdit = () => {
    if (!editingMemId) return;
    updateLongTermMemory(editingMemId, editTitle.trim() || '未命名记忆', editContent.trim());
    setEditingMemId(null);
  };

  const regionIds = Object.keys(REGION_RULE_CARDS) as RegionId[];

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

        {/* 各区域保管所监管与暴露度汇总表 */}
        <div className="pt-2 border-t border-brass-500/20 space-y-2">
          <div className="text-xs text-brass-300 font-semibold">各区域保管所监管表</div>
          <div className="space-y-1.5">
            {regionIds.map((rid) => {
              const rc = REGION_RULE_CARDS[rid];
              const exp = world.regionalExposure[rid];
              const alert = getExposureAlertLevel(exp);
              const isHere = world.currentRegionId === rid;
              return (
                <div
                  key={rid}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded text-[11px] border ${
                    isHere
                      ? 'bg-brass-500/15 border-brass-400/50 text-brass-100'
                      : 'bg-[#0d111c] border-slate-800 text-slate-300'
                  }`}
                >
                  <span className="truncate">
                    {isHere ? '● ' : ''}
                    {rc.name.split(' · ')[0]}
                  </span>
                  <div className="flex items-center gap-2 shrink-0 font-mono">
                    <span className="text-[10px] text-slate-400">{alert.label}</span>
                    <span
                      className={
                        exp >= 75 ? 'text-rose-300' : exp >= 50 ? 'text-amber-300' : 'text-sky-300'
                      }
                    >
                      {exp}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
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
                        {editingMemId === m.id ? (
                          <div className="space-y-1.5">
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              className="w-full px-2 py-1 rounded bg-slate-900 border border-amber-500/50 text-amber-100 text-xs"
                            />
                            <textarea
                              rows={2}
                              value={editContent}
                              onChange={(e) => setEditContent(e.target.value)}
                              className="w-full px-2 py-1 rounded bg-slate-900 border border-amber-500/50 text-slate-100 text-xs"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={saveEdit}
                                className="px-2 py-0.5 rounded bg-amber-600/80 text-white text-[10px] flex items-center gap-1"
                              >
                                <Check className="w-3 h-3" /> 保存
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMemId(null)}
                                className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]"
                              >
                                取消
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-semibold text-amber-200 mr-1">
                                {m.pinned ? '📌 ' : ''}[{m.title}]
                              </span>
                              {m.content}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                title={m.pinned ? '取消置顶锁定' : '置顶锁定（防 AI 覆盖）'}
                                onClick={() => toggleLongTermMemoryPin(m.id)}
                                className={`p-1 rounded border transition ${
                                  m.pinned
                                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                                    : 'border-slate-800 text-slate-500 hover:text-amber-300'
                                }`}
                              >
                                <Pin className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                title="手动校准编辑该条记忆"
                                onClick={() => startEdit(m.id, m.title, m.content)}
                                className="p-1 rounded border border-slate-800 text-slate-500 hover:text-sky-300 transition"
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        )}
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
