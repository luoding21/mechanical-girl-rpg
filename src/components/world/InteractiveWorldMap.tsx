import {
  ArrowLeft,
  Building2,
  LocateFixed,
  Minus,
  Plus,
  Sparkles,
  Store,
  Swords,
  X,
} from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import { REGION_RULE_CARDS } from '../../data/regions';
import { getExposureAlertLevel } from '../../engine/exposure';
import { useGameStore } from '../../store/useGameStore';
import { BuildingNode, CityNode, DistrictNode, RegionId } from '../../types/world';

interface RegionGeo {
  id: RegionId;
  x: number;
  y: number;
  label: string;
  accent: string;
}

const ATLAS = { width: 1586, height: 992, centerX: 793, centerY: 496 } as const;

const REGION_GEOS: RegionGeo[] = [
  { id: 'federation', x: 248, y: 488, label: 'R02 文明联邦', accent: '#38bdf8' },
  { id: 'port_nation', x: 792, y: 652, label: 'R01 独立港口国', accent: '#e6c57a' },
  { id: 'empire', x: 1310, y: 478, label: 'R03 独裁帝国', accent: '#f43f5e' },
  { id: 'dwarf_mountains', x: 330, y: 258, label: 'R04 矮人山脉', accent: '#f59e0b' },
  { id: 'elf_forest', x: 872, y: 208, label: 'R05 精灵密林', accent: '#34d399' },
  { id: 'orc_wasteland', x: 1248, y: 214, label: 'R06 北方荒原', accent: '#a78bfa' },
];

function clampPanToBounds(
  pan: { x: number; y: number },
  zoom: number,
  rect: { width: number; height: number }
) {
  const coverScale = Math.max(rect.width / ATLAS.width, rect.height / ATLAS.height);
  const maxX = Math.max(0, (ATLAS.width * coverScale * zoom - rect.width) / 2);
  const maxY = Math.max(0, (ATLAS.height * coverScale * zoom - rect.height) / 2);
  return {
    x: Math.max(-maxX, Math.min(maxX, pan.x)),
    y: Math.max(-maxY, Math.min(maxY, pan.y)),
  };
}

/** 右键呼出的轻巧地区详情浮卡载荷 */
interface ContextInfoCard {
  x: number;
  y: number;
  title: string;
  code: string;
  badge: string;
  summary: string;
  extraTags?: string[];
  actionLabel?: string;
  onAction?: () => void;
}

export interface InteractiveWorldMapProps {
  mode?: 'explore' | 'select_start';
  selectedStartRegion?: RegionId;
  selectedStartSubZone?: string;
  onSelectStart?: (regionId: RegionId, districtId: string) => void;
}

