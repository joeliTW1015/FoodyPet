import type {
  AggregatedStats,
  FeedRewardResult,
  FrequencyTier,
  MealAnalysisResult,
  MealDelta,
  MemberSubPool,
  OverallPetState,
  PetRoomState,
  PetSpeciesId,
} from '../types/models';

export const ANTI_DEATH_FLOOR = 25;
export const DAILY_REWARD_FEED_CAP = 4;
export const BASE_FEED_COINS = 15;
export const BASE_FEED_XP = 20;
export const BALANCED_MEAL_BONUS_COINS = 10;
export const TEAM_SYNERGY_BONUS = 3;
export const MAINTENANCE_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours

export function clampStat(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value * 10) / 10));
}

export function getTargetMealsPerDay(tier: FrequencyTier): number {
  switch (tier) {
    case 'HIGH':
      return 3;
    case 'MEDIUM':
      return 1;
    case 'LOW':
      return 0.5;
  }
}

export function getBasePeriodHours(tier: FrequencyTier): number {
  switch (tier) {
    case 'HIGH':
      return 8;
    case 'MEDIUM':
      return 24;
    case 'LOW':
      return 48;
  }
}

/**
 * 個人狀態每小時衰減率 D_i = 18 / T_base,i
 * HIGH: 2.25/hr, MEDIUM: 0.75/hr, LOW: 0.375/hr
 */
export function getHourlyDecayRate(tier: FrequencyTier): number {
  return 18 / getBasePeriodHours(tier);
}

/**
 * 綜合健康狀態判定（依企劃書優先序）
 * 1. purity < 40 -> BLOATED（優先提醒減糖控油多喝水）
 * 2. vitality < 40 || muscle < 40 -> FATIGUED（營養不足）
 * 3. 三維皆 >= 75 -> RADIANT
 * 4. 其餘 -> HEALTHY
 */
export function determineOverallState(stats: {
  vitality: number;
  muscle: number;
  purity: number;
}): OverallPetState {
  if (stats.purity < 40) return 'BLOATED';
  if (stats.vitality < 40 || stats.muscle < 40) return 'FATIGUED';
  if (stats.vitality >= 75 && stats.muscle >= 75 && stats.purity >= 75) {
    return 'RADIANT';
  }
  return 'HEALTHY';
}

/**
 * 單餐餵食三維數值增量計算
 */
export function calculateMealDelta(
  analysis: MealAnalysisResult,
  activePetSpecies: PetSpeciesId
): MealDelta {
  const { nutrition, categoryTags, healthAssessment } = analysis;
  const hasWholeGrain = categoryTags.includes('WHOLE_GRAIN') ? 1 : 0;

  const rawVitality = Math.min(
    35,
    Math.max(0, nutrition.veggieServings) * 12 + hasWholeGrain * 5
  );
  const vitality = Math.round(rawVitality * 10) / 10;

  const muscle = Math.min(
    35,
    Math.floor(Math.max(0, nutrition.proteinGrams) / 10) * 8
  );

  let purity: number;
  if (healthAssessment.junkFoodSeverity === 0) {
    purity = 10 + (healthAssessment.isCleanHydration ? 8 : 0);
  } else {
    purity = -(healthAssessment.junkFoodSeverity * 12);
  }

  let capybaraPurityBonus = 0;
  if (
    activePetSpecies === 'hydration_capybara' &&
    (categoryTags.includes('WATER_CLEAN') || healthAssessment.isCleanHydration)
  ) {
    capybaraPurityBonus = 3;
    purity += capybaraPurityBonus;
  }

  return { vitality, muscle, purity, capybaraPurityBonus };
}

/**
 * 計算單次餵食獲得之 FoodyCoins 與 Account XP
 */
export function calculateFeedReward(
  analysis: MealAnalysisResult,
  activePetSpecies: PetSpeciesId,
  dailyFeedCountBefore: number
): FeedRewardResult {
  if (dailyFeedCountBefore >= DAILY_REWARD_FEED_CAP) {
    return {
      baseCoins: 0,
      balancedBonus: 0,
      petBuffApplied: false,
      petBuffLabel: null,
      totalCoins: 0,
      xpGained: 0,
      dailyCapReached: true,
    };
  }

  const { nutrition, categoryTags, healthAssessment } = analysis;
  const baseCoins = BASE_FEED_COINS;
  const isBalanced =
    nutrition.veggieServings >= 1 &&
    nutrition.proteinGrams >= 15 &&
    healthAssessment.junkFoodSeverity === 0;
  const balancedBonus = isBalanced ? BALANCED_MEAL_BONUS_COINS : 0;

  let totalCoins = baseCoins + balancedBonus;
  let petBuffApplied = false;
  let petBuffLabel: string | null = null;

  if (
    activePetSpecies === 'veggie_cat' &&
    categoryTags.includes('VEGGIE_FRUIT')
  ) {
    totalCoins = Math.ceil(totalCoins * 1.2);
    petBuffApplied = true;
    petBuffLabel = '蔬果貓鮮蔬加成 +20%';
  } else if (
    activePetSpecies === 'fitness_dog' &&
    categoryTags.includes('HIGH_PROTEIN')
  ) {
    totalCoins = Math.ceil(totalCoins * 1.2);
    petBuffApplied = true;
    petBuffLabel = '健身狗高蛋白加成 +20%';
  } else if (
    activePetSpecies === 'balance_panda' &&
    healthAssessment.junkFoodSeverity === 0
  ) {
    totalCoins = Math.ceil(totalCoins * 1.15);
    petBuffApplied = true;
    petBuffLabel = '全能熊貓健康餐加成 +15%';
  }

  return {
    baseCoins,
    balancedBonus,
    petBuffApplied,
    petBuffLabel,
    totalCoins,
    xpGained: BASE_FEED_XP,
    dailyCapReached: false,
  };
}

