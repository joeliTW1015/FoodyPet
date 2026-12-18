import { Check, Lock, Sparkles } from 'lucide-react';
import { PET_LIST } from '../data/catalog';
import { soundManager } from '../lib/soundManager';
import { useFoodyPetStore } from '../store/useFoodyPetStore';

export function PetWardrobeView() {
  const userProfile = useFoodyPetStore((s) => s.userProfile);
  const room = useFoodyPetStore((s) => s.room);
  const switchActivePet = useFoodyPetStore((s) => s.switchActivePet);
  const unlockPet = useFoodyPetStore((s) => s.unlockPet);

  return (
    <div className="h-full overflow-y-auto px-4 pt-4 pb-24">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-extrabold text-[#4A3B32]">寵物圖鑑</h1>
          <p className="text-xs text-[#867467]">
            隨時切換陪伴主寵，三維狀態、等級與房間佈置 100% 無損繼承！
          </p>
        </div>
        <div className="rounded-full border border-[#F5D89B] bg-[#FFF8E4] px-3 py-1 text-xs font-extrabold text-[#B87A14]">
          🪙 {userProfile.coins}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5">
        {PET_LIST.map((pet) => {
          const isComingSoon = Boolean(pet.comingSoon);
          const isUnlocked =
            !isComingSoon && userProfile.unlockedPets.includes(pet.id);
          const isActive = !isComingSoon && room.activePetSpecies === pet.id;
          const freeByLevel =
            pet.unlockLevel !== undefined &&
            userProfile.level >= pet.unlockLevel;
          const effectivePrice = freeByLevel ? 0 : pet.price;
          const canAfford = !isComingSoon && userProfile.coins >= effectivePrice;

          return (
            <div
              key={pet.id}
              data-testid={`wardrobe-card-${pet.id}`}
              className={`rounded-3xl border-2 bg-white p-4 shadow-xs transition-all ${
                isActive
                  ? 'border-[#E58A54] bg-[#FFFBF7]'
                  : isComingSoon
                  ? 'border-[#EFE5DA] bg-[#FAF6F1]/90 opacity-85'
                  : 'border-[#EFE2D3]'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div
                  className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl"
                  style={{ backgroundColor: pet.softBg }}
                >
                  <img
                    src={pet.sprites[room.aggregatedStats.overallState]}
                    alt={pet.nameZh}
                    className={`h-20 w-20 object-contain pet-sprite-shadow ${
                      !isUnlocked ? 'opacity-65 grayscale-[45%]' : ''
                    }`}
                  />
                  {!isUnlocked && (
                    <div className="absolute right-1.5 bottom-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#867467] shadow-xs">
                      <Lock className="h-3.5 w-3.5" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-base font-extrabold text-[#4A3B32]">
                      {pet.nameZh}
                    </h2>
                    <span className="text-[11px] font-semibold text-[#9E8B7D]">
                      {pet.nameEn}
                    </span>
                    {isComingSoon && (
                      <span
                        data-testid={`coming-soon-badge-${pet.id}`}
                        className="rounded-full bg-[#EFE5DA] px-2 py-0.5 text-[10px] font-extrabold text-[#867467]"
                      >
                        Coming Soon
                      </span>
                    )}
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#FFF4E5] px-2.5 py-0.5 text-[11px] font-extrabold text-[#C46E35]">
                    <Sparkles className="h-3 w-3" />
                    {pet.buffTitle}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#7A6B60]">
                    {isComingSoon
                      ? '專屬走路與互動動畫繪製籌備中，敬請期待！'
                      : pet.buffDescription}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[#F4EAE0] pt-3">
                <span className="text-[11px] font-semibold text-[#8E7A6B]">
                  {isComingSoon
                    ? '即將登場的新夥伴'
                    : pet.unlockLevel
                    ? `Lv.${pet.unlockLevel} 成就免費解鎖，或商店購買`
                    : pet.price === 0
                    ? '新手免費初始夥伴（含完整動態）'
                    : '食光幣解鎖專屬夥伴'}
                </span>

                {isComingSoon ? (
                  <button
                    type="button"
                    disabled
                    data-testid={`coming-soon-btn-${pet.id}`}
                    className="rounded-full bg-[#E6DDD3] px-3.5 py-1.5 text-xs font-extrabold text-[#8E7A6B]"
                  >
                    即將登場
                  </button>
                ) : isActive ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E9F7EF] px-3.5 py-1.5 text-xs font-extrabold text-[#35805B]">
                    <Check className="h-3.5 w-3.5" />
                    陪伴中
                  </span>
                ) : isUnlocked ? (
                  <button
                    type="button"
                    data-testid={`switch-pet-${pet.id}`}
                    onClick={() => {
                      soundManager.playSfx('petPat');
                      switchActivePet(pet.id);
                    }}
                    className="rounded-full bg-[#E58A54] px-4 py-1.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#D77B45] active:scale-95"
                  >
                    切換陪伴
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid={`unlock-pet-${pet.id}`}
                    disabled={!canAfford}
                    onClick={() => {
                      if (unlockPet(pet.id)) {
                        soundManager.playSfx('levelUp');
                        switchActivePet(pet.id);
                      }
                    }}
                    className="rounded-full bg-[#5BA98B] px-4 py-1.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#4B9679] disabled:bg-[#D8CCC0] disabled:text-white"
                  >
                    {effectivePrice === 0
                      ? '免費領取'
                      : `🪙 ${effectivePrice} 解鎖`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
