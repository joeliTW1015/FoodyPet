import { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Heart,
  Droplets,
  Dumbbell,
  Leaf,
  Gift,
  Users,
  Music,
  Volume2,
  VolumeX,
  AlertCircle,
  BatteryLow,
  Wrench,
  X,
  Footprints,
  Clock,
  BookOpen,
} from 'lucide-react';
import { DECO_CATALOG, PET_CATALOG } from '../data/catalog';
import { getXpRequiredForLevel } from '../engine/petEngine';
import { usePetBehavior } from '../hooks/usePetBehavior';
import {
  clampPetCoord,
  FLOOR_MAX_Y,
  FLOOR_MIN_Y,
  getFloorDepthScale,
  getFloorDepthZIndex,
  isOverlappingItems,
} from '../lib/roomLayout';
import { soundManager } from '../lib/soundManager';
import { useFoodyPetStore } from '../store/useFoodyPetStore';
import type {
  OverallPetState,
  PlacedRoomItem,
  RoomCoordinate,
} from '../types/models';

interface FloatingParticle {
  id: number;
  text: string;
  x: number;
  y: number;
}

interface PawRipple {
  id: number;
  x: number;
  y: number;
}

interface PetRoomCanvasProps {
  onOpenDiary: () => void;
  mealCount: number;
}

const STATE_META: Record<
  OverallPetState,
  {
    label: string;
    badgeClass: string;
    animClass: string;
  }
> = {
  RADIANT: {
    label: '閃耀好元氣',
    badgeClass: 'bg-[#FFF5D4] text-[#9E660B] border-[#E7C67A]',
    animClass: 'animate-pet-radiant',
  },
  HEALTHY: {
    label: '元氣滿滿',
    badgeClass: 'bg-[#EAF8EE] text-[#2F7854] border-[#ABD7BC]',
    animClass: 'animate-pet-healthy',
  },
  FATIGUED: {
    label: '有點累累的',
    badgeClass: 'bg-[#FCEEE0] text-[#A85E2B] border-[#E8C19B]',
    animClass: 'animate-pet-fatigued',
  },
  BLOATED: {
    label: '肚肚油膩需清爽',
    badgeClass: 'bg-[#FDECEC] text-[#B24545] border-[#EAB5B5]',
    animClass: 'animate-pet-bloated',
  },
};

const STAT_HELP: Record<
  'vitality' | 'muscle' | 'purity',
  { title: string; food: string }
> = {
  vitality: {
    title: '活力值',
    food: '多吃新鮮蔬菜、水果與全穀雜糧就會提升喔！',
  },
  muscle: {
    title: '肌肉值',
    food: '補充雞胸、魚、雞蛋、豆腐等優質蛋白就會變強壯！',
  },
  purity: {
    title: '清爽值',
    food: '多喝白開水、無糖茶與清淡原型食物可以保持清爽。',
  },
};

function hapticTap(ms = 14) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // ignore
    }
  }
}

