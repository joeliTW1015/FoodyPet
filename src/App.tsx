import { useEffect, useRef, useState } from 'react';
import {
  Home,
  Sparkles,
  ShoppingBag,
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

  useEffect(() => {
    soundManager.syncSettings(audioSettings);
  }, [audioSettings]);

  useEffect(() => {
    const unlock = () => {
      soundManager.unlockAndStartBgm();
      window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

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
        foodName: '冰涼白開水',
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
    <div className="flex min-h-dvh w-full items-center justify-center bg-[#EFE3D1] sm:py-4">
      {/* Mobile-first Storybook Portrait Shell */}
      <div className="storybook-paper relative flex h-dvh w-full max-w-[430px] flex-col overflow-hidden sm:h-[min(860px,94dvh)] sm:rounded-[2.4rem] sm:border-[5px] sm:border-[#FFFDF7] sm:shadow-2xl">
        {/* Main Content Viewport */}
        <main className="relative flex-1 overflow-hidden">
          {activeTab === 'HOME' && (
            <PetRoomCanvas
              onOpenDiary={() => setActiveTab('DIARY')}
              mealCount={mealLogs.length}
            />
          )}
          {activeTab === 'PETS' && <PetWardrobeView />}
          {activeTab === 'SHOP' && <ShopView />}
          {activeTab === 'DIARY' && (
            <MealDiaryView onBackHome={() => setActiveTab('HOME')} />
          )}
          {activeTab === 'SETTINGS' && <CoopAndSettingsView />}
        </main>

        {/* Long-press FAB Quick Actions Overlay */}
        {fabMenuOpen && (
          <div
            data-testid="fab-quick-menu"
            className="absolute inset-0 z-30 flex items-end justify-center bg-[#423022]/25 pb-24 backdrop-blur-[1px]"
            onClick={() => setFabMenuOpen(false)}
          >
            <div
              className="storybook-card flex flex-col items-center gap-2.5 rounded-3xl p-3.5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-[11px] font-black text-[#8C7564]">
                ✨ 快速打卡
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  data-testid="quick-water-btn"
                  onClick={handleQuickLogWater}
                  className="storybook-btn flex flex-col items-center gap-1 rounded-2xl border-[#A8D1EA] bg-[#EAF5FB] px-3.5 py-2.5 text-xs font-black text-[#3B82AD]"
                >
                  <Droplets className="h-5 w-5" />
                  <span>喝一杯水</span>
                  <span className="text-[10px] font-bold">清爽 +18</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenCamera}
                  className="storybook-btn flex flex-col items-center gap-1 rounded-2xl border-[#ECC09A] bg-[#FFF2E6] px-3.5 py-2.5 text-xs font-black text-[#C86E38]"
                >
                  <Camera className="h-5 w-5" />
                  <span>拍照記錄</span>
                  <span className="text-[10px] font-bold">打開相機</span>
                </button>
                <button
                  type="button"
                  onClick={handleQuickLogSalad}
                  className="storybook-btn flex flex-col items-center gap-1 rounded-2xl border-[#AAD9BE] bg-[#EAF8EE] px-3.5 py-2.5 text-xs font-black text-[#2F7854]"
                >
                  <Utensils className="h-5 w-5" />
                  <span>鮮蔬沙拉</span>
                  <span className="text-[10px] font-bold">快速試吃</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Clean Storybook Bottom Navigation (ZERO floating overlaps!) */}
        <nav className="relative z-30 border-t-2 border-[#E7D7C5] bg-[#FFFDF8] px-2 pt-1.5 pb-[max(0.55rem,env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-5 items-end">
            <NavButton
              label="小屋"
              active={activeTab === 'HOME' || activeTab === 'DIARY'}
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

            {/* Center Prominent Storybook Camera FAB */}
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
                aria-label="拍照餵食"
                className="touch-interactive -mt-6 flex h-14 w-14 items-center justify-center rounded-full border-[3px] border-[#FFFDF8] bg-gradient-to-b from-[#F2A66D] to-[#E07F45] text-white shadow-[0_4px_0_#C46A34] transition active:translate-y-0.5 active:shadow-[0_1px_0_#C46A34]"
              >
                <Camera className="h-6 w-6" />
              </button>
              <span className="mt-1 text-[10px] font-black text-[#C46A34]">
                餵食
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
              active={activeTab === 'SETTINGS'}
              onClick={() => {
                soundManager.playSfx('tap');
                setActiveTab('SETTINGS');
              }}
              icon={<Settings className="h-5 w-5" />}
            />
          </div>
        </nav>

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
        active ? 'text-[#D67842]' : 'text-[#A08B7A] hover:text-[#6E594A]'
      }`}
    >
      {icon}
      <span className="text-[10px] font-black">{label}</span>
    </button>
  );
}
