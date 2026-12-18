import { Cpu, Droplets, Flame, ShieldAlert, Sparkles, Swords } from 'lucide-react';
import { COMBAT_SKILL_CATALOG } from '../../engine/combat';
import { useGameStore } from '../../store/useGameStore';
import { DollViewport3D } from '../viewport3d/DollViewport3D';

export function CombatPanel() {
  const {
    combat,
    character,
    derived,
    castCombatSkill,
    endCombatPlayerTurn,
    resolveCombatAiNodeChoice,
    closeCombatAftermath,
    toggleCoreOsMode,
    useMaintenanceAction,
  } = useGameStore();

  if (!combat) return null;

  const enemyHpPct = Math.round((combat.enemyHp / Math.max(1, combat.enemy.hpMax)) * 100);

  return (
    <div className="relative brass-panel rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brass-500/25 pb-2.5">
        <div className="flex items-center gap-2 text-rose-300 font-serif-display text-base">
          <Swords className="w-4 h-4" />
          遭遇战 · 第 {combat.turn} 回合
        </div>
        <div className="flex items-center gap-3 text-xs font-mono">
          <span className="px-2.5 py-1 rounded bg-sky-950/70 border border-sky-400/50 text-sky-200">
            行动点 AP：{combat.ap} / {combat.apMax}
          </span>
          <button
            type="button"
            onClick={() =>
              toggleCoreOsMode(
                character.coreOs.mode === 'combat_overclock' ? 'bionic_normal' : 'combat_overclock'
              )
            }
            className="px-2.5 py-1 rounded border border-brass-500/50 bg-brass-500/15 hover:bg-brass-500/25 text-brass-200 flex items-center gap-1"
          >
            <Cpu className="w-3.5 h-3.5" />
            {character.coreOs.mode === 'combat_overclock' ? '切回拟真态' : '战时静默超频'}
          </button>
          <button
            type="button"
            disabled={character.consumables.lubricantCans <= 0 || character.systems.lubrication >= 95}
            onClick={() => useMaintenanceAction('lubricate')}
            className="px-2.5 py-1 rounded border border-amber-500/50 bg-amber-950/40 hover:bg-amber-900/50 text-amber-200 flex items-center gap-1 disabled:opacity-35"
          >
            <Droplets className="w-3.5 h-3.5" />
            紧急注油 ({character.consumables.lubricantCans})
          </button>
          {character.systems.magicInstalled && (
            <span className="px-2 py-1 rounded border border-violet-500/40 bg-violet-950/40 text-violet-200 flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              MP {character.systems.mp}/{character.systems.mpMax}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 左侧：复用主角 3D 三渲二实时战损状态展示 */}
        <div className="lg:col-span-5">
          <DollViewport3D />
        </div>

        {/* 右侧：敌方 2D 生态卡 + 动态技能栏 + 战斗日志 */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          {/* 敌方 2D 风格化生态卡 */}
          <div className="p-4 rounded-lg border border-rose-500/35 bg-gradient-to-r from-slate-900 via-[#1a1322] to-slate-900">
            <div className="flex justify-between items-start gap-2">
              <div>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">
                  {combat.enemy.rank === 'boss' ? '区域 BOSS' : combat.enemy.rank === 'elite' ? '精英怪' : '普通遭遇'}
                </span>
                <h3 className="text-lg font-bold text-slate-100 mt-1">{combat.enemy.name}</h3>
                <p className="text-xs text-slate-400 mt-0.5">{combat.enemy.description}</p>
              </div>
              <div className="text-right font-mono text-xs">
                <div className="text-rose-300 font-bold text-base">
                  HP {combat.enemyHp} / {combat.enemy.hpMax}
                </div>
                <div className="text-slate-400">
                  ATK {combat.enemy.atk} · DEF {combat.enemy.def}
                </div>
                {combat.enemyBlindedTurns > 0 && (
                  <span className="inline-block mt-1 px-2 py-0.5 rounded bg-amber-500/20 text-amber-200">
                    蒸汽致盲中！
                  </span>
                )}
              </div>
            </div>
            <div className="h-2.5 bg-slate-800 rounded overflow-hidden mt-3">
              <div
                className="h-full bg-gradient-to-r from-rose-600 to-amber-500 transition-all"
                style={{ width: `${enemyHpPct}%` }}
              />
            </div>
          </div>

          {/* 随配装动态生成的技能栏 */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-brass-300">
              当前配装可用战术动作：
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {derived.availableCombatSkills.map((skillId) => {
                const skill = COMBAT_SKILL_CATALOG[skillId];
                if (!skill) return null;
                return (
                  <button
                    key={skill.id}
                    type="button"
                    disabled={combat.ap < skill.apCost || Boolean(combat.aftermath)}
                    onClick={() => castCombatSkill(skill.id)}
                    className="text-left p-2.5 rounded-lg border border-brass-500/35 bg-slate-900/90 hover:border-brass-400 hover:bg-slate-800/90 disabled:opacity-40 transition"
                  >
                    <div className="flex justify-between items-center text-xs font-bold">
                      <span className="text-slate-100 flex items-center gap-1">
                        {skill.category === 'magic' && <Sparkles className="w-3.5 h-3.5 text-violet-400" />}
                        {skill.heatDelta < 0 && <Flame className="w-3.5 h-3.5 text-sky-400" />}
                        {skill.name}
                      </span>
                      <span className="font-mono text-[10px] text-sky-300">{skill.apCost} AP</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">{skill.description}</p>
                    <div className="text-[10px] font-mono text-slate-300 mt-1 flex flex-wrap gap-2">
                      <span>EP -{skill.epCost}</span>
                      <span>PP -{skill.ppCost}</span>
                      {skill.mpCost > 0 && <span className="text-violet-300">MP -{skill.mpCost}</span>}
                      <span className={skill.heatDelta > 0 ? 'text-orange-300' : 'text-sky-300'}>
                        热量 {skill.heatDelta >= 0 ? `+${skill.heatDelta}` : skill.heatDelta}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={Boolean(combat.aftermath) || Boolean(combat.pendingAiNode)}
                onClick={endCombatPlayerTurn}
                className="px-5 py-2 rounded-lg bg-gradient-to-r from-rose-700 to-amber-700 hover:from-rose-600 hover:to-amber-600 text-white text-xs font-bold disabled:opacity-40"
              >
                结束我方回合（敌方行动）
              </button>
            </div>
          </div>

          {/* 战斗实时日志 */}
          <div className="flex-1 min-h-[120px] max-h-[160px] overflow-y-auto p-3 rounded bg-slate-950 border border-slate-800 font-mono text-[11px] space-y-1 text-slate-300">
            {combat.combatLog.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
        </div>
      </div>

      {/* 战中 AI 戏剧转折节点剧场浮层 */}
      {combat.pendingAiNode && (
        <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="max-w-lg w-full border border-rose-500/70 bg-[#121625] rounded-xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
              <ShieldAlert className="w-5 h-5" />
              {combat.pendingAiNode.title}
            </div>
            <p className="text-sm text-slate-200 leading-relaxed italic border-l-2 border-brass-400 pl-3">
              {combat.pendingAiNode.narrativePreview}
            </p>
            <div className="space-y-2">
              {combat.pendingAiNode.choices.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => resolveCombatAiNodeChoice(ch.id)}
                  className="w-full text-left p-3 rounded-lg border border-brass-500/40 bg-slate-900 hover:border-brass-300 transition"
                >
                  <div className="text-xs font-bold text-brass-200">{ch.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{ch.effectHint}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 战后结算摘要 */}
      {combat.aftermath && (
        <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-sm flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="max-w-md w-full brass-panel rounded-xl p-6 space-y-4">
            <div className="font-serif-display text-lg text-brass-200">
              战斗胜利 · {combat.aftermath.enemyName}已击溃
            </div>
            <div className="text-xs space-y-1.5 text-slate-300 bg-slate-950/70 border border-brass-500/25 rounded p-3.5">
              <div>历经回合：{combat.aftermath.turnsElapsed} 回合</div>
              <div>动用招式：{combat.aftermath.signatureSkillsUsed.join('、') || '常规格斗'}</div>
              <div>受损部位：{combat.aftermath.damagedParts.join('、') || '无明显破损'}</div>
              <div>
                战后余热：{combat.aftermath.finalHeat}/100 · 剩余动力：{combat.aftermath.finalPp}
              </div>
            </div>
            <button
              type="button"
              onClick={closeCombatAftermath}
              className="w-full py-2 rounded-md brass-btn font-semibold text-xs"
            >
              收起战利品，继续探索
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
