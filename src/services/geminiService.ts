import { GoogleGenAI, Type } from '@google/genai';
import type {
  MealAnalysisResult,
  NutritionOverrideInput,
} from '../types/models';

export interface DemoMealPreset {
  id: string;
  label: string;
  emoji: string;
  keywords: string[];
  result: MealAnalysisResult;
}

export const DEMO_MEAL_PRESETS: DemoMealPreset[] = [
  {
    id: 'chicken_salad',
    label: '舒肥雞胸鮮蔬溫沙拉',
    emoji: '🥗',
    keywords: ['沙拉', '雞胸', '青菜', '健康', '蔬果', '便當', 'salad', 'chicken'],
    result: {
      foodName: '舒肥雞胸鮮蔬溫沙拉',
      categoryTags: ['VEGGIE_FRUIT', 'HIGH_PROTEIN', 'WHOLE_GRAIN'],
      nutrition: {
        caloriesKcal: 430,
        proteinGrams: 34,
        sugarGrams: 4,
        fatGrams: 11,
        veggieServings: 2,
        isOverrideApplied: false,
      },
      healthAssessment: {
        junkFoodSeverity: 0,
        isCleanHydration: false,
      },
      petReactionText: '哇！嫩雞胸配滿滿青菜，感覺全身充滿元氣啦！',
    },
  },
  {
    id: 'fried_chicken',
    label: '香酥脆皮炸雞腿',
    emoji: '🍗',
    keywords: ['炸雞', '鹹酥雞', '雞排', '薯條', '漢堡', 'fried', 'burger'],
    result: {
      foodName: '香酥脆皮炸雞腿',
      categoryTags: ['DEEP_FRIED', 'HIGH_PROTEIN', 'ULTRA_PROCESSED'],
      nutrition: {
        caloriesKcal: 540,
        proteinGrams: 26,
        sugarGrams: 3,
        fatGrams: 32,
        veggieServings: 0,
        isOverrideApplied: false,
      },
      healthAssessment: {
        junkFoodSeverity: 2,
        isCleanHydration: false,
      },
      petReactionText: '香噴噴的好誘人！等等記得多喝口水幫肚肚輕鬆一下喔～',
    },
  },
  {
    id: 'bubble_tea',
    label: '黑糖珍珠鮮奶茶',
    emoji: '🧋',
    keywords: ['珍奶', '奶茶', '手搖', '飲料', '甜點', '蛋糕', 'boba', 'sugar'],
    result: {
      foodName: '黑糖珍珠鮮奶茶',
      categoryTags: ['HIGH_SUGAR', 'ULTRA_PROCESSED'],
      nutrition: {
        caloriesKcal: 620,
        proteinGrams: 5,
        sugarGrams: 52,
        fatGrams: 18,
        veggieServings: 0,
        isOverrideApplied: false,
      },
      healthAssessment: {
        junkFoodSeverity: 3,
        isCleanHydration: false,
      },
      petReactionText: '甜甜的好療癒，不過頭有點暈呼呼～下杯來喝無糖茶吧！',
    },
  },
  {
    id: 'green_tea',
    label: '冰萃無糖四季春茶',
    emoji: '🍵',
    keywords: ['水', '無糖', '綠茶', '烏龍', '紅茶', '美式', 'tea', 'water'],
    result: {
      foodName: '冰萃無糖四季春茶',
      categoryTags: ['WATER_CLEAN'],
      nutrition: {
        caloriesKcal: 0,
        proteinGrams: 0,
        sugarGrams: 0,
        fatGrams: 0,
        veggieServings: 0,
        isOverrideApplied: false,
      },
      healthAssessment: {
        junkFoodSeverity: 0,
        isCleanHydration: true,
      },
      petReactionText: '咕嚕咕嚕～冰涼無糖好茶讓身體整個清爽無負擔了！',
    },
  },
  {
    id: 'salmon_onigiri',
    label: '超商炙燒鮭魚御飯糰',
    emoji: '🍙',
    keywords: ['飯糰', '超商', '鮭魚', '蛋', '豆漿', 'onigiri', 'salmon'],
    result: {
      foodName: '超商炙燒鮭魚御飯糰',
      categoryTags: ['HIGH_PROTEIN', 'WHOLE_GRAIN'],
      nutrition: {
        caloriesKcal: 235,
        proteinGrams: 12,
        sugarGrams: 2,
        fatGrams: 5,
        veggieServings: 0.5,
        isOverrideApplied: false,
      },
      healthAssessment: {
        junkFoodSeverity: 0,
        isCleanHydration: false,
      },
      petReactionText: '方便又清爽的小飯糰！配點青菜或無糖豆漿會更棒喔～',
    },
  },
];

export function hasAnyOverride(override?: NutritionOverrideInput): boolean {
  if (!override) return false;
  return Object.values(override).some(
    (v) => v !== undefined && v !== null && !Number.isNaN(v)
  );
}

/**
 * 程式層雙重保險：凡使用者有手動填寫之營養標示數值，100% 鎖定覆寫並標記 isOverrideApplied = true
 */
export function applyNutritionOverrideLock(
  result: MealAnalysisResult,
  override?: NutritionOverrideInput
): MealAnalysisResult {
  if (!hasAnyOverride(override) || !override) {
    return result;
  }

  const definedEntries = Object.entries(override).filter(
    ([, v]) => v !== undefined && v !== null && !Number.isNaN(v)
  );

  const lockedNutrition = {
    ...result.nutrition,
    ...Object.fromEntries(definedEntries),
    isOverrideApplied: true,
  };

  // 若手動填入的蛋白質 >= 15g，確保有 HIGH_PROTEIN 標籤供寵物加成使用
  const tags = new Set(result.categoryTags);
  if (lockedNutrition.proteinGrams >= 15) {
    tags.add('HIGH_PROTEIN');
  }
  if (lockedNutrition.veggieServings >= 1) {
    tags.add('VEGGIE_FRUIT');
  }
  if (lockedNutrition.sugarGrams >= 25) {
    tags.add('HIGH_SUGAR');
  }

  return {
    ...result,
    categoryTags: Array.from(tags),
    nutrition: lockedNutrition,
  };
}

