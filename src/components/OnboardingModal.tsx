import { useState } from 'react';
import { Check, Sparkles, ArrowRight } from 'lucide-react';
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
    title: '多吃新鮮蔬果',
    desc: '補充滿滿活力，推薦「蔬果貓」',
    emoji: '🥗',
  },
  {
    id: 'PROTEIN',
    title: '多補充優質蛋白',
    desc: '一起長出健康肌肉，推薦「健身狗」',
    emoji: '🍗',
  },
  {
    id: 'LOW_SUGAR',
    title: '少糖少油、多喝水',
    desc: '每天保持身體清爽無負擔',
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
    title: '隨緣輕鬆記',
    subtitle: '每 2 天 1 次',
    detail: '慢步調陪伴，完全零壓力',
  },
  {
    id: 'MEDIUM',
    title: '每日一餐（推薦）',
    subtitle: '每天 1 餐',
    detail: '剛好的日常小習慣',
  },
  {
    id: 'HIGH',
    title: '三餐都分享',
    subtitle: '每天 3 餐',
    detail: '每餐都拍給萌寵看',
  },
];

export function OnboardingModal({ onCompleteWithCamera }: OnboardingModalProps) {
  const existingKey = useFoodyPetStore((s) => s.apiKey);
  const completeOnboarding = useFoodyPetStore((s) => s.completeOnboarding);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [goals, setGoals] = useState<DietaryGoal[]>(['VEGGIE']);
  const [tier, setTier] = useState<FrequencyTier>('MEDIUM');
  const [displayName, setDisplayName] = useState('食光旅人');
  const [petName, setPetName] = useState('');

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
    completeOnboarding({
      displayName,
      petName: petName.trim() || starterPet.nameZh,
      dietaryGoals: goals,
      frequencyTier: tier,
      apiKey: existingKey,
      useDemoMode: existingKey.trim().length === 0,
    });
    if (openCameraImmediately) {
      onCompleteWithCamera();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#FBF4E9]/95 p-4 backdrop-blur-xs">
      <div className="storybook-card w-full max-w-[395px] overflow-hidden rounded-[2rem]">
        {/* Header */}
        <div className="border-b-2 border-dashed border-[#E6D6C4] bg-[#FFF7EC] px-6 pt-5 pb-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8CEB3] bg-[#FFFDF8] px-3 py-1 text-xs font-black text-[#C46A34]">
              <Sparkles className="h-3.5 w-3.5" />
              FoodyPet 食光萌寵
            </span>
            <span className="text-xs font-bold text-[#947E6E]">
              {step} / 3
            </span>
          </div>
          <div className="flex gap-1.5">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-2 flex-1 rounded-full transition-all ${
                  s <= step ? 'bg-[#E58A54]' : 'bg-[#EADFD1]'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="px-6 py-5">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-black text-[#4E392C]">
                  今天想怎麼照顧自己呢？
                </h2>
                <p className="mt-1 text-xs font-medium text-[#8C7564]">
                  你吃的每一餐，都會化作小屋裡萌寵的元氣！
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
                      className={`flex w-full items-center gap-3.5 rounded-2xl border-2 p-3.5 text-left transition ${
                        selected
                          ? 'border-[#E58A54] bg-[#FFF5EA]'
                          : 'border-[#E8DACB] bg-[#FFFDF8] hover:border-[#D9C3AE]'
                      }`}
                    >
                      <span className="text-2xl">{opt.emoji}</span>
                      <div className="flex-1">
                        <div className="font-black text-[#4E392C]">
                          {opt.title}
                        </div>
                        <div className="text-xs text-[#8C7564]">{opt.desc}</div>
                      </div>
                      <div
                        className={`flex h-6 w-6 items-center justify-center rounded-full ${
                          selected
                            ? 'bg-[#E58A54] text-white'
                            : 'border-2 border-[#D9C3AE] bg-white'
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
                className="storybook-btn flex w-full items-center justify-center gap-2 rounded-2xl border-[#C46A34] bg-[#E58A54] py-3.5 text-sm font-black text-white"
              >
                下一步：設定打卡步調
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-black text-[#4E392C]">
                  想用什麼步調記錄飲食？
                </h2>
                <p className="mt-1 text-xs font-medium text-[#8C7564]">
                  不用擔心忘記打卡，萌寵永遠都會在小屋安心等你！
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
                      className={`w-full rounded-2xl border-2 p-3.5 text-left transition ${
                        selected
                          ? 'border-[#5BA98B] bg-[#EEF9F3]'
                          : 'border-[#E8DACB] bg-[#FFFDF8] hover:border-[#D9C3AE]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-black text-[#4E392C]">
                          {opt.title}
                        </span>
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-black text-[#4A9175]">
                          {opt.subtitle}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#8C7564]">{opt.detail}</p>
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="mb-1 block text-xs font-black text-[#7C6555]">
                  你的稱呼
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={14}
                  placeholder="輸入暱稱"
                  className="w-full rounded-xl border-2 border-[#E4D3C1] bg-[#FFFDF8] px-3.5 py-2.5 text-sm font-bold text-[#4E392C] focus:border-[#E58A54] focus:outline-none"
                />
              </div>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="rounded-2xl border-2 border-[#E4D3C1] px-4 py-3 text-sm font-black text-[#8C7564]"
                >
                  上一步
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playSfx('tap');
                    setStep(3);
                  }}
                  className="storybook-btn flex flex-1 items-center justify-center gap-2 rounded-2xl border-[#C46A34] bg-[#E58A54] py-3 text-sm font-black text-white"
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
                <span className="rounded-full border border-[#ECCBA8] bg-[#FFF4E6] px-3 py-1 text-xs font-black text-[#C46A34]">
                  你的專屬夥伴
                </span>
                <h2 className="mt-2 text-xl font-black text-[#4E392C]">
                  {starterPet.nameZh}來報到啦！
                </h2>
              </div>

              <div
                className="mx-auto flex h-44 w-44 items-center justify-center rounded-full border-4 border-[#FFFDF8] shadow-inner"
                style={{ backgroundColor: starterPet.softBg }}
              >
                <img
                  src={starterPet.sprites.HEALTHY}
                  alt={starterPet.nameZh}
                  className="h-36 w-36 object-contain pet-sprite-shadow animate-pet-healthy"
                />
              </div>

              <div className="mx-auto flex max-w-[280px] items-center gap-2">
                <label
                  htmlFor="onboarding-pet-name"
                  className="shrink-0 text-xs font-black text-[#7C6555]"
                >
                  幫牠取個名字
                </label>
                <input
                  id="onboarding-pet-name"
                  type="text"
                  value={petName}
                  onChange={(e) => setPetName(e.target.value)}
                  maxLength={12}
                  placeholder={starterPet.nameZh}
                  className="min-w-0 flex-1 rounded-xl border-2 border-[#E4D3C1] bg-[#FFFDF8] px-3 py-1.5 text-center text-sm font-bold text-[#4E392C] focus:border-[#E58A54] focus:outline-none"
                />
              </div>

              <div className="rounded-2xl border border-[#EBE0D3] bg-[#FCF7EF] p-3.5 text-left">
                <div className="text-xs font-black text-[#C46A34]">
                  ✨ {starterPet.buffTitle}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#7C6555]">
                  {starterPet.description}
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleFinish(true)}
                  className="storybook-btn flex w-full items-center justify-center gap-2 rounded-2xl border-[#C46A34] bg-[#E58A54] py-3.5 text-sm font-black text-white"
                >
                  <Sparkles className="h-4 w-4" />
                  拍下第一餐餵給牠吃
                </button>
                <button
                  type="button"
                  onClick={() => handleFinish(false)}
                  className="w-full rounded-2xl py-2.5 text-xs font-black text-[#8C7564] hover:bg-[#F7EFE4]"
                >
                  先逛逛寵物小屋
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
