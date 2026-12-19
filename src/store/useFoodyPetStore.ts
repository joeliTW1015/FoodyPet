import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DECO_CATALOG, PET_CATALOG } from '../data/catalog';
import {
  applyMemberFeedToRoom,
  applyXpAndLevel,
  calculateFeedReward,
  calculateMealDelta,
  clampStat,
  recalculateRoomPool,
  scaleMealAnalysis,
  settleTimePassage,
} from '../engine/petEngine';
import { toLocalDateStr } from '../lib/dateUtils';
import { clearAllMealPhotos, deleteMealPhoto } from '../lib/photoDb';
import { findNonOverlappingSpot } from '../lib/roomLayout';
import type {
  AudioSettings,
  DietaryGoal,
  FrequencyTier,
  MealAnalysisResult,
  MealLogEntry,
  MemberSubPool,
  NotificationSettings,
  PetRoomState,
  PetSpeciesId,
  PlacedRoomItem,
  UserProfile,
} from '../types/models';

export interface ActiveFeedBanner {
  id: number;
  petSpecies: PetSpeciesId;
  reactionText: string;
  deltaVitality: number;
  deltaMuscle: number;
  deltaPurity: number;
  coinsGained: number;
  xpGained: number;
  leveledUp: boolean;
  unlockedPanda: boolean;
  buffLabel: string | null;
  isJunk: boolean;
}

const LEGACY_ITEM_ID_MAP: Record<string, string> = {
  toy_cat_tree: 'fac_cat_tree',
  toy_water_fountain: 'fac_water_fountain',
  toy_yoga_mat: 'fac_yoga_mat',
  toy_dumbbell: 'fac_dumbbell',
};

function normalizeItemId(id: string): string {
  return LEGACY_ITEM_ID_MAP[id] ?? id;
}

interface FoodyPetState {
  hasCompletedOnboarding: boolean;
  apiKey: string;
  demoMode: boolean;
  userProfile: UserProfile;
  room: PetRoomState;
  mealLogs: MealLogEntry[];
  audioSettings: AudioSettings;
  notificationSettings: NotificationSettings;
  lastSpeechText: string;
  activeFeedBanner: ActiveFeedBanner | null;

  // Actions
  setApiKey: (key: string) => void;
  setDemoMode: (enabled: boolean) => void;
  setAudioSettings: (partial: Partial<AudioSettings>) => void;
  setNotificationSettings: (partial: Partial<NotificationSettings>) => void;
  setLastSpeechText: (text: string) => void;
  clearFeedBanner: () => void;
  deleteMealLog: (entryId: string) => void;

  completeOnboarding: (params: {
    displayName: string;
    petName: string;
    dietaryGoals: DietaryGoal[];
    frequencyTier: FrequencyTier;
    apiKey?: string;
    useDemoMode?: boolean;
  }) => PetSpeciesId;

  updateFrequencyTier: (tier: FrequencyTier) => void;

  feedMeal: (params: {
    analysis: MealAnalysisResult;
    portionMultiplier: 0.5 | 1 | 1.5;
    photoId?: string;
    userNote?: string;
    isDemoMode: boolean;
  }) => {
    entry: MealLogEntry;
    leveledUp: boolean;
    unlockedPanda: boolean;
  };

  switchActivePet: (speciesId: PetSpeciesId) => void;
  renamePet: (name: string) => void;
  unlockPet: (speciesId: PetSpeciesId) => boolean;
  buyDeco: (decoId: string) => boolean;
  equipDeco: (decoId: string) => void;
  placeItemInRoom: (itemId: string) => boolean;
  removeItemFromRoom: (itemIdOrInstanceId: string) => void;
  movePlacedItem: (instanceId: string, x: number, y: number) => void;
  claimChestReward: () => number;

  // Co-op Simulator
  addSimulatedTeammate: (name: string, tier: FrequencyTier) => void;
  removeTeammate: (uid: string) => void;
  simulateTeammateFeed: (uid: string, type: 'healthy' | 'junk') => void;
  leaveCoopMode: () => void;
  exportCoopSyncCode: () => string;
  importCoopSyncCode: (code: string) => { ok: boolean; message: string };