/**
 * 呼叫 Google Gemini 2.5 Flash 多模態飲食辨識（嚴格執行手動標示 > 備註 > 影像估算）
 */
export async function analyzeMealWithGemini(params: {
  apiKey: string;
  imageBase64: string;
  mimeType: string;
  userNote?: string;
  nutritionOverride?: NutritionOverrideInput;
}): Promise<MealAnalysisResult> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  const useOverride = hasAnyOverride(params.nutritionOverride);

  const overridePrompt = useOverride
    ? `【最高優先級：手動營養標示覆寫】
使用者已提供包裝上的精準營養標示如下：
${JSON.stringify(params.nutritionOverride)}
嚴格規則：上述有提供的數值欄位必須原封不動採用，絕對不可自行修改！請結合食物圖片${params.userNote ? `與使用者備註：「${params.userNote}」` : ''}判斷餐點名稱、食物分類標籤（是否油炸/含糖）、補齊未填寫的欄位（如蔬果份數），並生成寵物療癒回饋台詞（30字內）。`
    : `請根據食物圖片${params.userNote ? `與使用者備註：「${params.userNote}」` : ''}，合理估算餐點營養成分與分類標籤，並生成寵物療癒回饋台詞（30字內）。`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: [
      {
        inlineData: {
          data: params.imageBase64,
          mimeType: params.mimeType,
        },
      },
      `你是一個療癒飲食養成遊戲「FoodyPet（食光萌寵）」的營養分析引擎。
${overridePrompt}
請輸出繁體中文 JSON，語氣溫暖可愛、不帶說教與責備。`,
    ],
    config: {
      responseMimeType: 'application/json',
      temperature: 0.2,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          foodName: { type: Type.STRING },
          categoryTags: {
            type: Type.ARRAY,
            items: {
              type: Type.STRING,
              enum: [
                'VEGGIE_FRUIT',
                'HIGH_PROTEIN',
                'WHOLE_GRAIN',
                'HIGH_SUGAR',
                'DEEP_FRIED',
                'ULTRA_PROCESSED',
                'WATER_CLEAN',
              ],
            },
          },
          nutrition: {
            type: Type.OBJECT,
            properties: {
              caloriesKcal: { type: Type.NUMBER },
              proteinGrams: { type: Type.NUMBER },
              sugarGrams: { type: Type.NUMBER },
              fatGrams: { type: Type.NUMBER },
              veggieServings: { type: Type.NUMBER },
              isOverrideApplied: { type: Type.BOOLEAN },
            },
            required: [
              'caloriesKcal',
              'proteinGrams',
              'sugarGrams',
              'fatGrams',
              'veggieServings',
              'isOverrideApplied',
            ],
          },
          healthAssessment: {
            type: Type.OBJECT,
            properties: {
              junkFoodSeverity: { type: Type.INTEGER },
              isCleanHydration: { type: Type.BOOLEAN },
            },
            required: ['junkFoodSeverity', 'isCleanHydration'],
          },
          petReactionText: { type: Type.STRING },
        },
        required: [
          'foodName',
          'categoryTags',
          'nutrition',
          'healthAssessment',
          'petReactionText',
        ],
      },
    },
  });

  if (!response.text) {
    throw new Error('Gemini API 未回傳有效內容');
  }

  const parsed = JSON.parse(response.text) as MealAnalysisResult;
  // Normalize junkFoodSeverity to 0..3
  parsed.healthAssessment.junkFoodSeverity = Math.max(
    0,
    Math.min(3, Math.round(parsed.healthAssessment.junkFoodSeverity))
  ) as 0 | 1 | 2 | 3;

  return applyNutritionOverrideLock(parsed, params.nutritionOverride);
}

/**
 * 離線試玩 / 模擬辨識模式（Demo Mode）
 * 未設定 API Key 前可完整體驗拍照、覆寫、預覽與餵食流程
 */
export async function analyzeMealDemo(params: {
  presetId?: string;
  userNote?: string;
  fileName?: string;
  nutritionOverride?: NutritionOverrideInput;
}): Promise<MealAnalysisResult> {
  // Short realistic latency so the magic-feed loading animation feels responsive
  await new Promise((resolve) => setTimeout(resolve, 450));

  let matched = params.presetId
    ? DEMO_MEAL_PRESETS.find((p) => p.id === params.presetId)
    : undefined;

  if (!matched) {
    const searchText = `${params.userNote ?? ''} ${params.fileName ?? ''}`.toLowerCase();
    if (searchText.trim().length > 0) {
      matched = DEMO_MEAL_PRESETS.find((p) =>
        p.keywords.some((kw) => searchText.includes(kw.toLowerCase()))
      );
    }
  }

  const chosen = matched ?? DEMO_MEAL_PRESETS[0];
  const cloned: MealAnalysisResult = {
    ...chosen.result,
    foodName:
      params.userNote && params.userNote.trim().length > 0 && !matched
        ? params.userNote.trim().slice(0, 24)
        : chosen.result.foodName,
    categoryTags: [...chosen.result.categoryTags],
    nutrition: { ...chosen.result.nutrition },
    healthAssessment: { ...chosen.result.healthAssessment },
  };

  return applyNutritionOverrideLock(cloned, params.nutritionOverride);
}
