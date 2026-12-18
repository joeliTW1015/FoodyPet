import { describe, expect, it } from 'vitest';
import {
  ANTI_DEATH_FLOOR,
  applyMemberFeedToRoom,
  applyRelativeDecay,
  applyXpAndLevel,
  calculateFeedReward,
  calculateMealDelta,
  determineOverallState,
  getHourlyDecayRate,
  recalculateRoomPool,
  settleTimePassage,
} from './petEngine';
import type { MealAnalysisResult, MemberSubPool, PetRoomState } from '../types/models';

const makeMeal = (overrides: Partial<MealAnalysisResult> = {}): MealAnalysisResult => ({
  foodName: '鮮蔬雞胸沙拉',
  categoryTags: ['VEGGIE_FRUIT', 'HIGH_PROTEIN', 'WHOLE_GRAIN'],
  nutrition: {
    caloriesKcal: 420,
    proteinGrams: 32,
    sugarGrams: 4,
    fatGrams: 10,
    veggieServings: 2,
    isOverrideApplied: false,
  },
  healthAssessment: {
    junkFoodSeverity: 0,
    isCleanHydration: false,
  },
  petReactionText: '哇！營養超均衡，吃得好開心！',
  ...overrides,
});

const makeMember = (overrides: Partial<MemberSubPool> = {}): MemberSubPool => ({
  uid: 'me',
  displayName: '我',
  frequencyTier: 'MEDIUM',
  weight: 1,
  vitality: 80,
  muscle: 80,
  purity: 80,
  lastUpdatedAt: 1_000_000,
  ...overrides,
});

const makeRoom = (
  members: Record<string, MemberSubPool>,
  overrides: Partial<PetRoomState> = {}
): PetRoomState => {
  const recalc = recalculateRoomPool(members);
  return {
    roomId: 'room-1',
    mode: Object.keys(members).length > 1 ? 'COOP' : 'SOLO',
    activePetSpecies: 'veggie_cat',
    petName: '小橘芽',
    equippedDecos: [
      { slot: 'WALL', decoId: 'wall_sunny_cream' },
      { slot: 'FLOOR', decoId: 'floor_woven_rug' },
    ],
    members: recalc.members,
    aggregatedStats: recalc.aggregatedStats,
    lastRewardSettledAt: 1_000_000,
    pendingChestCoins: 0,
    ...overrides,
  };
};