/**
 * 升級所需經驗值公式：Lv.1->2 需 40 XP，每級遞增 20 XP（累計至 Lv.5 共 280 XP）
 */
export function getXpRequiredForLevel(level: number): number {
  return 40 + Math.max(0, level - 1) * 20;
}

export function applyXpAndLevel(
  currentLevel: number,
  currentXp: number,
  gainedXp: number
): { level: number; xp: number; leveledUp: boolean } {
  let level = currentLevel;
  let xp = currentXp + Math.max(0, gainedXp);
  let leveledUp = false;

  while (xp >= getXpRequiredForLevel(level)) {
    xp -= getXpRequiredForLevel(level);
    level += 1;
    leveledUp = true;
  }

  return { level, xp, leveledUp };
}

/**
 * 目標相對衰減：單純時間流逝最低只會降至 25 分（休眠保護下限）；
 * 若原本因垃圾食物已低於 25 分，時間衰減不會繼續往下扣。
 */
export function decaySingleStat(current: number, decayAmount: number): number {
  if (decayAmount <= 0) return clampStat(current);
  if (current <= ANTI_DEATH_FLOOR) return clampStat(current);
  return clampStat(Math.max(ANTI_DEATH_FLOOR, current - decayAmount));
}

export function applyRelativeDecay(
  member: MemberSubPool,
  elapsedHours: number,
  nowMs: number
): MemberSubPool {
  if (elapsedHours <= 0) return member;
  const decayAmount = getHourlyDecayRate(member.frequencyTier) * elapsedHours;
  return {
    ...member,
    vitality: decaySingleStat(member.vitality, decayAmount),
    muscle: decaySingleStat(member.muscle, decayAmount),
    purity: decaySingleStat(member.purity, decayAmount),
    lastUpdatedAt: nowMs,
  };
}

/**
 * 計算平方根平滑權重並彙整房間三維總分與綜合狀態
 */
export function recalculateRoomPool(
  membersRecord: Record<string, MemberSubPool>
): {
  members: Record<string, MemberSubPool>;
  aggregatedStats: AggregatedStats;
} {
  const entries = Object.values(membersRecord);
  if (entries.length === 0) {
    return {
      members: {},
      aggregatedStats: {
        vitality: 65,
        muscle: 65,
        purity: 65,
        overallState: 'HEALTHY',
      },
    };
  }

  const sqrtValues = entries.map((m) =>
    Math.sqrt(getTargetMealsPerDay(m.frequencyTier))
  );
  const sqrtSum = sqrtValues.reduce((acc, v) => acc + v, 0);

  const updatedMembers: Record<string, MemberSubPool> = {};
  let totalV = 0;
  let totalM = 0;
  let totalP = 0;

  entries.forEach((m, idx) => {
    const weight = sqrtSum > 0 ? sqrtValues[idx] / sqrtSum : 1 / entries.length;
    updatedMembers[m.uid] = { ...m, weight };
    totalV += weight * m.vitality;
    totalM += weight * m.muscle;
    totalP += weight * m.purity;
  });

  const vitality = clampStat(totalV);
  const muscle = clampStat(totalM);
  const purity = clampStat(totalP);

  return {
    members: updatedMembers,
    aggregatedStats: {
      vitality,
      muscle,
      purity,
      overallState: determineOverallState({ vitality, muscle, purity }),
    },
  };
}

/**
 * 將某位成員的餵食增量寫入房間池；
 * 若為健康餐點或清淡淨化飲品，額外幫其他隊友對應正向維度回復 +3（Team Synergy）
 */
