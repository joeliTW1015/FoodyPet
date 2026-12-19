import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';
import { DEMO_MEAL_PRESETS } from './services/geminiService';
import {
  findNonOverlappingSpot,
  getFloorDepthScale,
  getFloorDepthZIndex,
  isOverlappingItems,
} from './lib/roomLayout';
import { useFoodyPetStore } from './store/useFoodyPetStore';

beforeEach(() => {
  localStorage.clear();
  useFoodyPetStore.getState().resetAllData();
  vi.restoreAllMocks();
});

async function finishOnboarding() {
  fireEvent.click(screen.getByText('下一步：設定打卡步調'));
  fireEvent.click(screen.getByText('認識你的初始萌寵'));
  fireEvent.click(screen.getByText('先逛逛寵物小屋'));
}

describe('RoomLayout 2.5D depth & anti-overlap engine', () => {
  it('computes accurate linear floor depth scale and dynamic z-index layering', () => {
    // Foreground (y=4) is larger and in front of background (y=26)
    expect(getFloorDepthScale(4)).toBeGreaterThan(getFloorDepthScale(26));
    // Lifting pet above floor (y=42) clamps to floor plane -> never weirdly shrinks beyond max floor depth
    expect(getFloorDepthScale(42)).toBe(getFloorDepthScale(26));

    // Rugs always stay below standing objects; closer standing objects sit in front
    expect(getFloorDepthZIndex(8, 'RUG')).toBeLessThan(
      getFloorDepthZIndex(24, 'STANDING')
    );
    expect(getFloorDepthZIndex(10, 'STANDING')).toBeGreaterThan(
      getFloorDepthZIndex(22, 'STANDING')
    );
  });

  it('prevents standing items from overlapping each other while allowing placement on rugs', () => {
    const placed = [
      { instanceId: 'i1', itemId: 'floor_woven_rug', x: 50, y: 8 },
      { instanceId: 'i2', itemId: 'toy_yarn_ball', x: 50, y: 10 },
    ];
    // Standing toy CAN be placed on top of a rug at (50, 8), but NOT directly on top of another standing toy at (50, 10)
    expect(isOverlappingItems('toy_bouncy_ball', 50, 10, placed)).toBe(true);
    const safeSpot = findNonOverlappingSpot('toy_bouncy_ball', placed, {
      x: 50,
      y: 10,
    });
    expect(
      isOverlappingItems('toy_bouncy_ball', safeSpot.x, safeSpot.y, placed)
    ).toBe(false);
  });
});

