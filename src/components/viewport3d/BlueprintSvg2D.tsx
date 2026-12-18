import { useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { getBodyFrameScale } from '../../types/parts';

type XrayLayer = 'clothing' | 'bionic_skin' | 'base_mech' | 'deep_skeleton';

const LAYER_TABS: { id: XrayLayer; label: string }[] = [
  { id: 'clothing', label: '1. 外观着装层' },
  { id: 'bionic_skin', label: '2. 拟真覆层' },
  { id: 'base_mech', label: '3. 主体机械层' },
  { id: 'deep_skeleton', label: '4. 深层骨架/魔导' },
];

export function BlueprintSvg2D() {
  const { character, derived } = useGameStore();
  const [layer, setLayer] = useState<XrayLayer>('deep_skeleton');

  const wearColor = (wear = 0) => {
    if (wear >= 65) return '#f43f5e';
    if (wear >= 35) return '#f59e0b';
    return '#38bdf8';
  };

  const heightScale = getBodyFrameScale(derived.dominantFrame);

  return (
    <div className="w-full h-[460px] rounded-lg border border-brass-500/35 bg-[#090e18] p-3 flex flex-col">
      <div className="flex flex-wrap gap-1.5 mb-2">
        {LAYER_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setLayer(t.id)}
            className={`px-2.5 py-1 rounded text-[11px] font-mono border transition ${
              layer === t.id
                ? 'border-sky-400 bg-sky-950/60 text-sky-200'
                : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 flex items-center justify-center relative overflow-hidden">
        <svg viewBox="0 0 260 360" className="h-full max-h-[380px] w-auto">
          <defs>
            <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1e293b" strokeWidth="0.6" />
            </pattern>
          </defs>
          <rect width="260" height="360" fill="url(#grid)" />

          <g transform={`translate(130, 180) scale(${heightScale}) translate(-130, -180)`}>
            {/* 头部 */}
            <circle
              cx="130"
              cy="56"
              r="24"
              fill={layer === 'bionic_skin' ? '#f3d2be33' : '#0f172a'}
              stroke={wearColor(character.parts.skin_head_neck?.wearPercent)}
              strokeWidth="2"
            />
            {/* 躯干 */}
            <path
              d={`M ${104} 90 L ${156} 90 L ${148 - derived.bodyVolume.waist * 8} 152 L ${
                160 + derived.bodyVolume.hip * 12
              } 195 L ${100 - derived.bodyVolume.hip * 12} 195 L ${
                112 + derived.bodyVolume.waist * 8
              } 152 Z`}
              fill={layer === 'clothing' ? '#33415599' : layer === 'bionic_skin' ? '#f3d2be33' : '#0f172a'}
              stroke={wearColor(character.parts.skin_torso?.wearPercent)}
              strokeWidth="2"
            />
            {/* 左右臂 */}
            <rect
              x="72"
              y="95"
              width="22"
              height="92"
              rx="9"
              fill="#0f172a"
              stroke={wearColor(character.parts.base_arm_left?.wearPercent)}
              strokeWidth="2"
            />
            <rect
              x="166"
              y="95"
              width="22"
              height="92"
              rx="9"
              fill="#0f172a"
              stroke={wearColor(character.parts.base_arm_right?.wearPercent)}
              strokeWidth="2"
            />
            {/* 左右腿 */}
            <rect
              x="102"
              y="202"
              width="22"
              height="120"
              rx="9"
              fill="#0f172a"
              stroke={wearColor(character.parts.base_leg_left?.wearPercent)}
              strokeWidth="2"
            />
            <rect
              x="136"
              y="202"
              width="22"
              height="120"
              rx="9"
              fill="#0f172a"
              stroke={wearColor(character.parts.base_leg_right?.wearPercent)}
              strokeWidth="2"
            />

            {/* 深层核心炉与三大管网透视 */}
            {layer === 'deep_skeleton' && (
              <>
                <line x1="130" y1="80" x2="130" y2="190" stroke="#d4a84f" strokeWidth="3" />
                <circle
                  cx="130"
                  cy="126"
                  r="14"
                  fill={character.systems.heat >= 75 ? '#ef444466' : '#d4a84f44'}
                  stroke={character.systems.heat >= 75 ? '#f43f5e' : '#e6c57a'}
                  strokeWidth="2"
                />
                {character.systems.magicInstalled && (
                  <path
                    d="M 130 62 L 130 126 L 83 140 M 130 126 L 177 140 M 130 126 L 113 280 M 130 126 L 147 280"
                    fill="none"
                    stroke="#a855f7"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                )}
              </>
            )}
          </g>
        </svg>

        <div className="absolute bottom-2 right-2 text-[10px] font-mono text-slate-400 bg-slate-950/80 px-2 py-1 rounded border border-slate-800">
          蓝=完好 · 琥珀=中损 · 红=破皮渗油
        </div>
      </div>
    </div>
  );
}
