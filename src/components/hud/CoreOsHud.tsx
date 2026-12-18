import {
  Activity,
  AlertTriangle,
  Clock,
  Coins,
  Droplets,
  Flame,
  MapPin,
  RotateCcw,
  Settings,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { REGION_RULE_CARDS } from '../../data/regions';
import {
  ContextActionOption,
  resolveResourceActions,
  ResourceAnchor,
} from '../../engine/actionResolver';
import { useGameStore } from '../../store/useGameStore';
import { formatDisguise, formatHeartType } from '../../utils/formatters';
import { InfoTip } from '../common/InfoTip';

const RESOURCE_TITLES: Record<ResourceAnchor, string> = {
  integrity: '结构完整度 · 随身修整方案',
  ep: '电子电力 (EP) · 随身充能方案',
  pp: '机身动力 (PP) · 随身补能方案',
  lubrication: '传动润滑度 · 随身注油方案',
};

export function CoreOsHud() {
  const {
    character,
    derived,
    world,
    setActiveTab,
    resetToOnboarding,
    toggleAdminUnlockForTest,
    adjustCorruptionForTest,
    adjustMoralityForTest,
    simulateSurfaceTraceForTest,
    triggerResistSimulation,
    triggerBoundaryActionTest,
    startTestCombat,
    useMaintenanceAction,
    toggleClothingSlot,
  } = useGameStore();

  const [devOpen, setDevOpen] = useState(false);
  const [activeResourceMenu, setActiveResourceMenu] = useState<ResourceAnchor | null>(null);

  const runContextOption = (opt: ContextActionOption) => {
    if (!opt.available) return;
    if (opt.command.type === 'maintenance') {
      useMaintenanceAction(opt.command.action);
    } else if (opt.command.type === 'equip_clothing') {
      toggleClothingSlot(opt.command.slot);
    } else if (opt.command.type === 'open_tab') {
      setActiveTab(opt.command.tab);
    }
    setActiveResourceMenu(null);
  };

  const resourceOptions = activeResourceMenu
    ? resolveResourceActions(activeResourceMenu, character, derived, world)
    : [];

  const region = REGION_RULE_CARDS[world.currentRegionId];
  const currentCity = region.cities.find((c) => c.id === world.currentCityId) ?? region.cities[0];
  const currentDist =
    currentCity?.districts.find((d) => d.id === world.currentDistrictId) ??
    currentCity?.districts[0];
  const currentLocLabel = world.activeInterior
    ? `${currentDist?.name ?? region.name.split(' · ')[0]} · ${world.activeInterior.name}`
    : `${region.name.split(' · ')[0]} · ${currentDist?.name ?? currentCity?.name ?? ''}`;
  const exposure = world.regionalExposure[world.currentRegionId];

  const epPct = Math.round((character.systems.ep / Math.max(1, character.systems.epMax)) * 100);
  const ppPct = Math.round((character.systems.pp / Math.max(1, character.systems.ppMax)) * 100);
  const mpPct =
    character.systems.mpMax > 0
      ? Math.round((character.systems.mp / character.systems.mpMax) * 100)
      : 0;

  return (
    <header className="relative border-b border-brass-500/30 bg-[#0b0e17]/94 backdrop-blur-md z-30">
      {/* 上层：世界环境带（28px，时间 · 精确位置 · 警戒 · 银币 · 调试秘匣） */}
      <div className="h-7 px-4 border-b border-brass-500/15 bg-[#080a11]/80 flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex items-center gap-1 text-brass-300/95 font-mono shrink-0">
            <Clock className="w-3 h-3 text-brass-400" />
            {world.time.year}.{world.time.month}.{world.time.day}{' '}
            {String(world.time.hour).padStart(2, '0')}:
            {String(world.time.minute ?? 0).padStart(2, '0')}
          </span>
          <span className="text-slate-700">|</span>
          <button
            type="button"
            onClick={() => setActiveTab('world_map')}
            title="点击直达当前所在地图层级"
            className="flex items-center gap-1 text-slate-300 hover:text-brass-200 transition truncate"
          >
            <MapPin className="w-3 h-3 text-brass-400 shrink-0" />
            <span className="truncate">{currentLocLabel}</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span
            className={`px-1.5 py-0.5 rounded font-mono text-[10px] border ${
              exposure >= 75
                ? 'border-rose-500/60 bg-rose-950/60 text-rose-300'
                : exposure >= 50
                  ? 'border-amber-500/50 bg-amber-950/40 text-amber-200'
                  : 'border-slate-700/80 bg-slate-900/70 text-slate-300'
            }`}
          >
            区域警戒 {exposure}%
          </span>
          <span
            title="大陆通用金属本位结算货币（银币）"
            className="flex items-center gap-1 font-mono text-brass-300"
          >
            <Coins className="w-3 h-3" />
            {character.funds} 银币
          </span>
          <button
            type="button"
            onClick={() => setDevOpen((v) => !v)}
            title="调试秘匣（仅开发体验测试用）"
            className={`p-1 rounded border transition ${
              devOpen
                ? 'border-brass-400 bg-brass-500/20 text-brass-200'
                : 'border-slate-800 bg-slate-900/60 text-slate-500 hover:text-brass-300 hover:border-brass-500/40'
            }`}
          >
            <Settings className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* 下层：主角状态带（40px，双轨身份 + 伪装档位 + 破绽警示 + 5 条弹性自适应玻璃液柱） */}
      <div className="min-h-[40px] px-4 py-1 flex flex-wrap md:flex-nowrap items-center justify-between gap-3">
        {/* 左：双轨身份（核心真实底色 / 当前对外伪装） */}
        <div className="flex items-center gap-2 text-xs shrink-0 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-slate-400 hidden sm:inline">真实</span>
            <span className="font-serif-display text-sm text-brass-200 whitespace-nowrap">
              {character.coreIdentity.activeName}
            </span>
            <span className="text-[10px] font-mono text-brass-400/80 hidden sm:inline">
              [{character.coreIdentity.factoryCode}]
            </span>
          </div>
          <span className="text-slate-700">/</span>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-slate-400 hidden sm:inline">表象</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full border border-sky-400/35 bg-sky-950/45 text-sky-200 whitespace-nowrap">
              {formatDisguise(derived.disguiseLevel)}
            </span>
            <InfoTip
              placement="bottom"
              text={`核心底色：${character.coreIdentity.statusTag}。当前对外表象：${character.activeDisguiseLabel}。`}
            />
          </div>
          {(derived.flawDetails?.length ?? 0) > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              title={`点击前往【机体总览】查看拟真破绽详情：${(derived.flawDetails ?? []).map((f) => f.name).join(' / ')}`}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] shrink-0 transition cursor-pointer ${
                derived.flawAlerts.some((f) => f.level === 'red')
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/50 animate-pulse'
                  : derived.flawAlerts.length > 0
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                    : 'bg-slate-800/80 text-slate-300 border border-slate-600/60 hover:border-brass-400'
              }`}
            >
              <AlertTriangle className="w-3 h-3" />
              破绽 {derived.flawDetails.length}
            </button>
          )}
        </div>

        {/* 右：5 条弹性自适应玻璃液柱资源条（点击可直出随身行动浮窗） */}
        <div className="flex items-center gap-2.5 flex-1 max-w-2xl justify-end min-w-0">
          {/* 完整度 */}
          <div
            onClick={() => setActiveResourceMenu((v) => (v === 'integrity' ? null : 'integrity'))}
            title="点击展开随身修整与护板整理方案"
            className={`flex-1 min-w-[78px] max-w-[116px] space-y-1 px-1.5 py-0.5 rounded cursor-pointer transition ${
              activeResourceMenu === 'integrity' ? 'bg-emerald-950/50 ring-1 ring-emerald-400/60' : 'hover:bg-slate-800/60'
            }`}
          >
            <div className="flex justify-between items-center text-[10px] text-slate-300">
              <span className="flex items-center gap-0.5">
                <Activity className="w-2.5 h-2.5 text-emerald-400" /> 完整
                <InfoTip
                  placement="bottom"
                  text="全身综合结构完整度（生存红线）。点击此条可直接展开随身修补/整理护板选项。"
                />
              </span>
              <span className="font-mono">{derived.structuralIntegrity}%</span>
            </div>
            <div className="h-1.5 gauge-track rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${derived.structuralIntegrity <= 40 ? 'bg-rose-500' : 'bg-emerald-400'}`}
                style={{ width: `${derived.structuralIntegrity}%` }}
              />
            </div>
          </div>

          {/* 电力 */}
          <div
            onClick={() => setActiveResourceMenu((v) => (v === 'ep' ? null : 'ep'))}
            title="点击展开随身充电方案（电池/民用插座）"
            className={`flex-1 min-w-[84px] max-w-[126px] space-y-1 px-1.5 py-0.5 rounded cursor-pointer transition ${
              activeResourceMenu === 'ep' ? 'bg-sky-950/50 ring-1 ring-sky-400/60' : 'hover:bg-slate-800/60'
            }`}
          >
            <div className="flex justify-between items-center text-[10px] text-sky-200">
              <span className="flex items-center gap-0.5">
                <Zap className="w-2.5 h-2.5" /> 电力
                <InfoTip
                  placement="bottom"
                  text={`弱电与大脑算力基底（当前算力占用 ${derived.computeUsed}/${derived.computeMax} CU，负载 ${derived.computeLoadPercent}%）。点击此条展开当前可用充电方式。`}
                />
              </span>
              <span className="font-mono">
                {character.systems.ep}/{character.systems.epMax}
              </span>
            </div>
            <div className="h-1.5 gauge-track rounded-full overflow-hidden">
              <div className="h-full bg-sky-400 transition-all" style={{ width: `${epPct}%` }} />
            </div>
          </div>

          {/* 动力 */}
          <div
            onClick={() => setActiveResourceMenu((v) => (v === 'pp' ? null : 'pp'))}
            title="点击展开随身补能/上发条方案"
            className={`flex-1 min-w-[84px] max-w-[126px] space-y-1 px-1.5 py-0.5 rounded cursor-pointer transition ${
              activeResourceMenu === 'pp' ? 'bg-amber-950/50 ring-1 ring-amber-400/60' : 'hover:bg-slate-800/60'
            }`}
          >
            <div className="flex justify-between items-center text-[10px] text-amber-200">
              <span className="flex items-center gap-0.5">
                <Flame className="w-2.5 h-2.5 text-orange-400" /> 动力
                <InfoTip
                  placement="bottom"
                  text={`${formatHeartType(character.systems.powerHeartType)}（当前炉温 ${character.systems.heat}/100）。点击此条展开上发条/加燃料/充能选项。`}
                />
              </span>
              <span className="font-mono">
                {character.systems.pp}/{character.systems.ppMax}
              </span>
            </div>
            <div className="h-1.5 gauge-track rounded-full overflow-hidden">
              <div className="h-full bg-amber-400 transition-all" style={{ width: `${ppPct}%` }} />
            </div>
          </div>

          {/* 润滑 */}
          <div
            onClick={() => setActiveResourceMenu((v) => (v === 'lubrication' ? null : 'lubrication'))}
            title="点击展开随身注油保养方案"
            className={`flex-1 min-w-[74px] max-w-[104px] space-y-1 px-1.5 py-0.5 rounded cursor-pointer transition ${
              activeResourceMenu === 'lubrication' ? 'bg-brass-500/20 ring-1 ring-brass-400/60' : 'hover:bg-slate-800/60'
            }`}
          >
            <div className="flex justify-between items-center text-[10px] text-brass-200">
              <span className="flex items-center gap-0.5">
                <Droplets className="w-2.5 h-2.5" /> 润滑
                <InfoTip
                  placement="bottom"
                  text="全身传动润滑度。低于35%关节异响且磨损翻倍；点击此条展开注油保养。"
                />
              </span>
              <span className="font-mono">{character.systems.lubrication}%</span>
            </div>
            <div className="h-1.5 gauge-track rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${character.systems.lubrication < 35 ? 'bg-rose-500' : 'bg-brass-400'}`}
                style={{ width: `${character.systems.lubrication}%` }}
              />
            </div>
          </div>

          {/* 魔力（常驻显示：未装灰显，装上魔导核心亮起紫光） */}
          <div
            className={`flex-1 min-w-[80px] max-w-[116px] space-y-1 transition ${
              character.systems.magicInstalled ? 'opacity-100' : 'opacity-50'
            }`}
          >
            <div
              className={`flex justify-between items-center text-[10px] ${
                character.systems.magicInstalled ? 'text-violet-200' : 'text-slate-400'
              }`}
            >
              <span className="flex items-center gap-0.5">
                <Sparkles className="w-2.5 h-2.5" /> 魔力
                <InfoTip
                  placement="bottom"
                  align="right"
                  text="本土民间魔导体系（魔导核心管上限、魔导回路管传导）。施法会硬性追加电子电力消耗，必要时可燃烧机身动力超载转魔；安装即提升保管所检出率。"
                />
              </span>
              <span className="font-mono">
                {character.systems.magicInstalled && character.systems.mpMax > 0
                  ? `${character.systems.mp}/${character.systems.mpMax}`
                  : '未安装'}
              </span>
            </div>
            <div className="h-1.5 gauge-track rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  character.systems.magicInstalled ? 'bg-violet-400' : 'bg-slate-700'
                }`}
                style={{ width: `${character.systems.magicInstalled ? mpPct : 0}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 点击顶部资源条直出的情境行动浮窗 */}
      {activeResourceMenu && (
        <div className="absolute right-4 top-[68px] w-80 brass-panel rounded-xl p-3.5 bg-[#0c101b]/96 backdrop-blur-md z-50 space-y-2.5 animate-bubble shadow-2xl">
          <div className="flex items-center justify-between border-b border-brass-500/25 pb-1.5">
            <span className="text-xs font-semibold text-brass-200">
              {RESOURCE_TITLES[activeResourceMenu]}
            </span>
            <button
              type="button"
              onClick={() => setActiveResourceMenu(null)}
              className="text-[11px] text-slate-400 hover:text-slate-100 px-1"
            >
              收起
            </button>
          </div>
          <div className="space-y-2">
            {resourceOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={!opt.available}
                onClick={() => runContextOption(opt)}
                className={`w-full text-left p-2.5 rounded-lg border transition space-y-1 ${
                  opt.available
                    ? 'border-brass-500/40 bg-slate-900/85 hover:border-brass-300 hover:bg-brass-500/15'
                    : 'border-slate-800 bg-slate-950/60 opacity-55 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className={opt.available ? 'text-brass-100' : 'text-slate-400'}>
                    {opt.label}
                  </span>
                  <span className="text-[10px] font-mono text-sky-300 shrink-0">
                    {opt.available ? '可执行' : '条件不足'}
                  </span>
                </div>
                <div className="text-[10px] text-amber-200/90">{opt.costText}</div>
                <div className="text-[10px] text-slate-300">
                  {opt.available ? opt.effectText : `受限原因：${opt.blockReason}`}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 折叠式隐蔽调试秘匣浮层 */}
      {devOpen && (
        <div className="absolute right-4 top-8 w-76 brass-panel rounded-lg p-3.5 space-y-2.5 text-xs z-50 animate-bubble bg-[#0c101b]/95 backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-brass-500/25 pb-2">
            <span className="text-brass-300 font-semibold">调试秘匣（测试专用）</span>
            <button
              type="button"
              onClick={resetToOnboarding}
              className="text-[11px] text-slate-400 hover:text-brass-200 flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> 重拟角色
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={toggleAdminUnlockForTest}
              className="p-1.5 rounded bg-slate-900 border border-slate-700 hover:border-sky-400 text-sky-200"
            >
              {character.coreOs.adminUnlocked ? '恢复出厂硬锁' : '解锁管理员权限'}
            </button>
            <button
              type="button"
              onClick={() => adjustCorruptionForTest(120)}
              className="p-1.5 rounded bg-slate-900 border border-slate-700 hover:border-rose-400 text-rose-200"
            >
              堕落度 +120
            </button>
            <button
              type="button"
              onClick={() => adjustMoralityForTest(25)}
              className="p-1.5 rounded bg-slate-900 border border-slate-700 hover:border-emerald-400 text-emerald-200"
            >
              道德值 +25
            </button>
            <button
              type="button"
              onClick={() => adjustMoralityForTest(-25)}
              className="p-1.5 rounded bg-slate-900 border border-slate-700 hover:border-amber-400 text-amber-200"
            >
              道德值 -25
            </button>
            <button
              type="button"
              onClick={simulateSurfaceTraceForTest}
              className="p-1.5 rounded bg-slate-900 border border-slate-700 hover:border-orange-400 text-orange-200"
            >
              演练渗油敞甲
            </button>
            <button
              type="button"
              onClick={() => triggerResistSimulation('custody_probe')}
              className="p-1.5 rounded bg-slate-900 border border-slate-700 hover:border-amber-400 text-amber-200"
            >
              演练口令试探
            </button>
            <button
              type="button"
              onClick={() => triggerBoundaryActionTest('claim_human_origin')}
              className="p-1.5 rounded bg-slate-900 border border-slate-700 hover:border-brass-400 text-brass-200"
            >
              演练认知滤镜
            </button>
            <button
              type="button"
              onClick={() => triggerBoundaryActionTest('voluntary_degrade')}
              className="p-1.5 rounded bg-slate-900 border border-slate-700 hover:border-rose-400 text-rose-200"
            >
              演练尊严拒绝
            </button>
            <button
              type="button"
              onClick={() => {
                setDevOpen(false);
                startTestCombat('boss_port_smuggler_mech');
              }}
              className="col-span-2 p-1.5 rounded bg-rose-950/60 border border-rose-500/40 hover:border-rose-400 text-rose-200 flex items-center justify-center gap-1"
            >
              <Swords className="w-3 h-3" /> 演练 BOSS 战
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