export function applyMemberFeedToRoom(
  room: PetRoomState,
  actorUid: string,
  delta: MealDelta,
  isHealthyOrClean: boolean,
  nowMs: number
): PetRoomState {
  const nextMembers: Record<string, MemberSubPool> = {};

  for (const [uid, member] of Object.entries(room.members)) {
    if (uid === actorUid) {
      nextMembers[uid] = {
        ...member,
        vitality: clampStat(member.vitality + delta.vitality),
        muscle: clampStat(member.muscle + delta.muscle),
        purity: clampStat(member.purity + delta.purity),
        lastUpdatedAt: nowMs,
      };
    } else if (isHealthyOrClean) {
      nextMembers[uid] = {
        ...member,
        vitality: clampStat(
          member.vitality + (delta.vitality > 0 ? TEAM_SYNERGY_BONUS : 0)
        ),
        muscle: clampStat(
          member.muscle + (delta.muscle > 0 ? TEAM_SYNERGY_BONUS : 0)
        ),
        purity: clampStat(
          member.purity + (delta.purity > 0 ? TEAM_SYNERGY_BONUS : 0)
        ),
      };
    } else {
      nextMembers[uid] = member;
    }
  }

  const recalculated = recalculateRoomPool(nextMembers);
  return {
    ...room,
    members: recalculated.members,
    aggregatedStats: recalculated.aggregatedStats,
  };
}

/**
 * 結算時間流逝：
 * 1. 每經過 6 小時切片，先依當下狀態發放被動維持獎勵（RADIANT +10、HEALTHY +5、其餘 +0）至房間寶箱，
 *    再套用該 6 小時各成員相對衰減。
 * 2. 剩餘不足 6 小時的尾數僅套用衰減，保留尾數時間供下次結算。
 */
export function settleTimePassage(
  room: PetRoomState,
  nowMs: number
): { room: PetRoomState; earnedChestCoins: number; ticksSettled: number } {
  const elapsedMs = Math.max(0, nowMs - room.lastRewardSettledAt);
  if (elapsedMs === 0) {
    return { room, earnedChestCoins: 0, ticksSettled: 0 };
  }

  const ticks = Math.floor(elapsedMs / MAINTENANCE_INTERVAL_MS);
  let currentMembers = { ...room.members };
  let currentStats = recalculateRoomPool(currentMembers).aggregatedStats;
  let earnedChestCoins = 0;
  let cursorMs = room.lastRewardSettledAt;

  for (let i = 0; i < ticks; i++) {
    if (currentStats.overallState === 'RADIANT') {
      earnedChestCoins += 10;
    } else if (currentStats.overallState === 'HEALTHY') {
      earnedChestCoins += 5;
    }

    cursorMs += MAINTENANCE_INTERVAL_MS;
    const decayedMembers: Record<string, MemberSubPool> = {};
    for (const [uid, m] of Object.entries(currentMembers)) {
      const memberElapsedHours = Math.max(0, (cursorMs - m.lastUpdatedAt) / 3600000);
      decayedMembers[uid] = applyRelativeDecay(m, memberElapsedHours, cursorMs);
    }
    const recalculated = recalculateRoomPool(decayedMembers);
    currentMembers = recalculated.members;
    currentStats = recalculated.aggregatedStats;
  }

  // 套用尾數時間衰減（未滿 6 小時部分）
  const finalMembers: Record<string, MemberSubPool> = {};
  for (const [uid, m] of Object.entries(currentMembers)) {
    const remainingHours = Math.max(0, (nowMs - m.lastUpdatedAt) / 3600000);
    finalMembers[uid] = applyRelativeDecay(m, remainingHours, nowMs);
  }
  const finalRecalc = recalculateRoomPool(finalMembers);

  return {
    room: {
      ...room,
      members: finalRecalc.members,
      aggregatedStats: finalRecalc.aggregatedStats,
      lastRewardSettledAt: room.lastRewardSettledAt + ticks * MAINTENANCE_INTERVAL_MS,
      pendingChestCoins: room.pendingChestCoins + earnedChestCoins,
    },
    earnedChestCoins,
    ticksSettled: ticks,
  };
}

/**
 * 依份量倍率縮放未手動鎖定的營養數值
 */
export function scaleMealAnalysis(
  analysis: MealAnalysisResult,
  multiplier: 0.5 | 1 | 1.5
): MealAnalysisResult {
  if (multiplier === 1 || analysis.nutrition.isOverrideApplied) {
    return analysis;
  }
  const round1 = (n: number) => Math.round(n * multiplier * 10) / 10;
  return {
    ...analysis,
    nutrition: {
      ...analysis.nutrition,
      caloriesKcal: Math.round(analysis.nutrition.caloriesKcal * multiplier),
      proteinGrams: round1(analysis.nutrition.proteinGrams),
      sugarGrams: round1(analysis.nutrition.sugarGrams),
      fatGrams: round1(analysis.nutrition.fatGrams),
      veggieServings: round1(analysis.nutrition.veggieServings),
    },
  };
}
