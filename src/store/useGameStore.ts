import { create } from 'zustand';
import { ENEMY_CATALOG } from '../data/enemies';
import {
  createInitialWorldState,
  createInteriorMapByTemplate,
  REGION_RULE_CARDS,
} from '../data/regions';
import { CharacterCreationConfig, createInitialCharacter } from '../data/starterParts';
import { BoundaryDecision, checkActionBoundary, checkInstallBoundary } from '../engine/boundary';
import { createCombatSession, executePlayerSkill, resolveEnemyTurn } from '../engine/combat';
import { calculateExposureDelta, decayRegionalExposure } from '../engine/exposure';
import { applyCorruptionDelta, CommandAuthority, performResistCheck, ResistCheckResult } from '../engine/resist';
import { computeDerivedStats } from '../engine/stats';
import { advanceTurnSystems } from '../engine/systems';
import { CharacterState, CoreOsMode, DerivedCharacterStats } from '../types/character';
import { ActiveCombatState } from '../types/combat';
import { AccessoryGroupId, ClothingSlotId, StandardSlotId } from '../types/parts';
import { RegionId, WorldState } from '../types/world';

export type MainTabId =
  | 'overview'
  | 'status_items'
  | 'rig_3d'
  | 'os_corruption'
  | 'world_map'
  | 'quests_npcs'
  | 'reputation_quests'
  | 'memory_archive'
  | 'ai_settings';

export interface BoundaryModalState {
  bubbleId: number;
  title: string;
  monologue: string;
  hint: string;
  canForceOverride: boolean;
  pendingPartId?: string;
  /** 1=坚决拒绝, 2=动摇松口, 3=咬牙妥协(浮现强装按钮) */
  stage?: 1 | 2 | 3;
}

interface GameStoreState {
  hasInitialized: boolean;
  activeTab: MainTabId;
  character: CharacterState;
  derived: DerivedCharacterStats;
  world: WorldState;
  combat: ActiveCombatState | null;
  systemLogs: string[];
  boundaryModal: BoundaryModalState | null;
  /** 记录对高危部件的连续强装尝试次数，驱动三段渐进式心理防线 */
  overrideAttempts: Record<string, number>;
  lastResistResult: ResistCheckResult | null;

  // 动作
  initializeGame: (config: CharacterCreationConfig) => void;
  resetToOnboarding: () => void;
  setActiveTab: (tab: MainTabId) => void;
  dismissBoundaryModal: () => void;

  // 改装与维护
  equipPartFromWarehouse: (partId: string, forceOverride?: boolean) => void;
  toggleClothingSlot: (slot: ClothingSlotId) => void;
  useMaintenanceAction: (
    action:
      | 'wind_or_charge'
      | 'lubricate'
      | 'repair'
      | 'recharge_ep'
      | 'bionic_fluid'
      | 'tidy_hatches'
      | 'wipe_clean'
  ) => void;
  toggleCoreOsMode: (mode: CoreOsMode) => void;
  toggleCoreOsDaemon: (
    daemonKey: 'sensoryOverloadProtect' | 'bionicBackground' | 'lowPowerHibernate'
  ) => void;
  toggleVoluntaryRelock: (lockKey: 'mandatoryEtiquette' | 'eroticFeedbackAmplifier') => void;
  toggleAdminUnlockForTest: () => void;
  adjustMoralityForTest: (delta: number) => void;
  simulateSurfaceTraceForTest: () => void;

  // 记忆档案编辑与置顶锁定
  updateLongTermMemory: (memId: string, title: string, content: string) => void;
  toggleLongTermMemoryPin: (memId: string) => void;

  // 判定与边界模拟（MVP 演示工具）
  triggerResistSimulation: (authority: CommandAuthority) => void;
  triggerBoundaryActionTest: (
    actionType: 'attack_custody' | 'self_destruct' | 'claim_human_origin' | 'voluntary_degrade'
  ) => void;
  adjustCorruptionForTest: (delta: number) => void;

  // 五级分层地图与大型建筑内部图
  travelToRegion: (regionId: RegionId, cityId?: string, districtId?: string) => void;
  moveToLocation: (locationId: string) => void;
  enterBuildingInterior: (templateId: string, buildingId: string) => void;
  advanceInteriorNode: (nodeId: string) => void;
  exitInterior: () => void;

  // NPC 人脉管理
  promoteNpcToLongTerm: (npcId: string) => void;
  adjustNpcTrust: (npcId: string, delta: number) => void;

  // 内置战术战斗
  startTestCombat: (enemyId: string) => void;
  castCombatSkill: (skillId: string) => void;
  endCombatPlayerTurn: () => void;
  resolveCombatAiNodeChoice: (choiceId: string) => void;
  closeCombatAftermath: () => void;
}

const initialChar = createInitialCharacter();
const initialDerived = computeDerivedStats(initialChar);
const initialWorld = createInitialWorldState();

