import {
  Activity,
  BookOpen,
  Brain,
  Map,
  ScrollText,
  ShieldAlert,
  Shirt,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { CombatPanel } from './components/combat/CombatPanel';
import { CoreOsHud } from './components/hud/CoreOsHud';
import { SoulSealingTerminal } from './components/onboarding/SoulSealingTerminal';
import {
  MindAndProtocolPanel,
  OverviewPanel,
  QuestsAndNpcsPanel,
  ReputationAndArchivePanel,
  StatusAndItemsPanel,
} from './components/tabs/CleanGamePanels';
import { DollInspectionStage } from './components/viewport3d/DollInspectionStage';
import { InteractiveWorldMap } from './components/world/InteractiveWorldMap';
import { MainTabId, useGameStore } from './store/useGameStore';

const SIDE_NAV: { id: MainTabId; label: string; icon: typeof Wrench }[] = [
  { id: 'overview', label: '机体总览', icon: Activity },
  { id: 'status_items', label: '状态与物品', icon: Shirt },
  { id: 'rig_3d', label: '检视与改装', icon: Wrench },
  { id: 'os_corruption', label: '心智与协议', icon: Brain },
  { id: 'world_map', label: '世界地图', icon: Map },
  { id: 'quests_npcs', label: '任务与人脉', icon: ScrollText },
  { id: 'reputation_quests', label: '风评与记忆', icon: BookOpen },
];

export default function App() {
  const {
    hasInitialized,
    activeTab,
    setActiveTab,
    combat,
    boundaryModal,
    dismissBoundaryModal,
    equipPartFromWarehouse,
  } = useGameStore();

  const [bubbleHover, setBubbleHover] = useState(false);
  const [bubbleFading, setBubbleFading] = useState(false);

  // 新气泡弹出时强制重置悬停与淡出状态（修复旧气泡卸载导致 hover 卡死的问题）
  useEffect(() => {
    setBubbleHover(false);
    setBubbleFading(false);
  }, [boundaryModal?.bubbleId]);

  // 非打断式约束气泡：两段式平滑自然淡出（先停留阅读，再 800ms 渐变透明下沉消失，悬停立即暂停并恢复清晰）
  useEffect(() => {
    if (!boundaryModal) return;
    if (bubbleHover) {
      setBubbleFading(false);
      return;
    }
    const stayMs = boundaryModal.canForceOverride ? 6200 : 3600;
    const fadeMs = 800;
    const fadeTimer = window.setTimeout(() => {
      setBubbleFading(true);
    }, stayMs);
    const removeTimer = window.setTimeout(() => {
      dismissBoundaryModal();
    }, stayMs + fadeMs);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(removeTimer);
    };
  }, [boundaryModal, bubbleHover, dismissBoundaryModal]);

  if (!hasInitialized) {
    return <SoulSealingTerminal />;
  }

  return (
    <div className="min-h-screen victorian-bg text-slate-100 flex flex-col">
      {/* 顶部极简黄铜状态带 */}
      <CoreOsHud />

      {/* 主体：左侧竖向雕花导航仪 + 中央沉浸主舞台 */}
      <div className="flex-1 flex max-w-[1600px] w-full mx-auto px-3 md:px-5 py-4 gap-4 relative">
        {!combat && (
          <aside className="w-16 md:w-44 shrink-0 flex flex-col gap-2">
            <div className="brass-panel rounded-xl p-2 flex flex-col gap-1.5">
              {SIDE_NAV.map((item) => {
                const Icon = item.icon;
                const active =
                  activeTab === item.id ||
                  (item.id === 'reputation_quests' && activeTab === 'memory_archive');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex items-center justify-center md:justify-start gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium border transition ${
                      active
                        ? 'border-brass-400/80 bg-brass-500/20 text-brass-100 shadow-[inset_0_0_12px_rgba(212,168,79,0.2)]'
                        : 'border-transparent text-slate-400 hover:text-brass-200 hover:bg-slate-900/60'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-brass-300' : ''}`} />
                    <span className="hidden md:inline tracking-wide">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* 中央主舞台（占屏 ~80%） */}
        <main className="flex-1 min-w-0">
          {combat ? (
            <CombatPanel />
          ) : (
            <>
              {activeTab === 'overview' && <OverviewPanel />}
              {activeTab === 'status_items' && <StatusAndItemsPanel />}
              {activeTab === 'rig_3d' && <DollInspectionStage />}
              {activeTab === 'os_corruption' && <MindAndProtocolPanel />}
              {activeTab === 'world_map' && <InteractiveWorldMap />}
              {activeTab === 'quests_npcs' && <QuestsAndNpcsPanel />}
              {(activeTab === 'reputation_quests' || activeTab === 'memory_archive') && (
                <ReputationAndArchivePanel />
              )}
            </>
          )}
        </main>

        {/* 非打断式沉浸独白气泡（两段式平滑自然淡出 + 悬停暂停 + 特定情境三段渐进强装防线） */}
        {boundaryModal && (
          <div
            key={boundaryModal.bubbleId}
            onMouseEnter={() => setBubbleHover(true)}
            onMouseLeave={() => setBubbleHover(false)}
            className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[92vw] max-w-xl pointer-events-auto transition-all duration-700 ease-out ${
              bubbleFading ? 'opacity-0 translate-y-3 pointer-events-none' : 'opacity-100 translate-y-0 animate-bubble'
            }`}
          >
            <div className="relative rounded-xl border border-brass-400/70 bg-[#111522]/94 backdrop-blur-md px-5 py-4 shadow-[0_16px_48px_rgba(0,0,0,0.75)]">
              <button
                type="button"
                onClick={dismissBoundaryModal}
                aria-label="收起气泡"
                className="absolute top-3 right-3 text-slate-500 hover:text-slate-200 transition"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-rose-300 mb-1.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                {boundaryModal.title}
                <span className="text-[10px] text-slate-500 normal-case tracking-normal">
                  ({bubbleHover ? '已暂停淡出' : '自动淡出中'})
                </span>
              </div>

              <p className="text-sm text-brass-100 leading-relaxed italic pr-5">
                {boundaryModal.monologue}
              </p>

              <div className="mt-2.5 pt-2 border-t border-brass-500/20 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">{boundaryModal.hint}</span>
                {boundaryModal.canForceOverride && boundaryModal.pendingPartId && (
                  <button
                    type="button"
                    onClick={() => equipPartFromWarehouse(boundaryModal.pendingPartId!, true)}
                    className="px-3.5 py-1 rounded text-xs border border-rose-500/75 bg-rose-950/65 hover:bg-rose-900/75 text-rose-200 font-semibold transition"
                  >
                    强行装配
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
