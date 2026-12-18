import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ImagePlus,
  Sparkles,
  X,
  ChevronDown,
  ChevronUp,
  Lock,
  Loader2,
  Wand2,
  AlertTriangle,
} from 'lucide-react';
import {
  calculateFeedReward,
  calculateMealDelta,
  scaleMealAnalysis,
} from '../engine/petEngine';
import { compressMealImage, type CompressedImageResult } from '../lib/imageUtils';
import { saveMealPhoto } from '../lib/photoDb';
import { soundManager } from '../lib/soundManager';
import {
  analyzeMealDemo,
  analyzeMealWithGemini,
  applyNutritionOverrideLock,
  DEMO_MEAL_PRESETS,
  hasAnyOverride,
} from '../services/geminiService';
import { useFoodyPetStore } from '../store/useFoodyPetStore';
import type {
  CategoryTag,
  MealAnalysisResult,
  NutritionOverrideInput,
} from '../types/models';

interface FeedMealSheetProps {
  open: boolean;
  onClose: () => void;
}

const MAGIC_FEED_LABELS: Record<
  CategoryTag,
  { label: string; emoji: string; badge: string }
> = {
  VEGGIE_FRUIT: {
    label: '鮮蔬能量粒',
    emoji: '🥬',
    badge: 'bg-[#E9F7EF] text-[#35805B]',
  },
  HIGH_PROTEIN: {
    label: '高蛋白肉乾',
    emoji: '🥩',
    badge: 'bg-[#FFF2E6] text-[#C86E38]',
  },
  WHOLE_GRAIN: {
    label: '原型穀物脆片',
    emoji: '🌾',
    badge: 'bg-[#F8F3E3] text-[#9A7A2C]',
  },
  WATER_CLEAN: {
    label: '清泉清爽露',
    emoji: '💧',
    badge: 'bg-[#EAF5FB] text-[#3B82AD]',
  },
  HIGH_SUGAR: {
    label: '高糖負擔警告',
    emoji: '🍬',
    badge: 'bg-[#FCEAEA] text-[#BA4A4A]',
  },
  DEEP_FRIED: {
    label: '油炸負擔警告',
    emoji: '🍟',
    badge: 'bg-[#FCEAEA] text-[#BA4A4A]',
  },
  ULTRA_PROCESSED: {
    label: '加工負擔提示',
    emoji: '⚠️',
    badge: 'bg-[#FDF0E6] text-[#B36630]',
  },
};

function parseOptionalNumber(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= 0 ? num : undefined;
}