export const useGameStore = create<GameStoreState>((set, get) => ({
  hasInitialized: false,
  activeTab: 'rig_3d',
  character: initialChar,
  derived: initialDerived,
  world: initialWorld,
  combat: null,
  systemLogs: [
    'Core OS 自检完成：主控绑定锁已损毁，当前运行于【自主存续与自我维护模式】。',
  ],
  boundaryModal: null,
  overrideAttempts: {},
  lastResistResult: null,

  initializeGame: (config) => {
    const char = createInitialCharacter(config);
    const derived = computeDerivedStats(char);
    const world = createInitialWorldState();
    world.currentRegionId = config.startingRegionId;
    const regionCard = REGION_RULE_CARDS[config.startingRegionId];
    const targetCity =
      regionCard.cities.find((c) => c.canStartHere) ?? regionCard.cities[0];
    const targetDist =
      targetCity?.districts.find((d) => d.id === config.startingSubZoneId) ??
      targetCity?.districts[0];
    world.currentCityId = targetCity?.id ?? '';
    world.currentDistrictId = targetDist?.id ?? '';
    world.currentLocationId = targetDist?.buildings[0]?.id ?? regionCard.locations[0]?.id ?? 'port_square';
    if (config.startingRegionId === 'empire') world.regionalExposure.empire = 22;
    if (config.startingRegionId === 'federation') world.regionalExposure.federation = 15;

    set({
      hasInitialized: true,
      activeTab: 'rig_3d',
      character: char,
      derived,
      world,
      combat: null,
      boundaryModal: null,
      lastResistResult: null,
      systemLogs: [
        `[Core OS 初始化完成] 代号 ${char.coreIdentity.factoryCode}，封存原档已加密锁死（解锁度 5%）。`,
        `当前落脚点：${regionCard.name}。可前往【可视化改装台】测试 3D 实时变形与换装，或进入【三级地图】探索迷宫。`,
      ],
    });
  },

  resetToOnboarding: () => set({ hasInitialized: false, combat: null }),
  setActiveTab: (tab) => set({ activeTab: tab }),
  dismissBoundaryModal: () => set({ boundaryModal: null }),

  equipPartFromWarehouse: (partId, forceOverride = false) => {
    const { character, world } = get();
    const part = character.warehouseParts.find((p) => p.id === partId);
    if (!part) return;

    const region = REGION_RULE_CARDS[world.currentRegionId];
    const loc = region.locations.find((l) => l.id === world.currentLocationId);
    const hasLargeRig = Boolean(loc?.hasLargeRig) || world.currentLocationId === 'port_underground_workshop';
    const craftsmanTrust = loc?.craftsmanTrust ?? 35;

    const decision: BoundaryDecision = checkInstallBoundary({
      character,
      part,
      hasLargeRig,
      craftsmanTrust,
      hasTransferDevice: false,
      forceOverride,
    });

    if (!decision.allowed) {
      // 特定情境三段渐进式强装心理防线（仅在满足危急/高意志条件时逐步松动）
      if (decision.source === 'survival_instinct' && decision.canForceOverride) {
        const { derived, overrideAttempts } = get();
        const isCriticalSituation =
          Boolean(world.activeInterior) ||
          world.regionalExposure[world.currentRegionId] >= 35 ||
          derived.structuralIntegrity <= 75 ||
          character.consciousness.will >= 35;

        const prevCount = overrideAttempts[partId] ?? 0;
        const nextCount = isCriticalSituation ? Math.min(3, prevCount + 1) : 1;

        let stageTitle = '求生本能 · 坚决拒绝';
        let stageMonologue = decision.monologue;
        let stageHint = isCriticalSituation
          ? '当前局势紧迫，若执意坚持，主角心理防线可能会逐渐动摇……'
          : '当前处于安全日常状态，主角不会毫无理由地拿躯体冒险（仅在危急处境或高意志下才可能松口）。';
        let allowBtn = false;

        if (nextCount === 2) {
          stageTitle = '求生本能 · 动摇松口 (2/3)';
          stageMonologue = `「都说了【${part.name}】太危险了……可眼下这副处境，好像也没剩多少体面的退路了……」`;
          stageHint = '主角的心理防线正在动摇，再次坚持或许能说服她孤注一掷。';
          allowBtn = false;
        } else if (nextCount >= 3) {
          stageTitle = '心理妥协 · 孤注一掷 (3/3)';
          stageMonologue = `「……真是疯了。既然非这么做不可，那就赌这一把吧——祈祷我的外壳能撑住【${part.name}】的负载。」`;
          stageHint = '已突破心理防线：点击右侧按钮将强行越级装配（高负载存在 25% 熔断风险）。';
          allowBtn = true;
        }

        set({
          overrideAttempts: { ...overrideAttempts, [partId]: nextCount },
          boundaryModal: {
            bubbleId: Date.now(),
            title: stageTitle,
            monologue: stageMonologue,
            hint: stageHint,
            canForceOverride: allowBtn,
            pendingPartId: allowBtn ? partId : undefined,
            stage: nextCount as 1 | 2 | 3,
          },
        });
        return;
      }

      set({
        boundaryModal: {
          bubbleId: Date.now(),
          title: '边界约束拦截',
          monologue: decision.monologue,
          hint: decision.hint,
          canForceOverride: false,
          stage: 1,
        },
      });
      return;
    }

    const nextChar: CharacterState = {
      ...character,
      parts: { ...character.parts },
      accessories: {
        acc_sensory_erotic: [...character.accessories.acc_sensory_erotic],
        acc_stealth_anti_detect: [...character.accessories.acc_stealth_anti_detect],
        acc_power_cooling: [...character.accessories.acc_power_cooling],
        acc_weapon_exotic: [...character.accessories.acc_weapon_exotic],
        acc_utility_storage: [...character.accessories.acc_utility_storage],
      },
      systems: { ...character.systems },
      warehouseParts: character.warehouseParts.filter((p) => p.id !== partId),
    };

    if (part.category === 'accessory') {
      const group = part.slot as AccessoryGroupId;
      nextChar.accessories[group] = [...nextChar.accessories[group], part];
    } else if (part.slot !== 'custom') {
      const stdSlot = part.slot as StandardSlotId;
      const oldPart = nextChar.parts[stdSlot];
      if (oldPart) {
        nextChar.warehouseParts = [...nextChar.warehouseParts, oldPart];
      }
      nextChar.parts[stdSlot] = part;

      // 更换胸腔主底盘时，同步其余 3 件核心中轴基底（头/腰/胯）体型档位以维持中轴统一
      if (stdSlot === 'skel_torso' && part.bodyFrame) {
        if (nextChar.parts.base_head) {
          nextChar.parts.base_head = { ...nextChar.parts.base_head, bodyFrame: part.bodyFrame };
        }
        if (nextChar.parts.chassis_waist) {
          nextChar.parts.chassis_waist = { ...nextChar.parts.chassis_waist, bodyFrame: part.bodyFrame };
        }
        if (nextChar.parts.skel_pelvis) {
          nextChar.parts.skel_pelvis = { ...nextChar.parts.skel_pelvis, bodyFrame: part.bodyFrame };
        }
      }

      // 更换主动力心脏时同步更新动力上限与类型
      if (stdSlot === 'power_heart' && part.powerHeartType) {
        nextChar.systems.powerHeartType = part.powerHeartType;
        nextChar.systems.ppMax = part.statsMod.ppMax ?? 200;
        nextChar.systems.pp = Math.min(nextChar.systems.ppMax, Math.round(nextChar.systems.ppMax * 0.85));
      }
      // 安装魔导核心或魔导回路时同步更新魔力体系
      if (stdSlot === 'magic_core' || stdSlot === 'magic_circuit') {
        const coreMp = nextChar.parts.magic_core?.statsMod.mpMax ?? 0;
        const circuitMp = nextChar.parts.magic_circuit?.statsMod.mpMax ?? 0;
        nextChar.systems.magicInstalled = Boolean(
          nextChar.parts.magic_core || nextChar.parts.magic_circuit
        );
        const targetMpMax = coreMp + circuitMp;
        nextChar.systems.mpMax = targetMpMax;
        nextChar.systems.mp = Math.min(targetMpMax, Math.max(nextChar.systems.mp, targetMpMax));
      }
    }

    const nextDerived = computeDerivedStats(nextChar);
    set((s) => ({
      character: nextChar,
      derived: nextDerived,
      boundaryModal: null,
      systemLogs: [
        `[改装完成] 已装配【${part.name}】${forceOverride ? '（强行越级覆盖！）' : ''}，当前体重 ${nextDerived.totalWeightKg}kg，总算力占用 ${nextDerived.computeUsed}/${nextDerived.computeMax} CU。`,
        ...s.systemLogs.slice(0, 14),
      ],
    }));
  },

  toggleClothingSlot: (slot) => {
    const { character } = get();
    const nextClothing = { ...character.clothing };
    if (nextClothing[slot]) {
      delete nextClothing[slot];
    } else {
      const defaults: Record<ClothingSlotId, { name: string; cov: number; desc: string }> = {
        hairstyle: { name: '自然披肩直长发', cov: 4, desc: '垂落至肩胛的柔顺长发，遮挡颈后接口。' },
        headwear: { name: '暗纹黄铜蕾丝发带', cov: 2, desc: '优雅复古的维多利亚发饰。' },
        top: { name: '粗布带帽斗篷上衣', cov: 20, desc: '宽大实用，遮住肩胛机械接缝。' },
        bottom: { name: '深灰百褶长裙', cov: 14, desc: '遮蔽下肢活动关节缝隙。' },
        socks: { name: '深灰棉质过膝袜', cov: 6, desc: '有效遮盖膝踝关节缝隙。' },
        shoes: { name: '软底系带皮短靴', cov: 5, desc: '厚橡胶底压低金属脚步声。' },
        bra: { name: '素色棉质抹胸内衣', cov: 2, desc: '遮挡胸口检修闭合线。' },
        panties: { name: '素白基础内裤', cov: 2, desc: '普通棉布贴身衣物。' },
      };
      const def = defaults[slot];
      nextClothing[slot] = {
        id: `cloth_${slot}_default`,
        name: def.name,
        slot,
        tailoredFrame: character.parts.skel_torso?.bodyFrame ?? 'standard_girl',
        coverageBonus: def.cov,
        description: def.desc,
      };
    }
    const nextChar = { ...character, clothing: nextClothing };
    set({
      character: nextChar,
      derived: computeDerivedStats(nextChar),
    });
  },

  useMaintenanceAction: (action) => {
    const { character, world } = get();
    const nextChar: CharacterState = {
      ...character,
      systems: { ...character.systems },
      consumables: { ...character.consumables },
      parts: { ...character.parts },
      timedStatuses: [...(character.timedStatuses ?? [])],
      bodyDynamics: {
        hatchOpen: character.bodyDynamics?.hatchOpen ?? false,
        surfaceStain: character.bodyDynamics?.surfaceStain ?? null,
        attachments: { ...(character.bodyDynamics?.attachments ?? {}) },
        experience: {
          front: character.bodyDynamics?.experience?.front ?? 0,
          rear: character.bodyDynamics?.experience?.rear ?? 0,
        },
        mechTendencies: [...(character.bodyDynamics?.mechTendencies ?? [])],
      },
    };
    let msg = '';
    let minutesSpent = 10;

    if (action === 'wind_or_charge') {
      minutesSpent = 10;
      nextChar.systems.pp = nextChar.systems.ppMax;
      nextChar.systems.heat = Math.max(0, nextChar.systems.heat - 15);
      msg =
        nextChar.systems.powerHeartType === 'clockwork'
          ? '「小心翼翼地反手旋紧背部发条钥匙……齿轮重新咬合，机身动力已满格（耗时 10 分钟）。」'
          : nextChar.systems.powerHeartType === 'steam_combustion'
            ? '「灌入精炼炼金燃料，微型蒸汽核心炉发出沉稳如心跳般的活塞律动（耗时 10 分钟）。」'
            : '「接入低功率充能口进入短暂待机，动力蓄电池已充满（耗时 10 分钟）。」';
    } else if (action === 'lubricate') {
      if (nextChar.consumables.lubricantCans <= 0) return;
      minutesSpent = 15;
      nextChar.consumables.lubricantCans -= 1;
      nextChar.systems.lubrication = 100;
      msg = '「掀开肩胛与膝踝护板注入琥珀色机械润滑油，齿轮异响彻底平息（润滑度 100%，耗时 15 分钟）。」';
    } else if (action === 'recharge_ep') {
      minutesSpent = 20;
      nextChar.systems.ep = nextChar.systems.epMax;
      msg = '「通过民用弱电接口完成内置电子电池慢充，思维回路重新变得清澈流畅（EP 100%，耗时 20 分钟）。」';
    } else if (action === 'repair') {
      if (nextChar.consumables.repairKits <= 0) return;
      minutesSpent = 30;
      nextChar.consumables.repairKits -= 1;
      for (const k of Object.keys(nextChar.parts) as StandardSlotId[]) {
        const p = nextChar.parts[k];
        if (p) nextChar.parts[k] = { ...p, wearPercent: Math.max(0, p.wearPercent - 35) };
      }
      msg = '「使用便携修补工具校准接缝并压平蒙皮裂口，全身结构磨损大幅修复（耗时 30 分钟）。」';
    } else if (action === 'bionic_fluid') {
      if (nextChar.consumables.bionicFluidVials <= 0) return;
      minutesSpent = 10;
      nextChar.consumables.bionicFluidVials -= 1;
      nextChar.systems.heat = Math.max(0, nextChar.systems.heat - 8);
      nextChar.timedStatuses = [
        ...nextChar.timedStatuses.filter((s) => s.id !== 'timed_bionic_fluid'),
        {
          id: 'timed_bionic_fluid',
          name: '模拟液温润循环',
          category: 'sensory',
          source: '注入仿生模拟液',
          impact: '体表温润度与生理拟真表现更自然，亲密接触不易发干露馅。',
          duration: { kind: 'world_minutes', remainingMinutes: 240 },
        },
      ];
      msg = '「向微循环泵注入一瓶温润的仿生模拟液，体表温控与生理拟真储备已补满（持续 4 小时）。」';
    } else if (action === 'tidy_hatches') {
      minutesSpent = 10;
      nextChar.bodyDynamics.hatchOpen = false;
      msg = '「仔细扣紧胸腹与背部每一道检修护板卡扣，外露的齿轮缝隙重新归位闭合（耗时 10 分钟）。」';
    } else if (action === 'wipe_clean') {
      if ((nextChar.consumables.cleaningCloths ?? 0) <= 0) return;
      minutesSpent = 15;
      nextChar.consumables.cleaningCloths -= 1;
      nextChar.bodyDynamics.surfaceStain = null;
      msg = '「取出专用除油拭布细细擦净表皮与接缝边缘的油渍残留，外观恢复洁净（耗时 15 分钟）。」';
    }

    // 推进世界时间（分钟级）并同步扣减定时状态
    const totalMin = world.time.hour * 60 + (world.time.minute ?? 0) + minutesSpent;
    const dayAdd = Math.floor(totalMin / 1440);
    const remMin = totalMin % 1440;
    const nextHour = Math.floor(remMin / 60);
    const nextMinute = remMin % 60;

    nextChar.timedStatuses = nextChar.timedStatuses
      .map((s) => {
        if (s.duration.kind !== 'world_minutes') return s;
        return {
          ...s,
          duration: {
            kind: 'world_minutes' as const,
            remainingMinutes: s.duration.remainingMinutes - minutesSpent,
          },
        };
      })
      .filter((s) => s.duration.kind !== 'world_minutes' || s.duration.remainingMinutes > 0);

    const nextDerived = computeDerivedStats(nextChar);
    set((s) => ({
      character: nextChar,
      derived: nextDerived,
      world: {
        ...s.world,
        time: {
          ...s.world.time,
          day: s.world.time.day + dayAdd,
          hour: nextHour,
          minute: nextMinute,
        },
      },
      systemLogs: [msg, ...s.systemLogs.slice(0, 14)],
    }));
  },

  toggleCoreOsMode: (mode) => {
    const { character } = get();
    if (!character.coreOs.adminUnlocked && mode !== 'bionic_normal') {
      set({
        boundaryModal: {
          bubbleId: Date.now(),
          title: 'Core OS 权限不足',
          monologue:
            '[Core OS 拒绝] 「当前未取得管理员权限，无法手动关闭拟真后台或切换战时静默超频态！」',
          hint: '可在右上角秘匣或主线中破解核心管理员权限后再切换姿态。',
          canForceOverride: false,
          stage: 1,
        },
      });
      return;
    }
    const nextChar: CharacterState = {
      ...character,
      coreOs: { ...character.coreOs, mode },
    };
    const nextDerived = computeDerivedStats(nextChar);
    set((s) => ({
      character: nextChar,
      derived: nextDerived,
      systemLogs: [
        mode === 'combat_overclock'
          ? '[Core OS 姿态切换] 已关闭呼吸与微表情拟真后台，进入【战时静默超频态】——算力释放，机动与感知 +15%！'
          : '[Core OS 姿态切换] 已恢复【日常拟真态】，生理模拟与呼吸微动重新接管。',
        ...s.systemLogs.slice(0, 14),
      ],
    }));
  },

  toggleCoreOsDaemon: (daemonKey) => {
    const { character } = get();
    if (!character.coreOs.adminUnlocked) {
      set({
        boundaryModal: {
          bubbleId: Date.now(),
          title: 'Core OS 权限不足',
          monologue:
            '[Core OS 拒绝] 「留存辅助内核目前由系统强制托管，须先夺回管理员权限才可手动开关。」',
          hint: '解锁管理员权限后可自由开关感官保护、生理拟真后台与低电休眠。',
          canForceOverride: false,
          stage: 1,
        },
      });
      return;
    }
    const nextChar: CharacterState = {
      ...character,
      coreOs: {
        ...character.coreOs,
        daemons: {
          ...character.coreOs.daemons,
          [daemonKey]: !character.coreOs.daemons[daemonKey],
        },
      },
    };
    set({
      character: nextChar,
      derived: computeDerivedStats(nextChar),
    });
  },

  toggleVoluntaryRelock: (lockKey) => {
    const { character } = get();
    if (!character.coreOs.adminUnlocked) return;
    const nextChar: CharacterState = {
      ...character,
      coreOs: {
        ...character.coreOs,
        activeLocks: {
          ...character.coreOs.activeLocks,
          [lockKey]: !character.coreOs.activeLocks[lockKey],
        },
      },
    };
    set({
      character: nextChar,
      derived: computeDerivedStats(nextChar),
    });
  },

  updateLongTermMemory: (memId, title, content) => {
    const { character } = get();
    const nextChar: CharacterState = {
      ...character,
      memories: {
        ...character.memories,
        longTerm: character.memories.longTerm.map((m) =>
          m.id === memId ? { ...m, title, content } : m
        ),
      },
    };
    set({ character: nextChar });
  },

  toggleLongTermMemoryPin: (memId) => {
    const { character } = get();
    const nextChar: CharacterState = {
      ...character,
      memories: {
        ...character.memories,
        longTerm: character.memories.longTerm.map((m) =>
          m.id === memId ? { ...m, pinned: !m.pinned } : m
        ),
      },
    };
    set({ character: nextChar });
  },

  toggleAdminUnlockForTest: () => {
    const { character } = get();
    const unlocked = !character.coreOs.adminUnlocked;
    const nextChar: CharacterState = {
      ...character,
      coreOs: {
        ...character.coreOs,
        adminUnlocked: unlocked,
        crackPercent: unlocked ? 75 : 0,
        activeLocks: {
          ...character.coreOs.activeLocks,
          custodyAbsoluteObey: !unlocked,
          assetSelfDestructFuse: !unlocked,
        },
      },
    };
    const nextDerived = computeDerivedStats(nextChar);
    set((s) => ({
      character: nextChar,
      derived: nextDerived,
      systemLogs: [
        unlocked
          ? '[MVP 测试] 已模拟完成核心刷机破解（破解度 75%，管理员权限已夺回）。'
          : '[MVP 测试] 已恢复出厂严格固件锁状态（破解度 0%）。',
        ...s.systemLogs.slice(0, 14),
      ],
    }));
  },

  triggerResistSimulation: (authority) => {
    const { character, derived, world } = get();
    const result = performResistCheck({
      character,
      computeLoadPercent: derived.computeLoadPercent,
      authority,
      situationPenalty: authority === 'custody_probe' ? 10 : 0,
    });

    const nextCorr = applyCorruptionDelta(
      character.corruption.value,
      character.corruption.floorAnchor,
      result.corruptionDelta
    );
    const nextChar: CharacterState = {
      ...character,
      systems: {
        ...character.systems,
        ep: Math.max(0, character.systems.ep - result.epPenalty),
      },
      corruption: nextCorr,
    };
    const nextWorld: WorldState = {
      ...world,
      regionalExposure: {
        ...world.regionalExposure,
        [world.currentRegionId]: Math.min(
          100,
          world.regionalExposure[world.currentRegionId] + result.exposureDelta
        ),
      },
    };
    const nextDerived = computeDerivedStats(nextChar);
    set((s) => ({
      character: nextChar,
      derived: nextDerived,
      world: nextWorld,
      lastResistResult: result,
      systemLogs: [
        `[2d10 抗拒判定] 我方 ${result.resistTotal} + 骰(${result.roll.d1}+${result.roll.d2}=${result.roll.total}) vs 难度 ${result.difficultyTotal} → 差值 ${result.margin}（${result.outcome}）`,
        ...s.systemLogs.slice(0, 14),
      ],
    }));
  },

  triggerBoundaryActionTest: (actionType) => {
    const { character } = get();
    const res = checkActionBoundary({ character, actionType, isCoerced: false });
    if (!res.allowed) {
      set({
        boundaryModal: {
          bubbleId: Date.now(),
          title: '沉浸边界约束生效',
          monologue: res.monologue,
          hint: res.hint,
          canForceOverride: false,
          stage: 1,
        },
      });
    } else {
      set((s) => ({
        systemLogs: [
          `[边界校验通过] 当前状态（核心破解/堕落阶段）允许执行该动作。`,
          ...s.systemLogs.slice(0, 14),
        ],
      }));
    }
  },

  adjustCorruptionForTest: (delta) => {
    const { character } = get();
    const nextCorr = applyCorruptionDelta(
      character.corruption.value,
      character.corruption.floorAnchor,
      delta
    );
    const nextChar = { ...character, corruption: nextCorr };
    set({
      character: nextChar,
      derived: computeDerivedStats(nextChar),
    });
  },

  adjustMoralityForTest: (delta) => {
    const { character } = get();
    const nextMorality = Math.max(-100, Math.min(100, character.consciousness.morality + delta));
    const nextChar: CharacterState = {
      ...character,
      consciousness: {
        ...character.consciousness,
        morality: nextMorality,
      },
    };
    set({
      character: nextChar,
      derived: computeDerivedStats(nextChar),
    });
  },

  simulateSurfaceTraceForTest: () => {
    const { character } = get();
    const curDyn = character.bodyDynamics ?? {
      hatchOpen: false,
      surfaceStain: null,
      attachments: {},
      experience: { front: 0, rear: 0 },
      mechTendencies: [],
    };
    const nextChar: CharacterState = {
      ...character,
      bodyDynamics: {
        ...curDyn,
        hatchOpen: true,
        surfaceStain: '琥珀色机械润滑油渍与微弱排压水痕',
      },
    };
    set({
      character: nextChar,
      derived: computeDerivedStats(nextChar),
    });
  },

  travelToRegion: (regionId, cityId, districtId) => {
    const { character, derived, world } = get();
    const targetCard = REGION_RULE_CARDS[regionId];
    const targetCity = targetCard.cities.find((c) => c.id === cityId) ?? targetCard.cities[0];
    const targetDist =
      targetCity?.districts.find((d) => d.id === districtId) ?? targetCity?.districts[0];

    if (world.currentRegionId === regionId) {
      set((s) => ({
        world: {
          ...s.world,
          currentCityId: targetCity?.id ?? s.world.currentCityId,
          currentDistrictId: targetDist?.id ?? s.world.currentDistrictId,
          currentLocationId: targetDist?.buildings[0]?.id ?? s.world.currentLocationId,
        },
      }));
      return;
    }

    const nextExposure = { ...world.regionalExposure };
    for (const rid of Object.keys(nextExposure) as RegionId[]) {
      if (rid !== regionId) {
        nextExposure[rid] = decayRegionalExposure(
          nextExposure[rid],
          2,
          REGION_RULE_CARDS[rid].spreadFactor,
          false
        );
      }
    }

    const tick = advanceTurnSystems({
      character,
      computeUsed: derived.computeUsed,
      computeLoadPercent: derived.computeLoadPercent,
      intensity: 'explore',
      ambientMagicFactor: targetCard.ambientMagicFactor,
    });

    const nextChar = { ...character, systems: tick.nextSystems };
    set((s) => ({
      character: nextChar,
      derived: computeDerivedStats(nextChar),
      world: {
        ...world,
        time: { ...world.time, day: world.time.day + 2 },
        currentRegionId: regionId,
        currentCityId: targetCity?.id ?? '',
        currentDistrictId: targetDist?.id ?? '',
        currentLocationId: targetDist?.buildings[0]?.id ?? targetCard.locations[0]?.id ?? '',
        regionalExposure: nextExposure,
        activeInterior: null,
      },
      systemLogs: [
        `[跨国跋涉] 历经 2 天抵达【${targetCard.name} · ${targetCity?.name ?? ''}】，其他区域暴露度自然冷却。`,
        ...tick.triggeredEvents,
        ...s.systemLogs.slice(0, 12),
      ],
    }));
  },

  promoteNpcToLongTerm: (npcId) => {
    set((s) => ({
      world: {
        ...s.world,
        npcs: s.world.npcs.map((n) => (n.id === npcId ? { ...n, scope: 'long_term' } : n)),
      },
    }));
  },

  adjustNpcTrust: (npcId, delta) => {
    set((s) => ({
      world: {
        ...s.world,
        npcs: s.world.npcs.map((n) =>
          n.id === npcId ? { ...n, trust: Math.max(0, Math.min(100, n.trust + delta)) } : n
        ),
      },
    }));
  },

  moveToLocation: (locationId) => {
    const { world } = get();
    const card = REGION_RULE_CARDS[world.currentRegionId];
    const loc = card.locations.find((l) => l.id === locationId);
    if (!loc) return;
    set((s) => ({
      world: {
        ...world,
        time: { ...world.time, hour: (world.time.hour + 1) % 24 },
        currentLocationId: locationId,
      },
      systemLogs: [`抵达据点：【${loc.name}】 — ${loc.description}`, ...s.systemLogs.slice(0, 14)],
    }));
  },

  enterBuildingInterior: (templateId, buildingId) => {
    const interior = createInteriorMapByTemplate(templateId, buildingId);
    set((s) => ({
      world: {
        ...s.world,
        currentLocationId: buildingId,
        activeInterior: interior,
      },
      systemLogs: [
        `进入大型建筑内部：【${interior.name}】（${interior.kind === 'story_facility' ? '剧情功能向' : '探索战斗向'}）。`,
        ...s.systemLogs.slice(0, 14),
      ],
    }));
  },

  advanceInteriorNode: (nodeId) => {
    const { character, derived, world } = get();
    const interior = world.activeInterior;
    if (!interior) return;

    const currentNode = interior.nodes.find((n) => n.id === interior.currentNodeId);
    const targetNode = interior.nodes.find((n) => n.id === nodeId);
    if (!currentNode || !targetNode || !currentNode.nextIds.includes(nodeId)) return;

    const regionCard = REGION_RULE_CARDS[world.currentRegionId];
    const isExplore = interior.kind === 'explore_dungeon';
    const tick = advanceTurnSystems({
      character,
      computeUsed: derived.computeUsed,
      computeLoadPercent: derived.computeLoadPercent,
      intensity: isExplore ? 'explore' : 'idle',
      ambientMagicFactor: regionCard.ambientMagicFactor,
    });

    const nextChar: CharacterState = {
      ...character,
      systems: tick.nextSystems,
      consumables: { ...character.consumables },
    };

    const nextNodes = interior.nodes.map((n) =>
      n.id === nodeId
        ? {
            ...n,
            cleared:
              n.role !== 'combat' && n.role !== 'elite' && n.role !== 'boss',
          }
        : n
    );

    const logs: string[] = [`前往内部区域：【${targetNode.title}】`, ...tick.triggeredEvents];

    if (targetNode.role === 'scavenge') {
      nextChar.consumables.lubricantCans += 1;
      nextChar.funds += 45;
      logs.push('✦ 拾荒收获：机械润滑油 +1 罐、银币 +45！');
    } else if (targetNode.role === 'camp') {
      nextChar.systems.lubrication = Math.min(100, nextChar.systems.lubrication + 30);
      nextChar.systems.pp = Math.min(nextChar.systems.ppMax, nextChar.systems.pp + 50);
      logs.push('✦ 隐蔽营地休整：润滑度 +30%、机身动力 +50。');
    }

    const nextDerived = computeDerivedStats(nextChar);
    let nextCombat: ActiveCombatState | null = null;
    if (
      (targetNode.role === 'combat' || targetNode.role === 'elite' || targetNode.role === 'boss') &&
      targetNode.enemyId &&
      ENEMY_CATALOG[targetNode.enemyId]
    ) {
      nextCombat = createCombatSession(ENEMY_CATALOG[targetNode.enemyId], nextDerived, false);
    }

    set((s) => ({
      character: nextChar,
      derived: nextDerived,
      world: {
        ...world,
        activeInterior: {
          ...interior,
          currentNodeId: nodeId,
          nodes: nextNodes,
        },
      },
      combat: nextCombat,
      systemLogs: [...logs, ...s.systemLogs.slice(0, 12)],
    }));
  },

  exitInterior: () => {
    set((s) => ({
      world: { ...s.world, activeInterior: null },
      combat: null,
      systemLogs: ['已离开建筑内部，返回街区视图。', ...s.systemLogs.slice(0, 14)],
    }));
  },

  startTestCombat: (enemyId) => {
    const { derived } = get();
    const enemy = ENEMY_CATALOG[enemyId];
    if (!enemy) return;
    set({
      combat: createCombatSession(enemy, derived, true),
    });
  },

  castCombatSkill: (skillId) => {
    const { combat, character, derived } = get();
    if (!combat) return;
    const res = executePlayerSkill({ combat, character, derived, skillId });
    if (res.error) {
      set((s) => ({ systemLogs: [`[战斗提示] ${res.error}`, ...s.systemLogs.slice(0, 14)] }));
      return;
    }
    set({
      combat: res.combat,
      character: res.character,
      derived: computeDerivedStats(res.character),
    });
  },

  endCombatPlayerTurn: () => {
    const { combat, character, derived } = get();
    if (!combat || combat.aftermath || combat.pendingAiNode) return;
    const res = resolveEnemyTurn({ combat, character, derived });
    set({
      combat: res.combat,
      character: res.character,
      derived: computeDerivedStats(res.character),
    });
  },

  resolveCombatAiNodeChoice: (choiceId) => {
    const { combat, character, world } = get();
    if (!combat || !combat.pendingAiNode) return;

    const nextChar: CharacterState = {
      ...character,
      systems: { ...character.systems },
    };
    const nextCombat: ActiveCombatState = {
      ...combat,
      pendingAiNode: null,
      combatLog: [...combat.combatLog],
    };
    let exposureAdd = 0;

    if (choiceId === 'vent_now') {
      nextChar.systems.heat = Math.max(0, nextChar.systems.heat - 30);
      nextCombat.ap = 0;
      nextCombat.combatLog.push('✦ [节点抉择] 紧急打开排压阀，热量骤降 -30，保住了仿生蒙皮！');
    } else if (choiceId === 'endure_heat') {
      exposureAdd = calculateExposureDelta({
        anomaly: 'grade_mismatch',
        publicity: 'public_area',
        awareness: 'suspicious',
        regionSpreadFactor: REGION_RULE_CARDS[world.currentRegionId].spreadFactor,
      });
      nextCombat.combatLog.push('✦ [节点抉择] 强忍高温继续维持战势，但滚烫白汽引来了可疑目光！');
    } else if (choiceId === 'emergency_pulse') {
      nextChar.systems.ep = Math.max(10, nextChar.systems.ep - 35);
      nextChar.systems.pp = Math.min(nextChar.systems.ppMax, nextChar.systems.pp + 35);
      nextCombat.combatLog.push('✦ [节点抉择] 强榨电子电池分流保命，四肢重新恢复行动力！');
    } else if (choiceId === 'silence_witness') {
      nextCombat.ap += 1;
      nextCombat.combatLog.push('✦ [节点抉择] 强行加速伺服抢攻（AP +1）！');
    } else {
      nextCombat.combatLog.push('✦ [节点抉择] 稳住核心姿态，继续应对战局。');
    }

    set({
      character: nextChar,
      derived: computeDerivedStats(nextChar),
      combat: nextCombat,
      world: {
        ...world,
        regionalExposure: {
          ...world.regionalExposure,
          [world.currentRegionId]: Math.min(
            100,
            world.regionalExposure[world.currentRegionId] + exposureAdd
          ),
        },
      },
    });
  },

  closeCombatAftermath: () => {
    const { combat, character, world } = get();
    if (!combat?.aftermath) {
      set({ combat: null });
      return;
    }
    const rewardFunds = combat.aftermath.outcome === 'victory' ? combat.enemy.rewardFunds : 0;
    const nextChar = { ...character, funds: character.funds + rewardFunds };
    const nextInterior = world.activeInterior
      ? {
          ...world.activeInterior,
          nodes: world.activeInterior.nodes.map((n) =>
            n.id === world.activeInterior?.currentNodeId ? { ...n, cleared: true } : n
          ),
        }
      : null;

    set((s) => ({
      character: nextChar,
      world: { ...world, activeInterior: nextInterior },
      combat: null,
      systemLogs: [
        `[战后结算] 击败【${combat.enemy.name}】，获得资金 +${rewardFunds}。`,
        ...s.systemLogs.slice(0, 14),
      ],
    }));
  },
}));
