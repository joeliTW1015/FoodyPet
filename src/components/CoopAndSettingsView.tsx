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
  Music,
  Volume2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  isNotificationSupported,
  requestNotificationPermission,
} from '../lib/notifications';
import { soundManager } from '../lib/soundManager';
import { useFoodyPetStore } from '../store/useFoodyPetStore';
import type { FrequencyTier } from '../types/models';

const TIER_LABELS: Record<FrequencyTier, string> = {
  HIGH: '三餐分享',
  MEDIUM: '每日一餐',
  LOW: '輕鬆隨緣',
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
  const setNotificationSettings = useFoodyPetStore(
    (s) => s.setNotificationSettings
  );
  const updateFrequencyTier = useFoodyPetStore((s) => s.updateFrequencyTier);
  const renamePet = useFoodyPetStore((s) => s.renamePet);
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
  const [petNameDraft, setPetNameDraft] = useState(room.petName);
  const [petNameSaved, setPetNameSaved] = useState(false);
  const [devOpen, setDevOpen] = useState(false);
  const [devToast, setDevToast] = useState<string | null>(null);

  const membersList = Object.values(room.members);

  const handleCopySyncCode = async () => {
    const code = exportCoopSyncCode();
    try {
      await navigator.clipboard.writeText(code);
      setCopiedSync(true);
      setSyncMessage('已複製邀請碼，分享給朋友就能一起共養囉！');
      window.setTimeout(() => setCopiedSync(false), 2000);
    } catch {
      setSyncInput(code);
      setSyncMessage('已產生邀請碼並填入下方欄位。');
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
    }
  };

  const handleTimeSkip = (hours: number) => {
    soundManager.playSfx('tap');
    const res = advanceTimeHours(hours);
    setDevToast(
      `已快轉 +${hours}h（寶箱新增 +${res.earnedChestCoins} 食光幣）`
    );
  };

  return (
    <div className="storybook-paper h-full space-y-4 overflow-y-auto px-4 pt-4 pb-24">
      <h1 className="text-lg font-black text-[#4E392C]">共養小屋與設定</h1>

      {/* Section 1: Cozy Co-op Room */}
      <section className="storybook-card rounded-[1.5rem] p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#4A92BD]" />
            <h2 className="text-sm font-black text-[#4E392C]">共養小屋</h2>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
              room.mode === 'COOP'
                ? 'bg-[#EAF5FB] text-[#3B82AD]'
                : 'bg-[#F5ECE2] text-[#7C6555]'
            }`}
          >
            {room.mode === 'COOP' ? `${membersList.length} 人共養中` : '單人小屋'}
          </span>
        </div>

        <p className="mt-1 text-xs text-[#8C7564]">
          邀請朋友一起照顧同一隻萌寵，彼此的步調都能被溫柔照顧。
        </p>

        {/* Members */}
        <div className="mt-3 space-y-2">
          {membersList.map((m) => {
            const isMe = m.uid === userProfile.uid;
            return (
              <div
                key={m.uid}
                className="rounded-2xl border border-[#ECE0D1] bg-[#FCF7EF] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-black text-[#4E392C]">
                      {m.displayName} {isMe && '（你）'}
                    </span>
                    <span className="ml-1.5 rounded-full bg-[#FFFDF8] px-2 py-0.5 text-[10px] font-bold text-[#8C7564]">
                      {TIER_LABELS[m.frequencyTier]}
                    </span>
                  </div>
                  {!isMe && (
                    <button
                      type="button"
                      onClick={() => removeTeammate(m.uid)}
                      aria-label="移除夥伴"
                      className="text-[#B89D8B] hover:text-[#B24545]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="mt-1.5 flex gap-3 text-[11px] font-bold">
                  <span className="text-[#2F7854]">活力 {Math.round(m.vitality)}</span>
                  <span className="text-[#C86E38]">肌肉 {Math.round(m.muscle)}</span>
                  <span className="text-[#3B82AD]">清爽 {Math.round(m.purity)}</span>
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
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#EAF8EE] py-1.5 text-[11px] font-black text-[#2F7854]"
                    >
                      <HeartHandshake className="h-3 w-3" />
                      餵健康餐
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playSfx('feedBloated');
                        simulateTeammateFeed(m.uid, 'junk');
                      }}
                      className="rounded-xl bg-[#FDECEC] px-3 py-1.5 text-[11px] font-bold text-[#B24545]"
                    >
                      餵點心
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Add Friend Simulator */}
        {membersList.length < 3 && (
          <div className="mt-3 rounded-2xl bg-[#F8F1E7] p-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={newMateName}
                onChange={(e) => setNewMateName(e.target.value)}
                placeholder="夥伴暱稱"
                className="min-w-0 flex-1 rounded-xl border border-[#E4D3C1] bg-[#FFFDF8] px-3 py-1.5 text-xs font-bold text-[#4E392C]"
              />
              <select
                value={newMateTier}
                onChange={(e) => setNewMateTier(e.target.value as FrequencyTier)}
                className="rounded-xl border border-[#E4D3C1] bg-[#FFFDF8] px-2 py-1.5 text-xs font-bold text-[#5A4537]"
              >
                <option value="HIGH">三餐</option>
                <option value="MEDIUM">日一餐</option>
                <option value="LOW">2天1次</option>
              </select>
            </div>
            <button
              type="button"
              data-testid="add-teammate-btn"
              onClick={() => {
                soundManager.playSfx('tap');
                addSimulatedTeammate(newMateName || '共養夥伴', newMateTier);
                setNewMateName('');
              }}
              className="storybook-btn mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border-[#3A7CA3] bg-[#559CC4] py-2 text-xs font-black text-white"
            >
              <UserPlus className="h-3.5 w-3.5" />
              加入共養夥伴
            </button>
          </div>
        )}

        {/* Invite Code */}
        <div className="mt-3 space-y-2 border-t-2 border-dashed border-[#EFE3D5] pt-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCopySyncCode}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E4D3C1] bg-[#FFFDF8] py-2 text-xs font-black text-[#5A4537]"
            >
              {copiedSync ? (
                <Check className="h-3.5 w-3.5 text-[#2F7854]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              複製邀請碼
            </button>
            {room.mode === 'COOP' && (
              <button
                type="button"
                data-testid="leave-coop-btn"
                onClick={() => {
                  soundManager.playSfx('tap');
                  leaveCoopMode();
                }}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#EAB5B5] bg-[#FFF4F4] px-3 py-2 text-xs font-black text-[#B24545]"
              >
                <LogOut className="h-3.5 w-3.5" />
                回到單人
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={syncInput}
              onChange={(e) => setSyncInput(e.target.value)}
              placeholder="貼上朋友的邀請碼"
              className="min-w-0 flex-1 rounded-xl border border-[#E4D3C1] bg-[#FCF7EF] px-3 py-1.5 text-xs text-[#4E392C]"
            />
            <button
              type="button"
              onClick={handleImportSyncCode}
              className="storybook-btn inline-flex items-center gap-1 rounded-xl border-[#468B6E] bg-[#5BA98B] px-3 py-1.5 text-xs font-black text-white"
            >
              <Upload className="h-3.5 w-3.5" />
              加入
            </button>
          </div>
          {syncMessage && (
            <p className="text-[11px] font-bold text-[#3B82AD]">{syncMessage}</p>
          )}
        </div>
      </section>

      {/* Section 2: Preferences & API Key */}
      <section className="storybook-card space-y-3 rounded-[1.5rem] p-4">
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#FAF4EC] px-3 py-2">
          <span className="shrink-0 text-xs font-black text-[#4E392C]">
            寵物暱稱
          </span>
          <div className="flex min-w-0 items-center gap-1.5">
            <input
              type="text"
              data-testid="pet-name-input"
              value={petNameDraft}
              maxLength={12}
              onChange={(e) => setPetNameDraft(e.target.value)}
              placeholder={room.petName}
              className="w-28 min-w-0 rounded-xl border border-[#E4D3C1] bg-[#FFFDF8] px-2.5 py-1 text-xs font-bold text-[#4E392C] focus:border-[#E58A54] focus:outline-none"
            />
            <button
              type="button"
              data-testid="pet-name-save-btn"
              onClick={() => {
                if (!petNameDraft.trim()) return;
                renamePet(petNameDraft);
                soundManager.playSfx('petPat');
                setPetNameSaved(true);
                window.setTimeout(() => setPetNameSaved(false), 1600);
              }}
              className="rounded-xl border border-[#C46A34] bg-[#E58A54] px-3 py-1 text-xs font-black text-white"
            >
              {petNameSaved ? '已更新' : '儲存'}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-[#FAF4EC] px-3 py-2.5">
          <span className="text-xs font-black text-[#4E392C]">我的打卡步調</span>
          <select
            value={userProfile.frequencyTier}
            onChange={(e) =>
              updateFrequencyTier(e.target.value as FrequencyTier)
            }
            className="rounded-xl border border-[#E4D3C1] bg-[#FFFDF8] px-2.5 py-1 text-xs font-black text-[#5A4537]"
          >
            {(['LOW', 'MEDIUM', 'HIGH'] as const).map((t) => (
              <option key={t} value={t}>
                {TIER_LABELS[t]}
              </option>
            ))}
          </select>
        </div>

        {/* Separate BGM, SFX, Notification Toggles */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() =>
              setAudioSettings({ bgmEnabled: !audioSettings.bgmEnabled })
            }
            className={`flex items-center justify-center gap-1 rounded-2xl border-2 py-2.5 text-xs font-black ${
              audioSettings.bgmEnabled
                ? 'border-[#E58A54] bg-[#FFF4E8] text-[#C46A34]'
                : 'border-[#E6D9CB] bg-[#FCF7EF] text-[#9A8779]'
            }`}
          >
            <Music className="h-3.5 w-3.5" />
            音樂{audioSettings.bgmEnabled ? '開' : '關'}
          </button>

          <button
            type="button"
            onClick={() =>
              setAudioSettings({ sfxEnabled: !audioSettings.sfxEnabled })
            }
            className={`flex items-center justify-center gap-1 rounded-2xl border-2 py-2.5 text-xs font-black ${
              audioSettings.sfxEnabled
                ? 'border-[#5BA98B] bg-[#EEF9F3] text-[#2F7854]'
                : 'border-[#E6D9CB] bg-[#FCF7EF] text-[#9A8779]'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5" />
            音效{audioSettings.sfxEnabled ? '開' : '關'}
          </button>

          <button
            type="button"
            disabled={!isNotificationSupported()}
            onClick={handleToggleNotification}
            className={`flex items-center justify-center gap-1 rounded-2xl border-2 py-2.5 text-xs font-black ${
              notificationSettings.enabled
                ? 'border-[#559CC4] bg-[#EAF5FB] text-[#3B82AD]'
                : 'border-[#E6D9CB] bg-[#FCF7EF] text-[#9A8779]'
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            提醒{notificationSettings.enabled ? '開' : '關'}
          </button>
        </div>

        {/* Concise Gemini API Key */}
        <div className="border-t-2 border-dashed border-[#EFE3D5] pt-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#4E392C]">
              <KeyRound className="h-3.5 w-3.5 text-[#E58A54]" />
              Gemini API Key
            </span>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#8C7564]">
              <input
                type="checkbox"
                checked={demoMode}
                onChange={(e) => setDemoMode(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#E58A54]"
              />
              試玩模式
            </label>
          </div>
          <div className="flex gap-2">
            <input
              type="password"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder="填入 AIza... 開啟真實拍照辨識"
              className="min-w-0 flex-1 rounded-xl border border-[#E4D3C1] bg-[#FCF7EF] px-3 py-2 text-xs text-[#4E392C] focus:border-[#E58A54] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                setApiKey(keyDraft);
                setKeySaved(true);
                soundManager.playSfx('coin');
                window.setTimeout(() => setKeySaved(false), 1800);
              }}
              className="storybook-btn rounded-xl border-[#C46A34] bg-[#E58A54] px-4 py-2 text-xs font-black text-white"
            >
              {keySaved ? '已儲存' : '儲存'}
            </button>
          </div>
        </div>
      </section>

      {/* Section 3: Collapsible Debug Tools (cleanly tucked away unless needed) */}
      <section className="overflow-hidden rounded-[1.4rem] border border-[#E4D3C1] bg-[#F8F1E7]">
        <button
          type="button"
          data-testid="settings-debug-toggle"
          onClick={() => setDevOpen((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-3 text-xs font-black text-[#7C6555]"
        >
          <span className="inline-flex items-center gap-1.5">
            <Wrench className="h-3.5 w-3.5" />
            Debug 測試工具
          </span>
          {devOpen ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>

        {devOpen && (
          <div className="space-y-3 border-t border-[#E6D8C8] p-4">
            <div className="grid grid-cols-3 gap-2">
              {[6, 24, 48].map((hrs) => (
                <button
                  key={hrs}
                  type="button"
                  data-testid={`time-skip-${hrs}h`}
                  onClick={() => handleTimeSkip(hrs)}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#DECBB7] bg-[#FFFDF8] py-2 text-xs font-black text-[#5A4537]"
                >
                  <Clock className="h-3 w-3" />+{hrs}h
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[100, 500, 1000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  data-testid={`dev-add-coins-${amt}`}
                  onClick={() => {
                    soundManager.playSfx('coin');
                    devAddCoins(amt);
                    setDevToast(`已發放 +${amt} 食光幣`);
                  }}
                  className="rounded-xl border border-[#E7C67A] bg-[#FFF7DF] py-2 text-xs font-black text-[#A36A0F]"
                >
                  🪙 +{amt}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="dev-set-radiant"
                onClick={() => devSetStats({ vitality: 88, muscle: 85, purity: 90 })}
                className="rounded-xl bg-[#FFF3D1] py-2 text-xs font-black text-[#9E660B]"
              >
                ✨ 閃耀態
              </button>
              <button
                type="button"
                data-testid="dev-set-healthy"
                onClick={() => devSetStats({ vitality: 65, muscle: 65, purity: 65 })}
                className="rounded-xl bg-[#EAF8EE] py-2 text-xs font-black text-[#2F7854]"
              >
                💚 健康態
              </button>
              <button
                type="button"
                data-testid="dev-set-fatigued"
                onClick={() => devSetStats({ vitality: 30, muscle: 65, purity: 70 })}
                className="rounded-xl bg-[#FCEEE0] py-2 text-xs font-black text-[#A85E2B]"
              >
                🍂 疲倦態
              </button>
              <button
                type="button"
                data-testid="dev-set-bloated"
                onClick={() => devSetStats({ vitality: 70, muscle: 70, purity: 28 })}
                className="rounded-xl bg-[#FDECEC] py-2 text-xs font-black text-[#B24545]"
              >
                😵 油膩負擔
              </button>
            </div>

            {devToast && (
              <div className="rounded-xl bg-[#FFFDF8] px-3 py-1.5 text-xs font-bold text-[#5A4537]">
                {devToast}
              </div>
            )}

            <button
              type="button"
              onClick={() => resetAllData()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5CFCB] bg-[#FFFDF8] py-2 text-xs font-black text-[#B24545]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重置進度
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
