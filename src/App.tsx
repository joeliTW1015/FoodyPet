import { useEffect, useRef, useState } from 'react';
import {
  Home,
  Sparkles,
  ShoppingBag,
  BookOpen,
  Settings,
  Camera,
  Droplets,
  Utensils,
} from 'lucide-react';
import { CoopAndSettingsView } from './components/CoopAndSettingsView';
import { FeedMealSheet } from './components/FeedMealSheet';
import { MealDiaryView } from './components/MealDiaryView';
import { OnboardingModal } from './components/OnboardingModal';
import { PetRoomCanvas } from './components/PetRoomCanvas';
import { PetWardrobeView } from './components/PetWardrobeView';
import { ShopView } from './components/ShopView';
import { maybeSendGentleReminder } from './lib/notifications';
import { soundManager } from './lib/soundManager';
import { DEMO_MEAL_PRESETS } from './services/geminiService';
import { useFoodyPetStore } from './store/useFoodyPetStore';

type NavTab = 'HOME' | 'PETS' | 'SHOP' | 'DIARY' | 'SETTINGS';

export default function App() {
  const hasCompletedOnboarding = useFoodyPetStore(
    (s) => s.hasCompletedOnboarding
  );
  const audioSettings = useFoodyPetStore((s) => s.audioSettings);
  const notificationSettings = useFoodyPetStore((s) => s.notificationSettings);
  const userProfile = useFoodyPetStore((s) => s.userProfile);
  const room = useFoodyPetStore((s) => s.room);
  const mealLogs = useFoodyPetStore((s) => s.mealLogs);
  const settleNow = useFoodyPetStore((s) => s.settleNow);
  const feedMeal = useFoodyPetStore((s) => s.feedMeal);
  const setNotificationSettings = useFoodyPetStore(
    (s) => s.setNotificationSettings
  );

  const [activeTab, setActiveTab] = useState<NavTab>('HOME');
  const [feedSheetOpen, setFeedSheetOpen] = useState(false);
  const [fabMenuOpen, setFabMenuOpen] = useState(false);

  const fabLongPressTimerRef = useRef<number | null>(null);
  const fabDidLongPressRef = useRef(false);

  // Sync audio settings with SoundManager
  useEffect(() => {
    soundManager.syncSettings(audioSettings);
  }, [audioSettings]);

  // Unlock audio on first user interaction anywhere
  useEffect(() => {
    const unlock = () => {
      soundManager.unlockAndStartBgm();
      window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  // Settle elapsed time on mount & visibility return, plus support /?action=camera shortcut
  useEffect(() => {
    if (!hasCompletedOnboarding) return;
    settleNow();

    const params = new URLSearchParams(window.location.search);
    if (params.get('action') === 'camera') {
      setActiveTab('HOME');
      setFeedSheetOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
    }

    const lastMealTs = mealLogs[0]?.timestamp ?? room.lastRewardSettledAt;
    const remindedAt = maybeSendGentleReminder({
      enabled: notificationSettings.enabled,
      frequencyTier: userProfile.frequencyTier,
      lastMealTimestamp: lastMealTs,
      lastRemindedAt: notificationSettings.lastRemindedAt,
      petName: room.petName,
    });
    if (remindedAt) {
      setNotificationSettings({ lastRemindedAt: remindedAt });
    }

    const onFocus = () => settleNow();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [
    hasCompletedOnboarding,
    mealLogs,
    notificationSettings.enabled,
    notificationSettings.lastRemindedAt,
    room.lastRewardSettledAt,
    room.petName,
    setNotificationSettings,
    settleNow,
    userProfile.frequencyTier,
  ]);

  const handleOpenCamera = () => {
    soundManager.unlockAndStartBgm();
    soundManager.playSfx('tap');
    setFabMenuOpen(false);
    setActiveTab('HOME');
    setFeedSheetOpen(true);
  };

  const handleQuickLogWater = () => {
    soundManager.unlockAndStartBgm();
    const waterPreset =
      DEMO_MEAL_PRESETS.find((p) => p.id === 'green_tea')?.result ??
      DEMO_MEAL_PRESETS[0].result;
    const res = feedMeal({
      analysis: {
        ...waterPreset,
        foodName: '冰涼白開水（快捷打卡）',
        petReactionText: '咕嚕咕嚕～馬上補水好清爽，精神都來了！',
      },
      portionMultiplier: 1,
      isDemoMode: true,
    });
    soundManager.playSfx(res.leveledUp ? 'levelUp' : 'feedHappy');
    setFabMenuOpen(false);
    setActiveTab('HOME');
  };

  const handleQuickLogSalad = () => {
    soundManager.unlockAndStartBgm();
    const saladPreset = DEMO_MEAL_PRESETS[0].result;
    const res = feedMeal({
      analysis: saladPreset,
      portionMultiplier: 1,
      isDemoMode: true,
    });
    soundManager.playSfx(res.leveledUp ? 'levelUp' : 'feedHappy');
    setFabMenuOpen(false);
    setActiveTab('HOME');
  };

  const clearFabTimer = () => {
    if (fabLongPressTimerRef.current !== null) {
      window.clearTimeout(fabLongPressTimerRef.current);
      fabLongPressTimerRef.current = null;
    }
  };

  const handleFabPointerDown = () => {
    fabDidLongPressRef.current = false;
    clearFabTimer();
    fabLongPressTimerRef.current = window.setTimeout(() => {
      fabDidLongPressRef.current = true;
      soundManager.unlockAndStartBgm();
      soundManager.playSfx('tap');
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(18);
        } catch {
          // ignore
        }
      }
      setFabMenuOpen(true);
    }, 450);
  };

  const handleFabPointerUpOrCancel = () => {
    clearFabTimer();
  };

  const handleFabClick = () => {
    if (fabDidLongPressRef.current) {
      fabDidLongPressRef.current = false;
      return;
    }
    if (fabMenuOpen) {
      setFabMenuOpen(false);
      return;
    }
    handleOpenCamera();
  };

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[#F3E9DD] sm:py-4">
      {/* Mobile-first Portrait Shell */}
      <div className="relative flex h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-[#FDF8F2] sm:h-[min(860px,94dvh)] sm:rounded-[2.5rem] sm:border-[6px] sm:border-white sm:shadow-2xl">
        {/* Main Content Viewport */}
        <main className="relative flex-1 overflow-hidden">
          {activeTab === 'HOME' && <PetRoomCanvas />}
          {activeTab === 'PETS' && <PetWardrobeView />}
          {activeTab === 'SHOP' && <ShopView />}
          {activeTab === 'DIARY' && <MealDiaryView />}
          {activeTab === 'SETTINGS' && <CoopAndSettingsView />}
        </main>

        {/* Long-press FAB Quick Actions Overlay */}
        {fabMenuOpen && (
          <div
            data-testid="fab-quick-menu"
            className="absolute inset-0 z-30 flex items-end justify-center bg-[#3A2D24]/25 pb-24 backdrop-blur-[1px]"
            onClick={() => setFabMenuOpen(false)}
          >
            <div
              className="flex flex-col items-center gap-2.5 rounded-3xl border border-[#EFE2D3] bg-white/95 p-3.5 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-[11px] font-extrabold text-[#8E7A6B]">
                ⚡ 長按快捷打卡
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  data-testid="quick-water-btn"
                  onClick={handleQuickLogWater}
                  className="flex flex-col items-center gap-1 rounded-2xl bg-[#EAF5FB] px-3.5 py-2.5 text-xs font-extrabold text-[#3B82AD] transition hover:bg-[#D8EEF9] active:scale-95"
                >
                  <Droplets className="h-5 w-5" />
                  <span>一鍵喝水</span>
                  <span className="text-[10px] font-bold">清爽 +18</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenCamera}
                  className="flex flex-col items-center gap-1 rounded-2xl bg-[#FFF2E6] px-3.5 py-2.5 text-xs font-extrabold text-[#C86E38] transition hover:bg-[#FFE4CC] active:scale-95"
                >
                  <Camera className="h-5 w-5" />
                  <span>拍照餵食</span>
                  <span className="text-[10px] font-bold">完整辨識</span>
                </button>
                <button
                  type="button"
                  onClick={handleQuickLogSalad}
                  className="flex flex-col items-center gap-1 rounded-2xl bg-[#E9F7EF] px-3.5 py-2.5 text-xs font-extrabold text-[#35805B] transition hover:bg-[#D5F0E1] active:scale-95"
                >
                  <Utensils className="h-5 w-5" />
                  <span>健康試吃</span>
                  <span className="text-[10px] font-bold">鮮蔬雞胸</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Navigation Bar + Center Prominent Camera FAB */}
        <nav className="relative z-30 border-t border-[#EFE2D3] bg-white/95 px-2 pt-1.5 pb-[max(0.6rem,env(safe-area-inset-bottom))] backdrop-blur-md">
          <div className="grid grid-cols-5 items-end">
            <NavButton
              label="小屋"
              active={activeTab === 'HOME'}
              onClick={() => {
                soundManager.playSfx('tap');
                setActiveTab('HOME');
              }}
              icon={<Home className="h-5 w-5" />}
            />
            <NavButton
              label="圖鑑"
              active={activeTab === 'PETS'}
              onClick={() => {
                soundManager.playSfx('tap');
                setActiveTab('PETS');
              }}
              icon={<Sparkles className="h-5 w-5" />}
            />

            {/* Center Prominent FAB (tap = camera sheet, long-press = quick water/meal menu) */}
            <div className="flex flex-col items-center">
              <button
                type="button"
                data-testid="fab-camera-feed"
                onPointerDown={handleFabPointerDown}
                onPointerUp={handleFabPointerUpOrCancel}
                onPointerLeave={handleFabPointerUpOrCancel}
                onPointerCancel={handleFabPointerUpOrCancel}
                onContextMenu={(e) => e.preventDefault()}
                onClick={handleFabClick}
                aria-label="一鍵拍照餵食（長按開啟快捷選單）"
                className="touch-interactive -mt-7 flex h-15 w-15 items-center justify-center rounded-full border-4 border-[#FDF8F2] bg-gradient-to-tr from-[#E58A54] to-[#F3AE6B] text-white shadow-lg shadow-[#E58A54]/40 transition hover:scale-105 active:scale-95"
              >
                <Camera className="h-7 w-7" />
              </button>
              <span className="mt-0.5 text-[10px] font-extrabold text-[#C86E38]">
                拍照/長按
              </span>
            </div>

            <NavButton
              label="商店"
              active={activeTab === 'SHOP'}
              onClick={() => {
                soundManager.playSfx('tap');
                setActiveTab('SHOP');
              }}
              icon={<ShoppingBag className="h-5 w-5" />}
            />
            <NavButton
              label="共養/設定"
              active={activeTab === 'SETTINGS' || activeTab === 'DIARY'}
              onClick={() => {
                soundManager.playSfx('tap');
                setActiveTab(activeTab === 'SETTINGS' ? 'DIARY' : 'SETTINGS');
              }}
              icon={
                activeTab === 'DIARY' ? (
                  <BookOpen className="h-5 w-5" />
                ) : (
                  <Settings className="h-5 w-5" />
                )
              }
            />
          </div>

          {/* Quick Diary Pill Floating Above Nav */}
          <button
            type="button"
            data-testid="open-diary-btn"
            onClick={() => {
              soundManager.playSfx('tap');
              setActiveTab(activeTab === 'DIARY' ? 'HOME' : 'DIARY');
            }}
            className={`absolute -top-11 right-3 inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-extrabold shadow-sm backdrop-blur-sm transition ${
              activeTab === 'DIARY'
                ? 'border-[#E58A54] bg-[#E58A54] text-white'
                : 'border-white/90 bg-white/90 text-[#6E5C4F] hover:bg-white'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>日記 ({mealLogs.length})</span>
          </button>
        </nav>

        {/* Modals & Sheets */}
        <FeedMealSheet
          open={feedSheetOpen}
          onClose={() => setFeedSheetOpen(false)}
        />

        {!hasCompletedOnboarding && (
          <OnboardingModal
            onCompleteWithCamera={() => {
              setActiveTab('HOME');
              setFeedSheetOpen(true);
            }}
          />
        )}
      </div>
    </div>
  );
}

function NavButton({
  label,
  active,
  onClick,
  icon,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center gap-0.5 py-1 transition ${
        active ? 'text-[#E58A54]' : 'text-[#9E8B7D] hover:text-[#6E5C4F]'
      }`}
    >
      {icon}
      <span className="text-[10px] font-extrabold">{label}</span>
    </button>
  );
}
