import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';
import { useFoodyPetStore } from './store/useFoodyPetStore';

beforeEach(() => {
  localStorage.clear();
  useFoodyPetStore.getState().resetAllData();
  vi.restoreAllMocks();
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() =>
    Promise.resolve()
  );
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});

async function finishOnboarding() {
  fireEvent.click(screen.getByText('下一步：設定打卡步調'));
  fireEvent.click(screen.getByText('認識你的初始萌寵'));
  fireEvent.click(screen.getByText(/先逛逛寵物小屋/));
}

describe('FoodyPet v2 MVP End-to-End Acceptance Criteria', () => {
  it('Criterion 1 & 2: 3-step onboarding, <=3 clicks feed flow, and 100% locked nutrition override', async () => {
    render(<App />);
    await finishOnboarding();

    expect(screen.getByTestId('active-pet-sprite')).toBeTruthy();
    const fab = screen.getByTestId('fab-camera-feed');

    fireEvent.click(fab);
    fireEvent.click(screen.getByTestId('toggle-override-btn'));
    fireEvent.change(screen.getByTestId('ov-protein'), { target: { value: '35' } });
    fireEvent.change(screen.getByTestId('ov-sugar'), { target: { value: '0' } });
    fireEvent.change(screen.getByTestId('ov-calories'), { target: { value: '280' } });

    fireEvent.click(screen.getByTestId('demo-preset-fried_chicken'));

    await waitFor(() => {
      expect(screen.getByTestId('override-locked-badge')).toBeTruthy();
    });

    fireEvent.click(screen.getByTestId('confirm-feed-btn'));

    await waitFor(() => {
      const logs = useFoodyPetStore.getState().mealLogs;
      expect(logs.length).toBe(1);
      expect(logs[0].analysis.nutrition.proteinGrams).toBe(35);
      expect(logs[0].analysis.nutrition.sugarGrams).toBe(0);
      expect(logs[0].analysis.nutrition.caloriesKcal).toBe(280);
      expect(logs[0].analysis.nutrition.isOverrideApplied).toBe(true);
    });
  });

  it('Criterion 3: clearly distinguishes FATIGUED vs BLOATED (清爽值) and Coming Soon pets', async () => {
    render(<App />);
    await finishOnboarding();

    // Open Quick Debug drawer directly on Home screen
    fireEvent.click(screen.getByTestId('toggle-quick-debug'));
    fireEvent.click(screen.getByTestId('quick-state-fatigued'));

    expect(screen.getByTestId('pet-state-badge').textContent).toContain('疲倦缺營養');
    expect(
      (screen.getByTestId('active-pet-sprite') as HTMLImageElement).getAttribute('src')
    ).toContain('_fatigued');

    fireEvent.click(screen.getByTestId('quick-state-bloated'));
    expect(screen.getByTestId('pet-state-badge').textContent).toContain('腸胃油膩需清爽');
    expect(
      (screen.getByTestId('active-pet-sprite') as HTMLImageElement).getAttribute('src')
    ).toContain('_bloated');

    // Coming Soon check in Wardrobe
    fireEvent.click(screen.getByText('圖鑑'));
    expect(screen.getByTestId('coming-soon-badge-hydration_capybara')).toBeTruthy();
    expect(screen.getByTestId('coming-soon-badge-balance_panda')).toBeTruthy();
    expect(
      (screen.getByTestId('coming-soon-btn-hydration_capybara') as HTMLButtonElement)
        .disabled
    ).toBe(true);
    expect(useFoodyPetStore.getState().unlockPet('hydration_capybara')).toBe(false);
  });

  it('Criterion 4 & v2 Toy Interaction: quick debug coins, buy toy, excited ONLY when healthy, walk on floor tap', async () => {
    render(<App />);
    await finishOnboarding();

    // Use quick Debug drawer to add +500 FoodyCoins
    fireEvent.click(screen.getByTestId('toggle-quick-debug'));
    const coinsBefore = useFoodyPetStore.getState().userProfile.coins;
    fireEvent.click(screen.getByTestId('quick-debug-coins-500'));
    expect(useFoodyPetStore.getState().userProfile.coins).toBe(coinsBefore + 500);

    // Buy interactive toy from Shop (auto-equips)
    fireEvent.click(screen.getByText('商店'));
    fireEvent.click(screen.getByText('互動玩具'));
    fireEvent.click(screen.getByTestId('buy-toy_cat_tree'));
    fireEvent.click(screen.getByText('小屋'));

    // Place pet near toy by triggering healthy state & tapping toy
    fireEvent.click(screen.getByTestId('toggle-quick-debug'));
    fireEvent.click(screen.getByTestId('quick-state-radiant'));
    fireEvent.click(screen.getByTestId('toggle-quick-debug')); // close drawer

    const toyBtn = screen.getByTestId('room-toy-btn');
    // Drag toy right next to pet (50, 11) to trigger immediate TOY_EXCITED
    fireEvent.pointerDown(toyBtn, { clientX: 200, clientY: 500, pointerId: 1 });
    fireEvent.pointerMove(toyBtn, { clientX: 215, clientY: 500, pointerId: 1 });
    fireEvent.pointerUp(toyBtn, { clientX: 215, clientY: 500, pointerId: 1 });

    // In healthy/radiant state, teasing toy shows excited pose (or walks toward it)
    const spriteSrcHealthy =
      (screen.getByTestId('active-pet-sprite') as HTMLImageElement).getAttribute('src') ?? '';
    expect(
      spriteSrcHealthy.includes('_toy_play.webp') || spriteSrcHealthy.includes('_walk')
    ).toBe(true);

    // Switch to FATIGUED -> teasing toy MUST NOT trigger toy_play excited sprite
    fireEvent.click(screen.getByTestId('toggle-quick-debug'));
    fireEvent.click(screen.getByTestId('quick-state-fatigued'));
    fireEvent.click(screen.getByTestId('toggle-quick-debug'));

    fireEvent.pointerDown(toyBtn, { clientX: 200, clientY: 500, pointerId: 2 });
    fireEvent.pointerUp(toyBtn, { clientX: 200, clientY: 500, pointerId: 2 });
    const spriteSrcFatigued =
      (screen.getByTestId('active-pet-sprite') as HTMLImageElement).getAttribute('src') ?? '';
    expect(spriteSrcFatigued).not.toContain('_toy_play.webp');

    // Trigger walk animation via floor tap -> switches to walk sprite
    const floorZone = screen.getByTestId('room-floor-zone');
    fireEvent.pointerDown(floorZone, { clientX: 60, clientY: 600, pointerId: 3 });
    fireEvent.pointerUp(floorZone, { clientX: 60, clientY: 600, pointerId: 3 });
    expect(
      (screen.getByTestId('active-pet-sprite') as HTMLImageElement).getAttribute('src')
    ).toContain('_walk');
  });

  it('Criterion 5 & Long-press gestures: lossless switch, long-press FAB quick water, long-press stat tooltip', async () => {
    render(<App />);
    await finishOnboarding();

    // Long-press purity (清爽) stat bar -> tooltip opens
    vi.useFakeTimers();
    const purityBar = screen.getByTestId('stat-bar-purity');
    fireEvent.pointerDown(purityBar);
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.getByTestId('stat-tooltip').textContent).toContain('清爽值');
    fireEvent.pointerUp(purityBar);
    expect(screen.queryByTestId('stat-tooltip')).toBeNull();

    // Long-press camera FAB -> opens quick menu -> tap one-click water
    const fab = screen.getByTestId('fab-camera-feed');
    fireEvent.pointerDown(fab);
    act(() => {
      vi.advanceTimersByTime(500);
    });
    fireEvent.pointerUp(fab);
    expect(screen.getByTestId('fab-quick-menu')).toBeTruthy();

    vi.useRealTimers();
    const purityBefore = useFoodyPetStore.getState().room.aggregatedStats.purity;
    fireEvent.click(screen.getByTestId('quick-water-btn'));
    expect(useFoodyPetStore.getState().room.aggregatedStats.purity).toBeGreaterThan(
      purityBefore
    );

    // Lossless pet switch from veggie_cat to fitness_dog
    const before = useFoodyPetStore.getState();
    fireEvent.click(screen.getByText('圖鑑'));
    fireEvent.click(screen.getByTestId('switch-pet-fitness_dog'));
    const afterSwitch = useFoodyPetStore.getState();
    expect(afterSwitch.room.activePetSpecies).toBe('fitness_dog');
    expect(afterSwitch.userProfile.coins).toBe(before.userProfile.coins);
    expect(afterSwitch.room.aggregatedStats.purity).toBe(
      before.room.aggregatedStats.purity
    );
  });

  it('Criterion 6: 3-member Co-op Simulator relative decay floor 25 and lossless leave', async () => {
    render(<App />);
    await finishOnboarding();

    fireEvent.click(screen.getByText('共養/設定'));
    fireEvent.click(screen.getByTestId('add-teammate-btn'));
    fireEvent.click(screen.getByTestId('add-teammate-btn'));

    expect(Object.keys(useFoodyPetStore.getState().room.members).length).toBe(3);

    fireEvent.click(screen.getByTestId('time-skip-48h'));
    fireEvent.click(screen.getByTestId('time-skip-48h'));

    const afterLongAbsence = useFoodyPetStore.getState();
    for (const m of Object.values(afterLongAbsence.room.members)) {
      expect(m.vitality).toBeGreaterThanOrEqual(25);
      expect(m.muscle).toBeGreaterThanOrEqual(25);
      expect(m.purity).toBeGreaterThanOrEqual(25);
    }

    const myCoinsBefore = afterLongAbsence.userProfile.coins;
    fireEvent.click(screen.getByTestId('leave-coop-btn'));
    expect(useFoodyPetStore.getState().room.mode).toBe('SOLO');
    expect(useFoodyPetStore.getState().userProfile.coins).toBe(myCoinsBefore);
  });
});