export function PetRoomCanvas({ onOpenDiary, mealCount }: PetRoomCanvasProps) {
  const userProfile = useFoodyPetStore((s) => s.userProfile);
  const room = useFoodyPetStore((s) => s.room);
  const audioSettings = useFoodyPetStore((s) => s.audioSettings);
  const lastSpeechText = useFoodyPetStore((s) => s.lastSpeechText);
  const activeFeedBanner = useFoodyPetStore((s) => s.activeFeedBanner);

  const setAudioSettings = useFoodyPetStore((s) => s.setAudioSettings);
  const setLastSpeechText = useFoodyPetStore((s) => s.setLastSpeechText);
  const clearFeedBanner = useFoodyPetStore((s) => s.clearFeedBanner);
  const claimChestReward = useFoodyPetStore((s) => s.claimChestReward);
  const movePlacedItem = useFoodyPetStore((s) => s.movePlacedItem);
  const devAddCoins = useFoodyPetStore((s) => s.devAddCoins);
  const devSetStats = useFoodyPetStore((s) => s.devSetStats);
  const advanceTimeHours = useFoodyPetStore((s) => s.advanceTimeHours);

  const roomRef = useRef<HTMLDivElement | null>(null);
  const [particles, setParticles] = useState<FloatingParticle[]>([]);
  const [ripples, setRipples] = useState<PawRipple[]>([]);
  const [debugOpen, setDebugOpen] = useState(false);
  const [statTooltip, setStatTooltip] = useState<
    'vitality' | 'muscle' | 'purity' | null
  >(null);

  // Active item drag state (supports ANY placed item: rug, plant, toy, facility)
  const [draggingItem, setDraggingItem] = useState<{
    instanceId: string;
    itemId: string;
    x: number;
    y: number;
    overlapping: boolean;
  } | null>(null);
  const [floorLeadSpot, setFloorLeadSpot] = useState<RoomCoordinate | null>(
    null
  );

  const petGestureRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    mode: 'TAP' | 'RUB' | 'PICKED';
    longPressTimer: number | null;
    lastRubParticleAt: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    mode: 'TAP',
    longPressTimer: null,
    lastRubParticleAt: 0,
  });

  const itemDragRef = useRef<{
    active: boolean;
    moved: boolean;
    item: PlacedRoomItem | null;
    startX: number;
    startY: number;
    lastChimeAt: number;
    latestPos: RoomCoordinate;
  }>({
    active: false,
    moved: false,
    item: null,
    startX: 0,
    startY: 0,
    lastChimeAt: 0,
    latestPos: { x: 50, y: 12 },
  });

  const floorLeadActiveRef = useRef(false);

  const activePet = PET_CATALOG[room.activePetSpecies];
  const { vitality, muscle, purity, overallState } = room.aggregatedStats;
  const stateInfo = STATE_META[overallState];

  const wallDecoId =
    room.equippedDecos.find((d) => d.slot === 'WALL')?.decoId ??
    'wall_sunny_cream';
  const wallDeco = DECO_CATALOG[wallDecoId] ?? DECO_CATALOG.wall_sunny_cream;
  const placedItems = room.placedItems ?? [];

  const spawnParticle = (text: string, x: number, y: number) => {
    const id = Date.now() + Math.random();
    setParticles((prev) => [...prev.slice(-7), { id, text, x, y }]);
    window.setTimeout(() => {
      setParticles((prev) => prev.filter((p) => p.id !== id));
    }, 1250);
  };

  const spawnRipple = (x: number, y: number) => {
    const id = Date.now() + Math.random();
    setRipples((prev) => [...prev.slice(-3), { id, x, y }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 850);
  };

  const behavior = usePetBehavior({
    speciesId: room.activePetSpecies,
    overallState,
    placedItems,
    onAutonomousSpeech: (text) => setLastSpeechText(text),
    onAutonomousItemInteract: (item, excited) => {
      const meta = DECO_CATALOG[item.itemId];
      if (excited) {
        soundManager.playSfx('toyPlay');
      }
      spawnParticle(meta?.interaction?.emoji ?? '✨', item.x, item.y + 16);
    },
  });

  const xpNeeded = getXpRequiredForLevel(userProfile.level);
  const xpPct = Math.min(100, Math.round((userProfile.xp / xpNeeded) * 100));

  useEffect(() => {
    if (!activeFeedBanner) return;
    if (!activeFeedBanner.isJunk) {
      behavior.triggerCelebrate();
    }
    const t = window.setTimeout(() => clearFeedBanner(), 4800);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFeedBanner?.id]);

  const clientToRoomPct = (clientX: number, clientY: number): RoomCoordinate => {
    const el = roomRef.current;
    if (!el) return { x: 50, y: 12 };
    const rect = el.getBoundingClientRect();
    const xPct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const yFromBottomPct =
      ((rect.bottom - clientY) / Math.max(1, rect.height)) * 100;
    return {
      x: Math.max(10, Math.min(90, xPct)),
      y: Math.max(3, Math.min(46, yFromBottomPct)),
    };
  };

  // --- FLOOR INTERACTION: Tap to call / Hold & Drag to lead ---
  const handleFloorPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    soundManager.unlockAndStartBgm();
    const pt = clientToRoomPct(e.clientX, e.clientY);
    const clamped = clampPetCoord(pt.x, pt.y);
    floorLeadActiveRef.current = true;
    setFloorLeadSpot(clamped);
    spawnRipple(clamped.x, clamped.y);
    soundManager.playSfx('tap');
    behavior.callPetTo(clamped.x, clamped.y);
  };

  const handleFloorPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!floorLeadActiveRef.current) return;
    const pt = clientToRoomPct(e.clientX, e.clientY);
    const clamped = clampPetCoord(pt.x, pt.y);
    setFloorLeadSpot(clamped);
    behavior.callPetTo(clamped.x, clamped.y);
  };

  const handleFloorPointerEnd = () => {
    floorLeadActiveRef.current = false;
    setFloorLeadSpot(null);
  };

  // --- PET INTERACTION: Tap pat / Long-press rub / Drag pick up ---
  const clearPetLongPress = () => {
    if (petGestureRef.current.longPressTimer !== null) {
      window.clearTimeout(petGestureRef.current.longPressTimer);
      petGestureRef.current.longPressTimer = null;
    }
  };

  const handlePetPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    soundManager.unlockAndStartBgm();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    clearPetLongPress();
    petGestureRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      mode: 'TAP',
      longPressTimer: window.setTimeout(() => {
        if (petGestureRef.current.active && petGestureRef.current.mode === 'TAP') {
          petGestureRef.current.mode = 'RUB';
          hapticTap(16);
          soundManager.playSfx('petPat');
          behavior.startRubbing();
          spawnParticle('💛', behavior.pos.x, behavior.pos.y + 22);
          setLastSpeechText(
            overallState === 'FATIGUED' || overallState === 'BLOATED'
              ? '被你輕輕摸摸好安心…補充營養跟喝水就會好起來喔💛'
              : '呼嚕呼嚕～好喜歡被你摸摸頭，暖呼呼的♪'
          );
        }
      }, 380),
      lastRubParticleAt: Date.now(),
    };
  };

  const handlePetPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!petGestureRef.current.active) return;
    e.stopPropagation();
    const dx = e.clientX - petGestureRef.current.startX;
    const dy = e.clientY - petGestureRef.current.startY;
    const dist = Math.hypot(dx, dy);

    if (petGestureRef.current.mode === 'TAP' && dist > 28) {
      clearPetLongPress();
      petGestureRef.current.mode = 'PICKED';
      hapticTap(18);
      soundManager.playSfx('tap');
      behavior.pickUpPet();
      setLastSpeechText('哇咿！被抱起來囉～要帶我去哪裡呢？');
    }

    if (petGestureRef.current.mode === 'PICKED') {
      const pt = clientToRoomPct(e.clientX, e.clientY);
      behavior.movePickedPet(pt.x, pt.y);
    } else if (petGestureRef.current.mode === 'RUB') {
      if (dist > 64) {
        petGestureRef.current.mode = 'PICKED';
        behavior.pickUpPet();
        return;
      }
      const now = Date.now();
      if (now - petGestureRef.current.lastRubParticleAt > 360) {
        petGestureRef.current.lastRubParticleAt = now;
        spawnParticle(
          Math.random() > 0.4 ? '💛' : '♪',
          behavior.pos.x + (Math.random() * 14 - 7),
          behavior.pos.y + 22
        );
      }
    }
  };

  const handlePetPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!petGestureRef.current.active) return;
    e.stopPropagation();
    clearPetLongPress();
    const mode = petGestureRef.current.mode;
    petGestureRef.current.active = false;

    if (mode === 'PICKED') {
      const pt = clientToRoomPct(e.clientX, e.clientY);
      const landed = clampPetCoord(pt.x, pt.y);
      behavior.dropPetAt(landed.x, landed.y);
      soundManager.playSfx('petPat');
      spawnParticle('✨', landed.x, landed.y + 16);
      setLastSpeechText('安全落地！這邊的陽光好舒服～');
    } else if (mode === 'RUB') {
      behavior.stopRubbing();
    } else {
      const combo = behavior.patPet();
      soundManager.playSfx('petPat');
      spawnParticle(
        combo >= 3 ? '💖✨' : '💛',
        behavior.pos.x,
        behavior.pos.y + 20
      );

      if (combo >= 3 && (overallState === 'RADIANT' || overallState === 'HEALTHY')) {
        setLastSpeechText('好開心喔～一直黏在你身邊最幸福了💖');
        return;
      }

      const linesByState: Record<OverallPetState, string[]> = {
        RADIANT: [
          '今天元氣滿滿，感覺全身都在發亮✨',
          activePet.feedCelebrationText,
          '謝謝你每天好好照顧我！',
        ],
        HEALTHY: [
          '呼嚕呼嚕♪ 今天想一起吃什麼好料呢？',
          '有新玩具的話，晃給我看我會追過去喔！',
          `我是${activePet.nameZh}，最喜歡待在這間小屋了！`,
        ],
        FATIGUED: [
          vitality < 40
            ? '好想吃點脆脆的青菜或水果補充活力喔🥬'
            : '軟趴趴沒力氣…來點雞蛋或雞胸肉補蛋白吧💪',
          '打了個大哈欠…吃點營養的就會恢復元氣！',
        ],
        BLOATED: [
          '肚肚脹脹的…一起喝杯白開水清爽一下吧💧',
          '誠實記錄超棒的！下一餐吃清淡點就會舒服囉～',
        ],
      };
      const pool = linesByState[overallState];
      setLastSpeechText(pool[Math.floor(Math.random() * pool.length)]);
    }
  };

  // --- MULTI-ITEM INTERACTION & DRAG (Rugs, Plants, Toys, Facilities) ---
  const handleItemPointerDown = (
    item: PlacedRoomItem,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.stopPropagation();
    soundManager.unlockAndStartBgm();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    itemDragRef.current = {
      active: true,
      moved: false,
      item,
      startX: e.clientX,
      startY: e.clientY,
      lastChimeAt: 0,
      latestPos: { x: item.x, y: item.y },
    };
  };

  const handleItemPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = itemDragRef.current;
    if (!drag.active || !drag.item) return;
    e.stopPropagation();

    const dist = Math.hypot(
      e.clientX - drag.startX,
      e.clientY - drag.startY
    );
    if (dist > 8) {
      if (!drag.moved) hapticTap(12);
      drag.moved = true;
    }
    if (!drag.moved) return;

    const pt = clientToRoomPct(e.clientX, e.clientY);
    const meta = DECO_CATALOG[drag.item.itemId];
    const maxY = meta?.interaction?.kind === 'TOY' ? 32 : FLOOR_MAX_Y;
    const x = Math.max(14, Math.min(86, pt.x));
    const y = Math.max(FLOOR_MIN_Y, Math.min(maxY, pt.y));
    drag.latestPos = { x, y };

    const overlapping = isOverlappingItems(
      drag.item.itemId,
      x,
      Math.min(FLOOR_MAX_Y, y),
      placedItems,
      drag.item.instanceId
    );
    setDraggingItem({
      instanceId: drag.item.instanceId,
      itemId: drag.item.itemId,
      x,
      y,
      overlapping,
    });

    if (meta?.interaction?.kind === 'TOY') {
      const teaseRes = behavior.onItemDragTease(drag.item, x, y);
      const now = Date.now();
      if (now - drag.lastChimeAt > 950) {
        drag.lastChimeAt = now;
        if (teaseRes === 'excited') {
          soundManager.playSfx('toyPlay');
          spawnParticle(
            meta.interaction.emoji,
            behavior.pos.x,
            behavior.pos.y + 20
          );
          setLastSpeechText(meta.interaction.actionText);
        } else if (teaseRes === 'declined') {
          setLastSpeechText(
            overallState === 'BLOATED'
              ? activePet.toyDeclineBloatedText
              : activePet.toyDeclineFatiguedText
          );
        }
      }
    }
  };

  const handleItemPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = itemDragRef.current;
    if (!drag.active || !drag.item) return;
    e.stopPropagation();

    const item = drag.item;
    const moved = drag.moved;
    const finalPos = drag.latestPos;
    drag.active = false;
    drag.item = null;
    setDraggingItem(null);

    const meta = DECO_CATALOG[item.itemId];

    if (moved) {
      movePlacedItem(item.instanceId, finalPos.x, finalPos.y);
      behavior.finishItemDragTease();
      hapticTap(10);
      soundManager.playSfx('tap');
    } else if (meta?.interaction) {
      // Tap on Toy or Facility -> pet walks over and interacts!
      const res = behavior.interactWithItem(item);
      if (res === 'excited') {
        soundManager.playSfx('toyPlay');
        spawnParticle(meta.interaction.emoji, item.x, item.y + 16);
        setLastSpeechText(meta.interaction.actionText);
      } else if (res === 'gentle') {
        soundManager.playSfx('petPat');
        spawnParticle(meta.interaction.emoji, item.x, item.y + 16);
        setLastSpeechText(
          meta.interaction.gentleUnhealthyText ?? meta.interaction.actionText
        );
      } else {
        soundManager.playSfx('feedBloated');
        spawnParticle(
          overallState === 'BLOATED' ? '💧' : '💤',
          behavior.pos.x,
          behavior.pos.y + 20
        );
        setLastSpeechText(
          overallState === 'BLOATED'
            ? activePet.toyDeclineBloatedText
            : activePet.toyDeclineFatiguedText
        );
      }
    } else {
      // Tap on rug or plant calls pet near it
      const pt = clientToRoomPct(e.clientX, e.clientY);
      const clamped = clampPetCoord(pt.x, pt.y);
      spawnRipple(clamped.x, clamped.y);
      behavior.callPetTo(clamped.x, clamped.y);
    }
  };

  const handleClaimChest = () => {
    soundManager.unlockAndStartBgm();
    const claimed = claimChestReward();
    if (claimed > 0) {
      soundManager.playSfx('chestClaim');
      spawnParticle(`+${claimed} 🪙`, 24, 52);
    }
  };

  const memberCount = Object.keys(room.members).length;

  const petMotionClass =
    behavior.activity === 'PICKED_UP'
      ? 'animate-pet-picked'
      : behavior.activity === 'RUBBING'
      ? 'animate-pet-rub'
      : behavior.activity === 'TOY_EXCITED'
      ? 'animate-pet-toy-excited'
      : behavior.activity === 'WALKING'
      ? 'animate-pet-walk'
      : behavior.activity === 'CELEBRATING'
      ? 'animate-pet-celebrate'
      : stateInfo.animClass;

  // Accurate floor-plane 2.5D scale + per-pose body size normalization
  const floorDepthScale = getFloorDepthScale(behavior.pos.y);
  const totalPetScale = floorDepthScale * behavior.poseScaleFix;
  const petZIndex =
    behavior.activity === 'PICKED_UP'
      ? 70
      : getFloorDepthZIndex(behavior.pos.y, 'STANDING');

  const shouldFlipLeft =
    behavior.facing === 'left' &&
    (behavior.activity === 'WALKING' || behavior.activity === 'TOY_EXCITED');

  return (
    <div className="storybook-paper relative flex h-full w-full flex-col overflow-hidden">
      {/* Top Storybook HUD */}
      <div className="relative z-20 px-3 pt-2.5 pb-2">
        <div className="storybook-card rounded-[1.5rem] p-2.5">
          {/* Row 1: Pet Lv + Coins + Separate BGM / SFX + Diary + Debug */}
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-white text-[11px] font-black text-white shadow-xs"
                style={{ backgroundColor: activePet.accentColor }}
              >
                Lv.{userProfile.level}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="truncate text-sm font-black text-[#4E392C]">
                    {room.petName}
                  </span>
                  {room.mode === 'COOP' && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#EAF4FB] px-1.5 py-0.5 text-[10px] font-bold text-[#3C7DA6]">
                      <Users className="h-2.5 w-2.5" />
                      {memberCount}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <div className="h-1.5 w-12 overflow-hidden rounded-full bg-[#EFE3D5]">
                    <div
                      className="h-full rounded-full bg-[#E58A54] transition-all duration-500"
                      style={{ width: `${xpPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-[#947E6E]">
                    {userProfile.xp}/{xpNeeded}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <div
                data-testid="coin-balance"
                className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#E8C984] bg-[#FFF7DF] px-2 py-1 text-xs font-black text-[#A36A0F]"
              >
                <span>🪙</span>
                <span>{userProfile.coins}</span>
              </div>

              {/* Dedicated Diary Button in Top HUD (zero bottom overlap!) */}
              <button
                type="button"
                data-testid="open-diary-btn"
                onClick={() => {
                  soundManager.playSfx('tap');
                  onOpenDiary();
                }}
                aria-label="飲食日記"
                title="飲食日記"
                className="storybook-pill relative flex h-8 w-8 items-center justify-center rounded-full text-[#7C5F4C] transition hover:bg-[#FAF1E6]"
              >
                <BookOpen className="h-3.5 w-3.5" />
                {mealCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E58A54] px-1 text-[9px] font-black text-white">
                    {mealCount > 9 ? '9+' : mealCount}
                  </span>
                )}
              </button>

              {/* Separate BGM Toggle */}
              <button
                type="button"
                data-testid="toggle-bgm-btn"
                onClick={() => {
                  soundManager.unlockAndStartBgm();
                  setAudioSettings({ bgmEnabled: !audioSettings.bgmEnabled });
                }}
                aria-label={audioSettings.bgmEnabled ? '關閉背景音樂' : '開啟背景音樂'}
                title={audioSettings.bgmEnabled ? '音樂：開' : '音樂：關'}
                className={`storybook-pill relative flex h-8 w-8 items-center justify-center rounded-full transition ${
                  audioSettings.bgmEnabled
                    ? 'text-[#C86E38]'
                    : 'bg-[#F5EDE4] text-[#BDA999]'
                }`}
              >
                <Music className="h-3.5 w-3.5" />
                {!audioSettings.bgmEnabled && (
                  <span className="pointer-events-none absolute h-[1.5px] w-4.5 rotate-45 rounded-full bg-[#B59E8C]" />
                )}
              </button>

              {/* Separate SFX Toggle */}
              <button
                type="button"
                data-testid="toggle-sfx-btn"
                onClick={() => {
                  soundManager.unlockAndStartBgm();
                  const next = !audioSettings.sfxEnabled;
                  setAudioSettings({ sfxEnabled: next });
                  if (next) {
                    window.setTimeout(() => soundManager.playSfx('tap'), 20);
                  }
                }}
                aria-label={audioSettings.sfxEnabled ? '關閉音效' : '開啟音效'}
                title={audioSettings.sfxEnabled ? '音效：開' : '音效：關'}
                className={`storybook-pill flex h-8 w-8 items-center justify-center rounded-full transition ${
                  audioSettings.sfxEnabled
                    ? 'text-[#4B8E71]'
                    : 'bg-[#F5EDE4] text-[#BDA999]'
                }`}
              >
                {audioSettings.sfxEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
              </button>

              {/* Subtle Quick Debug Wrench */}
              <button
                type="button"
                data-testid="toggle-quick-debug"
                onClick={() => {
                  soundManager.playSfx('tap');
                  setDebugOpen((v) => !v);
                }}
                aria-label="測試工具"
                title="測試工具"
                className={`storybook-pill flex h-8 w-8 items-center justify-center rounded-full transition ${
                  debugOpen
                    ? 'border-[#E58A54] bg-[#FFF2E6] text-[#C86E38]'
                    : 'text-[#9B8574]'
                }`}
              >
                <Wrench className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Row 2: 3-Dimensional Health Bars (Long-press any bar for friendly tip) */}
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            <StatBar
              testId="stat-bar-vitality"
              label="活力"
              value={vitality}
              icon={<Leaf className="h-3 w-3 text-[#4C9A63]" />}
              barColor={vitality < 40 ? 'bg-[#E39A4B]' : 'bg-[#74C489]'}
              lowWarning={vitality < 40 ? '缺蔬果' : undefined}
              onLongPressStart={() => setStatTooltip('vitality')}
              onLongPressEnd={() => setStatTooltip(null)}
            />
            <StatBar
              testId="stat-bar-muscle"
              label="肌肉"
              value={muscle}
              icon={<Dumbbell className="h-3 w-3 text-[#D67846]" />}
              barColor={muscle < 40 ? 'bg-[#E39A4B]' : 'bg-[#F09E6B]'}
              lowWarning={muscle < 40 ? '缺蛋白' : undefined}
              onLongPressStart={() => setStatTooltip('muscle')}
              onLongPressEnd={() => setStatTooltip(null)}
            />
            <StatBar
              testId="stat-bar-purity"
              label="清爽"
              value={purity}
              icon={<Droplets className="h-3 w-3 text-[#4A92BD]" />}
              barColor={purity < 40 ? 'bg-[#DF6A6A]' : 'bg-[#73BBE3]'}
              lowWarning={purity < 40 ? '需清爽' : undefined}
              onLongPressStart={() => setStatTooltip('purity')}
              onLongPressEnd={() => setStatTooltip(null)}
            />
          </div>

          {statTooltip && (
            <div
              data-testid="stat-tooltip"
              className="mt-2 rounded-2xl border-[1.5px] border-[#E3D0BC] bg-[#FFFBF2] px-3 py-2 text-xs text-[#5A4537]"
            >
              <span className="font-black text-[#4A3528]">
                {STAT_HELP[statTooltip].title}：
              </span>
              <span>{STAT_HELP[statTooltip].food}</span>
            </div>
          )}
        </div>
      </div>

      {/* Main Cozy Watercolor Room Scene (Clean open floor, ZERO overlapping bottom text!) */}
      <div
        ref={roomRef}
        className="relative mx-3 mb-2 flex-1 overflow-hidden rounded-[1.8rem] border-2 border-[#E3D0BC] shadow-[inset_0_2px_10px_rgba(95,70,48,0.08)]"
      >
        {/* Unified Straight-On Perspective Room Backdrop */}
        <img
          src={wallDeco.image}
          alt={wallDeco.nameZh}
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom select-none"
        />

        {/* Interactive Walkable Floor Plane (matches bottom 35% wooden floor) */}
        <div
          data-testid="room-floor-zone"
          onPointerDown={handleFloorPointerDown}
          onPointerMove={handleFloorPointerMove}
          onPointerUp={handleFloorPointerEnd}
          onPointerCancel={handleFloorPointerEnd}
          onContextMenu={(e) => e.preventDefault()}
          className="touch-interactive absolute inset-x-0 bottom-0 z-[2] h-[36%] cursor-pointer"
        />

        {/* Status Pill & Picture-Book Speech Bubble */}
        <div className="pointer-events-none relative z-10 flex flex-col items-center px-4 pt-3">
          <div
            data-testid="pet-state-badge"
            className={`inline-flex items-center gap-1.5 rounded-full border-[1.5px] px-3 py-0.5 text-[11px] font-black shadow-2xs ${stateInfo.badgeClass}`}
          >
            {overallState === 'RADIANT' && <Sparkles className="h-3 w-3" />}
            {overallState === 'HEALTHY' && <Heart className="h-3 w-3" />}
            {overallState === 'FATIGUED' && <BatteryLow className="h-3 w-3" />}
            {overallState === 'BLOATED' && <AlertCircle className="h-3 w-3" />}
            <span>{stateInfo.label}</span>
          </div>

          <div className="storybook-bubble mt-2 max-w-[90%] rounded-2xl px-4 py-2 text-center text-xs font-bold leading-relaxed text-[#523E30]">
            {lastSpeechText}
          </div>
        </div>

        {/* Floating Quick Debug Drawer */}
        {debugOpen && (
          <div
            data-testid="quick-debug-drawer"
            className="storybook-card absolute inset-x-2.5 top-2 z-[80] rounded-3xl p-3"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#4E392C]">
                <Wrench className="h-3.5 w-3.5 text-[#E58A54]" />
                Debug 快捷工具
              </span>
              <button
                type="button"
                onClick={() => setDebugOpen(false)}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F3EAE0] text-[#7A6B60]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mb-2 grid grid-cols-3 gap-1.5">
              {[100, 500, 1000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  data-testid={`quick-debug-coins-${amt}`}
                  onClick={() => {
                    soundManager.playSfx('coin');
                    devAddCoins(amt);
                    spawnParticle(`+${amt} 🪙`, 50, 38);
                  }}
                  className="storybook-btn rounded-xl border border-[#E7C67A] bg-[#FFF7DF] py-1.5 text-[11px] font-black text-[#A36A0F]"
                >
                  🪙 +{amt}
                </button>
              ))}
            </div>

            <div className="mb-2 grid grid-cols-4 gap-1">
              <button
                type="button"
                data-testid="quick-state-radiant"
                onClick={() => devSetStats({ vitality: 88, muscle: 85, purity: 90 })}
                className="rounded-xl bg-[#FFF3D1] py-1.5 text-[10px] font-black text-[#9E660B]"
              >
                ✨ 閃耀
              </button>
              <button
                type="button"
                data-testid="quick-state-healthy"
                onClick={() => devSetStats({ vitality: 65, muscle: 65, purity: 65 })}
                className="rounded-xl bg-[#E9F7EF] py-1.5 text-[10px] font-black text-[#2F7854]"
              >
                💚 健康
              </button>
              <button
                type="button"
                data-testid="quick-state-fatigued"
                onClick={() => devSetStats({ vitality: 30, muscle: 65, purity: 70 })}
                className="rounded-xl bg-[#FCEEE0] py-1.5 text-[10px] font-black text-[#A85E2B]"
              >
                🍂 疲倦
              </button>
              <button
                type="button"
                data-testid="quick-state-bloated"
                onClick={() => devSetStats({ vitality: 70, muscle: 70, purity: 28 })}
                className="rounded-xl bg-[#FDECEC] py-1.5 text-[10px] font-black text-[#B24545]"
              >
                😵 油膩
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1">
              <button
                type="button"
                data-testid="quick-walk-btn"
                onClick={() => behavior.triggerWalkNow()}
                className="inline-flex items-center justify-center gap-0.5 rounded-xl bg-[#F3ECE4] py-1.5 text-[10px] font-black text-[#5A493E]"
              >
                <Footprints className="h-3 w-3" />
                散步
              </button>
              {[6, 24, 48].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => advanceTimeHours(h)}
                  className="inline-flex items-center justify-center gap-0.5 rounded-xl bg-[#F3ECE4] py-1.5 text-[10px] font-black text-[#5A493E]"
                >
                  <Clock className="h-2.5 w-2.5" />+{h}h
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Feed Celebration Storybook Card */}
        {activeFeedBanner && (
          <div className="storybook-card absolute inset-x-3 top-26 z-[75] rounded-2xl p-3">
            <div className="flex items-center justify-between text-xs font-black text-[#4E392C]">
              <span>
                {activeFeedBanner.isJunk
                  ? '記錄完成！'
                  : `✨ ${activePet.feedCelebrationText}`}
              </span>
              {activeFeedBanner.coinsGained > 0 && (
                <span className="rounded-full bg-[#FFF5D4] px-2 py-0.5 text-[#9E660B]">
                  +{activeFeedBanner.coinsGained} 🪙
                </span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              {activeFeedBanner.deltaVitality !== 0 && (
                <span className="rounded-full bg-[#EAF8EE] px-2 py-0.5 text-[#2F7854]">
                  活力 +{activeFeedBanner.deltaVitality}
                </span>
              )}
              {activeFeedBanner.deltaMuscle !== 0 && (
                <span className="rounded-full bg-[#FFF2E6] px-2 py-0.5 text-[#C86E38]">
                  肌肉 +{activeFeedBanner.deltaMuscle}
                </span>
              )}
              <span
                className={`rounded-full px-2 py-0.5 ${
                  activeFeedBanner.deltaPurity >= 0
                    ? 'bg-[#EAF5FB] text-[#3B82AD]'
                    : 'bg-[#FDECEC] text-[#B24545]'
                }`}
              >
                清爽 {activeFeedBanner.deltaPurity >= 0 ? '+' : ''}
                {activeFeedBanner.deltaPurity}
              </span>
              {activeFeedBanner.leveledUp && (
                <span className="rounded-full bg-[#F3E8FF] px-2 py-0.5 text-[#7C3AED]">
                  🎉 升級 Lv.{userProfile.level}！
                </span>
              )}
              {activeFeedBanner.unlockedPanda && (
                <span className="rounded-full bg-[#F1F5EC] px-2 py-0.5 text-[#5F7350]">
                  🐼 全能熊貓加入小屋！
                </span>
              )}
            </div>
          </div>
        )}

        {/* Passive Reward Treasure Chest */}
        {room.pendingChestCoins > 0 && (
          <button
            type="button"
            data-testid="claim-chest-btn"
            onClick={handleClaimChest}
            className="animate-chest-glow storybook-btn absolute top-28 left-3 z-[65] flex items-center gap-1.5 rounded-2xl border-2 border-[#E6BE68] bg-[#FFF8E0] px-3 py-1.5 text-xs font-black text-[#9E660B]"
          >
            <Gift className="h-4 w-4 text-[#D98A16]" />
            <span>+{room.pendingChestCoins} 🪙</span>
          </button>
        )}

        {/* Floor Tap Paw Ripples */}
        {ripples.map((r) => (
          <div
            key={r.id}
            style={{ left: `${r.x}%`, bottom: `${r.y}%` }}
            className="animate-paw-ripple pointer-events-none absolute z-[8] flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#E58A54]/70 bg-[#FFF3E6]/70 text-xs"
          >
            🐾
          </div>
        ))}

        {/* Hold & Drag Finger Lead Star */}
        {floorLeadSpot && (
          <div
            style={{ left: `${floorLeadSpot.x}%`, bottom: `${floorLeadSpot.y}%` }}
            className="pointer-events-none absolute z-[60] -translate-x-1/2 translate-y-1/2 rounded-full bg-[#FFF5D4]/95 px-2 py-0.5 text-sm shadow-sm ring-2 ring-[#E8C26A]"
          >
            ⭐
          </div>
        )}

        {/* ALL Placed Room Items (Multi-item, 2.5D Depth Scale + Dynamic Z-Index + Anti-Overlap!) */}
        {placedItems.map((placed) => {
          const meta = DECO_CATALOG[placed.itemId];
          if (!meta || meta.layer === 'WALL') return null;

          const isBeingDragged = draggingItem?.instanceId === placed.instanceId;
          const x = isBeingDragged ? draggingItem.x : placed.x;
          const y = isBeingDragged ? draggingItem.y : placed.y;

          const itemDepthScale = getFloorDepthScale(y);
          const itemZ = isBeingDragged
            ? 72
            : getFloorDepthZIndex(y, meta.layer);

          const isInteracting =
            behavior.activeInteractInstanceId === placed.instanceId;
          const activeAnimClass =
            isInteracting && meta.interaction
              ? meta.interaction.itemAnimClass
              : '';

          return (
            <div
              key={placed.instanceId}
              data-testid={`placed-item-${placed.itemId}`}
              onPointerDown={(e) => handleItemPointerDown(placed, e)}
              onPointerMove={handleItemPointerMove}
              onPointerUp={handleItemPointerUp}
              onPointerCancel={handleItemPointerUp}
              onContextMenu={(e) => e.preventDefault()}
              style={{
                left: `${x}%`,
                bottom: `${y}%`,
                zIndex: itemZ,
                transform: `translateX(-50%) scale(${
                  isBeingDragged ? itemDepthScale * 1.05 : itemDepthScale
                })`,
                transformOrigin: 'bottom center',
              }}
              title={meta.nameZh}
              className={`touch-interactive absolute w-max cursor-grab active:cursor-grabbing ${
                isBeingDragged ? '' : 'transition-[left,bottom,transform] duration-200'
              }`}
            >
              {/* Subtle overlap feedback ring while dragging */}
              {isBeingDragged && (
                <div
                  className={`pointer-events-none absolute -inset-2 rounded-full border-2 border-dashed ${
                    draggingItem.overlapping
                      ? 'border-[#DF6A6A] bg-[#DF6A6A]/15'
                      : 'border-[#6BC184] bg-[#6BC184]/12'
                  }`}
                />
              )}

              <div className={activeAnimClass}>
                <img
                  src={meta.image}
                  alt={meta.nameZh}
                  draggable={false}
                  style={{
                    height: `${meta.baseHeightPx}px`,
                    width:
                      meta.layer === 'RUG'
                        ? `${Math.round(meta.baseHeightPx * 2.05)}px`
                        : `${meta.baseHeightPx}px`,
                  }}
                  className="pointer-events-none max-w-none shrink-0 object-contain item-sprite-shadow select-none"
                />
              </div>
            </div>
          );
        })}

        {/* Radiant Ambient Sparkles */}
        {overallState === 'RADIANT' && (
          <div
            style={{
              left: `${behavior.pos.x}%`,
              bottom: `${behavior.pos.y + 18}%`,
              zIndex: petZIndex + 1,
            }}
            className="pointer-events-none absolute flex -translate-x-1/2 gap-24"
          >
            <span className="animate-sparkle text-base">✨</span>
            <span className="animate-sparkle text-sm [animation-delay:0.8s]">
              ⭐
            </span>
          </div>
        )}

        {/* Active Pet Character (Bottom-anchored 2.5D Depth + Pose Size Compensation) */}
        <button
          type="button"
          data-testid="pet-interact-btn"
          onPointerDown={handlePetPointerDown}
          onPointerMove={handlePetPointerMove}
          onPointerUp={handlePetPointerUp}
          onPointerCancel={handlePetPointerUp}
          onContextMenu={(e) => e.preventDefault()}
          aria-label={`與${room.petName}互動`}
          style={{
            left: `${behavior.pos.x}%`,
            bottom: `${behavior.pos.y}%`,
            zIndex: petZIndex,
            transform: `translateX(-50%) scale(${totalPetScale})`,
            transformOrigin: 'bottom center',
          }}
          className="touch-interactive absolute w-max cursor-grab focus:outline-none active:cursor-grabbing"
        >
          {/* Ground Shadow under feet */}
          <div
            className={`pointer-events-none absolute bottom-1 left-1/2 h-3 -translate-x-1/2 rounded-full bg-[#4A321F]/22 blur-[2px] transition-all ${
              behavior.activity === 'PICKED_UP' ? 'w-12 opacity-40' : 'w-24'
            }`}
          />

          {/* Rubbing Warm Aura */}
          {behavior.activity === 'RUBBING' && (
            <div className="pointer-events-none absolute inset-3 rounded-full bg-[#FFE29A]/45 blur-md" />
          )}

          <div
            className={`relative flex items-end justify-center ${petMotionClass}`}
            style={
              behavior.activity === 'WALKING'
                ? { animationDuration: `${behavior.walkStepMs * 2}ms` }
                : undefined
            }
          >
            <img
              data-testid="active-pet-sprite"
              data-activity={behavior.activity}
              src={behavior.currentSpriteUrl}
              alt={`${activePet.nameZh}-${overallState}-${behavior.activity}`}
              draggable={false}
              style={{
                width: '172px',
                height: '172px',
                transform: shouldFlipLeft ? 'scaleX(-1)' : undefined,
              }}
              className="pointer-events-none max-w-none shrink-0 object-contain object-bottom pet-sprite-shadow select-none"
            />
          </div>
        </button>

        {/* Floating Reaction Particles */}
        {particles.map((p) => (
          <div
            key={p.id}
            style={{ left: `${p.x}%`, bottom: `${p.y}%`, zIndex: 75 }}
            className="animate-float-up pointer-events-none absolute -translate-x-1/2 text-base font-black text-[#D17842]"
          >
            {p.text}
          </div>
        ))}
      </div>
    </div>
  );
}

function StatBar({
  testId,
  label,
  value,
  icon,
  barColor,
  lowWarning,
  onLongPressStart,
  onLongPressEnd,
}: {
  testId: string;
  label: string;
  value: number;
  icon: React.ReactNode;
  barColor: string;
  lowWarning?: string;
  onLongPressStart: () => void;
  onLongPressEnd: () => void;
}) {
  const timerRef = useRef<number | null>(null);
  const pct = Math.max(0, Math.min(100, Math.round(value)));

  const handleDown = () => {
    timerRef.current = window.setTimeout(() => {
      hapticTap(10);
      onLongPressStart();
    }, 350);
  };

  const handleUp = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    onLongPressEnd();
  };

  return (
    <div
      data-testid={testId}
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onPointerLeave={handleUp}
      onPointerCancel={handleUp}
      onContextMenu={(e) => e.preventDefault()}
      className="touch-interactive cursor-help rounded-xl border border-[#ECE0D1] bg-[#FBF6EE] px-2 py-1"
    >
      <div className="flex items-center justify-between text-[11px] font-bold">
        <span className="inline-flex items-center gap-0.5 text-[#5A4537]">
          {icon}
          {label}
        </span>
        <span
          className={
            lowWarning ? 'font-black text-[#C25353]' : 'text-[#735D4D]'
          }
        >
          {Math.round(value)}
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#EAE0D3]">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {lowWarning && (
        <div className="mt-0.5 text-[9px] font-black text-[#C25353]">
          {lowWarning}
        </div>
      )}
    </div>
  );
}
