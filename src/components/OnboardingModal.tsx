import { useState } from 'react';
import { Check, Sparkles, KeyRound, PlayCircle, ArrowRight } from 'lucide-react';
import { PET_CATALOG } from '../data/catalog';
import { soundManager } from '../lib/soundManager';
import { pickStarterPet, useFoodyPetStore } from '../store/useFoodyPetStore';
import type { DietaryGoal, FrequencyTier } from '../types/models';

interface OnboardingModalProps {
  onCompleteWithCamera: () => void;
}

const GOAL_OPTIONS: {
  id: DietaryGoal;
  title: string;
  desc: string;
  emoji: string;
}[] = [
  {
    id: 'VEGGIE',
    title: '多吃蔬果與原型全穀',
    desc: '提升活力值，推薦搭檔「蔬果貓」',
    emoji: '🥗',
  },
  {
    id: 'PROTEIN',
    title: '增肌補充優質蛋白',
    desc: '提升肌肉值，推薦搭檔「健身狗」',
    emoji: '🍗',
  },
  {
    id: 'LOW_SUGAR',
    title: '減糖控油、多喝好水',
    desc: '守護清爽值，遠離糖油負擔',
    emoji: '💧',
  },
];

const FREQ_OPTIONS: {
  id: FrequencyTier;
  title: string;
  subtitle: string;
  detail: string;
}[] = [
  {
    id: 'LOW',
    title: '隨緣輕鬆型',
    subtitle: '每 2 天記錄 1 次',
    detail: '能量緩慢衰減（48h 週期），完全零壓力',
  },
  {
    id: 'MEDIUM',
    title: '每日一餐型（推薦）',
    subtitle: '每天記錄 1 餐',
    detail: '最平衡的日常節奏（24h 週期）',
  },
  {
    id: 'HIGH',
    title: '三餐自律型',
    subtitle: '每天記錄 3 餐',
    detail: '高互動養成節奏（8h 週期）',
  },
];