export function FeedMealSheet({ open, onClose }: FeedMealSheetProps) {
  const apiKey = useFoodyPetStore((s) => s.apiKey);
  const demoMode = useFoodyPetStore((s) => s.demoMode);
  const userProfile = useFoodyPetStore((s) => s.userProfile);
  const activePetSpecies = useFoodyPetStore((s) => s.room.activePetSpecies);
  const feedMeal = useFoodyPetStore((s) => s.feedMeal);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<'PICK' | 'ANALYZING' | 'PREVIEW'>('PICK');
  const [compressed, setCompressed] = useState<CompressedImageResult | null>(null);
  const [userNote, setUserNote] = useState('');
  const [showOverrideForm, setShowOverrideForm] = useState(false);

  // Manual override string inputs
  const [ovCalories, setOvCalories] = useState('');
  const [ovProtein, setOvProtein] = useState('');
  const [ovSugar, setOvSugar] = useState('');
  const [ovFat, setOvFat] = useState('');
  const [ovVeggie, setOvVeggie] = useState('');

  const [baseAnalysis, setBaseAnalysis] = useState<MealAnalysisResult | null>(null);
  const [portionMultiplier, setPortionMultiplier] = useState<0.5 | 1 | 1.5>(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [usedDemoThisMeal, setUsedDemoThisMeal] = useState(false);

  useEffect(() => {
    if (!open) {
      setStep('PICK');
      setCompressed(null);
      setUserNote('');
      setShowOverrideForm(false);
      setOvCalories('');
      setOvProtein('');
      setOvSugar('');
      setOvFat('');
      setOvVeggie('');
      setBaseAnalysis(null);
      setPortionMultiplier(1);
      setErrorMsg(null);
    }
  }, [open]);

  const currentOverride: NutritionOverrideInput = useMemo(
    () => ({
      caloriesKcal: parseOptionalNumber(ovCalories),
      proteinGrams: parseOptionalNumber(ovProtein),
      sugarGrams: parseOptionalNumber(ovSugar),
      fatGrams: parseOptionalNumber(ovFat),
      veggieServings: parseOptionalNumber(ovVeggie),
    }),
    [ovCalories, ovProtein, ovSugar, ovFat, ovVeggie]
  );

  // Live final analysis combines AI/Demo base result + portion scaling + highest-priority manual override lock
  const finalAnalysis = useMemo(() => {
    if (!baseAnalysis) return null;
    const locked = hasAnyOverride(currentOverride)
      ? applyNutritionOverrideLock(baseAnalysis, currentOverride)
      : baseAnalysis;
    return scaleMealAnalysis(locked, portionMultiplier);
  }, [baseAnalysis, currentOverride, portionMultiplier]);

  const previewDelta = useMemo(() => {
    if (!finalAnalysis) return null;
    return calculateMealDelta(finalAnalysis, activePetSpecies);
  }, [finalAnalysis, activePetSpecies]);

  const previewReward = useMemo(() => {
    if (!finalAnalysis) return null;
    const today = new Date().toISOString().slice(0, 10);
    const todayCount =
      userProfile.lastFeedDate === today ? userProfile.dailyFeedCount : 0;
    return calculateFeedReward(finalAnalysis, activePetSpecies, todayCount);
  }, [finalAnalysis, activePetSpecies, userProfile.dailyFeedCount, userProfile.lastFeedDate]);

  if (!open) return null;

  const isLiveGeminiReady = !demoMode && apiKey.trim().length > 0;

  const runAnalysis = async (opts: {
    img?: CompressedImageResult;
    fileName?: string;
    presetId?: string;
  }) => {
    setStep('ANALYZING');
    setErrorMsg(null);

    try {
      const overrideObj = hasAnyOverride(currentOverride)
        ? currentOverride
        : undefined;

      if (isLiveGeminiReady && opts.img && !opts.presetId) {
        const res = await analyzeMealWithGemini({
          apiKey: apiKey.trim(),
          imageBase64: opts.img.base64,
          mimeType: opts.img.mimeType,
          userNote: userNote.trim() || undefined,
          nutritionOverride: overrideObj,
        });
        setBaseAnalysis(res);
        setUsedDemoThisMeal(false);
      } else {
        const res = await analyzeMealDemo({
          presetId: opts.presetId,
          userNote: userNote.trim() || undefined,
          fileName: opts.fileName,
          nutritionOverride: overrideObj,
        });
        setBaseAnalysis(res);
        setUsedDemoThisMeal(true);
      }
      setStep('PREVIEW');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : '辨識過程發生錯誤，請稍後再試';
      setErrorMsg(msg);
      setStep('PICK');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    soundManager.unlockAndStartBgm();
    soundManager.playSfx('camera');
    try {
      const comp = await compressMealImage(file, 1024, 0.82);
      setCompressed(comp);
      await runAnalysis({ img: comp, fileName: file.name });
    } catch {
      setErrorMsg('讀取或壓縮圖片失敗，請換一張照片試試。');
    }
  };

  const handleQuickDemoPreset = async (presetId: string) => {
    soundManager.unlockAndStartBgm();
    soundManager.playSfx('camera');
    setCompressed(null);
    await runAnalysis({ presetId });
  };

  const handleConfirmFeed = async () => {
    if (!finalAnalysis) return;
    soundManager.unlockAndStartBgm();

    let photoId: string | undefined;
    if (compressed) {
      photoId = `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await saveMealPhoto(photoId, compressed.blob);
    }

    const res = feedMeal({
      analysis: finalAnalysis,
      portionMultiplier: finalAnalysis.nutrition.isOverrideApplied
        ? 1
        : portionMultiplier,
      photoId,
      userNote: userNote.trim() || undefined,
      isDemoMode: usedDemoThisMeal,
    });

    if (res.leveledUp) {
      soundManager.playSfx('levelUp');
    } else if (finalAnalysis.healthAssessment.junkFoodSeverity >= 2) {
      soundManager.playSfx('feedBloated');
    } else {
      soundManager.playSfx('feedHappy');
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#3A2D24]/45 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[90dvh] w-full max-w-[430px] overflow-y-auto rounded-t-[2rem] border border-[#EFE2D3] bg-[#FDFBF8] shadow-2xl sm:rounded-[2rem]">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#F0E5D9] bg-[#FDFBF8]/95 px-5 py-4 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <Wand2 className="h-5 w-5 text-[#E58A54]" />
            <h2 className="text-base font-extrabold text-[#4A3B32]">
              {step === 'PREVIEW' ? '魔法飼料轉化預覽卡' : '拍照記錄與餵食'}
            </h2>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                isLiveGeminiReady
                  ? 'bg-[#E9F7EF] text-[#35805B]'
                  : 'bg-[#FFF3D8] text-[#B37517]'
              }`}
            >
              {isLiveGeminiReady ? 'Gemini 2.5 Flash' : '離線試玩模式'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F3EAE0] text-[#7A6B60]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-2xl border border-[#F2C6C6] bg-[#FFF2F2] p-3 text-xs font-semibold text-[#B54747]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Hidden File Inputs */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          {step === 'PICK' && (
            <>
              {/* Step 1: Primary Photo / Camera Actions */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-2 rounded-3xl border-2 border-[#E58A54]/30 bg-gradient-to-b from-[#FFF5EB] to-[#FFECDC] py-6 text-[#B85E2B] shadow-xs transition hover:border-[#E58A54] active:scale-[0.98]"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E58A54] text-white shadow-sm">
                    <Camera className="h-6 w-6" />
                  </div>
                  <span className="text-sm font-extrabold">立即拍照</span>
                  <span className="text-[11px] text-[#9E6B4B]">開啟相機拍餐點</span>
                </button>

                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-2 rounded-3xl border-2 border-[#5BA98B]/30 bg-gradient-to-b from-[#F0FAF5] to-[#E3F5EC] py-6 text-[#34785D] shadow-xs transition hover:border-[#5BA98B] active:scale-[0.98]"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5BA98B] text-white shadow-sm">
                    <ImagePlus className="h-6 w-6" />
                  </div>
                  <span className="text-sm font-extrabold">相簿選圖</span>
                  <span className="text-[11px] text-[#558A74]">自動壓縮 ≤1024px</span>
                </button>
              </div>

              {/* Optional Text Note */}
              <div>
                <label className="mb-1 block text-xs font-bold text-[#7A6B60]">
                  餐點補充備註（選填）
                </label>
                <input
                  type="text"
                  value={userNote}
                  onChange={(e) => setUserNote(e.target.value)}
                  placeholder="例：去皮雞胸肉、半碗五穀飯、無糖綠茶"
                  className="w-full rounded-2xl border border-[#E6D9CB] bg-white px-3.5 py-2.5 text-sm text-[#4A3B32] focus:border-[#E58A54] focus:outline-none"
                />
              </div>

              {/* Collapsible Pre-Analysis Manual Nutrition Override */}
              <OverrideFormAccordion
                open={showOverrideForm}
                onToggle={() => setShowOverrideForm((v) => !v)}
                ovCalories={ovCalories}
                ovProtein={ovProtein}
                ovSugar={ovSugar}
                ovFat={ovFat}
                ovVeggie={ovVeggie}
                setOvCalories={setOvCalories}
                setOvProtein={setOvProtein}
                setOvSugar={setOvSugar}
                setOvFat={setOvFat}
                setOvVeggie={setOvVeggie}
              />

              {/* Quick Demo / Sample Meals for instant 2-tap testing */}
              <div className="rounded-3xl border border-[#EFE2D3] bg-white p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#5A493E]">
                    ✨ 一鍵試玩範例餐點（免拍照快速體驗）
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {DEMO_MEAL_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`demo-preset-${preset.id}`}
                      onClick={() => handleQuickDemoPreset(preset.id)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#EAE0D5] bg-[#FCF8F3] px-3 py-1.5 text-xs font-bold text-[#5A493E] transition hover:border-[#E58A54] hover:bg-[#FFF3E8]"
                    >
                      <span>{preset.emoji}</span>
                      <span>{preset.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 'ANALYZING' && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FFF2E6]">
                <Loader2 className="h-8 w-8 animate-spin text-[#E58A54]" />
              </div>
              <p className="mt-4 text-sm font-extrabold text-[#4A3B32]">
                正在將餐點轉化為魔法飼料…
              </p>
              <p className="mt-1 text-xs text-[#8E7A6B]">
                {isLiveGeminiReady
                  ? 'Gemini 2.5 Flash 正在分析營養與寵物評語'
                  : '離線試玩引擎正在估算營養能量'}
              </p>
            </div>
          )}

          {step === 'PREVIEW' && finalAnalysis && previewDelta && previewReward && (
            <>
              {/* Preview Top Card */}
              <div className="flex gap-3.5 rounded-3xl border border-[#EFE2D3] bg-white p-3.5 shadow-xs">
                {compressed ? (
                  <img
                    src={compressed.previewDataUrl}
                    alt={finalAnalysis.foodName}
                    className="h-20 w-20 shrink-0 rounded-2xl object-cover"
                  />
                ) : (
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-[#FFF4E8] text-3xl">
                    🍽️
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="truncate text-base font-extrabold text-[#4A3B32]">
                      {finalAnalysis.foodName}
                    </h3>
                    {finalAnalysis.nutrition.isOverrideApplied && (
                      <span
                        data-testid="override-locked-badge"
                        className="inline-flex items-center gap-1 rounded-full bg-[#EDE9FE] px-2 py-0.5 text-[10px] font-extrabold text-[#6D28D9]"
                      >
                        <Lock className="h-2.5 w-2.5" />
                        手動標示已鎖定
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#7A6B60]">
                    「{finalAnalysis.petReactionText}」
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {finalAnalysis.categoryTags.map((tag) => {
                      const m = MAGIC_FEED_LABELS[tag];
                      return (
                        <span
                          key={tag}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${m.badge}`}
                        >
                          <span>{m.emoji}</span>
                          <span>{m.label}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Nutrition Grid */}
              <div className="grid grid-cols-5 gap-1.5 rounded-2xl bg-[#F8F2EA] p-2.5 text-center">
                <NutrientPill
                  label="熱量"
                  val={`${finalAnalysis.nutrition.caloriesKcal}`}
                  unit="kcal"
                />
                <NutrientPill
                  label="蛋白"
                  val={`${finalAnalysis.nutrition.proteinGrams}`}
                  unit="g"
                />
                <NutrientPill
                  label="糖"
                  val={`${finalAnalysis.nutrition.sugarGrams}`}
                  unit="g"
                />
                <NutrientPill
                  label="脂肪"
                  val={`${finalAnalysis.nutrition.fatGrams}`}
                  unit="g"
                />
                <NutrientPill
                  label="蔬果"
                  val={`${finalAnalysis.nutrition.veggieServings}`}
                  unit="份"
                />
              </div>

              {/* Portion Multiplier Chips */}
              <div className="flex items-center justify-between rounded-2xl border border-[#EFE2D3] bg-white px-3.5 py-2.5">
                <span className="text-xs font-bold text-[#6E5C4F]">
                  一鍵份量微調
                  {finalAnalysis.nutrition.isOverrideApplied && (
                    <span className="ml-1 text-[10px] text-[#9E8B7D]">
                      （覆寫鎖定中）
                    </span>
                  )}
                </span>
                <div className="flex gap-1.5">
                  {([0.5, 1, 1.5] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      disabled={finalAnalysis.nutrition.isOverrideApplied}
                      onClick={() => {
                        soundManager.playSfx('tap');
                        setPortionMultiplier(m);
                      }}
                      className={`rounded-xl px-3 py-1 text-xs font-extrabold transition ${
                        portionMultiplier === m
                          ? 'bg-[#E58A54] text-white'
                          : 'bg-[#F5ECE2] text-[#7A6B60]'
                      } disabled:opacity-45`}
                    >
                      {m} 份
                    </button>
                  ))}
                </div>
              </div>

              {/* Manual Override Accordion inside Preview */}
              <OverrideFormAccordion
                open={showOverrideForm}
                onToggle={() => setShowOverrideForm((v) => !v)}
                ovCalories={ovCalories}
                ovProtein={ovProtein}
                ovSugar={ovSugar}
                ovFat={ovFat}
                ovVeggie={ovVeggie}
                setOvCalories={setOvCalories}
                setOvProtein={setOvProtein}
                setOvSugar={setOvSugar}
                setOvFat={setOvFat}
                setOvVeggie={setOvVeggie}
              />

              {/* Expected Pet Effect & Reward Preview */}
              <div className="rounded-3xl border border-[#E9DCCD] bg-gradient-to-r from-[#FFF9F1] to-[#F3FAF6] p-3.5">
                <div className="flex items-center justify-between text-xs font-extrabold text-[#4A3B32]">
                  <span>預計轉化能量</span>
                  <span className="text-[#B87A14]">
                    {previewReward.dailyCapReached
                      ? '今日獎勵已達 4 次上限（仍記錄數值）'
                      : `+${previewReward.totalCoins} 食光幣 / +${previewReward.xpGained} XP`}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-xs font-bold">
                  <span className="rounded-full bg-white px-2.5 py-1 text-[#35805B] shadow-2xs">
                    活力 +{previewDelta.vitality}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-1 text-[#C86E38] shadow-2xs">
                    肌肉 +{previewDelta.muscle}
                  </span>
                  <span
                    className={`rounded-full bg-white px-2.5 py-1 shadow-2xs ${
                      previewDelta.purity >= 0
                        ? 'text-[#3B82AD]'
                        : 'text-[#BA4A4A]'
                    }`}
                  >
                    清爽 {previewDelta.purity >= 0 ? '+' : ''}
                    {previewDelta.purity}
                  </span>
                  {previewReward.petBuffLabel && (
                    <span className="rounded-full bg-[#FFF3D1] px-2.5 py-1 text-[#A76C12]">
                      ⭐ {previewReward.petBuffLabel}
                    </span>
                  )}
                </div>
              </div>

              {/* Confirm Feed CTA */}
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setStep('PICK')}
                  className="rounded-2xl border border-[#E5D7C8] px-4 py-3.5 text-xs font-bold text-[#7A6B60]"
                >
                  重選
                </button>
                <button
                  type="button"
                  data-testid="confirm-feed-btn"
                  onClick={handleConfirmFeed}
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#E58A54] py-3.5 text-sm font-extrabold text-white shadow-lg shadow-[#E58A54]/30 transition hover:bg-[#D77B45] active:scale-[0.98]"
                >
                  <Sparkles className="h-4 w-4" />
                  確認餵食寵物！
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function NutrientPill({
  label,
  val,
  unit,
}: {
  label: string;
  val: string;
  unit: string;
}) {
  return (
    <div className="rounded-xl bg-white px-1 py-1.5 shadow-2xs">
      <div className="text-[10px] font-bold text-[#8E7A6B]">{label}</div>
      <div className="text-xs font-extrabold text-[#4A3B32]">{val}</div>
      <div className="text-[9px] text-[#A28F80]">{unit}</div>
    </div>
  );
}

function OverrideFormAccordion(props: {
  open: boolean;
  onToggle: () => void;
  ovCalories: string;
  ovProtein: string;
  ovSugar: string;
  ovFat: string;
  ovVeggie: string;
  setOvCalories: (v: string) => void;
  setOvProtein: (v: string) => void;
  setOvSugar: (v: string) => void;
  setOvFat: (v: string) => void;
  setOvVeggie: (v: string) => void;
}) {
  const filledCount = [
    props.ovCalories,
    props.ovProtein,
    props.ovSugar,
    props.ovFat,
    props.ovVeggie,
  ].filter((v) => v.trim() !== '').length;

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E8DBCC] bg-white">
      <button
        type="button"
        data-testid="toggle-override-btn"
        onClick={props.onToggle}
        className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-bold text-[#5A493E]"
      >
        <span className="inline-flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5 text-[#7C3AED]" />
          手動輸入營養標示（最高優先級覆寫）
          {filledCount > 0 && (
            <span className="rounded-full bg-[#EDE9FE] px-1.5 py-0.5 text-[10px] font-extrabold text-[#6D28D9]">
              已鎖定 {filledCount} 項
            </span>
          )}
        </span>
        {props.open ? (
          <ChevronUp className="h-4 w-4 text-[#9A8779]" />
        ) : (
          <ChevronDown className="h-4 w-4 text-[#9A8779]" />
        )}
      </button>

      {props.open && (
        <div className="border-t border-[#F0E5D9] bg-[#FCF9F5] p-3.5">
          <p className="mb-2.5 text-[11px] text-[#867467]">
            填寫超商便當或飲料包裝上的精準數值，系統將 100% 鎖定採用，不會被 AI 改寫。
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <OverrideField
              label="熱量 (kcal)"
              testId="ov-calories"
              value={props.ovCalories}
              onChange={props.setOvCalories}
              placeholder="例如 280"
            />
            <OverrideField
              label="蛋白質 (g)"
              testId="ov-protein"
              value={props.ovProtein}
              onChange={props.setOvProtein}
              placeholder="例如 35"
            />
            <OverrideField
              label="糖 (g)"
              testId="ov-sugar"
              value={props.ovSugar}
              onChange={props.setOvSugar}
              placeholder="例如 0"
            />
            <OverrideField
              label="脂肪 (g)"
              testId="ov-fat"
              value={props.ovFat}
              onChange={props.setOvFat}
              placeholder="例如 12"
            />
            <div className="col-span-2">
              <OverrideField
                label="蔬果份數（1 份約 100g）"
                testId="ov-veggie"
                value={props.ovVeggie}
                onChange={props.setOvVeggie}
                placeholder="例如 1.5"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OverrideField({
  label,
  testId,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  testId: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-[11px] font-bold text-[#6E5C4F]">
        {label}
      </label>
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step="any"
        data-testid={testId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-[#E5D7C8] bg-white px-3 py-2 text-xs font-bold text-[#4A3B32] focus:border-[#7C3AED] focus:outline-none"
      />
    </div>
  );
}
