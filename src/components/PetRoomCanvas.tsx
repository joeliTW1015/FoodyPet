import { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Heart,
  Droplets,
  Dumbbell,
  Leaf,
  Gift,
  Users,
  Volume2,
  VolumeX,
  AlertCircle,
  BatteryLow,
  Wrench,
  X,
  Footprints,
  Clock,
} from 'lucide-react';
import { DECO_CATALOG, PET_CATALOG } from '../data/catalog';
import { getHourlyDecayRate, getXpRequiredForLevel } from '../engine/petEngine';
import { usePetBehavior } from '../hooks/usePetBehavior';
import { soundManager } from '../lib/soundManager';
import { useFoodyPetStore } from '../store/useFoodyPetStore';
import type { OverallPetState, RoomCoordinate } from '../types/models';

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

const STATE_META: Record<
  OverallPetState,
  {
    label: string;
    badgeClass: string;
    hint: string;
    animClass: string;
  }
> = {
  RADIANT: {
    label: '閃耀完美態',
    badgeClass: 'bg-[#FFF3D1] text-[#B87A14] border-[#F5D78A]',
    hint: '三維滿溢！可拖曳玩具逗牠玩、長按搓揉或拖曳佈置房間',
    animClass: 'animate-pet-radiant',
  },
  HEALTHY: {
    label: '健康日常態',
    badgeClass: 'bg-[#E9F7EF] text-[#35805B] border-[#BBE5CE]',
    hint: '點地板喚寵散步、長按搓揉撒嬌、拖曳玩具可逗牠變興奮！',
    animClass: 'animate-pet-healthy',
  },
  FATIGUED: {
    label: '疲倦缺營養',
    badgeClass: 'bg-[#FBF0E4] text-[#B36630] border-[#F0CFAF]',
    hint: '沒什麼力氣跑跳了～補充新鮮蔬果或優質蛋白恢復元氣吧！',
    animClass: 'animate-pet-fatigued',
  },
  BLOATED: {
    label: '腸胃油膩需清爽',
    badgeClass: 'bg-[#FCEAEA] text-[#BA4A4A] border-[#F2BEBE]',
    hint: '肚肚油膩脹脹的～長按下方相機一鍵喝水，幫身體恢復清爽！',
    animClass: 'animate-pet-bloated',
  },
};

const STAT_HELP: Record<
  'vitality' | 'muscle' | 'purity',
  { title: string; food: string; low: string }
