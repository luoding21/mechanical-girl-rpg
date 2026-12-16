import {
  BookOpen,
  Brain,
  Map,
  ScrollText,
  ShieldAlert,
  Shirt,
  Wrench,
  X,
} from 'lucide-react';
import { CombatPanel } from './components/combat/CombatPanel';
import { CoreOsHud } from './components/hud/CoreOsHud';
import { SoulSealingTerminal } from './components/onboarding/SoulSealingTerminal';
import {
  MindAndProtocolPanel,
  QuestsAndNpcsPanel,
  ReputationAndArchivePanel,
  StatusAndWardrobePanel,
} from './components/tabs/CleanGamePanels';
import { DollInspectionStage } from './components/viewport3d/DollInspectionStage';
import { InteractiveWorldMap } from './components/world/InteractiveWorldMap';
import { MainTabId, useGameStore } from './store/useGameStore';

const SIDE_NAV: { id: MainTabId; label: string; icon: typeof Wrench }[] = [
  { id: 'rig_3d', label: '检视与改装', icon: Wrench },
  { id: 'status_items', label: '状态与着装', icon: Shirt },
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
                  (item.id === 'status_items' && activeTab === 'overview') ||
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
              {activeTab === 'rig_3d' && <DollInspectionStage />}
              {(activeTab === 'status_items' || activeTab === 'overview') && (
                <StatusAndWardrobePanel />
              )}
              {activeTab === 'os_corruption' && <MindAndProtocolPanel />}
              {activeTab === 'world_map' && <InteractiveWorldMap />}
              {activeTab === 'quests_npcs' && <QuestsAndNpcsPanel />}
              {(activeTab === 'reputation_quests' || activeTab === 'memory_archive') && (
                <ReputationAndArchivePanel />
              )}
            </>
          )}
        </main>

        {/* 非打断式沉浸独白气泡（彻底告别生硬黑屏弹窗） */}
        {boundaryModal && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[92vw] max-w-xl pointer-events-auto animate-bubble">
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
                    className="px-3 py-1 rounded text-xs border border-rose-500/70 bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 font-medium transition"
                  >
                    执意强装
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
