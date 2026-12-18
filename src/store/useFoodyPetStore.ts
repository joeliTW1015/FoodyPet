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
import { clearAllMealPhotos } from '../lib/photoDb';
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
  unlockPet: (speciesId: PetSpeciesId) => boolean;
  buyDeco: (decoId: string) => boolean;
  equipDeco: (decoId: string) => void;
  setDecoPosition: (slot: 'FLOOR' | 'TOY', x: number, y: number) => void;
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
  devSetStats: (stats: Partial<{ vitality: number; muscle: number; purity: number }>) => void;
  resetAllData: () => void;
}

function todayDateStr(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getEnvApiKey(): string {
  try {
    return (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? '';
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
    lastFeedDate: todayDateStr(now),
  };

  const room: PetRoomState = {
    roomId: 'room-local-main',
    mode: 'SOLO',
    activePetSpecies: 'veggie_cat',
    petName: '小橘芽',
    equippedDecos: [
      { slot: 'WALL', decoId: 'wall_sunny_cream' },
      { slot: 'FLOOR', decoId: 'floor_woven_rug' },
    ],
    decoPositions: {
      FLOOR: { x: 50, y: 4 },
      TOY: { x: 82, y: 12 },
    },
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
      bgmVolume: 0.28,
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
        const cleanPetName =
          petName.trim() || PET_CATALOG[starterPet].nameZh;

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
              new Set([...state.userProfile.unlockedPets, 'veggie_cat', 'fitness_dog'])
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
          lastSpeechText: `嗨 ${cleanName}！我是${cleanPetName}，點擊下方相機拍一張餐點餵我吧！`,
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
        // Settle pending time passage first
        const stateBefore = get();
        const settled = settleTimePassage(stateBefore.room, now).room;

        const today = todayDateStr(now);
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
          lastSpeechText: `換我「${catalogPet.nameZh}」來陪你啦！狀態與等級都完整繼承喔～`,
        });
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

      buyDeco: (decoId) => {
        const state = get();
        const item = DECO_CATALOG[decoId];
        if (!item) return false;
        if (state.userProfile.unlockedDecos.includes(decoId)) return true;
        if (state.userProfile.coins < item.price) return false;

        // Auto-equip immediately on purchase for instant gratification
        const filtered = state.room.equippedDecos.filter(
          (d) => d.slot !== item.slot
        );
        set({
          userProfile: {
            ...state.userProfile,
            coins: state.userProfile.coins - item.price,
            unlockedDecos: [...state.userProfile.unlockedDecos, decoId],
          },
          room: {
            ...state.room,
            equippedDecos: [...filtered, { slot: item.slot, decoId }],
          },
          lastSpeechText: `哇～新入手了「${item.nameZh}」，房間變得更溫馨啦！`,
        });
        return true;
      },

      equipDeco: (decoId) => {
        const state = get();
        const item = DECO_CATALOG[decoId];
        if (!item || !state.userProfile.unlockedDecos.includes(decoId)) return;

        const filtered = state.room.equippedDecos.filter(
          (d) => d.slot !== item.slot
        );
        set({
          room: {
            ...state.room,
            equippedDecos: [...filtered, { slot: item.slot, decoId }],
          },
        });
      },

      setDecoPosition: (slot, x, y) => {
        const state = get();
        set({
          room: {
            ...state.room,
            decoPositions: {
              ...(state.room.decoPositions ?? {}),
              [slot]: {
                x: Math.max(12, Math.min(88, Math.round(x * 10) / 10)),
                y: Math.max(2, Math.min(28, Math.round(y * 10) / 10)),
              },
            },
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
          lastSpeechText: `打開療癒寶箱！獲得 +${pending} 食光幣，謝謝你好好照顧我～`,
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
          displayName: name.trim() || `模擬隊友 ${currentCount}`,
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
          lastSpeechText: `${teammate.displayName} 加入共養房間啦！一起把寵物照顧得閃亮亮～`,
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
              ? `${mate.displayName} 餵了均衡健康餐！團隊加油溢出幫大家各回復 +3！`
              : `${mate.displayName} 剛剛誠實記錄了炸物點心，大家一起多喝水恢復清爽吧～`,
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
          lastSpeechText: '已無損切換回單人模式！你的個人數值、等級與圖鑑都 100% 保留喔。',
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
        // UTF-8 safe base64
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
            return { ok: false, message: '無效的 FoodyPet 同步碼格式' };
          }
          const state = get();
          if (Object.keys(state.room.members).length >= 4) {
            return { ok: false, message: '共養房間最多容納 4 位成員' };
          }
          const uid =
            parsed.member.uid || `peer-${Date.now().toString(36)}`;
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
            message: `成功匯入隊友「${imported.displayName}」並開始協同共養！`,
          };
        } catch {
          return { ok: false, message: '同步碼解析失敗，請確認是否完整複製' };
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
        // Shift historical timestamps backwards so settleTimePassage(room, now) accurately simulates +hours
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
              ? `時間快轉了 ${hours} 小時！寶箱新產出了 +${settled.earnedChestCoins} 食光幣，快點去領取吧～`
              : `時間快轉了 ${hours} 小時！來看看寵物目前的能量變化吧。`,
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
        const currentSpecies = state.room?.activePetSpecies;
        if (currentSpecies && PET_CATALOG[currentSpecies]?.comingSoon) {
          state.room.activePetSpecies = 'veggie_cat';
          state.room.petName = PET_CATALOG.veggie_cat.nameZh;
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
