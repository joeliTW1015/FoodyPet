import { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, Lock, Sparkles } from 'lucide-react';
import { DAILY_REWARD_FEED_CAP } from '../engine/petEngine';
import { getMealPhotoBlob } from '../lib/photoDb';
import { soundManager } from '../lib/soundManager';
import { useFoodyPetStore } from '../store/useFoodyPetStore';
import type { MealLogEntry } from '../types/models';

interface MealDiaryViewProps {
  onBackHome: () => void;
}

export function MealDiaryView({ onBackHome }: MealDiaryViewProps) {
  const userProfile = useFoodyPetStore((s) => s.userProfile);
  const mealLogs = useFoodyPetStore((s) => s.mealLogs);

  const today = new Date().toISOString().slice(0, 10);
  const todayCount =
    userProfile.lastFeedDate === today ? userProfile.dailyFeedCount : 0;

  return (
    <div className="storybook-paper h-full overflow-y-auto px-4 pt-4 pb-24">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('tap');
              onBackHome();
            }}
            aria-label="返回小屋"
            className="storybook-pill flex h-9 w-9 items-center justify-center rounded-full text-[#6E5646]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="flex items-center gap-1.5 text-lg font-black text-[#4E392C]">
              <BookOpen className="h-5 w-5 text-[#E58A54]" />
              食光日記
            </h1>
            <p className="text-xs font-medium text-[#8C7564]">
              記錄與萌寵一起享用的每一餐
            </p>
          </div>
        </div>
        <div className="storybook-pill rounded-2xl px-3 py-1 text-right">
          <div className="text-[10px] font-bold text-[#947E6E]">今日獎勵</div>
          <div className="text-xs font-black text-[#C46A34]">
            {Math.min(todayCount, DAILY_REWARD_FEED_CAP)} / {DAILY_REWARD_FEED_CAP}
          </div>
        </div>
      </div>

      {mealLogs.length === 0 ? (
        <div className="storybook-card mt-10 rounded-[1.6rem] border-dashed p-8 text-center">
          <div className="text-4xl">🍱</div>
          <p className="mt-3 text-sm font-black text-[#5A4537]">
            日記本還是空白的喔
          </p>
          <p className="mt-1 text-xs text-[#8C7564]">
            點擊下方相機按鈕，記錄今天的第一餐吧！
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {mealLogs.map((entry) => (
            <MealLogCard key={entry.id} entry={entry} />
          ))}
        </div>
      )}
    </div>
  );
}

function MealLogCard({ entry }: { entry: MealLogEntry }) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let url: string | null = null;
    if (entry.photoId) {
      void getMealPhotoBlob(entry.photoId).then((blob) => {
        if (blob && active) {
          url = URL.createObjectURL(blob);
          setPhotoUrl(url);
        }
      });
    }
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [entry.photoId]);

  const timeLabel = new Date(entry.timestamp).toLocaleString('zh-TW', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="storybook-card rounded-[1.4rem] p-3.5">
      <div className="flex gap-3">
        {photoUrl ? (
          <img
            src={photoUrl}
            alt={entry.analysis.foodName}
            className="h-18 w-18 shrink-0 rounded-2xl object-cover"
          />
        ) : (
          <div className="flex h-18 w-18 shrink-0 items-center justify-center rounded-2xl bg-[#FFF4E6] text-2xl">
            🍽️
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate text-sm font-black text-[#4E392C]">
              {entry.analysis.foodName}
            </h3>
            <span className="shrink-0 text-[10px] font-bold text-[#9A8779]">
              {timeLabel}
            </span>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-1">
            {entry.analysis.nutrition.isOverrideApplied && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#EDE9FE] px-2 py-0.5 text-[10px] font-black text-[#6D28D9]">
                <Lock className="h-2.5 w-2.5" />
                包裝標示
              </span>
            )}
            {entry.reward.totalCoins > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FFF7DF] px-2 py-0.5 text-[10px] font-black text-[#A36A0F]">
                <Sparkles className="h-2.5 w-2.5" />+{entry.reward.totalCoins} 🪙
              </span>
            )}
          </div>

          <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] font-bold text-[#7C6555]">
            <span>{entry.analysis.nutrition.caloriesKcal} kcal</span>
            <span>蛋白 {entry.analysis.nutrition.proteinGrams}g</span>
            <span>糖 {entry.analysis.nutrition.sugarGrams}g</span>
            <span>蔬果 {entry.analysis.nutrition.veggieServings}份</span>
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between border-t border-dashed border-[#EFE3D5] pt-2 text-[11px]">
        <span className="truncate font-medium text-[#8C7564]">
          「{entry.analysis.petReactionText}」
        </span>
        <div className="ml-2 flex shrink-0 gap-1.5 font-black">
          <span className="text-[#2F7854]">活力+{entry.delta.vitality}</span>
          <span className="text-[#C86E38]">肌肉+{entry.delta.muscle}</span>
          <span
            className={
              entry.delta.purity >= 0 ? 'text-[#3B82AD]' : 'text-[#B24545]'
            }
          >
            清爽{entry.delta.purity >= 0 ? '+' : ''}
            {entry.delta.purity}
          </span>
        </div>
      </div>
    </div>
  );
}
