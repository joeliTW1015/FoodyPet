import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PET_CATALOG } from '../data/catalog';
import type {
  OverallPetState,
  PetSpeciesId,
  RoomCoordinate,
} from '../types/models';

export type PetActivity =
  | 'IDLE_1'
  | 'IDLE_2'
  | 'WALKING'
  | 'TOY_EXCITED'
  | 'TOY_DECLINE'
  | 'RUBBING'
  | 'PICKED_UP'
  | 'CELEBRATING';

interface UsePetBehaviorOptions {
  speciesId: PetSpeciesId;
  overallState: OverallPetState;
  hasToy: boolean;
  toyPosition: RoomCoordinate;
  onAutonomousSpeech?: (text: string) => void;
  onAutonomousToyPlay?: () => void;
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

function clampFloorPos(x: number, y: number): RoomCoordinate {
  return {
    x: Math.max(18, Math.min(82, x)),
    y: Math.max(7, Math.min(23, y)),
  };
}

export function usePetBehavior({
  speciesId,
  overallState,
  hasToy,
  toyPosition,
  onAutonomousSpeech,
  onAutonomousToyPlay,
}: UsePetBehaviorOptions) {
  const [activity, setActivity] = useState<PetActivity>('IDLE_1');
  const [pos, setPos] = useState<RoomCoordinate>({ x: 50, y: 11 });
  const [facing, setFacing] = useState<'left' | 'right'>('right');
  const [walkFrame, setWalkFrame] = useState<0 | 1>(0);
  const [patCombo, setPatCombo] = useState(0);

  const posRef = useRef<RoomCoordinate>(pos);
  const targetRef = useRef<RoomCoordinate | null>(null);
  const onArriveRef = useRef<(() => void) | null>(null);
  const activityRef = useRef<PetActivity>(activity);
  const stateRef = useRef<OverallPetState>(overallState);
  const speciesRef = useRef<PetSpeciesId>(speciesId);
  const lastPatAtRef = useRef<number>(0);
  const actionTimeoutRef = useRef<number | null>(null);

  posRef.current = pos;
  activityRef.current = activity;
  stateRef.current = overallState;
  speciesRef.current = speciesId;

  const isHealthy = overallState === 'RADIANT' || overallState === 'HEALTHY';
  const petMeta = PET_CATALOG[speciesId];

  // Preload all 17 sprites for active pet to guarantee flicker-free frame swaps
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
      const clamped = clampFloorPos(destX, destY);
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

  // 2-frame walk sprite cadence
  useEffect(() => {
    if (activity !== 'WALKING') return;
    const ms = WALK_STEP_MS[overallState];
    const id = window.setInterval(() => {
      setWalkFrame((f) => (f === 0 ? 1 : 0));
    }, ms);
    return () => window.clearInterval(id);
  }, [activity, overallState]);

  // Trigger toy interaction (state-gated: excited ONLY when RADIANT / HEALTHY)
  const reactToToy = useCallback(
    (source: 'player' | 'auto' = 'player') => {
      clearActionTimer();
      const st = stateRef.current;
      const pet = PET_CATALOG[speciesRef.current];
      if (st === 'RADIANT' || st === 'HEALTHY') {
        setActivity('TOY_EXCITED');
        if (source === 'auto') {
          onAutonomousToyPlay?.();
          onAutonomousSpeech?.(pet.toyExcitedText);
        }
        actionTimeoutRef.current = window.setTimeout(() => {
          setActivity('IDLE_1');
        }, 2800);
        return 'excited' as const;
      } else {
        setActivity('TOY_DECLINE');
        actionTimeoutRef.current = window.setTimeout(() => {
          setActivity('IDLE_2');
        }, 2200);
        return 'declined' as const;
      }
    },
    [clearActionTimer, onAutonomousSpeech, onAutonomousToyPlay]
  );

  // Autonomous room life scheduler
  useEffect(() => {
    const scheduleNext = () => {
      const delay =
        stateRef.current === 'RADIANT'
          ? 2400 + Math.random() * 1800
          : stateRef.current === 'HEALTHY'
          ? 3000 + Math.random() * 2400
          : 3800 + Math.random() * 2800;

      return window.setTimeout(() => {
        const curAct = activityRef.current;
        if (curAct === 'IDLE_1' || curAct === 'IDLE_2') {
          const r = Math.random();
          const healthyNow =
            stateRef.current === 'RADIANT' || stateRef.current === 'HEALTHY';

          if (healthyNow && hasToy && r < 0.24) {
            // Autonomously walk over to equipped toy and play excitedly!
            const targetX =
              toyPosition.x > 50 ? toyPosition.x - 14 : toyPosition.x + 14;
            walkTo(targetX, Math.min(20, Math.max(8, toyPosition.y)), () => {
              setFacing(toyPosition.x >= targetX ? 'right' : 'left');
              reactToToy('auto');
            });
          } else if (r < (healthyNow ? 0.68 : 0.44)) {
            // Pick a gentle walkable destination on wooden floor
            const nextX = 20 + Math.random() * 60;
            const nextY = 8 + Math.random() * 13;
            walkTo(nextX, nextY);
          } else {
            // Switch between the two idle poses (idle1 <-> idle2)
            setActivity(curAct === 'IDLE_1' ? 'IDLE_2' : 'IDLE_1');
          }
        }
        timerId = scheduleNext();
      }, delay);
    };

    let timerId = scheduleNext();
    return () => window.clearTimeout(timerId);
  }, [hasToy, reactToToy, toyPosition.x, toyPosition.y, walkTo]);

  // Public interactive commands
  const callPetTo = useCallback(
    (x: number, y: number) => {
      walkTo(x, y);
    },
    [walkTo]
  );

  const teaseWithToy = useCallback(
    (dest: RoomCoordinate): 'excited' | 'declined' => {
      const cur = posRef.current;
      const dist = Math.hypot(dest.x - cur.x, dest.y - cur.y);
      const standX = dest.x > cur.x ? dest.x - 12 : dest.x + 12;

      if (isHealthy) {
        if (dist > 16) {
          walkTo(standX, dest.y, () => {
            setFacing(dest.x >= standX ? 'right' : 'left');
            reactToToy('player');
          });
        } else {
          setFacing(dest.x >= cur.x ? 'right' : 'left');
          reactToToy('player');
        }
        return 'excited';
      } else {
        setFacing(dest.x >= cur.x ? 'right' : 'left');
        reactToToy('player');
        return 'declined';
      }
    },
    [isHealthy, reactToToy, walkTo]
  );

  const onToyDragMove = useCallback(
    (toyX: number, toyY: number): 'excited' | 'chasing' | 'declined' => {
      const cur = posRef.current;
      const dist = Math.hypot(toyX - cur.x, toyY - cur.y);
      setFacing(toyX >= cur.x ? 'right' : 'left');

      if (!isHealthy) {
        if (activityRef.current !== 'TOY_DECLINE') {
          reactToToy('player');
        }
        return 'declined';
      }

      if (dist <= 22) {
        targetRef.current = null;
        if (activityRef.current !== 'TOY_EXCITED') {
          clearActionTimer();
          setActivity('TOY_EXCITED');
        }
        return 'excited';
      } else {
        const chaseX = toyX > cur.x ? toyX - 10 : toyX + 10;
        walkTo(chaseX, toyY, () => {
          setFacing(toyX >= chaseX ? 'right' : 'left');
          reactToToy('player');
        });
        return 'chasing';
      }
    },
    [clearActionTimer, isHealthy, reactToToy, walkTo]
  );

  const finishToyDrag = useCallback(() => {
    if (activityRef.current === 'TOY_EXCITED') {
      clearActionTimer();
      actionTimeoutRef.current = window.setTimeout(() => {
        setActivity('IDLE_1');
      }, 1500);
    }
  }, [clearActionTimer]);

  const patPet = useCallback(() => {
    clearActionTimer();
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
    targetRef.current = null;
    setActivity('PICKED_UP');
  }, [clearActionTimer]);

  const movePickedPet = useCallback((x: number, y: number) => {
    const clamped = {
      x: Math.max(14, Math.min(86, x)),
      y: Math.max(8, Math.min(48, y)),
    };
    posRef.current = clamped;
    setPos(clamped);
  }, []);

  const dropPetAt = useCallback(
    (x: number, y: number) => {
      const landed = clampFloorPos(x, y);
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
    targetRef.current = null;
    setActivity('CELEBRATING');
    actionTimeoutRef.current = window.setTimeout(() => {
      setActivity('IDLE_1');
    }, 2000);
  }, [clearActionTimer]);

  const triggerWalkNow = useCallback(() => {
    const destX = posRef.current.x > 50 ? 24 : 76;
    const destY = 10 + Math.random() * 8;
    walkTo(destX, destY);
  }, [walkTo]);

  // Resolve current sprite image URL based on state + activity + walkFrame
  const currentSpriteUrl = useMemo(() => {
    const anims = petMeta.animations?.[overallState];
    if (!anims) {
      return petMeta.sprites[overallState];
    }

    if (activity === 'TOY_EXCITED' && isHealthy && petMeta.toyExcitedSprite) {
      return petMeta.toyExcitedSprite;
    }
    if (activity === 'WALKING') {
      return walkFrame === 0 ? anims.walk1 : anims.walk2;
    }
    if (
      activity === 'IDLE_2' ||
      activity === 'RUBBING' ||
      activity === 'TOY_DECLINE'
    ) {
      return anims.idle2;
    }
    if (activity === 'CELEBRATING') {
      return petMeta.animations?.RADIANT.idle1 ?? anims.idle1;
    }
    return anims.idle1;
  }, [activity, isHealthy, overallState, petMeta, walkFrame]);

  return {
    activity,
    pos,
    facing,
    walkFrame,
    patCombo,
    currentSpriteUrl,
    callPetTo,
    teaseWithToy,
    onToyDragMove,
    finishToyDrag,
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
