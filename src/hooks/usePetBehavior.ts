import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DECO_CATALOG, PET_CATALOG } from '../data/catalog';
import { clampFloorCoord } from '../lib/roomLayout';
import type {
  OverallPetState,
  PetSpeciesId,
  PlacedRoomItem,
  RoomCoordinate,
} from '../types/models';

export type PetActivity =
  | 'IDLE_1'
  | 'IDLE_2'
  | 'WALKING'
  | 'TOY_EXCITED'
  | 'TOY_DECLINE'
  | 'FACILITY_USE'
  | 'RUBBING'
  | 'PICKED_UP'
  | 'CELEBRATING';

interface UsePetBehaviorOptions {
  speciesId: PetSpeciesId;
  overallState: OverallPetState;
  placedItems: PlacedRoomItem[];
  onAutonomousSpeech?: (text: string) => void;
  onAutonomousItemInteract?: (item: PlacedRoomItem, excited: boolean) => void;
}

const WALK_STEP_MS: Record<OverallPetState, number> = {
  RADIANT: 240,
  HEALTHY: 340,
  FATIGUED: 620,
  BLOATED: 560,
};

const WALK_SPEED_PCT_PER_SEC: Record<OverallPetState, number> = {
  RADIANT: 28,
  HEALTHY: 20,
  FATIGUED: 9.5,
  BLOATED: 11.5,
};

