import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Lock, Sparkles, Trash2 } from 'lucide-react';
import { DAILY_REWARD_FEED_CAP } from '../engine/petEngine';
import { toLocalDateStr } from '../lib/dateUtils';
import { getMealPhotoBlob } from '../lib/photoDb';
import { soundManager } from '../lib/soundManager';
import { useFoodyPetStore } from '../store/useFoodyPetStore';
import type { MealLogEntry } from '../types/models';

interface MealDiaryViewProps {
  onBackHome: () => void;
}

function formatDayLabel(dateStr: string, today: string): string {
  if (dateStr === today) return '今天';
  const todayDate = new Date(`${today}T00:00:00`);
  const target = new Date(`${dateStr}T00:00:00`);
  const diffDays = Math.round(
    (todayDate.getTime() - target.getTime()) / 86_400_000
  );
  if (diffDays === 1) return '昨天';
  return target.toLocaleDateString('zh-TW', {
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  });
}

export function MealDiaryView({ onBackHome }: MealDiaryViewProps) {
  const userProfile = useFoodyPetStore((s) => s.userProfile);
  const mealLogs = useFoodyPetStore((s) => s.mealLogs);
  const deleteMealLog = useFoodyPetStore((s) => s.deleteMealLog);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const today = toLocalDateStr();
  const todayCount =
    userProfile.lastFeedDate === today ? userProfile.dailyFeedCount : 0;

  const todayLogs = useMemo(
    () => mealLogs.filter((m) => m.dateStr === today),
    [mealLogs, today]
  );
  const todayKcal = todayLogs.reduce(
    (sum, m) => sum + m.analysis.nutrition.caloriesKcal,
    0
  );
  const todayProtein = todayLogs.reduce(
    (sum, m) => sum + m.analysis.nutrition.proteinGrams,
    0
  );

  const groupedDays = useMemo(() => {
    const groups: { dateStr: string; entries: MealLogEntry[] }[] = [];
    for (const entry of mealLogs) {
      const last = groups[groups.length - 1];
      if (last && last.dateStr === entry.dateStr) {
        last.entries.push(entry);
      } else {
        groups.push({ dateStr: entry.dateStr, entries: [entry] });
      }
    }
    return groups;
  }, [mealLogs]);

  useEffect(() => {
    if (!confirmId) return;
    const t = window.setTimeout(() => setConfirmId(null), 3000);
    return () => window.clearTimeout(t);
  }, [confirmId]);

  return (
    <div className="storybook-paper h-full overflow-y-auto px-4 pt-4 pb-24">
      <div className="mb-3 flex items-center justify-between gap-2">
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

      {/* 今日摘要 */}
      <div className="storybook-card mb-4 grid grid-cols-3 gap-2 rounded-[1.3rem] p-3 text-center">
        <div>
          <div className="text-[10px] font-bold text-[#947E6E]">今日餐點</div>
          <div className="text-sm font-black text-[#4E392C]">
            {todayLogs.length} 餐
          </div>
        </div>
        <div className="border-x border-dashed border-[#E8DACB]">
          <div className="text-[10px] font-bold text-[#947E6E]">總熱量</div>
          <div className="text-sm font-black text-[#4E392C]">
            {Math.round(todayKcal)} kcal
          </div>
        </div>
        <div>
          <div className="text-[10px] font-bold text-[#947E6E]">蛋白質</div>
          <div className="text-sm font-black text-[#4E392C]">
            {Math.round(todayProtein * 10) / 10} g
          </div>
        </div>
      </div>

      {mealLogs.length === 0 ? (
        <div className="storybook-card mt-6 rounded-[1.6rem] border-dashed p-8 text-center">
          <div className="text-4xl">🍱</div>
          <p className="mt-3 text-sm font-black text-[#5A4537]">
            日記本還是空白的喔
          </p>
          <p className="mt-1 text-xs text-[#8C7564]">
            點擊下方相機按鈕，記錄今天的第一餐吧！
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedDays.map((group) => {
            const dayKcal = group.entries.reduce(
              (sum, m) => sum + m.analysis.nutrition.caloriesKcal,
              0
            );
            return (
              <section key={group.dateStr}>
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <h2 className="text-xs font-black text-[#6E5646]">
                    {formatDayLabel(group.dateStr, today)}
                  </h2>
                  <span className="text-[10px] font-bold text-[#9A8779]">
                    {group.entries.length} 餐 · {Math.round(dayKcal)} kcal
                  </span>
                </div>
                <div className="space-y-2.5">
                  {group.entries.map((entry) => (
                    <MealLogCard
                      key={entry.id}
                      entry={entry}
                      confirming={confirmId === entry.id}
                      onDelete={() => {
                        if (confirmId === entry.id) {
                          soundManager.playSfx('tap');
                          deleteMealLog(entry.id);
                          setConfirmId(null);
                        } else {
                          soundManager.playSfx('tap');
                          setConfirmId(entry.id);
                        }
                      }}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function MealLogCard({
  entry,
  confirming,
  onDelete,
}: {
  entry: MealLogEntry;
  confirming: boolean;
  onDelete: () => void;
}) {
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
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      data-testid={`meal-log-${entry.id}`}
      className="storybook-card rounded-[1.4rem] p-3.5"
    >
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
            {entry.portionMultiplier !== 1 && (
              <span className="rounded-full bg-[#F5ECE2] px-2 py-0.5 text-[10px] font-black text-[#7C6555]">
                {entry.portionMultiplier} 份
              </span>
            )}
          </div>

          <div className="mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] font-bold text-[#7C6555]">
            <span>{entry.analysis.nutrition.caloriesKcal} kcal</span>
            <span>蛋白 {entry.analysis.nutrition.proteinGrams}g</span>
            <span>糖 {entry.analysis.nutrition.sugarGrams}g</span>
            <span>蔬果 {entry.analysis.nutrition.veggieServings}份</span>
          </div>
        </div>
      </div>

      <div className="mt-2.5 border-t border-dashed border-[#EFE3D5] pt-2">
        <p className="text-[11px] font-medium leading-relaxed text-[#8C7564]">
          「{entry.analysis.petReactionText}」
        </p>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5 text-[11px] font-black">
            <span className="rounded-full bg-[#EAF8EE] px-2 py-0.5 text-[#2F7854]">
              活力 +{entry.delta.vitality}
            </span>
            <span className="rounded-full bg-[#FFF2E6] px-2 py-0.5 text-[#C86E38]">
              肌肉 +{entry.delta.muscle}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 ${
                entry.delta.purity >= 0
                  ? 'bg-[#EAF5FB] text-[#3B82AD]'
                  : 'bg-[#FDECEC] text-[#B24545]'
              }`}
            >
              清爽 {entry.delta.purity >= 0 ? '+' : ''}
              {entry.delta.purity}
            </span>
          </div>
          <button
            type="button"
            data-testid={`delete-meal-${entry.id}`}
            onClick={onDelete}
            aria-label="刪除這筆紀錄"
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[10px] font-black transition ${
              confirming
                ? 'bg-[#B24545] text-white'
                : 'text-[#B8A08F] hover:bg-[#FDECEC] hover:text-[#B24545]'
            }`}
          >
            <Trash2 className="h-3 w-3" />
            {confirming ? '確認刪除' : '刪除'}
          </button>
        </div>
      </div>
    </div>
  );
}
