import { describe, expect, it } from 'vitest';
import {
  analyzeMealDemo,
  applyNutritionOverrideLock,
} from './geminiService';
import type { MealAnalysisResult } from '../types/models';

describe('GeminiService nutrition override lock', () => {
  it('forces manual nutrition override values with 100% precision and sets isOverrideApplied=true', () => {
    const baseFriedChicken: MealAnalysisResult = {
      foodName: '香酥脆皮炸雞腿',
      categoryTags: ['DEEP_FRIED'],
      nutrition: {
        caloriesKcal: 540,
        proteinGrams: 20,
        sugarGrams: 5,
        fatGrams: 30,
        veggieServings: 0,
        isOverrideApplied: false,
      },
      healthAssessment: {
        junkFoodSeverity: 2,
        isCleanHydration: false,
      },
      petReactionText: '香噴噴！',
    };

    const locked = applyNutritionOverrideLock(baseFriedChicken, {
      proteinGrams: 35,
      sugarGrams: 0,
      caloriesKcal: 280,
    });

    expect(locked.nutrition.proteinGrams).toBe(35);
    expect(locked.nutrition.sugarGrams).toBe(0);
    expect(locked.nutrition.caloriesKcal).toBe(280);
    expect(locked.nutrition.fatGrams).toBe(30); // untouched field preserved
    expect(locked.nutrition.isOverrideApplied).toBe(true);
    expect(locked.categoryTags).toContain('HIGH_PROTEIN');
  });

  it('applies override lock identically in offline demo mode', async () => {
    const res = await analyzeMealDemo({
      presetId: 'fried_chicken',
      nutritionOverride: {
        proteinGrams: 35,
        sugarGrams: 0,
        caloriesKcal: 280,
      },
    });

    expect(res.foodName).toContain('炸雞');
    expect(res.nutrition.proteinGrams).toBe(35);
    expect(res.nutrition.sugarGrams).toBe(0);
    expect(res.nutrition.caloriesKcal).toBe(280);
    expect(res.nutrition.isOverrideApplied).toBe(true);
  });
});