export function usePetBehavior({
  speciesId,
  overallState,
  placedItems,
  onAutonomousSpeech,
  onAutonomousItemInteract,
}: UsePetBehaviorOptions) {
  const [activity, setActivity] = useState<PetActivity>('IDLE_1');
  const [pos, setPos] = useState<RoomCoordinate>({ x: 50, y: 12 });
  const [facing, setFacing] = useState<'left' | 'right'>('right');
  const [walkFrame, setWalkFrame] = useState<0 | 1>(0);
  const [patCombo, setPatCombo] = useState(0);
  const [activeInteractInstanceId, setActiveInteractInstanceId] = useState<
    string | null
  >(null);

  const posRef = useRef<RoomCoordinate>(pos);
  const targetRef = useRef<RoomCoordinate | null>(null);
  const onArriveRef = useRef<(() => void) | null>(null);
  const activityRef = useRef<PetActivity>(activity);
  const stateRef = useRef<OverallPetState>(overallState);
  const speciesRef = useRef<PetSpeciesId>(speciesId);
  const placedRef = useRef<PlacedRoomItem[]>(placedItems);
  const lastPatAtRef = useRef<number>(0);
  const actionTimeoutRef = useRef<number | null>(null);

  posRef.current = pos;
  activityRef.current = activity;
  stateRef.current = overallState;
  speciesRef.current = speciesId;
  placedRef.current = placedItems;

  const isHealthy = overallState === 'RADIANT' || overallState === 'HEALTHY';
  const petMeta = PET_CATALOG[speciesId];

  // Preload all 17 sprites for active pet to guarantee flicker-free transitions
  useEffect(() => {
    const urls: string[] = [];
    if (petMeta.animations) {
      Object.values(petMeta.animations).forEach((s) => {
        urls.push(s.idle1, s.idle2, s.walk1, s.walk2);
      });
    } else {
      Object.values(petMeta.sprites).forEach((u) => urls.push(u));
    }
    if (petMeta.toyExcitedSprite) {
      urls.push(petMeta.toyExcitedSprite);
    }
    urls.forEach((src) => {
      if (typeof Image !== 'undefined') {
        const img = new Image();
        img.src = src;
      }
    });
  }, [petMeta]);

  const clearActionTimer = useCallback(() => {
    if (actionTimeoutRef.current !== null) {
      window.clearTimeout(actionTimeoutRef.current);
      actionTimeoutRef.current = null;
    }
  }, []);

  const walkTo = useCallback(
    (destX: number, destY: number, onArrive?: () => void) => {
      clearActionTimer();
      setActiveInteractInstanceId(null);
      const clamped = clampFloorCoord(destX, destY);
      const dx = clamped.x - posRef.current.x;
      if (Math.abs(dx) > 1.5) {
        setFacing(dx >= 0 ? 'right' : 'left');
      }
      targetRef.current = clamped;
      onArriveRef.current = onArrive ?? null;
      setActivity('WALKING');
    },
    [clearActionTimer]
  );

  // Smooth movement loop while WALKING
  useEffect(() => {
    if (activity !== 'WALKING') return;

    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      const target = targetRef.current;
      if (!target) {
        setActivity('IDLE_1');
        return;
      }

      const cur = posRef.current;
      const dx = target.x - cur.x;
      const dy = target.y - cur.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= 1.2) {
        posRef.current = target;
        setPos(target);
        targetRef.current = null;
        const arriveCb = onArriveRef.current;
        onArriveRef.current = null;
        if (arriveCb) {
          arriveCb();
        } else {
          setActivity('IDLE_1');
        }
        return;
      }

      const speed = WALK_SPEED_PCT_PER_SEC[stateRef.current];
      const move = Math.min(dist, speed * dt);
      const next: RoomCoordinate = {
        x: cur.x + (dx / dist) * move,
        y: cur.y + (dy / dist) * move,
      };
      if (Math.abs(dx) > 0.5) {
        setFacing(dx >= 0 ? 'right' : 'left');
      }
      posRef.current = next;
      setPos(next);
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [activity]);

  // 2-frame walk cadence
  useEffect(() => {
    if (activity !== 'WALKING') return;
    const ms = WALK_STEP_MS[overallState];
    const id = window.setInterval(() => {
      setWalkFrame((f) => (f === 0 ? 1 : 0));
    }, ms);
    return () => window.clearInterval(id);
  }, [activity, overallState]);

  /**
   * 依物件類型（TOY / FACILITY）與寵物健康狀態觸發對應互動
   */
  const executeItemInteraction = useCallback(
    (
      item: PlacedRoomItem,
      source: 'player' | 'auto' = 'player'
    ): 'excited' | 'gentle' | 'declined' => {
      clearActionTimer();
      const meta = DECO_CATALOG[item.itemId];
      const profile = meta?.interaction;
      const st = stateRef.current;
      const healthyNow = st === 'RADIANT' || st === 'HEALTHY';
      const pet = PET_CATALOG[speciesRef.current];

      if (!profile) {
        setActivity('IDLE_2');
        return 'gentle';
      }

      if (profile.kind === 'TOY') {
        if (healthyNow) {
          setActivity('TOY_EXCITED');
          setActiveInteractInstanceId(item.instanceId);
          if (source === 'auto') {
            onAutonomousItemInteract?.(item, true);
            onAutonomousSpeech?.(profile.actionText || pet.toyExcitedText);
          }
          actionTimeoutRef.current = window.setTimeout(() => {
            setActivity('IDLE_1');
            setActiveInteractInstanceId(null);
          }, 2900);
          return 'excited';
        } else {
          setActivity('TOY_DECLINE');
          setActiveInteractInstanceId(null);
          actionTimeoutRef.current = window.setTimeout(() => {
            setActivity('IDLE_2');
          }, 2200);
          return 'declined';
        }
      }

      // FACILITY interaction
      if (healthyNow || !profile.requiresHealthyForExcitement) {
        setActivity(healthyNow ? 'TOY_EXCITED' : 'FACILITY_USE');
        setActiveInteractInstanceId(item.instanceId);
        if (source === 'auto') {
          onAutonomousItemInteract?.(item, healthyNow);
          onAutonomousSpeech?.(
            healthyNow
              ? profile.actionText
              : profile.gentleUnhealthyText ?? profile.actionText
          );
        }
        actionTimeoutRef.current = window.setTimeout(() => {
          setActivity('IDLE_1');
          setActiveInteractInstanceId(null);
        }, 2800);
        return healthyNow ? 'excited' : 'gentle';
      } else {
        setActivity('TOY_DECLINE');
        setActiveInteractInstanceId(null);
        actionTimeoutRef.current = window.setTimeout(() => {
          setActivity('IDLE_2');
        }, 2200);
        return 'declined';
      }
    },
    [clearActionTimer, onAutonomousItemInteract, onAutonomousSpeech]
  );

  // Autonomous room life scheduler (actively seeks out TOYs when healthy!)
  useEffect(() => {
    const scheduleNext = () => {
      const delay =
        stateRef.current === 'RADIANT'
          ? 2400 + Math.random() * 1800
          : stateRef.current === 'HEALTHY'
          ? 3000 + Math.random() * 2300
          : 3800 + Math.random() * 2600;

      return window.setTimeout(() => {
        const curAct = activityRef.current;
        if (curAct === 'IDLE_1' || curAct === 'IDLE_2') {
          const r = Math.random();
          const healthyNow =
            stateRef.current === 'RADIANT' || stateRef.current === 'HEALTHY';

          const toys = placedRef.current.filter(
            (p) => DECO_CATALOG[p.itemId]?.interaction?.kind === 'TOY'
          );
          const facilities = placedRef.current.filter(
            (p) => DECO_CATALOG[p.itemId]?.interaction?.kind === 'FACILITY'
          );
          const gentleFacilities = facilities.filter(
            (p) =>
              DECO_CATALOG[p.itemId]?.interaction
                ?.requiresHealthyForExcitement === false
          );

          if (healthyNow && toys.length > 0 && r < 0.34) {
            // Actively seek out a real TOY and play excitedly!
            const chosen = toys[Math.floor(Math.random() * toys.length)];
            const standX =
              chosen.x > 50 ? chosen.x - 11 : chosen.x + 11;
            walkTo(standX, chosen.y, () => {
              setFacing(chosen.x >= standX ? 'right' : 'left');
              executeItemInteraction(chosen, 'auto');
            });
          } else if (healthyNow && facilities.length > 0 && r < 0.46) {
            const chosen =
              facilities[Math.floor(Math.random() * facilities.length)];
            const standX =
              chosen.x > 50 ? chosen.x - 12 : chosen.x + 12;
            walkTo(standX, chosen.y, () => {
              setFacing(chosen.x >= standX ? 'right' : 'left');
              executeItemInteraction(chosen, 'auto');
            });
          } else if (!healthyNow && gentleFacilities.length > 0 && r < 0.25) {
            // Even when tired/bloated, pet may gently visit water fountain or cozy mat
            const chosen =
              gentleFacilities[
                Math.floor(Math.random() * gentleFacilities.length)
              ];
            const standX =
              chosen.x > 50 ? chosen.x - 11 : chosen.x + 11;
            walkTo(standX, chosen.y, () => {
              setFacing(chosen.x >= standX ? 'right' : 'left');
              executeItemInteraction(chosen, 'auto');
            });
          } else if (r < (healthyNow ? 0.74 : 0.46)) {
            const nextX = 20 + Math.random() * 60;
            const nextY = 7 + Math.random() * 16;
            walkTo(nextX, nextY);
          } else {
            setActivity(curAct === 'IDLE_1' ? 'IDLE_2' : 'IDLE_1');
          }
        }
        timerId = scheduleNext();
      }, delay);
    };

    let timerId = scheduleNext();
    return () => window.clearTimeout(timerId);
  }, [executeItemInteraction, walkTo]);

  // Public interactive commands
  const callPetTo = useCallback(
    (x: number, y: number) => {
      walkTo(x, y);
    },
    [walkTo]
  );

  const interactWithItem = useCallback(
    (item: PlacedRoomItem): 'excited' | 'gentle' | 'declined' => {
      const meta = DECO_CATALOG[item.itemId];
      const profile = meta?.interaction;
      const cur = posRef.current;
      const dist = Math.hypot(item.x - cur.x, item.y - cur.y);
      const standX = item.x > cur.x ? item.x - 11 : item.x + 11;

      const willEngage =
        isHealthy || profile?.requiresHealthyForExcitement === false;

      if (willEngage) {
        if (dist > 15) {
          walkTo(standX, item.y, () => {
            setFacing(item.x >= standX ? 'right' : 'left');
            executeItemInteraction(item, 'player');
          });
        } else {
          setFacing(item.x >= cur.x ? 'right' : 'left');
          executeItemInteraction(item, 'player');
        }
        return isHealthy ? 'excited' : 'gentle';
      } else {
        setFacing(item.x >= cur.x ? 'right' : 'left');
        executeItemInteraction(item, 'player');
        return 'declined';
      }
    },
    [executeItemInteraction, isHealthy, walkTo]
  );

  const onItemDragTease = useCallback(
    (
      item: PlacedRoomItem,
      dragX: number,
      dragY: number
    ): 'excited' | 'chasing' | 'declined' | 'none' => {
      const meta = DECO_CATALOG[item.itemId];
      if (meta?.interaction?.kind !== 'TOY') return 'none';

      const cur = posRef.current;
      const dist = Math.hypot(dragX - cur.x, dragY - cur.y);
      setFacing(dragX >= cur.x ? 'right' : 'left');

      if (!isHealthy) {
        if (activityRef.current !== 'TOY_DECLINE') {
          executeItemInteraction(item, 'player');
        }
        return 'declined';
      }

      if (dist <= 22) {
        targetRef.current = null;
        setActiveInteractInstanceId(item.instanceId);
        if (activityRef.current !== 'TOY_EXCITED') {
          clearActionTimer();
          setActivity('TOY_EXCITED');
        }
        return 'excited';
      } else {
        const chaseX = dragX > cur.x ? dragX - 10 : dragX + 10;
        walkTo(chaseX, dragY, () => {
          setFacing(dragX >= chaseX ? 'right' : 'left');
          executeItemInteraction(item, 'player');
        });
        return 'chasing';
      }
    },
    [clearActionTimer, executeItemInteraction, isHealthy, walkTo]
  );

  const finishItemDragTease = useCallback(() => {
    if (activityRef.current === 'TOY_EXCITED') {
      clearActionTimer();
      actionTimeoutRef.current = window.setTimeout(() => {
        setActivity('IDLE_1');
        setActiveInteractInstanceId(null);
      }, 1500);
    }
  }, [clearActionTimer]);

  const patPet = useCallback(() => {
    clearActionTimer();
    setActiveInteractInstanceId(null);
    targetRef.current = null;
    const now = Date.now();
    const nextCombo = now - lastPatAtRef.current < 3000 ? patCombo + 1 : 1;
    lastPatAtRef.current = now;
    setPatCombo(nextCombo);
    setActivity('IDLE_2');
    actionTimeoutRef.current = window.setTimeout(() => {
      setActivity('IDLE_1');
    }, 2200);
    return nextCombo;
  }, [clearActionTimer, patCombo]);

  const startRubbing = useCallback(() => {
    clearActionTimer();
    setActiveInteractInstanceId(null);
    targetRef.current = null;
    setActivity('RUBBING');
  }, [clearActionTimer]);

  const stopRubbing = useCallback(() => {
    if (activityRef.current === 'RUBBING') {
      setActivity('IDLE_2');
      clearActionTimer();
      actionTimeoutRef.current = window.setTimeout(() => {
        setActivity('IDLE_1');
      }, 1500);
    }
  }, [clearActionTimer]);

  const pickUpPet = useCallback(() => {
    clearActionTimer();
    setActiveInteractInstanceId(null);
    targetRef.current = null;
    setActivity('PICKED_UP');
  }, [clearActionTimer]);

  const movePickedPet = useCallback((x: number, y: number) => {
    const clamped = {
      x: Math.max(14, Math.min(86, x)),
      y: Math.max(6, Math.min(46, y)),
    };
    posRef.current = clamped;
    setPos(clamped);
  }, []);

  const dropPetAt = useCallback(
    (x: number, y: number) => {
      const landed = clampFloorCoord(x, y);
      posRef.current = landed;
      setPos(landed);
      setActivity('IDLE_2');
      clearActionTimer();
      actionTimeoutRef.current = window.setTimeout(() => {
        setActivity('IDLE_1');
      }, 1400);
    },
    [clearActionTimer]
  );

  const triggerCelebrate = useCallback(() => {
    clearActionTimer();
    setActiveInteractInstanceId(null);
    targetRef.current = null;
    setActivity('CELEBRATING');
    actionTimeoutRef.current = window.setTimeout(() => {
      setActivity('IDLE_1');
    }, 2000);
  }, [clearActionTimer]);

  const triggerWalkNow = useCallback(() => {
    const destX = posRef.current.x > 50 ? 24 : 76;
    const destY = 9 + Math.random() * 12;
    walkTo(destX, destY);
  }, [walkTo]);

  // Resolve current sprite image URL + consistent visual body scale compensation
  const { currentSpriteUrl, poseScaleFix } = useMemo(() => {
    const anims = petMeta.animations?.[overallState];
    if (!anims) {
      return { currentSpriteUrl: petMeta.sprites[overallState], poseScaleFix: 1 };
    }

    if (activity === 'TOY_EXCITED' && isHealthy && petMeta.toyExcitedSprite) {
      return { currentSpriteUrl: petMeta.toyExcitedSprite, poseScaleFix: 1.04 };
    }
    if (activity === 'WALKING') {
      // Side-profile sprites are wider horizontally; +12% compensation keeps head/body height visually identical!
      return {
        currentSpriteUrl: walkFrame === 0 ? anims.walk1 : anims.walk2,
        poseScaleFix: 1.12,
      };
    }
    if (
      activity === 'IDLE_2' ||
      activity === 'RUBBING' ||
      activity === 'TOY_DECLINE' ||
      activity === 'FACILITY_USE'
    ) {
      const lyingWide =
        overallState === 'BLOATED' && speciesId === 'fitness_dog';
      return {
        currentSpriteUrl: anims.idle2,
        poseScaleFix: lyingWide ? 1.08 : 1.0,
      };
    }
    if (activity === 'CELEBRATING') {
      return {
        currentSpriteUrl: petMeta.animations?.RADIANT.idle1 ?? anims.idle1,
        poseScaleFix: 1.04,
      };
    }
    // Primary idle1: lying fatigued poses are wider horizontally -> +10% keeps head size uniform
    const isLyingIdle1 = overallState === 'FATIGUED';
    return {
      currentSpriteUrl: anims.idle1,
      poseScaleFix: isLyingIdle1 ? 1.1 : 1.0,
    };
  }, [activity, isHealthy, overallState, petMeta, speciesId, walkFrame]);

  return {
    activity,
    pos,
    facing,
    walkFrame,
    patCombo,
    activeInteractInstanceId,
    currentSpriteUrl,
    poseScaleFix,
    callPetTo,
    interactWithItem,
    onItemDragTease,
    finishItemDragTease,
    patPet,
    startRubbing,
    stopRubbing,
    pickUpPet,
    movePickedPet,
    dropPetAt,
    triggerCelebrate,
    triggerWalkNow,
  };
}