describe('FoodyPet v3 End-to-End Acceptance Criteria', () => {
  it('supports independent BGM and SFX mute toggles in top-right HUD', async () => {
    render(<App />);
    await finishOnboarding();

    const bgmBtn = screen.getByTestId('toggle-bgm-btn');
    const sfxBtn = screen.getByTestId('toggle-sfx-btn');

    expect(useFoodyPetStore.getState().audioSettings.bgmEnabled).toBe(true);
    expect(useFoodyPetStore.getState().audioSettings.sfxEnabled).toBe(true);

    // Turning off BGM leaves SFX enabled
    fireEvent.click(bgmBtn);
    expect(useFoodyPetStore.getState().audioSettings.bgmEnabled).toBe(false);
    expect(useFoodyPetStore.getState().audioSettings.sfxEnabled).toBe(true);

    // Turning off SFX leaves BGM state unchanged
    fireEvent.click(sfxBtn);
    expect(useFoodyPetStore.getState().audioSettings.bgmEnabled).toBe(false);
    expect(useFoodyPetStore.getState().audioSettings.sfxEnabled).toBe(false);
  });

  it('supports multi-item placement (toys + facilities + decor) without overlap and health-gated toy play', async () => {
    render(<App />);
    await finishOnboarding();

    // Add +1000 coins via Quick Debug drawer
    fireEvent.click(screen.getByTestId('toggle-quick-debug'));
    fireEvent.click(screen.getByTestId('quick-debug-coins-1000'));
    fireEvent.click(screen.getByTestId('toggle-quick-debug'));

    // Buy 2 real toys (yarn ball + bouncy ball) AND 1 facility (cat tree) -> all coexist in room!
    fireEvent.click(screen.getByText('商店'));
    fireEvent.click(screen.getByTestId('buy-toy_yarn_ball'));
    fireEvent.click(screen.getByTestId('buy-toy_bouncy_ball'));
    fireEvent.click(screen.getByText('設施'));
    fireEvent.click(screen.getByTestId('buy-fac_cat_tree'));

    fireEvent.click(screen.getByText('小屋'));

    expect(screen.getByTestId('placed-item-toy_yarn_ball')).toBeTruthy();
    expect(screen.getByTestId('placed-item-toy_bouncy_ball')).toBeTruthy();
    expect(screen.getByTestId('placed-item-fac_cat_tree')).toBeTruthy();
    expect(screen.getByTestId('placed-item-floor_woven_rug')).toBeTruthy();

    // Healthy state: tapping yarn ball triggers excited or walking-to-play
    const yarnEl = screen.getByTestId('placed-item-toy_yarn_ball');
    fireEvent.pointerDown(yarnEl, { clientX: 250, clientY: 500, pointerId: 1 });
    fireEvent.pointerUp(yarnEl, { clientX: 250, clientY: 500, pointerId: 1 });
    const srcHealthy =
      (screen.getByTestId('active-pet-sprite') as HTMLImageElement).getAttribute(
        'src'
      ) ?? '';
    expect(
      srcHealthy.includes('_toy_play.webp') || srcHealthy.includes('_walk')
    ).toBe(true);

    // Fatigued state: tapping toy MUST NOT trigger excited toy_play
    fireEvent.click(screen.getByTestId('toggle-quick-debug'));
    fireEvent.click(screen.getByTestId('quick-state-fatigued'));
    fireEvent.click(screen.getByTestId('toggle-quick-debug'));

    fireEvent.pointerDown(yarnEl, { clientX: 250, clientY: 500, pointerId: 2 });
    fireEvent.pointerUp(yarnEl, { clientX: 250, clientY: 500, pointerId: 2 });
    const srcFatigued =
      (screen.getByTestId('active-pet-sprite') as HTMLImageElement).getAttribute(
        'src'
      ) ?? '';
    expect(srcFatigued).not.toContain('_toy_play.webp');
  });

  it('verifies nutrition override lock, playable pets, long-press FAB water, and Co-op floor 25', async () => {
    render(<App />);
    await finishOnboarding();

    // 1. Nutrition override lock
    fireEvent.click(screen.getByTestId('fab-camera-feed'));
    fireEvent.click(screen.getByTestId('toggle-override-btn'));
    fireEvent.change(screen.getByTestId('ov-protein'), { target: { value: '35' } });
    fireEvent.change(screen.getByTestId('ov-sugar'), { target: { value: '0' } });
    fireEvent.change(screen.getByTestId('ov-calories'), { target: { value: '280' } });
    fireEvent.click(screen.getByTestId('demo-preset-fried_chicken'));
    await waitFor(() =>
      expect(screen.getByTestId('override-locked-badge')).toBeTruthy()
    );
    fireEvent.click(screen.getByTestId('confirm-feed-btn'));
    await waitFor(() => {
      const log = useFoodyPetStore.getState().mealLogs[0];
      expect(log.analysis.nutrition.proteinGrams).toBe(35);
      expect(log.analysis.nutrition.isOverrideApplied).toBe(true);
    });

    // 2. Long-press FAB quick water + stat tooltip
    vi.useFakeTimers();
    const purityBar = screen.getByTestId('stat-bar-purity');
    fireEvent.pointerDown(purityBar);
    act(() => vi.advanceTimersByTime(400));
    expect(screen.getByTestId('stat-tooltip').textContent).toContain('清爽值');
    fireEvent.pointerUp(purityBar);

    const fab = screen.getByTestId('fab-camera-feed');
    fireEvent.pointerDown(fab);
    act(() => vi.advanceTimersByTime(500));
    fireEvent.pointerUp(fab);
    vi.useRealTimers();
    expect(screen.getByTestId('fab-quick-menu')).toBeTruthy();
    const purityBefore = useFoodyPetStore.getState().room.aggregatedStats.purity;
    fireEvent.click(screen.getByTestId('quick-water-btn'));
    expect(useFoodyPetStore.getState().room.aggregatedStats.purity).toBeGreaterThan(
      purityBefore
    );

    // 3. Wardrobe: all 4 pets are playable and capybara / panda can be unlocked
    fireEvent.click(screen.getByText('圖鑑'));
    expect(screen.getByTestId('unlock-pet-hydration_capybara')).toBeTruthy();
    expect(screen.getByTestId('unlock-pet-balance_panda')).toBeTruthy();
    expect(screen.queryByTestId('coming-soon-badge-hydration_capybara')).toBeNull();

    // 4. Co-op 48h decay floor 25
    fireEvent.click(screen.getByText('共養/設定'));
    fireEvent.click(screen.getByTestId('add-teammate-btn'));
    fireEvent.click(screen.getByTestId('add-teammate-btn'));
    fireEvent.click(screen.getByTestId('settings-debug-toggle'));
    fireEvent.click(screen.getByTestId('time-skip-48h'));
    fireEvent.click(screen.getByTestId('time-skip-48h'));
    for (const m of Object.values(useFoodyPetStore.getState().room.members)) {
      expect(m.vitality).toBeGreaterThanOrEqual(25);
      expect(m.muscle).toBeGreaterThanOrEqual(25);
      expect(m.purity).toBeGreaterThanOrEqual(25);
    }
  });

  it('unlocks and switches to capybara, renames the pet, and deletes a diary entry with confirmation', async () => {
    render(<App />);
    await finishOnboarding();

    // Grant coins, unlock capybara in the wardrobe and switch to it
    fireEvent.click(screen.getByTestId('toggle-quick-debug'));
    fireEvent.click(screen.getByTestId('quick-debug-coins-1000'));
    fireEvent.click(screen.getByTestId('toggle-quick-debug'));
    fireEvent.click(screen.getByText('圖鑑'));
    fireEvent.click(screen.getByTestId('unlock-pet-hydration_capybara'));
    expect(useFoodyPetStore.getState().room.activePetSpecies).toBe(
      'hydration_capybara'
    );

    // Rename the pet in settings
    fireEvent.click(screen.getByText('共養/設定'));
    fireEvent.change(screen.getByTestId('pet-name-input'), {
      target: { value: '橘子' },
    });
    fireEvent.click(screen.getByTestId('pet-name-save-btn'));
    expect(useFoodyPetStore.getState().room.petName).toBe('橘子');

    // Feed a meal, open diary and delete it with two-tap confirmation
    act(() => {
      useFoodyPetStore.getState().feedMeal({
        analysis: DEMO_MEAL_PRESETS[0].result,
        portionMultiplier: 1,
        isDemoMode: true,
      });
    });
    const entryId = useFoodyPetStore.getState().mealLogs[0].id;
    fireEvent.click(screen.getByText('小屋'));
    fireEvent.click(screen.getByTestId('open-diary-btn'));
    expect(screen.getByTestId(`meal-log-${entryId}`)).toBeTruthy();
    fireEvent.click(screen.getByTestId(`delete-meal-${entryId}`));
    expect(screen.getByTestId(`meal-log-${entryId}`)).toBeTruthy();
    fireEvent.click(screen.getByTestId(`delete-meal-${entryId}`));
    expect(screen.queryByTestId(`meal-log-${entryId}`)).toBeNull();
    expect(useFoodyPetStore.getState().mealLogs).toHaveLength(0);
  });
});