  // Time & Dev Tools
  settleNow: () => number;
  advanceTimeHours: (hours: number) => {
    earnedChestCoins: number;
    ticksSettled: number;
  };
  devAddCoins: (amount: number) => void;
  devSetStats: (
    stats: Partial<{ vitality: number; muscle: number; purity: number }>
  ) => void;
  resetAllData: () => void;
}

function getEnvApiKey(): string {
  try {
    return (
      (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? ''
    );
  } catch {
    return '';
  }
}

export function pickStarterPet(goals: DietaryGoal[]): PetSpeciesId {
  if (goals.includes('PROTEIN') && !goals.includes('VEGGIE')) {
    return 'fitness_dog';
  }
  return 'veggie_cat';
}

function createInitialData() {
  const now = Date.now();
  const me: MemberSubPool = {
    uid: 'user-me',
    displayName: '我',
    frequencyTier: 'MEDIUM',
    weight: 1,
    vitality: 65,
    muscle: 65,
    purity: 65,
    lastUpdatedAt: now,
  };
  const recalc = recalculateRoomPool({ [me.uid]: me });

  const userProfile: UserProfile = {
    uid: me.uid,
    displayName: '我',
    level: 1,
    xp: 0,
    coins: 50,
    frequencyTier: 'MEDIUM',
    dietaryGoals: ['VEGGIE'],
    unlockedPets: ['veggie_cat', 'fitness_dog'],
    unlockedDecos: ['wall_sunny_cream', 'floor_woven_rug'],
    dailyFeedCount: 0,
    lastFeedDate: toLocalDateStr(now),
  };

  const initialPlaced: PlacedRoomItem[] = [
    {
      instanceId: 'inst-floor_woven_rug',
      itemId: 'floor_woven_rug',
      x: 50,
      y: 8,
    },
  ];

  const room: PetRoomState = {
    roomId: 'room-local-main',
    mode: 'SOLO',
    activePetSpecies: 'veggie_cat',
    petName: '小橘芽',
    equippedDecos: [
      { slot: 'WALL', decoId: 'wall_sunny_cream' },
      { slot: 'FLOOR', decoId: 'floor_woven_rug' },
    ],
    placedItems: initialPlaced,
    members: recalc.members,
    aggregatedStats: recalc.aggregatedStats,
    lastRewardSettledAt: now,
    pendingChestCoins: 0,
  };

  const envKey = getEnvApiKey();

  return {
    hasCompletedOnboarding: false,
    apiKey: envKey,
    demoMode: envKey.length === 0,
    userProfile,
    room,
    mealLogs: [] as MealLogEntry[],
    audioSettings: {
      bgmEnabled: true,
      sfxEnabled: true,
      bgmVolume: 0.32,
    } as AudioSettings,
    notificationSettings: {
      enabled: false,
      lastRemindedAt: 0,
    } as NotificationSettings,
    lastSpeechText: '歡迎來到食光小屋！今天吃了什麼好料呢？',
    activeFeedBanner: null as ActiveFeedBanner | null,
  };
}

export const useFoodyPetStore = create<FoodyPetState>()(
  persist(
    (set, get) => ({
      ...createInitialData(),

      setApiKey: (key) => {
        const trimmed = key.trim();
        set({
          apiKey: trimmed,
          demoMode: trimmed.length === 0 ? true : false,
        });
      },

      setDemoMode: (enabled) => set({ demoMode: enabled }),

      setAudioSettings: (partial) =>
        set((s) => ({
          audioSettings: { ...s.audioSettings, ...partial },
        })),

      setNotificationSettings: (partial) =>
        set((s) => ({
          notificationSettings: { ...s.notificationSettings, ...partial },
        })),

      setLastSpeechText: (text) => set({ lastSpeechText: text }),

      clearFeedBanner: () => set({ activeFeedBanner: null }),

      deleteMealLog: (entryId) => {
        const state = get();
        const target = state.mealLogs.find((m) => m.id === entryId);
        if (!target) return;
        if (target.photoId) {
          void deleteMealPhoto(target.photoId);
        }
        set({
          mealLogs: state.mealLogs.filter((m) => m.id !== entryId),
        });
      },

      completeOnboarding: ({
        displayName,
        petName,
        dietaryGoals,
        frequencyTier,
        apiKey,
        useDemoMode,
      }) => {
        const now = Date.now();
        const goals: DietaryGoal[] =
          dietaryGoals.length > 0 ? dietaryGoals : ['VEGGIE'];
        const starterPet = pickStarterPet(goals);
        const cleanName = displayName.trim() || '我';
        const cleanPetName = petName.trim() || PET_CATALOG[starterPet].nameZh;

        const me: MemberSubPool = {
          uid: 'user-me',
          displayName: cleanName,
          frequencyTier,
          weight: 1,
          vitality: 65,
          muscle: 65,
          purity: 65,
          lastUpdatedAt: now,
        };
        const recalc = recalculateRoomPool({ [me.uid]: me });
        const finalKey = (apiKey ?? get().apiKey).trim();
        const finalDemo =
          useDemoMode !== undefined ? useDemoMode : finalKey.length === 0;

        set((state) => ({
          hasCompletedOnboarding: true,
          apiKey: finalKey,
          demoMode: finalDemo,
          userProfile: {
            ...state.userProfile,
            displayName: cleanName,
            frequencyTier,
            dietaryGoals: goals,
            unlockedPets: Array.from(
              new Set([
                ...state.userProfile.unlockedPets,
                'veggie_cat',
                'fitness_dog',
              ])
            ),
          },
          room: {
            ...state.room,
            activePetSpecies: starterPet,
            petName: cleanPetName,
            members: recalc.members,
            aggregatedStats: recalc.aggregatedStats,
            lastRewardSettledAt: now,
          },
          lastSpeechText: `嗨 ${cleanName}！我是${cleanPetName}，一起享受今天的每一餐吧～`,
        }));

        return starterPet;
      },

      updateFrequencyTier: (tier) => {
        const state = get();
        const me = state.room.members[state.userProfile.uid];
        if (!me) return;
        const nextMembers = {
          ...state.room.members,
          [me.uid]: { ...me, frequencyTier: tier },
        };
        const recalc = recalculateRoomPool(nextMembers);
        set({
          userProfile: { ...state.userProfile, frequencyTier: tier },
          room: {
            ...state.room,
            members: recalc.members,
            aggregatedStats: recalc.aggregatedStats,
          },
        });
      },

      feedMeal: ({
        analysis,
        portionMultiplier,
        photoId,
        userNote,
        isDemoMode,
      }) => {
        const now = Date.now();
        const stateBefore = get();
        const settled = settleTimePassage(stateBefore.room, now).room;

        const today = toLocalDateStr(now);
        const dailyFeedCountBefore =
          stateBefore.userProfile.lastFeedDate === today
            ? stateBefore.userProfile.dailyFeedCount
            : 0;

        const scaledAnalysis = scaleMealAnalysis(analysis, portionMultiplier);
        const delta = calculateMealDelta(
          scaledAnalysis,
          settled.activePetSpecies
        );
        const reward = calculateFeedReward(
          scaledAnalysis,
          settled.activePetSpecies,
          dailyFeedCountBefore
        );

        const isHealthyOrClean =
          scaledAnalysis.healthAssessment.junkFoodSeverity === 0 ||
          scaledAnalysis.healthAssessment.isCleanHydration;

        const nextRoom = applyMemberFeedToRoom(
          settled,
          stateBefore.userProfile.uid,
          delta,
          isHealthyOrClean,
          now
        );

        const xpRes = applyXpAndLevel(
          stateBefore.userProfile.level,
          stateBefore.userProfile.xp,
          reward.xpGained
        );

        const unlockedPets = [...stateBefore.userProfile.unlockedPets];
        let unlockedPanda = false;
        if (
          xpRes.level >= 5 &&
          !PET_CATALOG.balance_panda.comingSoon &&
          !unlockedPets.includes('balance_panda')
        ) {
          unlockedPets.push('balance_panda');
          unlockedPanda = true;
        }

        const entry: MealLogEntry = {
          id: `meal-${now}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: now,
          dateStr: today,
          photoId,
          userNote,
          portionMultiplier,
          analysis: scaledAnalysis,
          delta,
          reward,
          activePetSpecies: settled.activePetSpecies,
          actorName: stateBefore.userProfile.displayName,
          isDemoMode,
        };

        const banner: ActiveFeedBanner = {
          id: now,
          petSpecies: settled.activePetSpecies,
          reactionText: scaledAnalysis.petReactionText,
          deltaVitality: delta.vitality,
          deltaMuscle: delta.muscle,
          deltaPurity: delta.purity,
          coinsGained: reward.totalCoins,
          xpGained: reward.xpGained,
          leveledUp: xpRes.leveledUp,
          unlockedPanda,
          buffLabel: reward.petBuffLabel,
          isJunk: scaledAnalysis.healthAssessment.junkFoodSeverity >= 2,
        };

        set({
          userProfile: {
            ...stateBefore.userProfile,
            level: xpRes.level,
            xp: xpRes.xp,
            coins: stateBefore.userProfile.coins + reward.totalCoins,
            unlockedPets,
            dailyFeedCount: dailyFeedCountBefore + 1,
            lastFeedDate: today,
          },
          room: nextRoom,
          mealLogs: [entry, ...stateBefore.mealLogs].slice(0, 60),
          lastSpeechText: scaledAnalysis.petReactionText,
          activeFeedBanner: banner,
        });

        return { entry, leveledUp: xpRes.leveledUp, unlockedPanda };
      },

      switchActivePet: (speciesId) => {
        const state = get();
        const catalogPet = PET_CATALOG[speciesId];
        if (!catalogPet || catalogPet.comingSoon) return;
        if (!state.userProfile.unlockedPets.includes(speciesId)) return;
        set({
          room: {
            ...state.room,
            activePetSpecies: speciesId,
            petName: catalogPet.nameZh,
          },
          lastSpeechText: `嗨～今天換我「${catalogPet.nameZh}」陪你一起吃飯喔！`,
        });
      },

      renamePet: (name) => {
        const clean = name.trim().slice(0, 12);
        if (!clean) return;
        set((state) => ({
          room: { ...state.room, petName: clean },
          lastSpeechText: `以後就叫我「${clean}」吧，請多指教！`,
        }));
      },

      unlockPet: (speciesId) => {
        const state = get();
        const pet = PET_CATALOG[speciesId];
        if (!pet || pet.comingSoon) return false;
        if (state.userProfile.unlockedPets.includes(speciesId)) return true;
        const freeByLevel =
          pet.unlockLevel !== undefined &&
          state.userProfile.level >= pet.unlockLevel;
        const cost = freeByLevel ? 0 : pet.price;

        if (state.userProfile.coins < cost) return false;

        set({
          userProfile: {
            ...state.userProfile,
            coins: state.userProfile.coins - cost,
            unlockedPets: [...state.userProfile.unlockedPets, speciesId],
          },
        });
        return true;
      },

      buyDeco: (rawId) => {
        const decoId = normalizeItemId(rawId);
        const state = get();
        const item = DECO_CATALOG[decoId];
        if (!item) return false;
        if (state.userProfile.unlockedDecos.includes(decoId)) {
          get().placeItemInRoom(decoId);
          return true;
        }
        if (state.userProfile.coins < item.price) return false;

        const nextUnlocked = [...state.userProfile.unlockedDecos, decoId];

        if (item.layer === 'WALL') {
          const filtered = state.room.equippedDecos.filter(
            (d) => d.slot !== 'WALL'
          );
          set({
            userProfile: {
              ...state.userProfile,
              coins: state.userProfile.coins - item.price,
              unlockedDecos: nextUnlocked,
            },
            room: {
              ...state.room,
              equippedDecos: [...filtered, { slot: 'WALL', decoId }],
            },
            lastSpeechText: `換上了「${item.nameZh}」，房間煥然一新！`,
          });
          return true;
        }

        // Standing or Rug item: add directly to multi-item placedItems at a non-overlapping spot!
        const currentPlaced = state.room.placedItems ?? [];
        const spot = findNonOverlappingSpot(decoId, currentPlaced);
        const newPlaced: PlacedRoomItem = {
          instanceId: `inst-${decoId}`,
          itemId: decoId,
          x: spot.x,
          y: spot.y,
        };

        set({
          userProfile: {
            ...state.userProfile,
            coins: state.userProfile.coins - item.price,
            unlockedDecos: nextUnlocked,
          },
          room: {
            ...state.room,
            placedItems: [
              ...currentPlaced.filter((p) => p.itemId !== decoId),
              newPlaced,
            ],
          },
          lastSpeechText: `把「${item.nameZh}」擺進小屋啦，快來看看！`,
        });
        return true;
      },

      equipDeco: (rawId) => {
        const decoId = normalizeItemId(rawId);
        const state = get();
        const item = DECO_CATALOG[decoId];
        if (!item || !state.userProfile.unlockedDecos.includes(decoId)) return;

        if (item.layer === 'WALL') {
          const filtered = state.room.equippedDecos.filter(
            (d) => d.slot !== 'WALL'
          );
          set({
            room: {
              ...state.room,
              equippedDecos: [...filtered, { slot: 'WALL', decoId }],
            },
          });
        } else {
          get().placeItemInRoom(decoId);
        }
      },

      placeItemInRoom: (rawId) => {
        const itemId = normalizeItemId(rawId);
        const state = get();
        const item = DECO_CATALOG[itemId];
        if (
          !item ||
          item.layer === 'WALL' ||
          !state.userProfile.unlockedDecos.includes(itemId)
        ) {
          return false;
        }
        const current = state.room.placedItems ?? [];
        if (current.some((p) => p.itemId === itemId)) return true;

        const spot = findNonOverlappingSpot(itemId, current);
        const placed: PlacedRoomItem = {
          instanceId: `inst-${itemId}`,
          itemId,
          x: spot.x,
          y: spot.y,
        };
        set({
          room: {
            ...state.room,
            placedItems: [...current, placed],
          },
          lastSpeechText: `在小屋裡擺好了「${item.nameZh}」！`,
        });
        return true;
      },

      removeItemFromRoom: (itemIdOrInstanceId) => {
        const state = get();
        const current = state.room.placedItems ?? [];
        const next = current.filter(
          (p) =>
            p.instanceId !== itemIdOrInstanceId &&
            p.itemId !== itemIdOrInstanceId
        );
        set({
          room: {
            ...state.room,
            placedItems: next,
          },
        });
      },

      movePlacedItem: (instanceId, x, y) => {
        const state = get();
        const current = state.room.placedItems ?? [];
        const target = current.find((p) => p.instanceId === instanceId);
        if (!target) return;

        const safeSpot = findNonOverlappingSpot(
          target.itemId,
          current,
          { x, y },
          instanceId
        );
        set({
          room: {
            ...state.room,
            placedItems: current.map((p) =>
              p.instanceId === instanceId
                ? { ...p, x: safeSpot.x, y: safeSpot.y }
                : p
            ),
          },
        });
      },

      claimChestReward: () => {
        const state = get();
        const pending = state.room.pendingChestCoins;
        if (pending <= 0) return 0;

        set({
          userProfile: {
            ...state.userProfile,
            coins: state.userProfile.coins + pending,
          },
          room: {
            ...state.room,
            pendingChestCoins: 0,
          },
          lastSpeechText: `打開小屋寶箱，領到了 +${pending} 食光幣！`,
        });
        return pending;
      },

      addSimulatedTeammate: (name, tier) => {
        const state = get();
        const currentCount = Object.keys(state.room.members).length;
        if (currentCount >= 3) return;
        const now = Date.now();
        const uid = `sim-${now}-${Math.random().toString(36).slice(2, 5)}`;
        const teammate: MemberSubPool = {
          uid,
          displayName: name.trim() || `好夥伴 ${currentCount}`,
          frequencyTier: tier,
          weight: 0,
          vitality: 65,
          muscle: 65,
          purity: 65,
          lastUpdatedAt: now,
          isSimulated: true,
        };
        const recalc = recalculateRoomPool({
          ...state.room.members,
          [uid]: teammate,
        });
        set({
          room: {
            ...state.room,
            mode: 'COOP',
            members: recalc.members,
            aggregatedStats: recalc.aggregatedStats,
          },
          lastSpeechText: `${teammate.displayName} 加入小屋一起照顧寵物啦！`,
        });
      },

      removeTeammate: (uid) => {
        const state = get();
        if (uid === state.userProfile.uid) return;
        const nextMembers = { ...state.room.members };
        delete nextMembers[uid];
        const recalc = recalculateRoomPool(nextMembers);
        set({
          room: {
            ...state.room,
            mode: Object.keys(nextMembers).length > 1 ? 'COOP' : 'SOLO',
            members: recalc.members,
            aggregatedStats: recalc.aggregatedStats,
          },
        });
      },

      simulateTeammateFeed: (uid, type) => {
        const state = get();
        const mate = state.room.members[uid];
        if (!mate) return;
        const now = Date.now();
        const delta =
          type === 'healthy'
            ? { vitality: 18, muscle: 16, purity: 10, capybaraPurityBonus: 0 }
            : { vitality: 0, muscle: 8, purity: -24, capybaraPurityBonus: 0 };

        const nextRoom = applyMemberFeedToRoom(
          state.room,
          uid,
          delta,
          type === 'healthy',
          now
        );
        set({
          room: nextRoom,
          lastSpeechText:
            type === 'healthy'
              ? `${mate.displayName} 分享了美味健康餐，大家一起元氣滿滿！`
              : `${mate.displayName} 記錄了一頓點心，記得一起多喝水喔～`,
        });
      },

      leaveCoopMode: () => {
        const state = get();
        const me = state.room.members[state.userProfile.uid];
        if (!me) return;
        const recalc = recalculateRoomPool({ [me.uid]: { ...me, weight: 1 } });
        set({
          room: {
            ...state.room,
            mode: 'SOLO',
            members: recalc.members,
            aggregatedStats: recalc.aggregatedStats,
          },
          lastSpeechText: '回到自己的小窩囉，所有回憶與寶物都好好留著呢！',
        });
      },

      exportCoopSyncCode: () => {
        const state = get();
        const me = state.room.members[state.userProfile.uid];
        const payload = {
          v: 1,
          app: 'FoodyPet',
          member: {
            uid: `peer-${state.userProfile.displayName}-${Date.now().toString(36)}`,
            displayName: state.userProfile.displayName,
            frequencyTier: me?.frequencyTier ?? state.userProfile.frequencyTier,
            vitality: me?.vitality ?? 65,
            muscle: me?.muscle ?? 65,
            purity: me?.purity ?? 65,
            lastUpdatedAt: Date.now(),
          },
        };
        const json = JSON.stringify(payload);
        const bytes = new TextEncoder().encode(json);
        let bin = '';
        bytes.forEach((b) => {
          bin += String.fromCharCode(b);
        });
        return `FOODY-${btoa(bin)}`;
      },

      importCoopSyncCode: (rawCode) => {
        try {
          const clean = rawCode.trim().replace(/^FOODY-/, '');
          const bin = atob(clean);
          const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
          const json = new TextDecoder().decode(bytes);
          const parsed = JSON.parse(json) as {
            app?: string;
            member?: Partial<MemberSubPool>;
          };
          if (parsed.app !== 'FoodyPet' || !parsed.member?.displayName) {
            return { ok: false, message: '邀請碼格式似乎不太對喔' };
          }
          const state = get();
          if (Object.keys(state.room.members).length >= 4) {
            return { ok: false, message: '小屋最多容納 4 位共養夥伴' };
          }
          const uid = parsed.member.uid || `peer-${Date.now().toString(36)}`;
          const imported: MemberSubPool = {
            uid,
            displayName: parsed.member.displayName,
            frequencyTier: parsed.member.frequencyTier ?? 'MEDIUM',
            weight: 0,
            vitality: clampStat(parsed.member.vitality ?? 65),
            muscle: clampStat(parsed.member.muscle ?? 65),
            purity: clampStat(parsed.member.purity ?? 65),
            lastUpdatedAt: Date.now(),
            isSimulated: false,
          };
          const recalc = recalculateRoomPool({
            ...state.room.members,
            [uid]: imported,
          });
          set({
            room: {
              ...state.room,
              mode: 'COOP',
              members: recalc.members,
              aggregatedStats: recalc.aggregatedStats,
            },
          });
          return {
            ok: true,
            message: `歡迎「${imported.displayName}」入住共養小屋！`,
          };
        } catch {
          return { ok: false, message: '無法讀取邀請碼，請確認是否複製完整' };
        }
      },

      settleNow: () => {
        const state = get();
        const res = settleTimePassage(state.room, Date.now());
        if (res.ticksSettled > 0 || res.room !== state.room) {
          set({ room: res.room });
        }
        return res.earnedChestCoins;
      },

      advanceTimeHours: (hours) => {
        const state = get();
        const msDelta = hours * 3600_000;
        const shiftedMembers: Record<string, MemberSubPool> = {};
        for (const [uid, m] of Object.entries(state.room.members)) {
          shiftedMembers[uid] = {
            ...m,
            lastUpdatedAt: m.lastUpdatedAt - msDelta,
          };
        }
        const shiftedRoom: PetRoomState = {
          ...state.room,
          members: shiftedMembers,
          lastRewardSettledAt: state.room.lastRewardSettledAt - msDelta,
        };

        const now = Date.now();
        const settled = settleTimePassage(shiftedRoom, now);

        set({
          room: settled.room,
          lastSpeechText:
            settled.earnedChestCoins > 0
              ? `過了 ${hours} 小時，小屋寶箱多了 +${settled.earnedChestCoins} 食光幣喔！`
              : `過了 ${hours} 小時，來看看我現在的心情吧！`,
        });

        return {
          earnedChestCoins: settled.earnedChestCoins,
          ticksSettled: settled.ticksSettled,
        };
      },

      devAddCoins: (amount) =>
        set((s) => ({
          userProfile: {
            ...s.userProfile,
            coins: Math.max(0, s.userProfile.coins + amount),
          },
        })),

      devSetStats: (partial) => {
        const state = get();
        const nextMembers: Record<string, MemberSubPool> = {};
        for (const [uid, m] of Object.entries(state.room.members)) {
          nextMembers[uid] = {
            ...m,
            vitality:
              partial.vitality !== undefined
                ? clampStat(partial.vitality)
                : m.vitality,
            muscle:
              partial.muscle !== undefined
                ? clampStat(partial.muscle)
                : m.muscle,
            purity:
              partial.purity !== undefined
                ? clampStat(partial.purity)
                : m.purity,
            lastUpdatedAt: Date.now(),
          };
        }
        const recalc = recalculateRoomPool(nextMembers);
        set({
          room: {
            ...state.room,
            members: recalc.members,
            aggregatedStats: recalc.aggregatedStats,
          },
        });
      },

      resetAllData: () => {
        void clearAllMealPhotos();
        set(createInitialData());
      },
    }),
    {
      name: 'foodypet-store-v1',
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        // Fallback if persisted pet is coming soon
        const currentSpecies = state.room?.activePetSpecies;
        if (currentSpecies && PET_CATALOG[currentSpecies]?.comingSoon) {
          state.room.activePetSpecies = 'veggie_cat';
          state.room.petName = PET_CATALOG.veggie_cat.nameZh;
        }
        // Migrate legacy unlocked item IDs
        if (state.userProfile?.unlockedDecos) {
          state.userProfile.unlockedDecos = Array.from(
            new Set(state.userProfile.unlockedDecos.map(normalizeItemId))
          );
        }
        // Migrate legacy single-slot equippedDecos to multi-item placedItems
        if (state.room && !state.room.placedItems) {
          const migrated: PlacedRoomItem[] = [];
          for (const d of state.room.equippedDecos ?? []) {
            if (d.slot === 'WALL') continue;
            const normId = normalizeItemId(d.decoId);
            if (!DECO_CATALOG[normId]) continue;
            const legacyPos =
              d.slot === 'FLOOR'
                ? state.room.decoPositions?.FLOOR
                : d.slot === 'TOY'
                ? state.room.decoPositions?.TOY
                : undefined;
            const spot = findNonOverlappingSpot(normId, migrated, legacyPos);
            migrated.push({
              instanceId: `inst-${normId}`,
              itemId: normId,
              x: spot.x,
              y: spot.y,
            });
          }
          if (migrated.length === 0) {
            migrated.push({
              instanceId: 'inst-floor_woven_rug',
              itemId: 'floor_woven_rug',
              x: 50,
              y: 8,
            });
          }
          state.room.placedItems = migrated;
        } else if (state.room?.placedItems) {
          state.room.placedItems = state.room.placedItems
            .map((p) => ({ ...p, itemId: normalizeItemId(p.itemId) }))
            .filter((p) => Boolean(DECO_CATALOG[p.itemId]));
        }
      },
      partialize: (state) => ({
        hasCompletedOnboarding: state.hasCompletedOnboarding,
        apiKey: state.apiKey,
        demoMode: state.demoMode,
        userProfile: state.userProfile,
        room: state.room,
        mealLogs: state.mealLogs,
        audioSettings: state.audioSettings,
        notificationSettings: state.notificationSettings,
      }),
    }
  )
);
