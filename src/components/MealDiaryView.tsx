import { useEffect, useState } from 'react';
import { BookOpen, Lock, Sparkles } from 'lucide-react';
import { DAILY_REWARD_FEED_CAP } from '../engine/petEngine';
import { getMealPhotoBlob } from '../lib/photoDb';
import { useFoodyPetStore } from '../store/useFoodyPetStore';
import type { MealLogEntry } from '../types/models';

export function MealDiaryView() {
  const userProfile = useFoodyPetStore((s) => s.userProfile);
  const mealLogs = useFoodyPetStore((s) => s.mealLogs);

  const today = new Date().toISOString().slice(0, 10);
  const todayCount =
    userProfile.lastFeedDate === today ? userProfile.dailyFeedCount : 0;

  return (
    <div className="h-full overflow-y-auto px-4 pt-4 pb-24">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-1.5 text-lg font-extrabold text-[#4A3B32]">
            <BookOpen className="h-5 w-5 text-[#E58A54]" />
            食光飲食日記
          </h1>
          <p className="text-xs text-[#867467]">
            每一餐誠實的記錄，都在陪伴萌寵一起成長。
          </p>
        </div>
        <div className="rounded-2xl border border-[#EFE2D3] bg-white px-3 py-1.5 text-right">
          <div className="text-[10px] font-bold text-[#8E7A6B]">今日獎勵打卡</div>
          <div className="text-xs font-extrabold text-[#E58A54]">
            {Math.min(todayCount, DAILY_REWARD_FEED_CAP)} / {DAILY_REWARD_FEED_CAP} 次
          </div>
        </div>
      </div>

      {mealLogs.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-[#DFCEBC] bg-white/80 p-8 text-center">
          <div className="text-4xl">🍱</div>
          <p className="mt-3 text-sm font-extrabold text-[#5A493E]">
            還沒有飲食紀錄喔
          </p>
          <p className="mt-1 text-xs text-[#8E7A6B]">
            點擊底部中央的「拍照餵食」按鈕，記錄你的第一餐吧！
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
    <div className="rounded-3xl border border-[#EFE2D3] bg-white p-3.5 shadow-2xs">
      <div className="flex gap-3">
        {photoUrl ? (
          <img
            src={photoUrl}
            alt={entry.analysis.foodName}
            className="h-18 w-18 shrink-0 rounded-2xl object-cover"
          />
        ) : (
          <div className="flex h-18 w-18 shrink-0 items-center justify-center rounded-2xl bg-[#FFF4E8] text-2xl">
            🍽️
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate text-sm font-extrabold text-[#4A3B32]">
              {entry.analysis.foodName}
            </h3>
            <span className="shrink-0 text-[10px] font-semibold text-[#9A8779]">
              {timeLabel}
            </span>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-1">
            {entry.analysis.nutrition.isOverrideApplied && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#EDE9FE] px-2 py-0.5 text-[10px] font-extrabold text-[#6D28D9]">
                <Lock className="h-2.5 w-2.5" />
                手動標示
              </span>
            )}
            {entry.isDemoMode && (
              <span className="rounded-full bg-[#FFF3D8] px-2 py-0.5 text-[10px] font-bold text-[#B37517]">
                試玩模式
              </span>
            )}
            {entry.reward.totalCoins > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FFF8E4] px-2 py-0.5 text-[10px] font-extrabold text-[#B87A14]">
                <Sparkles className="h-2.5 w-2.5" />+{entry.reward.totalCoins} 🪙
              </span>
            )}
          </div>

          <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] font-bold text-[#7A6B60]">
            <span>{entry.analysis.nutrition.caloriesKcal} kcal</span>
            <span>蛋白 {entry.analysis.nutrition.proteinGrams}g</span>
            <span>糖 {entry.analysis.nutrition.sugarGrams}g</span>
            <span>蔬果 {entry.analysis.nutrition.veggieServings}份</span>
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between border-t border-[#F6EEE6] pt-2 text-[11px]">
        <span className="truncate text-[#867467]">
          「{entry.analysis.petReactionText}」
        </span>
        <div className="ml-2 flex shrink-0 gap-1.5 font-extrabold">
          <span className="text-[#35805B]">V+{entry.delta.vitality}</span>
          <span className="text-[#C86E38]">M+{entry.delta.muscle}</span>
          <span
            className={
              entry.delta.purity >= 0 ? 'text-[#3B82AD]' : 'text-[#BA4A4A]'
            }
          >
            P{entry.delta.purity >= 0 ? '+' : ''}
            {entry.delta.purity}
          </span>
        </div>
      </div>
    </div>
  );
}