> = {
  vitality: {
    title: '活力值（蔬果與全穀）',
    food: '補充來源：蔬菜、水果、五穀雜糧與膳食纖維。',
    low: '低於 40 會進入「疲倦缺營養」狀態，沒力氣跟玩具玩耍。',
  },
  muscle: {
    title: '肌肉值（優質蛋白質）',
    food: '補充來源：雞胸肉、魚、雞蛋、豆製品與無糖乳製品。',
    low: '低於 40 會進入「疲倦缺營養」狀態，需要補充蛋白質！',
  },
  purity: {
    title: '清爽值（控糖減油與喝水）',
    food: '提升來源：白開水、無糖茶與原型清淡餐點；油炸與高糖會扣分。',
    low: '低於 40 會進入「腸胃油膩需清爽」狀態，快喝杯水清爽一下！',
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

export function PetRoomCanvas() {
  const userProfile = useFoodyPetStore((s) => s.userProfile);
  const room = useFoodyPetStore((s) => s.room);
  const audioSettings = useFoodyPetStore((s) => s.audioSettings);
  const lastSpeechText = useFoodyPetStore((s) => s.lastSpeechText);
  const activeFeedBanner = useFoodyPetStore((s) => s.activeFeedBanner);

  const setAudioSettings = useFoodyPetStore((s) => s.setAudioSettings);
  const setLastSpeechText = useFoodyPetStore((s) => s.setLastSpeechText);
  const clearFeedBanner = useFoodyPetStore((s) => s.clearFeedBanner);
  const claimChestReward = useFoodyPetStore((s) => s.claimChestReward);
  const setDecoPosition = useFoodyPetStore((s) => s.setDecoPosition);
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

  // Drag visual states
  const [draggingToyPos, setDraggingToyPos] = useState<RoomCoordinate | null>(null);
  const [draggingFloorPos, setDraggingFloorPos] = useState<RoomCoordinate | null>(
    null
  );
  const [floorLeadSpot, setFloorLeadSpot] = useState<RoomCoordinate | null>(null);

  // Refs for gesture disambiguation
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

  const toyDragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    lastChimeAt: number;
    latestPos: RoomCoordinate;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    lastChimeAt: 0,
    latestPos: { x: 82, y: 12 },
  });

  const floorDragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    latestPos: RoomCoordinate;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    latestPos: { x: 50, y: 4 },
  });

  const floorLeadActiveRef = useRef(false);

  const activePet = PET_CATALOG[room.activePetSpecies];
  const { vitality, muscle, purity, overallState } = room.aggregatedStats;
  const stateInfo = STATE_META[overallState];

  const wallDecoId =
    room.equippedDecos.find((d) => d.slot === 'WALL')?.decoId ??
    'wall_sunny_cream';
  const floorDecoId =
    room.equippedDecos.find((d) => d.slot === 'FLOOR')?.decoId ??
    'floor_woven_rug';
  const toyDecoId = room.equippedDecos.find((d) => d.slot === 'TOY')?.decoId;

  const wallDeco = DECO_CATALOG[wallDecoId] ?? DECO_CATALOG.wall_sunny_cream;
  const floorDeco = DECO_CATALOG[floorDecoId] ?? DECO_CATALOG.floor_woven_rug;
  const toyDeco = toyDecoId ? DECO_CATALOG[toyDecoId] : undefined;

  const savedFloorPos: RoomCoordinate = room.decoPositions?.FLOOR ?? {
    x: floorDeco.id === 'floor_monstera_pot' ? 18 : 50,
    y: floorDeco.id === 'floor_monstera_pot' ? 14 : 4,
  };
  const savedToyPos: RoomCoordinate = room.decoPositions?.TOY ?? {
    x: 82,
    y: 12,
  };

  const displayFloorPos = draggingFloorPos ?? savedFloorPos;
  const displayToyPos = draggingToyPos ?? savedToyPos;

  const spawnParticle = (text: string, x: number, y: number) => {
    const id = Date.now() + Math.random();
    setParticles((prev) => [...prev.slice(-7), { id, text, x, y }]);
    window.setTimeout(() => {
      setParticles((prev) => prev.filter((p) => p.id !== id));
    }, 1300);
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
    hasToy: Boolean(toyDeco),
    toyPosition: displayToyPos,
    onAutonomousSpeech: (text) => setLastSpeechText(text),
    onAutonomousToyPlay: () => {
      soundManager.playSfx('toyPlay');
      spawnParticle(toyDeco?.toyEmoji ?? '✨', displayToyPos.x, displayToyPos.y + 18);
    },
  });

  const xpNeeded = getXpRequiredForLevel(userProfile.level);
  const xpPct = Math.min(100, Math.round((userProfile.xp / xpNeeded) * 100));

  useEffect(() => {
    if (!activeFeedBanner) return;
    if (!activeFeedBanner.isJunk) {
      behavior.triggerCelebrate();
    }
    const t = window.setTimeout(() => clearFeedBanner(), 5200);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFeedBanner?.id]);

  // Convert client pointer event to percentage coordinates inside room canvas
  const clientToRoomPct = (clientX: number, clientY: number): RoomCoordinate => {
    const el = roomRef.current;
    if (!el) return { x: 50, y: 12 };
    const rect = el.getBoundingClientRect();
    const xPct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const yFromBottomPct =
      ((rect.bottom - clientY) / Math.max(1, rect.height)) * 100;
    return {
      x: Math.max(10, Math.min(90, xPct)),
      y: Math.max(4, Math.min(48, yFromBottomPct)),
    };
  };

  // --- FLOOR INTERACTION: Tap to call pet / Hold & Drag to lead pet ---
  const handleFloorPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    soundManager.unlockAndStartBgm();
    const pt = clientToRoomPct(e.clientX, e.clientY);
    const clampedY = Math.max(7, Math.min(23, pt.y));
    floorLeadActiveRef.current = true;
    setFloorLeadSpot({ x: pt.x, y: clampedY });
    spawnRipple(pt.x, clampedY);
    soundManager.playSfx('tap');
    behavior.callPetTo(pt.x, clampedY);
  };

  const handleFloorPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!floorLeadActiveRef.current) return;
    const pt = clientToRoomPct(e.clientX, e.clientY);
    const clampedY = Math.max(7, Math.min(23, pt.y));
    setFloorLeadSpot({ x: pt.x, y: clampedY });
    behavior.callPetTo(pt.x, clampedY);
  };

  const handleFloorPointerEnd = () => {
    floorLeadActiveRef.current = false;
    setFloorLeadSpot(null);
  };

  // --- PET INTERACTION: Tap pat (combo) / Long-press rub / Drag to pick up ---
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
      // ignore in synthetic test environments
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
          spawnParticle('💛', behavior.pos.x, behavior.pos.y + 24);
          setLastSpeechText(
            overallState === 'FATIGUED' || overallState === 'BLOATED'
              ? '被你輕輕摸摸好安心…補充營養跟喝水後我就會馬上恢復元氣喔💛'
              : '呼嚕呼嚕～好喜歡被你長按搓揉喔，超級療癒♪'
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
      // Transition into Pick Up & Drag Pet
      clearPetLongPress();
      petGestureRef.current.mode = 'PICKED';
      hapticTap(18);
      soundManager.playSfx('tap');
      behavior.pickUpPet();
      setLastSpeechText('哇咿！被抱起來了～要帶我去房間哪裡呀？');
    }

    if (petGestureRef.current.mode === 'PICKED') {
      const pt = clientToRoomPct(e.clientX, e.clientY);
      behavior.movePickedPet(pt.x, pt.y);
    } else if (petGestureRef.current.mode === 'RUB') {
      // Continuous rubbing spawns hearts/notes gently; dragging far away lifts the pet
      if (dist > 64) {
        petGestureRef.current.mode = 'PICKED';
        behavior.pickUpPet();
        setLastSpeechText('被輕輕抱起來換位置囉～');
        return;
      }
      const now = Date.now();
      if (now - petGestureRef.current.lastRubParticleAt > 360) {
        petGestureRef.current.lastRubParticleAt = now;
        spawnParticle(
          Math.random() > 0.4 ? '💛' : '♪',
          behavior.pos.x + (Math.random() * 14 - 7),
          behavior.pos.y + 24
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
      behavior.dropPetAt(pt.x, pt.y);
      soundManager.playSfx('petPat');
      spawnParticle('✨', pt.x, Math.min(23, Math.max(7, pt.y)) + 16);
      setLastSpeechText('安全落地！這個角落的陽光好舒服～');
    } else if (mode === 'RUB') {
      behavior.stopRubbing();
    } else {
      // Short Tap Pat + Combo
      const combo = behavior.patPet();
      soundManager.playSfx('petPat');
      spawnParticle(combo >= 3 ? '💖✨' : '💛', behavior.pos.x, behavior.pos.y + 22);

      if (combo >= 3 && (overallState === 'RADIANT' || overallState === 'HEALTHY')) {
        setLastSpeechText('連摸三下超撒嬌！好喜歡你一直陪著我💖');
        return;
      }

      const linesByState: Record<OverallPetState, string[]> = {
        RADIANT: [
          '狀態超棒！感覺今天都能發光呢✨',
          activePet.feedCelebrationText,
          '謝謝你把我們都照顧得這麼好！',
        ],
        HEALTHY: [
          '被摸摸好舒服～試著長按搓揉我或拖曳玩具陪我玩吧♪',
          '下一餐想吃什麼好料呢？記得拍給我看喔！',
          `我是${activePet.nameZh}，最喜歡跟你一起吃飯啦！`,
        ],
        FATIGUED: [
          vitality < 40
            ? '嗚嗚…好想吃點脆脆的青菜或水果補充活力喔🥬'
            : '軟趴趴沒力氣…來點雞蛋、豆腐或雞胸肉補蛋白質吧💪',
          '打個大哈欠…吃頓營養的就會馬上元氣滿滿！',
        ],
        BLOATED: [
          '肚肚油膩脹脹的…長按下方相機陪我喝杯水恢復清爽吧💧',
          '沒關係，誠實記錄超棒！下一餐吃清淡點就會清爽舒服囉～',
        ],
      };
      const pool = linesByState[overallState];
      setLastSpeechText(pool[Math.floor(Math.random() * pool.length)]);
    }
  };

  // --- TOY INTERACTION: Tap to tease OR Drag around room to tease & reposition ---
  const triggerToyTeaseFeedback = (result: 'excited' | 'declined') => {
    if (result === 'excited') {
      soundManager.playSfx('toyPlay');
      spawnParticle(toyDeco?.toyEmoji ?? '✨', displayToyPos.x, displayToyPos.y + 18);
      setLastSpeechText(activePet.toyExcitedText);
    } else {
      soundManager.playSfx('feedBloated');
      spawnParticle(
        overallState === 'BLOATED' ? '💧' : '💤',
        behavior.pos.x,
        behavior.pos.y + 22
      );
      setLastSpeechText(
        overallState === 'BLOATED'
          ? activePet.toyDeclineBloatedText
          : activePet.toyDeclineFatiguedText
      );
    }
  };

  const handleToyPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    soundManager.unlockAndStartBgm();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    toyDragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      lastChimeAt: 0,
      latestPos: savedToyPos,
    };
  };

  const handleToyPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!toyDragRef.current.active) return;
    e.stopPropagation();
    const dist = Math.hypot(
      e.clientX - toyDragRef.current.startX,
      e.clientY - toyDragRef.current.startY
    );
    if (dist > 8) {
      if (!toyDragRef.current.moved) {
        hapticTap(12);
      }
      toyDragRef.current.moved = true;
    }
    if (!toyDragRef.current.moved) return;

    const pt = clientToRoomPct(e.clientX, e.clientY);
    const clamped: RoomCoordinate = {
      x: Math.max(12, Math.min(88, pt.x)),
      y: Math.max(5, Math.min(34, pt.y)),
    };
    toyDragRef.current.latestPos = clamped;
    setDraggingToyPos(clamped);

    const status = behavior.onToyDragMove(clamped.x, clamped.y);
    const now = Date.now();
    if (now - toyDragRef.current.lastChimeAt > 950) {
      toyDragRef.current.lastChimeAt = now;
      if (status === 'excited') {
        soundManager.playSfx('toyPlay');
        spawnParticle('✨', behavior.pos.x, behavior.pos.y + 22);
        setLastSpeechText(activePet.toyExcitedText);
      } else if (status === 'declined') {
        setLastSpeechText(
          overallState === 'BLOATED'
            ? activePet.toyDeclineBloatedText
            : activePet.toyDeclineFatiguedText
        );
      }
    }
  };

  const handleToyPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!toyDragRef.current.active) return;
    e.stopPropagation();
    const moved = toyDragRef.current.moved;
    const finalPos = toyDragRef.current.latestPos;
    toyDragRef.current.active = false;

    if (moved) {
      const landedY = Math.min(24, Math.max(5, finalPos.y));
      setDecoPosition('TOY', finalPos.x, landedY);
      setDraggingToyPos(null);
      behavior.finishToyDrag();
      hapticTap(10);
    } else {
      // Tap on toy -> walk over and tease!
      const res = behavior.teaseWithToy(savedToyPos);
      triggerToyTeaseFeedback(res);
    }
  };

  // --- FLOOR DECO DRAG TO REPOSITION ---
  const handleFloorDecoPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    soundManager.unlockAndStartBgm();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    floorDragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      latestPos: savedFloorPos,
    };
  };

  const handleFloorDecoPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!floorDragRef.current.active) return;
    e.stopPropagation();
    const dist = Math.hypot(
      e.clientX - floorDragRef.current.startX,
      e.clientY - floorDragRef.current.startY
    );
    if (dist > 10) {
      if (!floorDragRef.current.moved) {
        hapticTap(12);
      }
      floorDragRef.current.moved = true;
    }
    if (!floorDragRef.current.moved) return;

    const pt = clientToRoomPct(e.clientX, e.clientY);
    const clamped: RoomCoordinate = {
      x: Math.max(15, Math.min(85, pt.x)),
      y: Math.max(2, Math.min(22, pt.y)),
    };
    floorDragRef.current.latestPos = clamped;
    setDraggingFloorPos(clamped);
  };

  const handleFloorDecoPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!floorDragRef.current.active) return;
    e.stopPropagation();
    const moved = floorDragRef.current.moved;
    const finalPos = floorDragRef.current.latestPos;
    floorDragRef.current.active = false;
    setDraggingFloorPos(null);

    if (moved) {
      setDecoPosition('FLOOR', finalPos.x, finalPos.y);
      soundManager.playSfx('tap');
      setLastSpeechText(`把「${floorDeco.nameZh}」移到新位置了，佈置得真溫馨！`);
    } else {
      // Short click on rug still calls pet there
      const pt = clientToRoomPct(e.clientX, e.clientY);
      const clampedY = Math.max(7, Math.min(23, pt.y));
      spawnRipple(pt.x, clampedY);
      behavior.callPetTo(pt.x, clampedY);
    }
  };

  const handleClaimChest = () => {
    soundManager.unlockAndStartBgm();
    const claimed = claimChestReward();
    if (claimed > 0) {
      soundManager.playSfx('chestClaim');
      spawnParticle(`+${claimed} 食光幣`, 26, 52);
    }
  };

  const toggleSound = () => {
    soundManager.unlockAndStartBgm();
    const nextMuted = audioSettings.bgmEnabled || audioSettings.sfxEnabled;
    setAudioSettings({
      bgmEnabled: !nextMuted,
      sfxEnabled: !nextMuted,
    });
  };

  const isSoundOn = audioSettings.bgmEnabled || audioSettings.sfxEnabled;
  const memberCount = Object.keys(room.members).length;

  // Dynamic pet motion CSS class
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

  // Subtle depth perspective scale based on y position (higher = slightly further back)
  const depthScale = Math.max(0.86, Math.min(1.06, 1.08 - behavior.pos.y * 0.008));
  const shouldFlipLeft =
    behavior.facing === 'left' &&
    (behavior.activity === 'WALKING' || behavior.activity === 'TOY_EXCITED');

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#FDF8F2]">
      {/* Top HUD Card */}
      <div className="relative z-20 px-3.5 pt-3 pb-2">
        <div className="rounded-3xl border border-white/80 bg-white/85 p-3 shadow-sm backdrop-blur-md">
          {/* Top row: Pet name, level, coins, debug, sound */}
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl text-xs font-extrabold text-white shadow-xs"
                style={{ backgroundColor: activePet.accentColor }}
              >
                Lv.{userProfile.level}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-extrabold text-[#4A3B32]">
                    {room.petName}
                  </span>
                  {room.mode === 'COOP' && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#EAF4FB] px-1.5 py-0.5 text-[10px] font-bold text-[#3C7DA6]">
                      <Users className="h-2.5 w-2.5" />
                      {memberCount}人
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <div className="h-1.5 w-14 overflow-hidden rounded-full bg-[#EFE5DA]">
                    <div
                      className="h-full rounded-full bg-[#E58A54] transition-all duration-500"
                      style={{ width: `${xpPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-semibold text-[#8E7A6B]">
                    XP {userProfile.xp}/{xpNeeded}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <div
                data-testid="coin-balance"
                className="inline-flex items-center gap-1 rounded-full border border-[#F5D89B] bg-[#FFF8E4] px-2.5 py-1 text-xs font-extrabold text-[#B87A14]"
              >
                <span>🪙</span>
                <span>{userProfile.coins}</span>
              </div>
              <button
                type="button"
                data-testid="toggle-quick-debug"
                onClick={() => {
                  soundManager.playSfx('tap');
                  setDebugOpen((v) => !v);
                }}
                aria-label="開啟 Debug 測試抽屜"
                title="Debug 測試面板"
                className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
                  debugOpen
                    ? 'border-[#E58A54] bg-[#FFF2E6] text-[#C86E38]'
                    : 'border-[#EFE2D3] bg-white text-[#8E7A6B] hover:bg-[#FAF3EB]'
                }`}
              >
                <Wrench className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleSound}
                aria-label="切換音效與音樂"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EFE2D3] bg-white text-[#7A6B60] transition hover:bg-[#FAF3EB]"
              >
                {isSoundOn ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4 text-[#B6A598]" />
                )}
              </button>
            </div>
          </div>

          {/* 3-Dimensional Health Bars (Long-press any bar for details) */}
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <StatBar
              testId="stat-bar-vitality"
              label="活力"
              value={vitality}
              icon={<Leaf className="h-3 w-3 text-[#4C9A63]" />}
              barColor={vitality < 40 ? 'bg-[#E39A4B]' : 'bg-[#6CC283]'}
              lowWarning={vitality < 40 ? '缺蔬果' : undefined}
              onLongPressStart={() => setStatTooltip('vitality')}
              onLongPressEnd={() => setStatTooltip(null)}
            />
            <StatBar
              testId="stat-bar-muscle"
              label="肌肉"
              value={muscle}
              icon={<Dumbbell className="h-3 w-3 text-[#D67846]" />}
              barColor={muscle < 40 ? 'bg-[#E39A4B]' : 'bg-[#EE9B67]'}
              lowWarning={muscle < 40 ? '缺蛋白' : undefined}
              onLongPressStart={() => setStatTooltip('muscle')}
              onLongPressEnd={() => setStatTooltip(null)}
            />
            <StatBar
              testId="stat-bar-purity"
              label="清爽"
              value={purity}
              icon={<Droplets className="h-3 w-3 text-[#4A92BD]" />}
              barColor={purity < 40 ? 'bg-[#DF6A6A]' : 'bg-[#6CB8E3]'}
              lowWarning={purity < 40 ? '需清爽' : undefined}
              onLongPressStart={() => setStatTooltip('purity')}
              onLongPressEnd={() => setStatTooltip(null)}
            />
          </div>

          {/* Long-press Stat Info Tooltip */}
          {statTooltip && (
            <div
              data-testid="stat-tooltip"
              className="mt-2 rounded-2xl border border-[#EFE2D3] bg-[#FFFDF9] p-2.5 text-[11px] leading-relaxed text-[#5A493E] shadow-sm"
            >
              <div className="flex items-center justify-between font-extrabold text-[#4A3B32]">
                <span>{STAT_HELP[statTooltip].title}</span>
                <span className="text-[10px] text-[#8E7A6B]">
                  目前衰減 -{getHourlyDecayRate(userProfile.frequencyTier)}/hr
                </span>
              </div>
              <p className="mt-0.5 text-[#7A6B60]">
                {STAT_HELP[statTooltip].food}
              </p>
              <p className="text-[#B36630]">{STAT_HELP[statTooltip].low}</p>
            </div>
          )}
        </div>
      </div>

      {/* Main Cozy Room Scene */}
      <div
        ref={roomRef}
        className="relative mx-3.5 mb-2 flex-1 overflow-hidden rounded-[2rem] border-2 border-white/90 shadow-inner"
      >
        {/* Room Wallpaper */}
        <img
          src={wallDeco.image}
          alt={wallDeco.nameZh}
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
        />

        {/* Interactive Walkable Floor Layer (Tap to call / Hold & Drag to lead) */}
        <div
          data-testid="room-floor-zone"
          onPointerDown={handleFloorPointerDown}
          onPointerMove={handleFloorPointerMove}
          onPointerUp={handleFloorPointerEnd}
          onPointerCancel={handleFloorPointerEnd}
          onContextMenu={(e) => e.preventDefault()}
          className="touch-interactive absolute inset-x-0 bottom-0 z-[2] h-[42%] cursor-pointer"
        />

        {/* Soft bottom vignette for contrast */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-28 bg-gradient-to-t from-[#3B2A1E]/15 to-transparent" />

        {/* Status Pill & Speech Bubble at top of canvas */}
        <div className="pointer-events-none relative z-10 flex flex-col items-center px-3 pt-3">
          <div
            data-testid="pet-state-badge"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold shadow-xs backdrop-blur-sm ${stateInfo.badgeClass}`}
          >
            {overallState === 'RADIANT' && <Sparkles className="h-3.5 w-3.5" />}
            {overallState === 'HEALTHY' && <Heart className="h-3.5 w-3.5" />}
            {overallState === 'FATIGUED' && <BatteryLow className="h-3.5 w-3.5" />}
            {overallState === 'BLOATED' && <AlertCircle className="h-3.5 w-3.5" />}
            <span>{stateInfo.label}</span>
          </div>

          <div className="relative mt-2 max-w-[92%] rounded-2xl border border-white/90 bg-white/92 px-3.5 py-2 text-center text-xs font-semibold leading-relaxed text-[#4A3B32] shadow-sm backdrop-blur-sm">
            {lastSpeechText}
          </div>
        </div>

        {/* Floating Quick Debug Drawer */}
        {debugOpen && (
          <div
            data-testid="quick-debug-drawer"
            className="absolute inset-x-2.5 top-2 z-40 rounded-3xl border border-[#E5D4C2] bg-white/96 p-3 shadow-xl backdrop-blur-md"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#4A3B32]">
                <Wrench className="h-3.5 w-3.5 text-[#E58A54]" />
                Debug 快捷測試面板
              </span>
              <button
                type="button"
                onClick={() => setDebugOpen(false)}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F3EAE0] text-[#7A6B60]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Quick Coins */}
            <div className="mb-2">
              <div className="mb-1 text-[10px] font-bold text-[#8E7A6B]">
                加食光幣（購買商店壁紙／地板／玩具實測）
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[100, 500, 1000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    data-testid={`quick-debug-coins-${amt}`}
                    onClick={() => {
                      soundManager.playSfx('coin');
                      devAddCoins(amt);
                      spawnParticle(`+${amt} 🪙`, 50, 40);
                    }}
                    className="rounded-xl border border-[#F5D89B] bg-[#FFF8E4] py-1.5 text-[11px] font-extrabold text-[#B87A14] active:scale-95"
                  >
                    🪙 +{amt}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick 4 States */}
            <div className="mb-2">
              <div className="mb-1 text-[10px] font-bold text-[#8E7A6B]">
                即時切換 4 種健康狀態
              </div>
              <div className="grid grid-cols-4 gap-1">
                <button
                  type="button"
                  data-testid="quick-state-radiant"
                  onClick={() => devSetStats({ vitality: 88, muscle: 85, purity: 90 })}
                  className="rounded-xl bg-[#FFF3D1] py-1.5 text-[10px] font-extrabold text-[#A3690C]"
                >
                  ✨ 閃耀
                </button>
                <button
                  type="button"
                  data-testid="quick-state-healthy"
                  onClick={() => devSetStats({ vitality: 65, muscle: 65, purity: 65 })}
                  className="rounded-xl bg-[#E9F7EF] py-1.5 text-[10px] font-extrabold text-[#35805B]"
                >
                  💚 健康
                </button>
                <button
                  type="button"
                  data-testid="quick-state-fatigued"
                  onClick={() => devSetStats({ vitality: 30, muscle: 65, purity: 70 })}
                  className="rounded-xl bg-[#FBF0E4] py-1.5 text-[10px] font-extrabold text-[#B36630]"
                >
                  🍂 疲倦
                </button>
                <button
                  type="button"
                  data-testid="quick-state-bloated"
                  onClick={() => devSetStats({ vitality: 70, muscle: 70, purity: 28 })}
                  className="rounded-xl bg-[#FCEAEA] py-1.5 text-[10px] font-extrabold text-[#BA4A4A]"
                >
                  😵 油膩
                </button>
              </div>
            </div>

            {/* Quick Motion & Time Skip */}
            <div className="grid grid-cols-4 gap-1">
              <button
                type="button"
                data-testid="quick-walk-btn"
                onClick={() => behavior.triggerWalkNow()}
                className="inline-flex items-center justify-center gap-0.5 rounded-xl bg-[#F3ECE4] py-1.5 text-[10px] font-extrabold text-[#5A493E]"
              >
                <Footprints className="h-3 w-3" />
                走動
              </button>
              {[6, 24, 48].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => advanceTimeHours(h)}
                  className="inline-flex items-center justify-center gap-0.5 rounded-xl bg-[#F3ECE4] py-1.5 text-[10px] font-extrabold text-[#5A493E]"
                >
                  <Clock className="h-2.5 w-2.5" />+{h}h
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Feed Celebration Floating Banner */}
        {activeFeedBanner && (
          <div className="absolute inset-x-3 top-28 z-30 rounded-2xl border border-[#F3D8A8] bg-white/95 p-3 shadow-lg backdrop-blur-md">
            <div className="flex items-center justify-between text-xs font-extrabold text-[#4A3B32]">
              <span>
                {activeFeedBanner.isJunk
                  ? '誠實記錄完成！'
                  : `✨ ${activePet.feedCelebrationText}`}
              </span>
              {activeFeedBanner.coinsGained > 0 && (
                <span className="rounded-full bg-[#FFF4D1] px-2 py-0.5 text-[#B87A14]">
                  +{activeFeedBanner.coinsGained} 🪙 / +{activeFeedBanner.xpGained} XP
                </span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              {activeFeedBanner.deltaVitality !== 0 && (
                <span className="rounded-full bg-[#E9F7EF] px-2 py-0.5 text-[#35805B]">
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
                    : 'bg-[#FCEAEA] text-[#BA4A4A]'
                }`}
              >
                清爽 {activeFeedBanner.deltaPurity >= 0 ? '+' : ''}
                {activeFeedBanner.deltaPurity}
              </span>
              {activeFeedBanner.buffLabel && (
                <span className="rounded-full bg-[#FFF3D1] px-2 py-0.5 text-[#A76C12]">
                  {activeFeedBanner.buffLabel}
                </span>
              )}
              {activeFeedBanner.leveledUp && (
                <span className="rounded-full bg-[#F3E8FF] px-2 py-0.5 text-[#7C3AED]">
                  🎉 帳號升級 Lv.{userProfile.level}！
                </span>
              )}
            </div>
          </div>
        )}

        {/* Passive Reward Chest (when pendingChestCoins > 0) */}
        {room.pendingChestCoins > 0 && (
          <button
            type="button"
            data-testid="claim-chest-btn"
            onClick={handleClaimChest}
            className="animate-chest-glow absolute top-32 left-3 z-20 flex items-center gap-1.5 rounded-2xl border-2 border-[#F5D37B] bg-[#FFF8E0] px-3 py-2 text-xs font-extrabold text-[#A3690C] shadow-md transition active:scale-95"
          >
            <Gift className="h-4 w-4 text-[#D98A16]" />
            <span>領取 +{room.pendingChestCoins} 🪙</span>
          </button>
        )}

        {/* Floor Tap Paw Ripples */}
        {ripples.map((r) => (
          <div
            key={r.id}
            style={{ left: `${r.x}%`, bottom: `${r.y}%` }}
            className="animate-paw-ripple pointer-events-none absolute z-[8] flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#E58A54]/70 bg-[#FFF3E6]/60 text-sm"
          >
            🐾
          </div>
        ))}

        {/* Hold & Drag Finger Lead Star Indicator */}
        {floorLeadSpot && (
          <div
            style={{ left: `${floorLeadSpot.x}%`, bottom: `${floorLeadSpot.y}%` }}
            className="pointer-events-none absolute z-[12] -translate-x-1/2 translate-y-1/2 rounded-full bg-[#FFF3C4]/90 px-2 py-1 text-base shadow-md ring-2 ring-[#F5C563]"
          >
            ⭐
          </div>
        )}

        {/* Draggable Floor Deco (Rug / Plant) */}
        {floorDeco && (
          <div
            data-testid="draggable-floor-deco"
            onPointerDown={handleFloorDecoPointerDown}
            onPointerMove={handleFloorDecoPointerMove}
            onPointerUp={handleFloorDecoPointerUp}
            onPointerCancel={handleFloorDecoPointerUp}
            onContextMenu={(e) => e.preventDefault()}
            style={{
              left: `${displayFloorPos.x}%`,
              bottom: `${displayFloorPos.y}%`,
            }}
            title={`拖曳自由擺放「${floorDeco.nameZh}」`}
            className={`touch-interactive absolute -translate-x-1/2 cursor-grab active:cursor-grabbing ${
              floorDeco.id === 'floor_monstera_pot' ? 'z-[11]' : 'z-[5]'
            } ${draggingFloorPos ? 'scale-105 opacity-90' : 'transition-all duration-200'}`}
          >
            <img
              src={floorDeco.image}
              alt={floorDeco.nameZh}
              draggable={false}
              className={`pointer-events-none object-contain item-sprite-shadow select-none ${
                floorDeco.id === 'floor_monstera_pot'
                  ? 'h-24 w-24'
                  : 'h-26 w-52 opacity-95'
              }`}
            />
          </div>
        )}

        {/* Draggable Interactive Toy */}
        {toyDeco && (
          <button
            type="button"
            data-testid="room-toy-btn"
            onPointerDown={handleToyPointerDown}
            onPointerMove={handleToyPointerMove}
            onPointerUp={handleToyPointerUp}
            onPointerCancel={handleToyPointerUp}
            onContextMenu={(e) => e.preventDefault()}
            style={{
              left: `${displayToyPos.x}%`,
              bottom: `${displayToyPos.y}%`,
            }}
            title={`點擊或拖曳晃動「${toyDeco.nameZh}」逗寵物玩`}
            className={`touch-interactive absolute z-20 flex -translate-x-1/2 cursor-grab flex-col items-center active:cursor-grabbing ${
              draggingToyPos
                ? 'z-30 scale-110'
                : behavior.activity === 'TOY_EXCITED'
                ? 'animate-bounce'
                : 'hover:scale-105'
            }`}
          >
            <img
              src={toyDeco.image}
              alt={toyDeco.nameZh}
              draggable={false}
              className="pointer-events-none h-20 w-20 object-contain item-sprite-shadow select-none"
            />
            <span className="mt-0.5 rounded-full bg-white/88 px-2 py-0.5 text-[9px] font-extrabold text-[#7A6B60] shadow-xs">
              {draggingToyPos ? '逗弄中✨' : '拖曳/點我逗寵'}
            </span>
          </button>
        )}

        {/* Radiant Ambient Sparkles */}
        {overallState === 'RADIANT' && (
          <div
            style={{ left: `${behavior.pos.x}%`, bottom: `${behavior.pos.y + 18}%` }}
            className="pointer-events-none absolute z-10 flex -translate-x-1/2 gap-24"
          >
            <span className="animate-sparkle text-lg">✨</span>
            <span className="animate-sparkle text-base [animation-delay:0.8s]">
              ⭐
            </span>
          </div>
        )}

        {/* Active Pet Character (Autonomous Position + Walk/Idle/Toy/Rub/PickUp) */}
        <button
          type="button"
          data-testid="pet-interact-btn"
          onPointerDown={handlePetPointerDown}
          onPointerMove={handlePetPointerMove}
          onPointerUp={handlePetPointerUp}
          onPointerCancel={handlePetPointerUp}
          onContextMenu={(e) => e.preventDefault()}
          aria-label={`與${room.petName}互動（點按撫摸、長按搓揉、拖曳抱起）`}
          style={{
            left: `${behavior.pos.x}%`,
            bottom: `${behavior.pos.y}%`,
            transform: `translateX(-50%) scale(${depthScale})`,
          }}
          className={`touch-interactive absolute z-15 cursor-grab focus:outline-none active:cursor-grabbing ${
            behavior.activity === 'PICKED_UP' ? 'z-30' : ''
          }`}
        >
          {/* Soft Ground Shadow under pet */}
          <div
            className={`pointer-events-none mx-auto -mb-3 h-3 rounded-full bg-[#4A321F]/20 blur-[2px] transition-all ${
              behavior.activity === 'PICKED_UP' ? 'w-14 opacity-50' : 'w-24'
            }`}
          />

          {/* Rubbing Aura Glow */}
          {behavior.activity === 'RUBBING' && (
            <div className="pointer-events-none absolute inset-2 rounded-full bg-[#FFE29A]/45 blur-md" />
          )}

          <div
            className={`relative flex items-center justify-center ${petMotionClass}`}
          >
            <img
              data-testid="active-pet-sprite"
              data-activity={behavior.activity}
              src={behavior.currentSpriteUrl}
              alt={`${activePet.nameZh}-${overallState}-${behavior.activity}`}
              draggable={false}
              style={{
                transform: shouldFlipLeft ? 'scaleX(-1)' : undefined,
              }}
              className="pointer-events-none h-40 w-40 object-contain pet-sprite-shadow select-none"
            />
          </div>
        </button>

        {/* Floating Reaction Particles */}
        {particles.map((p) => (
          <div
            key={p.id}
            style={{ left: `${p.x}%`, bottom: `${p.y}%` }}
            className="animate-float-up pointer-events-none absolute z-30 -translate-x-1/2 text-base font-extrabold text-[#D17842] drop-shadow-xs"
          >
            {p.text}
          </div>
        ))}

        {/* Subtle bottom state guidance strip */}
        <div className="pointer-events-none absolute inset-x-3 bottom-1.5 z-20 flex justify-center">
          <div className="rounded-full bg-white/82 px-3 py-0.5 text-[10px] font-semibold text-[#7A6B60] backdrop-blur-xs">
            {stateInfo.hint}
          </div>
        </div>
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
      title="長按查看指標說明"
      className="touch-interactive cursor-help rounded-2xl bg-[#FAF5EE] px-2.5 py-1.5"
    >
      <div className="flex items-center justify-between text-[11px] font-bold">
        <span className="inline-flex items-center gap-1 text-[#5A493E]">
          {icon}
          {label}
        </span>
        <span
          className={
            lowWarning ? 'font-extrabold text-[#C25353]' : 'text-[#6D5B4E]'
          }
        >
          {Math.round(value)}
        </span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#EAE0D5]">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {lowWarning && (
        <div className="mt-0.5 text-[9px] font-extrabold text-[#C25353]">
          ⚠ {lowWarning}
        </div>
      )}
    </div>
  );
}
