import { useState } from 'react';
import {
  Users,
  UserPlus,
  LogOut,
  Copy,
  Upload,
  KeyRound,
  Bell,
  Clock,
  Wrench,
  RotateCcw,
  Trash2,
  HeartHandshake,
  Check,
  Volume2,
} from 'lucide-react';
import { getHourlyDecayRate } from '../engine/petEngine';
import {
  isNotificationSupported,
  requestNotificationPermission,
} from '../lib/notifications';
import { soundManager } from '../lib/soundManager';
import { useFoodyPetStore } from '../store/useFoodyPetStore';
import type { FrequencyTier } from '../types/models';

const TIER_LABELS: Record<FrequencyTier, string> = {
  HIGH: '三餐自律型 (HIGH)',
  MEDIUM: '每日一餐型 (MEDIUM)',
  LOW: '每2天1次 (LOW)',
};

export function CoopAndSettingsView() {
  const userProfile = useFoodyPetStore((s) => s.userProfile);
  const room = useFoodyPetStore((s) => s.room);
  const apiKey = useFoodyPetStore((s) => s.apiKey);
  const demoMode = useFoodyPetStore((s) => s.demoMode);
  const audioSettings = useFoodyPetStore((s) => s.audioSettings);
  const notificationSettings = useFoodyPetStore((s) => s.notificationSettings);

  const setApiKey = useFoodyPetStore((s) => s.setApiKey);
  const setDemoMode = useFoodyPetStore((s) => s.setDemoMode);
  const setAudioSettings = useFoodyPetStore((s) => s.setAudioSettings);
  const setNotificationSettings = useFoodyPetStore((s) => s.setNotificationSettings);
  const updateFrequencyTier = useFoodyPetStore((s) => s.updateFrequencyTier);
  const addSimulatedTeammate = useFoodyPetStore((s) => s.addSimulatedTeammate);
  const removeTeammate = useFoodyPetStore((s) => s.removeTeammate);
  const simulateTeammateFeed = useFoodyPetStore((s) => s.simulateTeammateFeed);
  const leaveCoopMode = useFoodyPetStore((s) => s.leaveCoopMode);
  const exportCoopSyncCode = useFoodyPetStore((s) => s.exportCoopSyncCode);
  const importCoopSyncCode = useFoodyPetStore((s) => s.importCoopSyncCode);
  const advanceTimeHours = useFoodyPetStore((s) => s.advanceTimeHours);
  const devAddCoins = useFoodyPetStore((s) => s.devAddCoins);
  const devSetStats = useFoodyPetStore((s) => s.devSetStats);
  const resetAllData = useFoodyPetStore((s) => s.resetAllData);

  const [newMateName, setNewMateName] = useState('');
  const [newMateTier, setNewMateTier] = useState<FrequencyTier>('LOW');
  const [syncInput, setSyncInput] = useState('');
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [copiedSync, setCopiedSync] = useState(false);

  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [keySaved, setKeySaved] = useState(false);
  const [devToast, setDevToast] = useState<string | null>(null);

  const membersList = Object.values(room.members);

  const handleCopySyncCode = async () => {
    const code = exportCoopSyncCode();
    try {
      await navigator.clipboard.writeText(code);
      setCopiedSync(true);
      setSyncMessage('已複製你的個人同步碼，傳給朋友匯入即可共養！');
      window.setTimeout(() => setCopiedSync(false), 2000);
    } catch {
      setSyncInput(code);
      setSyncMessage('已產生同步碼並顯示於下方輸入框，請手動複製。');
    }
  };

  const handleImportSyncCode = () => {
    if (!syncInput.trim()) return;
    const res = importCoopSyncCode(syncInput);
    setSyncMessage(res.message);
    if (res.ok) {
      soundManager.playSfx('levelUp');
      setSyncInput('');
    }
  };

  const handleToggleNotification = async () => {
    if (notificationSettings.enabled) {
      setNotificationSettings({ enabled: false });
      return;
    }
    const perm = await requestNotificationPermission();
    if (perm === 'granted') {
      setNotificationSettings({ enabled: true });
      setDevToast('已開啟本地溫和提醒！');
    } else {
      setDevToast('瀏覽器未允許通知權限，請於瀏覽器設定開啟。');
    }
  };

  const handleTimeSkip = (hours: number) => {
    soundManager.playSfx('tap');
    const res = advanceTimeHours(hours);
    setDevToast(
      `已快轉 +${hours} 小時！結算 ${res.ticksSettled} 次維持獎勵，寶箱新增 +${res.earnedChestCoins} 食光幣。`
    );
  };

  return (
    <div className="h-full space-y-4 overflow-y-auto px-4 pt-4 pb-24">
      <h1 className="text-lg font-extrabold text-[#4A3B32]">共養房間與設定</h1>

      {/* Section 1: Co-op Simulator */}
      <section className="rounded-3xl border border-[#EFE2D3] bg-white p-4 shadow-2xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#4A92BD]" />
            <h2 className="text-sm font-extrabold text-[#4A3B32]">
              協同共養模擬器（貢獻份額制）
            </h2>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
              room.mode === 'COOP'
                ? 'bg-[#EAF5FB] text-[#3B82AD]'
                : 'bg-[#F5ECE2] text-[#7A6B60]'
            }`}
          >
            {room.mode === 'COOP' ? `共養中 (${membersList.length}人)` : '單人模式'}
          </span>
        </div>

        <p className="mt-1.5 text-xs leading-relaxed text-[#7A6B60]">
          採用「平方根平滑權重」與個人相對衰減（最低保護 25 分不死亡），讓不同打卡頻率的隊友公平共養！
        </p>

        {/* Member Sub-Pools */}
        <div className="mt-3 space-y-2">
          {membersList.map((m) => {
            const isMe = m.uid === userProfile.uid;
            return (
              <div
                key={m.uid}
                className="rounded-2xl border border-[#F0E5D9] bg-[#FCF9F5] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-extrabold text-[#4A3B32]">
                      {m.displayName} {isMe && '（你）'}
                    </span>
                    <span className="ml-1.5 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#7A6B60]">
                      {m.frequencyTier} · 權重 {Math.round(m.weight * 100)}%
                    </span>
                  </div>
                  {!isMe && (
                    <button
                      type="button"
                      onClick={() => removeTeammate(m.uid)}
                      aria-label="移除隊友"
                      className="text-[#B89D8B] hover:text-[#BA4A4A]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="mt-1.5 flex items-center justify-between text-[11px] font-bold">
                  <div className="flex gap-2.5">
                    <span className="text-[#35805B]">活力 {Math.round(m.vitality)}</span>
                    <span className="text-[#C86E38]">肌肉 {Math.round(m.muscle)}</span>
                    <span className="text-[#3B82AD]">清爽 {Math.round(m.purity)}</span>
                  </div>
                  <span className="text-[10px] text-[#9A8779]">
                    -{getHourlyDecayRate(m.frequencyTier)}/hr
                  </span>
                </div>

                {!isMe && (
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      data-testid={`sim-feed-healthy-${m.uid}`}
                      onClick={() => {
                        soundManager.playSfx('feedHappy');
                        simulateTeammateFeed(m.uid, 'healthy');
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#E9F7EF] py-1.5 text-[11px] font-extrabold text-[#35805B] hover:bg-[#D8F1E3]"
                    >
                      <HeartHandshake className="h-3 w-3" />
                      模擬餵健康餐（全隊+3）
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playSfx('feedBloated');
                        simulateTeammateFeed(m.uid, 'junk');
                      }}
                      className="rounded-xl bg-[#FCEAEA] px-2.5 py-1.5 text-[11px] font-bold text-[#BA4A4A]"
                    >
                      模擬吃炸物
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Add Simulated Teammate */}
        {membersList.length < 3 && (
          <div className="mt-3 rounded-2xl bg-[#F8F3EC] p-3">
            <div className="mb-2 text-xs font-extrabold text-[#5A493E]">
              新增模擬隊友（最多 2 位）
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newMateName}
                onChange={(e) => setNewMateName(e.target.value)}
                placeholder="隊友暱稱（如：阿明）"
                className="min-w-0 flex-1 rounded-xl border border-[#E5D7C8] bg-white px-3 py-1.5 text-xs text-[#4A3B32]"
              />
              <select
                value={newMateTier}
                onChange={(e) => setNewMateTier(e.target.value as FrequencyTier)}
                className="rounded-xl border border-[#E5D7C8] bg-white px-2 py-1.5 text-xs font-bold text-[#5A493E]"
              >
                <option value="HIGH">HIGH (三餐)</option>
                <option value="MEDIUM">MEDIUM (日一餐)</option>
                <option value="LOW">LOW (2天1次)</option>
              </select>
            </div>
            <button
              type="button"
              data-testid="add-teammate-btn"
              onClick={() => {
                soundManager.playSfx('tap');
                addSimulatedTeammate(
                  newMateName || `隊友${newMateTier}`,
                  newMateTier
                );
                setNewMateName('');
              }}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#4A92BD] py-2 text-xs font-extrabold text-white shadow-xs hover:bg-[#3C7DA6]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              加入模擬共養房間
            </button>
          </div>
        )}

        {/* Sync Code Export / Import & Lossless Leave */}
        <div className="mt-3 space-y-2 border-t border-[#F4EAE0] pt-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCopySyncCode}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E5D7C8] bg-white py-2 text-xs font-bold text-[#5A493E]"
            >
              {copiedSync ? (
                <Check className="h-3.5 w-3.5 text-[#35805B]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              匯出我的同步碼
            </button>
            {room.mode === 'COOP' && (
              <button
                type="button"
                data-testid="leave-coop-btn"
                onClick={() => {
                  soundManager.playSfx('tap');
                  leaveCoopMode();
                }}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#F2BEBE] bg-[#FFF5F5] px-3 py-2 text-xs font-extrabold text-[#BA4A4A]"
              >
                <LogOut className="h-3.5 w-3.5" />
                無損退出共養
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={syncInput}
              onChange={(e) => setSyncInput(e.target.value)}
              placeholder="貼上朋友的 FOODY-... 同步碼"
              className="min-w-0 flex-1 rounded-xl border border-[#E5D7C8] bg-[#FCF9F5] px-3 py-1.5 text-xs text-[#4A3B32]"
            />
            <button
              type="button"
              onClick={handleImportSyncCode}
              className="inline-flex items-center gap-1 rounded-xl bg-[#5BA98B] px-3 py-1.5 text-xs font-extrabold text-white"
            >
              <Upload className="h-3.5 w-3.5" />
              匯入
            </button>
          </div>
          {syncMessage && (
            <p className="text-[11px] font-semibold text-[#3B82AD]">
              {syncMessage}
            </p>
          )}
        </div>
      </section>

      {/* Section 2: Gemini API Key & Preferences */}
      <section className="space-y-3 rounded-3xl border border-[#EFE2D3] bg-white p-4 shadow-2xs">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-[#E58A54]" />
          <h2 className="text-sm font-extrabold text-[#4A3B32]">
            Google Gemini API 與辨識模式
          </h2>
        </div>

        <div className="flex gap-2">
          <input
            type="password"
            value={keyDraft}
            onChange={(e) => setKeyDraft(e.target.value)}
            placeholder="貼上你的 Gemini API Key（AIza...）"
            className="min-w-0 flex-1 rounded-xl border border-[#E5D7C8] bg-[#FCF9F5] px-3 py-2 text-xs text-[#4A3B32] focus:border-[#E58A54] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              setApiKey(keyDraft);
              setKeySaved(true);
              soundManager.playSfx('coin');
              window.setTimeout(() => setKeySaved(false), 2000);
            }}
            className="rounded-xl bg-[#E58A54] px-4 py-2 text-xs font-extrabold text-white"
          >
            {keySaved ? '已儲存' : '儲存'}
          </button>
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-[#FAF5EE] px-3 py-2.5">
          <div>
            <div className="text-xs font-bold text-[#4A3B32]">
              離線試玩 / 模擬辨識模式（Demo Mode）
            </div>
            <div className="text-[11px] text-[#867467]">
              未填寫 API Key 時自動啟用，填入 Key 後可關閉以呼叫真 Gemini 2.5 Flash
            </div>
          </div>
          <input
            type="checkbox"
            checked={demoMode}
            onChange={(e) => setDemoMode(e.target.checked)}
            className="h-4 w-4 accent-[#E58A54]"
          />
        </div>

        {/* My Frequency Tier */}
        <div className="flex items-center justify-between rounded-2xl bg-[#FAF5EE] px-3 py-2.5">
          <span className="text-xs font-bold text-[#4A3B32]">我的目標打卡頻率</span>
          <select
            value={userProfile.frequencyTier}
            onChange={(e) =>
              updateFrequencyTier(e.target.value as FrequencyTier)
            }
            className="rounded-xl border border-[#E5D7C8] bg-white px-2.5 py-1 text-xs font-bold text-[#5A493E]"
          >
            {(['LOW', 'MEDIUM', 'HIGH'] as const).map((t) => (
              <option key={t} value={t}>
                {TIER_LABELS[t]}
              </option>
            ))}
          </select>
        </div>

        {/* Audio & Notifications */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() =>
              setAudioSettings({ bgmEnabled: !audioSettings.bgmEnabled })
            }
            className={`flex items-center justify-center gap-1.5 rounded-2xl border py-2.5 text-xs font-bold ${
              audioSettings.bgmEnabled
                ? 'border-[#E58A54] bg-[#FFF5EB] text-[#C86E38]'
                : 'border-[#E5D7C8] bg-[#FCF9F5] text-[#8E7A6B]'
            }`}
          >
            <Volume2 className="h-4 w-4" />
            BGM：{audioSettings.bgmEnabled ? '開啟' : '關閉'}
          </button>

          <button
            type="button"
            disabled={!isNotificationSupported()}
            onClick={handleToggleNotification}
            className={`flex items-center justify-center gap-1.5 rounded-2xl border py-2.5 text-xs font-bold ${
              notificationSettings.enabled
                ? 'border-[#5BA98B] bg-[#EEF9F3] text-[#35805B]'
                : 'border-[#E5D7C8] bg-[#FCF9F5] text-[#8E7A6B]'
            }`}
          >
            <Bell className="h-4 w-4" />
            打卡提醒：{notificationSettings.enabled ? '開啟' : '關閉'}
          </button>
        </div>
      </section>

      {/* Section 3: Developer Time-Skip & Verification Panel */}
      <section className="space-y-3 rounded-3xl border border-[#E5D7C8] bg-[#FAF4EC] p-4">
        <div className="flex items-center gap-2">
          <Wrench className="h-4 w-4 text-[#867467]" />
          <h2 className="text-sm font-extrabold text-[#4A3B32]">
            時間快轉與測試除錯面板（MVP 驗收工具）
          </h2>
        </div>

        <div>
          <div className="mb-1.5 flex items-center gap-1 text-xs font-bold text-[#6E5C4F]">
            <Clock className="h-3.5 w-3.5" />
            模擬時間流逝（即時結算相對衰減與 6 小時寶箱獎勵）
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[6, 24, 48].map((hrs) => (
              <button
                key={hrs}
                type="button"
                data-testid={`time-skip-${hrs}h`}
                onClick={() => handleTimeSkip(hrs)}
                className="rounded-xl border border-[#DECABB] bg-white py-2 text-xs font-extrabold text-[#5A493E] shadow-2xs transition hover:border-[#E58A54] active:scale-95"
              >
                快轉 +{hrs}h
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1.5 text-xs font-bold text-[#6E5C4F]">
            快速切換寵物三維狀態（驗收狀態視覺區分）
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="dev-set-radiant"
              onClick={() => {
                devSetStats({ vitality: 88, muscle: 85, purity: 90 });
                setDevToast('已設為閃耀完美態（88/85/90）');
              }}
              className="rounded-xl bg-[#FFF3D1] py-2 text-xs font-extrabold text-[#A3690C]"
            >
              ✨ 閃耀態 (88/85/90)
            </button>
            <button
              type="button"
              data-testid="dev-set-healthy"
              onClick={() => {
                devSetStats({ vitality: 65, muscle: 65, purity: 65 });
                setDevToast('已設為健康日常態（65/65/65）');
              }}
              className="rounded-xl bg-[#E9F7EF] py-2 text-xs font-extrabold text-[#35805B]"
            >
              💚 健康態 (65/65/65)
            </button>
            <button
              type="button"
              data-testid="dev-set-fatigued"
              onClick={() => {
                devSetStats({ vitality: 30, muscle: 65, purity: 70 });
                setDevToast('已設為疲倦缺蔬果態（活力 30）');
              }}
              className="rounded-xl bg-[#FBF0E4] py-2 text-xs font-extrabold text-[#B36630]"
            >
              🍂 疲倦態 (活力 30)
            </button>
            <button
              type="button"
              data-testid="dev-set-bloated"
              onClick={() => {
                devSetStats({ vitality: 70, muscle: 70, purity: 28 });
                setDevToast('已設為腸胃油膩負擔態（清爽 28）');
              }}
              className="rounded-xl bg-[#FCEAEA] py-2 text-xs font-extrabold text-[#BA4A4A]"
            >
              😵 油膩負擔 (清爽 28)
            </button>
          </div>
        </div>

        <div>
          <div className="mb-1.5 text-xs font-bold text-[#6E5C4F]">
            測試加發食光幣（Debug 加金幣）
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[100, 500, 1000].map((amt) => (
              <button
                key={amt}
                type="button"
                data-testid={amt === 500 ? 'dev-add-coins-500' : `dev-add-coins-${amt}`}
                onClick={() => {
                  soundManager.playSfx('coin');
                  devAddCoins(amt);
                  setDevToast(`已發放測試用 +${amt} 食光幣`);
                }}
                className="rounded-xl border border-[#F5D89B] bg-[#FFF8E4] py-2 text-xs font-extrabold text-[#B87A14] shadow-2xs transition active:scale-95"
              >
                🪙 +{amt}
              </button>
            ))}
          </div>
        </div>

        {devToast && (
          <div className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#5A493E] shadow-2xs">
            {devToast}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            resetAllData();
            setDevToast('已重置全部本地資料');
          }}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5CFCB] bg-white py-2 text-xs font-bold text-[#B35A5A]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置全部本地進度（回到新手引導）
        </button>
      </section>
    </div>
  );
}