export function OnboardingModal({ onCompleteWithCamera }: OnboardingModalProps) {
  const existingKey = useFoodyPetStore((s) => s.apiKey);
  const completeOnboarding = useFoodyPetStore((s) => s.completeOnboarding);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [goals, setGoals] = useState<DietaryGoal[]>(['VEGGIE']);
  const [tier, setTier] = useState<FrequencyTier>('MEDIUM');
  const [displayName, setDisplayName] = useState('食光旅人');
  const [apiKeyInput, setApiKeyInput] = useState(existingKey);
  const [showKeyBox, setShowKeyBox] = useState(false);

  const starterId = pickStarterPet(goals);
  const starterPet = PET_CATALOG[starterId];

  const toggleGoal = (goal: DietaryGoal) => {
    soundManager.playSfx('tap');
    setGoals((prev) =>
      prev.includes(goal)
        ? prev.length > 1
          ? prev.filter((g) => g !== goal)
          : prev
        : [...prev, goal]
    );
  };

  const handleFinish = (openCameraImmediately: boolean) => {
    soundManager.unlockAndStartBgm();
    soundManager.playSfx('levelUp');
    const trimmedKey = apiKeyInput.trim();
    completeOnboarding({
      displayName,
      petName: starterPet.nameZh,
      dietaryGoals: goals,
      frequencyTier: tier,
      apiKey: trimmedKey,
      useDemoMode: trimmedKey.length === 0,
    });
    if (openCameraImmediately) {
      onCompleteWithCamera();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#FDF8F2]/95 p-4 backdrop-blur-md">
      <div className="w-full max-w-[400px] overflow-hidden rounded-3xl border border-[#EFE2D3] bg-white shadow-xl">
        {/* Progress header */}
        <div className="bg-gradient-to-r from-[#FFF4E8] via-[#FDF8F2] to-[#EEF8F1] px-6 pt-5 pb-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-[#C97642] shadow-xs">
              <Sparkles className="h-3.5 w-3.5" />
              FoodyPet 食光萌寵
            </span>
            <span className="text-xs font-semibold text-[#8E7A6B]">
              步驟 {step} / 3
            </span>
          </div>
          <div className="flex gap-1.5">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-1.5 flex-1 rounded-full transition-all ${
                  s <= step ? 'bg-[#E58A54]' : 'bg-[#EADFD3]'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="px-6 py-5">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-extrabold text-[#4A3B32]">
                  你想透過飲食照顧什麼？
                </h2>
                <p className="mt-1 text-sm text-[#867467]">
                  寵物吃得好不好，就是你吃得好不好。可複選主要目標！
                </p>
              </div>

              <div className="space-y-2.5">
                {GOAL_OPTIONS.map((opt) => {
                  const selected = goals.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleGoal(opt.id)}
                      className={`flex w-full items-center gap-3.5 rounded-2xl border-2 p-3.5 text-left transition-all ${
                        selected
                          ? 'border-[#E58A54] bg-[#FFF6EE] shadow-xs'
                          : 'border-[#EFE5DA] bg-[#FCF9F5] hover:border-[#DECABB]'
                      }`}
                    >
                      <span className="text-2xl">{opt.emoji}</span>
                      <div className="flex-1">
                        <div className="font-bold text-[#4A3B32]">
                          {opt.title}
                        </div>
                        <div className="text-xs text-[#867467]">{opt.desc}</div>
                      </div>
                      <div
                        className={`flex h-6 w-6 items-center justify-center rounded-full ${
                          selected
                            ? 'bg-[#E58A54] text-white'
                            : 'border border-[#D8C6B6] bg-white'
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5" />}
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  soundManager.playSfx('tap');
                  setStep(2);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#E58A54] py-3.5 text-sm font-bold text-white shadow-md shadow-[#E58A54]/25 transition hover:bg-[#D77B45] active:scale-[0.98]"
              >
                下一步：設定打卡步調
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-extrabold text-[#4A3B32]">
                  你希望的記錄頻率是？
                </h2>
                <p className="mt-1 text-sm text-[#867467]">
                  系統會依你的目標調整衰減速度，而且寵物永遠不會餓死！
                </p>
              </div>

              <div className="space-y-2.5">
                {FREQ_OPTIONS.map((opt) => {
                  const selected = tier === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        soundManager.playSfx('tap');
                        setTier(opt.id);
                      }}
                      className={`w-full rounded-2xl border-2 p-3.5 text-left transition-all ${
                        selected
                          ? 'border-[#5BA98B] bg-[#EEF9F3] shadow-xs'
                          : 'border-[#EFE5DA] bg-[#FCF9F5] hover:border-[#DECABB]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#4A3B32]">
                          {opt.title}
                        </span>
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#5BA98B]">
                          {opt.subtitle}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#7A6B60]">{opt.detail}</p>
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#7A6B60]">
                  你的暱稱（之後可在共養模式顯示）
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={14}
                  placeholder="輸入暱稱"
                  className="w-full rounded-xl border border-[#E5D7C8] bg-[#FCF9F5] px-3.5 py-2.5 text-sm font-medium text-[#4A3B32] focus:border-[#E58A54] focus:outline-none"
                />
              </div>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="rounded-2xl border border-[#E5D7C8] px-4 py-3 text-sm font-bold text-[#7A6B60]"
                >
                  上一步
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playSfx('tap');
                    setStep(3);
                  }}
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#E58A54] py-3 text-sm font-bold text-white shadow-md shadow-[#E58A54]/25 transition hover:bg-[#D77B45]"
                >
                  認識你的初始萌寵
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 text-center">
              <div>
                <span className="rounded-full bg-[#FFF2E6] px-3 py-1 text-xs font-bold text-[#D17842]">
                  專屬配對完成
                </span>
                <h2 className="mt-2 text-xl font-extrabold text-[#4A3B32]">
                  歡迎你的搭檔：{starterPet.nameZh}！
                </h2>
              </div>

              <div
                className="mx-auto flex h-44 w-44 items-center justify-center rounded-full border-4 border-white shadow-inner"
                style={{ backgroundColor: starterPet.softBg }}
              >
                <img
                  src={starterPet.sprites.HEALTHY}
                  alt={starterPet.nameZh}
                  className="h-36 w-36 object-contain pet-sprite-shadow animate-pet-healthy"
                />
              </div>

              <div className="rounded-2xl bg-[#FCF8F3] p-3.5 text-left">
                <div className="text-xs font-bold text-[#C97642]">
                  專屬加成：{starterPet.buffTitle}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#7A6B60]">
                  {starterPet.description}（另一隻初始免費萌寵也已開放於圖鑑隨時無損切換！）
                </p>
              </div>

              {/* Optional Gemini API Key */}
              <div className="rounded-2xl border border-[#EFE2D3] bg-[#FDFBF8] p-3 text-left">
                <button
                  type="button"
                  onClick={() => setShowKeyBox((v) => !v)}
                  className="flex w-full items-center justify-between text-xs font-bold text-[#6E5C4F]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5 text-[#E58A54]" />
                    {apiKeyInput.trim()
                      ? '已設定 Gemini API Key（即時辨識）'
                      : '有 Gemini API Key？（選填，可先離線試玩）'}
                  </span>
                  <span className="text-[#C97642]">
                    {showKeyBox ? '收合' : '展開'}
                  </span>
                </button>
                {showKeyBox && (
                  <div className="mt-2.5 space-y-1.5">
                    <input
                      type="password"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      placeholder="貼上 AIza... 開頭的 Gemini API Key"
                      className="w-full rounded-xl border border-[#E5D7C8] bg-white px-3 py-2 text-xs text-[#4A3B32] focus:border-[#E58A54] focus:outline-none"
                    />
                    <p className="text-[11px] text-[#8E7A6B]">
                      僅儲存在你的瀏覽器 localStorage，之後也可隨時於「設定」頁新增或修改。
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleFinish(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#E58A54] py-3.5 text-sm font-bold text-white shadow-md shadow-[#E58A54]/30 transition hover:bg-[#D77B45] active:scale-[0.98]"
                >
                  <Sparkles className="h-4 w-4" />
                  領養並體驗首次拍照餵食
                </button>
                <button
                  type="button"
                  onClick={() => handleFinish(false)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-bold text-[#867467] hover:bg-[#F7EFE6]"
                >
                  <PlayCircle className="h-3.5 w-3.5" />
                  先逛逛寵物小屋（離線試玩模式）
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
