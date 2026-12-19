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
import { toLocalDateStr } from '../lib/dateUtils';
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
    badge: 'bg-[#EAF8EE] text-[#2F7854]',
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
    label: '甜甜點心',
    emoji: '🍬',
    badge: 'bg-[#FDECEC] text-[#B24545]',
  },
  DEEP_FRIED: {
    label: '香酥炸物',
    emoji: '🍟',
    badge: 'bg-[#FDECEC] text-[#B24545]',
  },
  ULTRA_PROCESSED: {
    label: '重口味小食',
    emoji: '🍿',
    badge: 'bg-[#FCEEE0] text-[#A85E2B]',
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
    const today = toLocalDateStr();
    const todayCount =
      userProfile.lastFeedDate === today ? userProfile.dailyFeedCount : 0;
    return calculateFeedReward(finalAnalysis, activePetSpecies, todayCount);
  }, [
    finalAnalysis,
    activePetSpecies,
    userProfile.dailyFeedCount,
    userProfile.lastFeedDate,
  ]);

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
        err instanceof Error ? err.message : '辨識餐點時出了點小狀況，請再試一次';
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
      setErrorMsg('讀取照片失敗，請換一張試試看。');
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#3E2E22]/40 backdrop-blur-[2px] sm:items-center sm:p-4">
      <div className="storybook-paper max-h-[88dvh] w-full max-w-[430px] overflow-y-auto rounded-t-[2rem] border-2 border-[#DECBB7] shadow-2xl sm:rounded-[2rem]">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b-2 border-dashed border-[#E8D8C6] bg-[#FFF8EE] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Wand2 className="h-5 w-5 text-[#E58A54]" />
            <h2 className="text-base font-black text-[#4E392C]">
              {step === 'PREVIEW' ? '魔法飼料預覽' : '分享今天這一餐'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EFE3D5] text-[#7A6555]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-2xl border-2 border-[#EAB5B5] bg-[#FFF2F2] p-3 text-xs font-bold text-[#B24545]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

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
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="storybook-btn flex flex-col items-center justify-center gap-2 rounded-[1.5rem] border-2 border-[#E7B992] bg-[#FFF4E8] py-5 text-[#B85E2B]"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E58A54] text-white shadow-xs">
                    <Camera className="h-6 w-6" />
                  </div>
                  <span className="text-sm font-black">拍下餐點</span>
                </button>

                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="storybook-btn flex flex-col items-center justify-center gap-2 rounded-[1.5rem] border-2 border-[#A7D5BE] bg-[#EEF9F3] py-5 text-[#2F7854]"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5BA98B] text-white shadow-xs">
                    <ImagePlus className="h-6 w-6" />
                  </div>
                  <span className="text-sm font-black">從相簿選擇</span>
                </button>
              </div>

              <div>
                <label className="mb-1 block text-xs font-black text-[#7C6555]">
                  小備註（選填）
                </label>
                <input
                  type="text"
                  value={userNote}
                  onChange={(e) => setUserNote(e.target.value)}
                  placeholder="例：去皮雞胸肉、半碗飯、無糖綠茶"
                  className="w-full rounded-2xl border-2 border-[#E4D3C1] bg-[#FFFDF8] px-3.5 py-2.5 text-sm font-medium text-[#4E392C] focus:border-[#E58A54] focus:outline-none"
                />
              </div>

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

              {/* Quick sample meals */}
              <div className="storybook-card rounded-[1.4rem] p-3.5">
                <div className="mb-2 text-xs font-black text-[#6E5646]">
                  🍱 快速選擇常見餐點
                </div>
                <div className="flex flex-wrap gap-2">
                  {DEMO_MEAL_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`demo-preset-${preset.id}`}
                      onClick={() => handleQuickDemoPreset(preset.id)}
                      className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#E4D3C1] bg-[#FFFDF8] px-3 py-1.5 text-xs font-bold text-[#5A4537] transition hover:border-[#E58A54] hover:bg-[#FFF4E8]"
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
              <p className="mt-4 text-sm font-black text-[#4E392C]">
                正在把餐點變成魔法飼料…
              </p>
            </div>
          )}

          {step === 'PREVIEW' &&
            finalAnalysis &&
            previewDelta &&
            previewReward && (
              <>
                <div className="storybook-card flex gap-3.5 rounded-[1.4rem] p-3.5">
                  {compressed ? (
                    <img
                      src={compressed.previewDataUrl}
                      alt={finalAnalysis.foodName}
                      className="h-20 w-20 shrink-0 rounded-2xl object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-[#FFF4E6] text-3xl">
                      🍽️
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="truncate text-base font-black text-[#4E392C]">
                        {finalAnalysis.foodName}
                      </h3>
                      {finalAnalysis.nutrition.isOverrideApplied && (
                        <span
                          data-testid="override-locked-badge"
                          className="inline-flex items-center gap-1 rounded-full bg-[#EDE9FE] px-2 py-0.5 text-[10px] font-black text-[#6D28D9]"
                        >
                          <Lock className="h-2.5 w-2.5" />
                          已套用標示
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#7C6555]">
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

                <div className="grid grid-cols-5 gap-1.5 rounded-2xl border border-[#E7D8C7] bg-[#F9F2E8] p-2 text-center">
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

                {/* Portion Adjustment */}
                <div className="storybook-card flex items-center justify-between rounded-2xl px-3.5 py-2.5">
                  <span className="text-xs font-black text-[#6E5646]">
                    份量微調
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
                        className={`rounded-xl px-3 py-1 text-xs font-black transition ${
                          portionMultiplier === m
                            ? 'bg-[#E58A54] text-white'
                            : 'bg-[#F5ECE2] text-[#7A6555]'
                        } disabled:opacity-45`}
                      >
                        {m} 份
                      </button>
                    ))}
                  </div>
                </div>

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

                {/* Expected Delta & Coins */}
                <div className="rounded-2xl border-2 border-[#E6D4BF] bg-[#FFF8EE] p-3.5">
                  <div className="flex items-center justify-between text-xs font-black text-[#4E392C]">
                    <span>給萌寵的能量</span>
                    <span className="text-[#A36A0F]">
                      {previewReward.dailyCapReached
                        ? '今日已領滿 4 次獎勵'
                        : `+${previewReward.totalCoins} 🪙`}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs font-black">
                    <span className="rounded-full bg-[#FFFDF8] px-2.5 py-1 text-[#2F7854]">
                      活力 +{previewDelta.vitality}
                    </span>
                    <span className="rounded-full bg-[#FFFDF8] px-2.5 py-1 text-[#C86E38]">
                      肌肉 +{previewDelta.muscle}
                    </span>
                    <span
                      className={`rounded-full bg-[#FFFDF8] px-2.5 py-1 ${
                        previewDelta.purity >= 0
                          ? 'text-[#3B82AD]'
                          : 'text-[#B24545]'
                      }`}
                    >
                      清爽 {previewDelta.purity >= 0 ? '+' : ''}
                      {previewDelta.purity}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep('PICK')}
                    className="rounded-2xl border-2 border-[#E4D3C1] px-4 py-3 text-xs font-black text-[#7C6555]"
                  >
                    重選
                  </button>
                  <button
                    type="button"
                    data-testid="confirm-feed-btn"
                    onClick={handleConfirmFeed}
                    className="storybook-btn flex flex-1 items-center justify-center gap-2 rounded-2xl border-[#C46A34] bg-[#E58A54] py-3.5 text-sm font-black text-white"
                  >
                    <Sparkles className="h-4 w-4" />
                    餵給萌寵吃！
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
    <div className="rounded-xl bg-[#FFFDF8] px-1 py-1.5">
      <div className="text-[10px] font-bold text-[#947E6E]">{label}</div>
      <div className="text-xs font-black text-[#4E392C]">{val}</div>
      <div className="text-[9px] text-[#A69283]">{unit}</div>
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
    <div className="storybook-card overflow-hidden rounded-2xl">
      <button
        type="button"
        data-testid="toggle-override-btn"
        onClick={props.onToggle}
        className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-black text-[#5A4537]"
      >
        <span className="inline-flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5 text-[#7C3AED]" />
          填入包裝營養標示（選填）
          {filledCount > 0 && (
            <span className="rounded-full bg-[#EDE9FE] px-1.5 py-0.5 text-[10px] font-black text-[#6D28D9]">
              已填 {filledCount} 項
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
        <div className="border-t-2 border-dashed border-[#ECE0D1] bg-[#FCF7EF] p-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            <OverrideField
              label="熱量 (kcal)"
              testId="ov-calories"
              value={props.ovCalories}
              onChange={props.setOvCalories}
              placeholder="280"
            />
            <OverrideField
              label="蛋白質 (g)"
              testId="ov-protein"
              value={props.ovProtein}
              onChange={props.setOvProtein}
              placeholder="35"
            />
            <OverrideField
              label="糖 (g)"
              testId="ov-sugar"
              value={props.ovSugar}
              onChange={props.setOvSugar}
              placeholder="0"
            />
            <OverrideField
              label="脂肪 (g)"
              testId="ov-fat"
              value={props.ovFat}
              onChange={props.setOvFat}
              placeholder="12"
            />
            <div className="col-span-2">
              <OverrideField
                label="蔬果份數（1 份約拳頭大）"
                testId="ov-veggie"
                value={props.ovVeggie}
                onChange={props.setOvVeggie}
                placeholder="1.5"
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
      <label className="mb-1 block text-[11px] font-bold text-[#7C6555]">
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
        className="w-full rounded-xl border-2 border-[#E4D3C1] bg-[#FFFDF8] px-3 py-1.5 text-xs font-bold text-[#4E392C] focus:border-[#E58A54] focus:outline-none"
      />
    </div>
  );
}