describe('PetEngine', () => {
  it('calculates meal deltas with caps, whole grain, clean hydration, and capybara bonus', () => {
    const balanced = makeMeal();
    const delta = calculateMealDelta(balanced, 'veggie_cat');
    // 2*12 + 5 = 29, floor(32/10)*8 = 24, healthy = +10
    expect(delta.vitality).toBe(29);
    expect(delta.muscle).toBe(24);
    expect(delta.purity).toBe(10);

    // Cap at 35 for high veggie & high protein
    const huge = makeMeal({
      nutrition: {
        caloriesKcal: 700,
        proteinGrams: 60,
        sugarGrams: 2,
        fatGrams: 8,
        veggieServings: 4,
        isOverrideApplied: false,
      },
    });
    const hugeDelta = calculateMealDelta(huge, 'fitness_dog');
    expect(hugeDelta.vitality).toBe(35);
    expect(hugeDelta.muscle).toBe(35);

    // Clean water with hydration_capybara: +10 + 8 + 3 = +21
    const water = makeMeal({
      foodName: '無糖綠茶',
      categoryTags: ['WATER_CLEAN'],
      nutrition: {
        caloriesKcal: 0,
        proteinGrams: 0,
        sugarGrams: 0,
        fatGrams: 0,
        veggieServings: 0,
        isOverrideApplied: false,
      },
      healthAssessment: { junkFoodSeverity: 0, isCleanHydration: true },
    });
    const waterDelta = calculateMealDelta(water, 'hydration_capybara');
    expect(waterDelta.purity).toBe(21);
    expect(waterDelta.capybaraPurityBonus).toBe(3);

    // Junk food severity 3 -> -36 purity
    const junk = makeMeal({
      categoryTags: ['HIGH_SUGAR', 'DEEP_FRIED'],
      healthAssessment: { junkFoodSeverity: 3, isCleanHydration: false },
    });
    expect(calculateMealDelta(junk, 'veggie_cat').purity).toBe(-36);
  });

  it('rewards honest logging even for junk food and applies pet buffs with Math.ceil', () => {
    const boba = makeMeal({
      foodName: '全糖珍珠奶茶',
      categoryTags: ['HIGH_SUGAR'],
      nutrition: {
        caloriesKcal: 650,
        proteinGrams: 4,
        sugarGrams: 55,
        fatGrams: 18,
        veggieServings: 0,
        isOverrideApplied: false,
      },
      healthAssessment: { junkFoodSeverity: 3, isCleanHydration: false },
    });
    const junkReward = calculateFeedReward(boba, 'veggie_cat', 0);
    expect(junkReward.baseCoins).toBe(15);
    expect(junkReward.totalCoins).toBe(15);
    expect(junkReward.xpGained).toBe(20);

    // Balanced meal + fitness_dog (+20%): (15 + 10) * 1.2 = 30
    const proteinReward = calculateFeedReward(makeMeal(), 'fitness_dog', 1);
    expect(proteinReward.balancedBonus).toBe(10);
    expect(proteinReward.totalCoins).toBe(30);
    expect(proteinReward.petBuffApplied).toBe(true);

    // Balance panda +15% with Math.ceil: 25 * 1.15 = 28.75 -> 29
    const pandaReward = calculateFeedReward(makeMeal(), 'balance_panda', 0);
    expect(pandaReward.totalCoins).toBe(29);

    // Daily cap at 4 meals
    const capped = calculateFeedReward(makeMeal(), 'veggie_cat', 4);
    expect(capped.dailyCapReached).toBe(true);
    expect(capped.totalCoins).toBe(0);
    expect(capped.xpGained).toBe(0);
  });

  it('distinguishes BLOATED over FATIGUED, plus RADIANT and HEALTHY states', () => {
    expect(determineOverallState({ vitality: 80, muscle: 75, purity: 90 })).toBe('RADIANT');
    expect(determineOverallState({ vitality: 74, muscle: 80, purity: 80 })).toBe('HEALTHY');
    expect(determineOverallState({ vitality: 39, muscle: 80, purity: 60 })).toBe('FATIGUED');
    // Purity < 40 takes priority even if vitality is also < 40
    expect(determineOverallState({ vitality: 30, muscle: 30, purity: 35 })).toBe('BLOATED');
  });

  it('applies goal-relative decay rates and enforces anti-death floor of 25', () => {
    expect(getHourlyDecayRate('HIGH')).toBeCloseTo(2.25);
    expect(getHourlyDecayRate('MEDIUM')).toBeCloseTo(0.75);
    expect(getHourlyDecayRate('LOW')).toBeCloseTo(0.375);

    const lowMember = makeMember({
      uid: 'low',
      frequencyTier: 'LOW',
      vitality: 35,
      muscle: 40,
      purity: 30,
    });
    // 48h decay for LOW = 18 points -> floor at 25
    const decayed = applyRelativeDecay(lowMember, 48, 1_000_000 + 48 * 3600_000);
    expect(decayed.vitality).toBe(ANTI_DEATH_FLOOR);
    expect(decayed.muscle).toBe(ANTI_DEATH_FLOOR);
    expect(decayed.purity).toBe(ANTI_DEATH_FLOOR);

    // If purity was already 10 due to junk food, time decay does not lower it further
    const bloatedMember = makeMember({ purity: 10 });
    const afterDecay = applyRelativeDecay(bloatedMember, 24, 1_000_000 + 24 * 3600_000);
    expect(afterDecay.purity).toBe(10);
  });

  it('computes square-root smoothed co-op weights and Team Synergy +3', () => {
    const members = {
      a: makeMember({ uid: 'a', frequencyTier: 'HIGH', vitality: 80, muscle: 80, purity: 80 }),
      b: makeMember({ uid: 'b', frequencyTier: 'MEDIUM', vitality: 60, muscle: 60, purity: 60 }),
      c: makeMember({ uid: 'c', frequencyTier: 'LOW', vitality: 40, muscle: 40, purity: 40 }),
    };
    const { members: weighted, aggregatedStats } = recalculateRoomPool(members);
    const weightSum = weighted.a.weight + weighted.b.weight + weighted.c.weight;
    expect(weightSum).toBeCloseTo(1, 6);
    expect(weighted.a.weight).toBeGreaterThan(weighted.b.weight);
    expect(weighted.b.weight).toBeGreaterThan(weighted.c.weight);
    expect(aggregatedStats.vitality).toBeGreaterThan(60);
    expect(aggregatedStats.vitality).toBeLessThan(75);

    // Feed healthy meal by 'a' -> 'b' and 'c' get +3 synergy on positive delta dimensions
    const room = makeRoom(members);
    const afterFeed = applyMemberFeedToRoom(
      room,
      'a',
      { vitality: 12, muscle: 8, purity: 10, capybaraPurityBonus: 0 },
      true,
      2_000_000
    );
    expect(afterFeed.members.a.vitality).toBe(92);
    expect(afterFeed.members.b.vitality).toBe(63);
    expect(afterFeed.members.b.muscle).toBe(63);
    expect(afterFeed.members.c.purity).toBe(43);
  });

  it('settles 6-hour passive maintenance rewards accurately on time skip', () => {
    const radiantRoom = makeRoom({
      me: makeMember({ vitality: 85, muscle: 85, purity: 85, frequencyTier: 'HIGH' }),
    });
    const after6h = settleTimePassage(radiantRoom, 1_000_000 + 6 * 3600_000);
    expect(after6h.ticksSettled).toBe(1);
    expect(after6h.earnedChestCoins).toBe(10);
    expect(after6h.room.pendingChestCoins).toBe(10);

    const fatiguedRoom = makeRoom({
      me: makeMember({ vitality: 35, muscle: 70, purity: 70 }),
    });
    const after6hFatigued = settleTimePassage(fatiguedRoom, 1_000_000 + 6 * 3600_000);
    expect(after6hFatigued.earnedChestCoins).toBe(0);
  });

  it('handles XP progression and Lv.5 threshold', () => {
    // Lv.1->2: 40, 2->3: 60, 3->4: 80, 4->5: 100 (total 280 XP = 14 meals)
    const res = applyXpAndLevel(1, 0, 280);
    expect(res.level).toBe(5);
    expect(res.xp).toBe(0);
    expect(res.leveledUp).toBe(true);
  });
});