export function InteractiveWorldMap({
  mode = 'explore',
  selectedStartRegion,
  selectedStartSubZone,
  onSelectStart,
}: InteractiveWorldMapProps) {
  const {
    world,
    travelToRegion,
    moveToLocation,
    enterBuildingInterior,
    advanceInteriorNode,
    exitInterior,
    useMaintenanceAction,
  } = useGameStore();

  /**
   * 逐层隐显状态机（彻底消灭文字重叠遮挡！）
   * level 1: 国家/种族
   * level 2: 市级/异族聚落（隐藏国家大标签）
   * level 3: 区级/聚落片区（隐藏市级标签）
   * level 4: 街道与建筑群（隐藏区级标签，中小建筑为功能单元，大型建筑进入第5层内部图）
   */
  const [mapLevel, setMapLevel] = useState<1 | 2 | 3 | 4>(() => {
    if (mode === 'select_start') return 1;
    if (world.currentDistrictId) return 4;
    if (world.currentCityId) return 3;
    return 1;
  });
  const [focusRegionId, setFocusRegionId] = useState<RegionId>(
    selectedStartRegion ?? world.currentRegionId
  );
  const [focusCityId, setFocusCityId] = useState<string>(world.currentCityId);
  const [focusDistrictId, setFocusDistrictId] = useState<string>(
    selectedStartSubZone ?? world.currentDistrictId
  );

  const jumpToCurrentLocation = () => {
    setFocusRegionId(world.currentRegionId);
    setFocusCityId(world.currentCityId);
    setFocusDistrictId(world.currentDistrictId);
    setMapLevel(world.currentDistrictId ? 4 : world.currentCityId ? 3 : 1);
    setContextCard(null);
  };

  const [zoom, setZoom] = useState(1.02);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [contextCard, setContextCard] = useState<ContextInfoCard | null>(null);
  const [activeUtilityBuilding, setActiveUtilityBuilding] = useState<BuildingNode | null>(null);

  const mapRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const regionCard = REGION_RULE_CARDS[focusRegionId];
  const focusCity: CityNode | undefined = useMemo(
    () => regionCard.cities.find((c) => c.id === focusCityId) ?? regionCard.cities[0],
    [regionCard, focusCityId]
  );
  const focusDistrict: DistrictNode | undefined = useMemo(
    () => focusCity?.districts.find((d) => d.id === focusDistrictId) ?? focusCity?.districts[0],
    [focusCity, focusDistrictId]
  );

  const focusAtlasPoint = (atlasX: number, atlasY: number, targetZoom: number) => {
    const rect = mapRef.current?.getBoundingClientRect();
    setZoom(targetZoom);
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const coverScale = Math.max(rect.width / ATLAS.width, rect.height / ATLAS.height);
    const nextPan = {
      x: -(atlasX - ATLAS.centerX) * coverScale * targetZoom,
      y: -(atlasY - ATLAS.centerY) * coverScale * targetZoom,
    };
    setPan(clampPanToBounds(nextPan, targetZoom, rect));
  };

  const openContextAtEvent = (e: React.MouseEvent, payload: Omit<ContextInfoCard, 'x' | 'y'>) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = mapRef.current?.getBoundingClientRect();
    const relX = rect ? Math.min(rect.width - 290, Math.max(12, e.clientX - rect.left + 12)) : 40;
    const relY = rect ? Math.min(rect.height - 200, Math.max(12, e.clientY - rect.top + 12)) : 40;
    setContextCard({ ...payload, x: relX, y: relY });
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (mapLevel >= 3) return;
    e.preventDefault();
    const nextZoom = Number(Math.max(1, Math.min(2.4, zoom - e.deltaY * 0.0014)).toFixed(2));
    const rect = mapRef.current?.getBoundingClientRect();
    setZoom(nextZoom);
    if (rect) setPan((prev) => clampPanToBounds(prev, nextZoom, rect));
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || mapLevel >= 3) return;
    setContextCard(null);
    draggingRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current.active) return;
    const nextPan = {
      x: draggingRef.current.origX + (e.clientX - draggingRef.current.startX),
      y: draggingRef.current.origY + (e.clientY - draggingRef.current.startY),
    };
    const rect = mapRef.current?.getBoundingClientRect();
    setPan(rect ? clampPanToBounds(nextPan, zoom, rect) : nextPan);
  };

  const handlePointerUp = () => {
    draggingRef.current.active = false;
  };

  const resetToContinent = () => {
    setMapLevel(1);
    setZoom(1.02);
    setPan({ x: 0, y: 0 });
    setContextCard(null);
    setActiveUtilityBuilding(null);
  };

  const stepBack = () => {
    setContextCard(null);
    setActiveUtilityBuilding(null);
    if (mapLevel === 4) setMapLevel(3);
    else if (mapLevel === 3) setMapLevel(2);
    else resetToContinent();
  };

  // ================= 第 5 层：大型建筑内部图（剧情功能向 / 探索战斗向双类） =================
  if (mode === 'explore' && world.activeInterior) {
    const interior = world.activeInterior;
    const currentNode = interior.nodes.find((n) => n.id === interior.currentNodeId);
    const isStory = interior.kind === 'story_facility';

    return (
      <div className="relative w-full h-[calc(100vh-128px)] min-h-[540px] brass-panel rounded-xl p-6 flex flex-col justify-between overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brass-500/25 pb-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.18em] flex items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded border text-[10px] ${
                  isStory
                    ? 'border-sky-400/50 bg-sky-950/50 text-sky-200'
                    : 'border-rose-400/50 bg-rose-950/50 text-rose-200'
                }`}
              >
                {isStory ? '第 5 层 · 剧情功能建筑内部图' : '第 5 层 · 探索战斗迷宫内部图'}
              </span>
            </div>
            <h2 className="font-serif-display text-2xl text-brass-200 mt-1">{interior.name}</h2>
            <p className="text-xs text-slate-400 mt-0.5">{interior.description}</p>
          </div>
          <button type="button" onClick={exitInterior} className="brass-btn px-4 py-1.5 rounded text-xs">
            ← 离开建筑返回街区
          </button>
        </div>

        <div className="flex-1 flex items-center justify-center overflow-x-auto py-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-5 w-full max-w-5xl items-center">
            {[0, 1, 2, 3].map((depth) => {
              const colNodes = interior.nodes.filter((n) => n.depth === depth);
              if (colNodes.length === 0) return null;
              return (
                <div key={depth} className="space-y-4">
                  {colNodes.map((node) => {
                    const isCurrent = node.id === interior.currentNodeId;
                    const canAdvance = Boolean(currentNode?.nextIds.includes(node.id));
                    return (
                      <div
                        key={node.id}
                        className={`p-4 rounded-lg border transition ${
                          isCurrent
                            ? 'border-brass-300 bg-brass-500/18 shadow-[0_0_20px_rgba(212,168,79,0.25)]'
                            : node.cleared
                              ? 'border-emerald-500/35 bg-emerald-950/20 opacity-85'
                              : canAdvance
                                ? 'border-sky-400/80 bg-sky-950/30 hover:bg-sky-900/35'
                                : 'border-slate-800/80 bg-[#0c1018]/70 opacity-45'
                        }`}
                      >
                        <div className="text-[10px] font-mono text-brass-300">{node.code}</div>
                        <div className="font-serif-display text-sm text-brass-100 mt-0.5">
                          {node.title}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                          {node.description}
                        </p>
                        {node.actionHint && (
                          <div className="text-[10px] text-sky-300 mt-1.5">{node.actionHint}</div>
                        )}
                        {canAdvance && (
                          <button
                            type="button"
                            onClick={() => advanceInteriorNode(node.id)}
                            className="w-full mt-3 py-1.5 rounded brass-btn text-xs font-semibold"
                          >
                            {isStory ? '前往此房间' : '推进至此节点'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const containerHeight =
    mode === 'select_start' ? 'h-[320px]' : 'h-[calc(100vh-128px)] min-h-[540px]';

  return (
    <div
      className={`relative w-full ${containerHeight} brass-panel rounded-xl overflow-hidden select-none`}
      onClick={() => setContextCard(null)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* ================= 第 1 / 2 层：手绘大陆底图（国家/种族 → 市级聚落，逐层互斥隐藏！） ================= */}
      {mapLevel <= 2 && (
        <div
          ref={mapRef}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="w-full h-full cursor-grab active:cursor-grabbing bg-[#0b0e16]"
        >
          <svg
            viewBox={`0 0 ${ATLAS.width} ${ATLAS.height}`}
            preserveAspectRatio="xMidYMid slice"
            className="w-full h-full transition-transform duration-300 ease-out"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
          >
            <image href="/atlas.webp" width={ATLAS.width} height={ATLAS.height} opacity="0.9" />

            {/* 第 1 层：仅在 level === 1 显示国家/种族，进入第 2 层自动完全隐藏！ */}
            {mapLevel === 1 &&
              REGION_GEOS.map((geo) => {
                const rc = REGION_RULE_CARDS[geo.id];
                const disabledInStart = mode === 'select_start' && !rc.canStartHere;
                const isHere = mode === 'explore' && world.currentRegionId === geo.id;
                const exp = world.regionalExposure[geo.id];
                const alert = getExposureAlertLevel(exp);

                return (
                  <g
                    key={geo.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (disabledInStart) return;
                      setFocusRegionId(geo.id);
                      const firstCity = rc.cities.find((c) =>
                        mode === 'select_start' ? c.canStartHere : true
                      ) ?? rc.cities[0];
                      if (firstCity) setFocusCityId(firstCity.id);
                      setMapLevel(2);
                      focusAtlasPoint(geo.x, geo.y, 1.65);
                    }}
                    onContextMenu={(e) =>
                      openContextAtEvent(e, {
                        title: rc.name,
                        code: rc.code,
                        badge: rc.faction === 'human_south' ? '南部人类政权' : '北方异族领地',
                        summary: rc.summary,
                        extraTags: [
                          `警戒 ${exp}% (${alert.label})`,
                          `魔力 ${rc.ambientMagicFactor}x`,
                          ...rc.ruleTags.slice(0, 2),
                        ],
                        actionLabel:
                          mode === 'explore' && world.currentRegionId !== geo.id
                            ? '启程前往此国（耗时 2 日）'
                            : undefined,
                        onAction: () => {
                          travelToRegion(geo.id);
                          setContextCard(null);
                        },
                      })
                    }
                    className={disabledInStart ? 'opacity-35 cursor-not-allowed' : 'cursor-pointer'}
                  >
                    <circle
                      cx={geo.x}
                      cy={geo.y}
                      r={isHere ? 18 : 14}
                      fill="rgba(12,16,26,0.75)"
                      stroke={isHere ? '#38bdf8' : geo.accent}
                      strokeWidth={isHere ? 4 : 2.5}
                    />
                    <text
                      x={geo.x}
                      y={geo.y - 24}
                      textAnchor="middle"
                      fill="#ffedb6"
                      fontSize="24"
                      fontWeight="700"
                      style={{ paintOrder: 'stroke', stroke: '#090c13', strokeWidth: 5 }}
                    >
                      {geo.label}
                    </text>
                  </g>
                );
              })}

            {/* 第 2 层：仅显示选中国家下辖的市/异族聚落（国家大标签已隐藏，零遮挡！） */}
            {mapLevel === 2 &&
              regionCard.cities.map((city) => {
                const disabledCity = mode === 'select_start' && !city.canStartHere;
                const isHereCity = mode === 'explore' && world.currentCityId === city.id;
                return (
                  <g
                    key={city.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (disabledCity) return;
                      setFocusCityId(city.id);
                      const firstDist = city.districts[0];
                      if (firstDist) setFocusDistrictId(firstDist.id);
                      setMapLevel(3);
                      setContextCard(null);
                    }}
                    onContextMenu={(e) =>
                      openContextAtEvent(e, {
                        title: city.name,
                        code: city.code,
                        badge: city.cityTierTag,
                        summary: city.summary,
                        extraTags: [`下辖 ${city.districts.length} 个片区`, `所属 ${regionCard.name}`],
                        actionLabel:
                          mode === 'explore'
                            ? '前往此市'
                            : !disabledCity
                              ? '选定此市起航'
                              : undefined,
                        onAction: () => {
                          if (mode === 'explore') {
                            travelToRegion(focusRegionId, city.id);
                          } else if (onSelectStart && city.districts[0]) {
                            onSelectStart(focusRegionId, city.districts[0].id);
                          }
                          setContextCard(null);
                        },
                      })
                    }
                    className={disabledCity ? 'opacity-35 cursor-not-allowed' : 'cursor-pointer'}
                  >
                    <circle
                      cx={city.x}
                      cy={city.y}
                      r={isHereCity ? 13 : 10}
                      fill={isHereCity ? '#38bdf8' : '#e6c57a'}
                      stroke="#090c13"
                      strokeWidth="3"
                    />
                    <text
                      x={city.x}
                      y={city.y - 18}
                      textAnchor="middle"
                      fill="#fff7df"
                      fontSize="18"
                      fontWeight="700"
                      style={{ paintOrder: 'stroke', stroke: '#090c13', strokeWidth: 4 }}
                    >
                      {city.code} {city.name}
                    </text>
                    <text
                      x={city.x}
                      y={city.y + 24}
                      textAnchor="middle"
                      fill="#7dd3fc"
                      fontSize="12"
                      style={{ paintOrder: 'stroke', stroke: '#090c13', strokeWidth: 3 }}
                    >
                      [{city.cityTierTag}]
                    </text>
                  </g>
                );
              })}
          </svg>
        </div>
      )}

      {/* ================= 第 3 层：市级区划视图（市级隐藏，清爽呈现下辖区/片区） ================= */}
      {mapLevel === 3 && focusCity && (
        <div
          ref={mapRef}
          className="relative w-full h-full bg-[#0b1019] p-8 flex items-center justify-center"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 50%, rgba(212,168,79,0.12), transparent 65%), linear-gradient(rgba(212,168,79,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(212,168,79,0.05) 1px, transparent 1px)',
            backgroundSize: '100% 100%, 40px 40px, 40px 40px',
          }}
        >
          {focusCity.districts.map((dist) => {
            const disabledDist = mode === 'select_start' && !dist.canStartHere;
            const isSelected =
              mode === 'select_start'
                ? selectedStartSubZone === dist.id
                : world.currentDistrictId === dist.id;
            return (
              <div
                key={dist.id}
                style={{ left: `${dist.px}%`, top: `${dist.py}%` }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (disabledDist) return;
                  setFocusDistrictId(dist.id);
                  if (mode === 'select_start' && onSelectStart) {
                    onSelectStart(focusRegionId, dist.id);
                  } else {
                    setMapLevel(4);
                  }
                }}
                onContextMenu={(e) =>
                  openContextAtEvent(e, {
                    title: dist.name,
                    code: dist.code,
                    badge: dist.roleTag,
                    summary: dist.summary,
                    extraTags: [`含 ${dist.buildings.length} 处主要街道建筑`],
                    actionLabel:
                      mode === 'select_start' && !disabledDist
                        ? '设为起航片区'
                        : mode === 'explore'
                          ? '进入此区街景'
                          : undefined,
                    onAction: () => {
                      setFocusDistrictId(dist.id);
                      if (mode === 'select_start' && onSelectStart) {
                        onSelectStart(focusRegionId, dist.id);
                      } else {
                        setMapLevel(4);
                      }
                      setContextCard(null);
                    },
                  })
                }
                className={`absolute -translate-x-1/2 -translate-y-1/2 px-4 py-3 rounded-xl border backdrop-blur-md transition cursor-pointer min-w-[180px] text-center ${
                  disabledDist
                    ? 'opacity-35 cursor-not-allowed border-slate-800 bg-slate-900/60'
                    : isSelected
                      ? 'border-sky-400 bg-sky-950/65 shadow-[0_0_24px_rgba(56,189,248,0.28)]'
                      : 'border-brass-500/55 bg-[#121725]/90 hover:border-brass-300 hover:scale-105'
                }`}
              >
                <div className="text-[10px] font-mono text-brass-300">{dist.code}</div>
                <div className="font-serif-display text-sm text-slate-100 mt-0.5">{dist.name}</div>
                <div className="text-[10px] text-sky-300 mt-1">{dist.roleTag}</div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================= 第 4 层：区级街道与建筑群视图（中小功能建筑 vs 大型内部图建筑） ================= */}
      {mapLevel === 4 && focusDistrict && (
        <div
          ref={mapRef}
          className="relative w-full h-full bg-[#090e16]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(56,189,248,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.06) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        >
          {/* 模拟街区道路线条 */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-30">
            <line x1="15%" y1="50%" x2="85%" y2="50%" stroke="#e6c57a" strokeWidth="2" strokeDasharray="6 6" />
            <line x1="50%" y1="18%" x2="50%" y2="85%" stroke="#e6c57a" strokeWidth="2" strokeDasharray="6 6" />
          </svg>

          {focusDistrict.buildings.map((b) => {
            const isLargeStory = b.category === 'interior_story';
            const isLargeExplore = b.category === 'interior_explore';
            const isHere = world.currentLocationId === b.id;

            return (
              <div
                key={b.id}
                style={{ left: `${b.px}%`, top: `${b.py}%` }}
                onClick={(e) => {
                  e.stopPropagation();
                  if ((isLargeStory || isLargeExplore) && b.interiorTemplateId) {
                    enterBuildingInterior(b.interiorTemplateId, b.id);
                  } else {
                    moveToLocation(b.id);
                    setActiveUtilityBuilding(b);
                  }
                }}
                onContextMenu={(e) =>
                  openContextAtEvent(e, {
                    title: b.name,
                    code: b.code,
                    badge: b.functionalNote,
                    summary: b.description,
                    actionLabel:
                      isLargeStory || isLargeExplore ? '进入建筑内部地图' : '前往此功能单元',
                    onAction: () => {
                      if ((isLargeStory || isLargeExplore) && b.interiorTemplateId) {
                        enterBuildingInterior(b.interiorTemplateId, b.id);
                      } else {
                        moveToLocation(b.id);
                        setActiveUtilityBuilding(b);
                      }
                      setContextCard(null);
                    },
                  })
                }
                className={`absolute -translate-x-1/2 -translate-y-1/2 p-3 rounded-xl border backdrop-blur-md cursor-pointer transition hover:scale-105 min-w-[175px] ${
                  isLargeExplore
                    ? 'border-rose-400/75 bg-rose-950/60 text-rose-100'
                    : isLargeStory
                      ? 'border-brass-400/80 bg-brass-500/20 text-brass-100'
                      : isHere
                        ? 'border-sky-400 bg-sky-950/60 text-sky-100'
                        : 'border-slate-700 bg-[#121725]/90 text-slate-200 hover:border-sky-400/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono opacity-80">
                  <span className="flex items-center gap-1.5">
                    {b.code}
                    {isHere && (
                      <span className="px-1.5 py-0.5 rounded-full bg-sky-500/25 border border-sky-400 text-sky-200 font-sans animate-pulse">
                        ● 当前在此
                      </span>
                    )}
                  </span>
                  {isLargeExplore ? (
                    <Swords className="w-3.5 h-3.5 text-rose-300" />
                  ) : isLargeStory ? (
                    <Building2 className="w-3.5 h-3.5 text-brass-300" />
                  ) : (
                    <Store className="w-3.5 h-3.5 text-sky-300" />
                  )}
                </div>
                <div className="font-serif-display text-xs font-bold mt-1">{b.name}</div>
                <div className="text-[10px] opacity-75 mt-0.5">
                  {isLargeExplore
                    ? '大型探索地点 · 点击进内部图'
                    : isLargeStory
                      ? '大型剧情建筑 · 点击进内部图'
                      : '中小型功能单元 · 点击交互'}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================= 左上角：层级面包屑与精简控制条（零遮挡！） ================= */}
      <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 bg-[#0c101b]/90 backdrop-blur-md border border-brass-500/35 rounded-lg px-2.5 py-1.5 z-20 text-xs">
        {mapLevel > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              stepBack();
            }}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-brass-500/20 hover:bg-brass-500/35 text-brass-200"
          >
            <ArrowLeft className="w-3 h-3" /> 返回上级
          </button>
        )}
        <span className="font-mono text-[11px] text-slate-300 flex items-center gap-1">
          <button type="button" onClick={resetToContinent} className="hover:text-brass-300">
            大陆
          </button>
          {mapLevel >= 2 && (
            <>
              <span className="text-slate-600">›</span>
              <button
                type="button"
                onClick={() => setMapLevel(2)}
                className="text-brass-300 hover:underline"
              >
                {regionCard.code} {regionCard.name}
              </button>
            </>
          )}
          {mapLevel >= 3 && focusCity && (
            <>
              <span className="text-slate-600">›</span>
              <button
                type="button"
                onClick={() => setMapLevel(3)}
                className="text-sky-300 hover:underline"
              >
                {focusCity.code} {focusCity.name}
              </button>
            </>
          )}
          {mapLevel >= 4 && focusDistrict && (
            <>
              <span className="text-slate-600">›</span>
              <span className="text-emerald-300">
                {focusDistrict.code} {focusDistrict.name}
              </span>
            </>
          )}
        </span>

        {mode === 'explore' && (
          <button
            type="button"
            onClick={jumpToCurrentLocation}
            title="回到当前所在精确位置"
            className="ml-2 pl-2 border-l border-slate-700 text-sky-300 hover:text-sky-100 flex items-center gap-1"
          >
            <LocateFixed className="w-3.5 h-3.5" /> 定位
          </button>
        )}

        {mapLevel <= 2 && (
          <div className="flex items-center gap-1 ml-2 pl-2 border-l border-slate-700">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.25).toFixed(2))))}
              className="p-0.5 hover:text-brass-200"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
              className="p-0.5 hover:text-brass-200"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={resetToContinent} className="p-0.5 hover:text-brass-200">
              <LocateFixed className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* 底部极细操作提示（不挡图！） */}
      <div className="absolute bottom-2.5 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none z-10">
        <span className="text-[11px] bg-[#0c101b]/82 backdrop-blur px-2.5 py-1 rounded border border-brass-500/25 text-slate-300">
          {mode === 'select_start'
            ? `已选起航：${regionCard.code} ${regionCard.name}${focusCity ? ` › ${focusCity.name}` : ''}${focusDistrict ? ` › ${focusDistrict.code} ${focusDistrict.name}` : ''}`
            : '左键单击逐层放大进入 · 右键单击查看地区详情卡'}
        </span>
      </div>

      {/* ================= 右键呼出的轻巧地区详情浮卡（按需浮现，零常驻遮挡） ================= */}
      {contextCard && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{ left: contextCard.x, top: contextCard.y }}
          className="absolute w-72 brass-panel rounded-xl p-4 bg-[#0d111d]/96 backdrop-blur-md z-40 space-y-2.5 animate-bubble shadow-2xl"
        >
          <button
            type="button"
            onClick={() => setContextCard(null)}
            className="absolute top-3 right-3 text-slate-500 hover:text-slate-200"
          >
            <X className="w-3.5 h-3.5" />
          </button>
          <div>
            <div className="text-[10px] font-mono text-brass-400">
              {contextCard.code} · {contextCard.badge}
            </div>
            <h4 className="font-serif-display text-base text-brass-200 mt-0.5">
              {contextCard.title}
            </h4>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{contextCard.summary}</p>
          {contextCard.extraTags && (
            <div className="flex flex-wrap gap-1.5">
              {contextCard.extraTags.map((t) => (
                <span
                  key={t}
                  className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-sky-200"
                >
                  {t}
                </span>
              ))}
            </div>
          )}
          {contextCard.actionLabel && contextCard.onAction && (
            <button
              type="button"
              onClick={contextCard.onAction}
              className="w-full py-1.5 rounded brass-btn text-xs font-semibold"
            >
              {contextCard.actionLabel}
            </button>
          )}
        </div>
      )}

      {/* ================= 中小型建筑功能单元轻巧交互浮层（无内部图，直接购物/充能/休整） ================= */}
      {activeUtilityBuilding && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-12 right-4 w-80 brass-panel rounded-xl p-4 bg-[#0d111d]/95 backdrop-blur-md z-30 space-y-3 animate-bubble"
        >
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[10px] font-mono text-sky-300">{activeUtilityBuilding.code}</div>
              <h4 className="font-serif-display text-base text-brass-200">
                {activeUtilityBuilding.name}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setActiveUtilityBuilding(null)}
              className="text-slate-500 hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{activeUtilityBuilding.description}</p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {activeUtilityBuilding.category === 'utility_inn' && (
              <>
                <button
                  type="button"
                  onClick={() => useMaintenanceAction('recharge_ep')}
                  className="brass-btn py-1.5 rounded"
                >
                  弱电慢充 (满 EP)
                </button>
                <button
                  type="button"
                  onClick={() => useMaintenanceAction('wind_or_charge')}
                  className="brass-btn py-1.5 rounded"
                >
                  上链 / 补能 (满 PP)
                </button>
              </>
            )}
            {activeUtilityBuilding.category === 'utility_shop' && (
              <button
                type="button"
                onClick={() => useMaintenanceAction('lubricate')}
                className="col-span-2 brass-btn py-1.5 rounded"
              >
                现场购买润滑与保养服务
              </button>
            )}
            {activeUtilityBuilding.category === 'utility_tavern' && (
              <div className="col-span-2 text-[11px] text-amber-200 bg-amber-950/35 border border-amber-500/30 rounded p-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                此处可打探区域情报、购买伪造凭证或触发 AI 剧情交涉。
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
