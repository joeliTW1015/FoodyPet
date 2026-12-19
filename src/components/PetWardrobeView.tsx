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
    <div className="storybook-paper h-full overflow-y-auto px-4 pt-4 pb-24">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-[#4E392C]">萌寵圖鑑</h1>
          <p className="text-xs font-medium text-[#8C7564]">
            隨時可以換不同夥伴陪伴，小屋佈置與狀態都會好好留著喔！
          </p>
        </div>
        <div className="rounded-full border-[1.5px] border-[#E8C984] bg-[#FFF7DF] px-3 py-1 text-xs font-black text-[#A36A0F]">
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
              className={`storybook-card rounded-[1.5rem] p-4 transition ${
                isActive
                  ? 'border-[#E58A54] bg-[#FFFBF5]'
                  : isComingSoon
                  ? 'opacity-80'
                  : ''
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div
                  className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-[#ECE0D1]"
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
                    <div className="absolute right-1.5 bottom-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white/95 text-[#8C7564] shadow-xs">
                      <Lock className="h-3.5 w-3.5" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-base font-black text-[#4E392C]">
                      {pet.nameZh}
                    </h2>
                    {isComingSoon && (
                      <span
                        data-testid={`coming-soon-badge-${pet.id}`}
                        className="rounded-full bg-[#EFE5D8] px-2 py-0.5 text-[10px] font-black text-[#8C7564]"
                      >
                        Coming Soon
                      </span>
                    )}
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#FFF4E5] px-2.5 py-0.5 text-[11px] font-black text-[#C46E35]">
                    <Sparkles className="h-3 w-3" />
                    {pet.buffTitle}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#7C6555]">
                    {pet.description}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t-2 border-dashed border-[#EFE3D5] pt-3">
                <span className="text-[11px] font-bold text-[#947E6E]">
                  {isComingSoon ? '正在前來小屋的路上…' : pet.tagline}
                </span>

                {isComingSoon ? (
                  <button
                    type="button"
                    disabled
                    data-testid={`coming-soon-btn-${pet.id}`}
                    className="rounded-full bg-[#E6DDD1] px-3.5 py-1.5 text-xs font-black text-[#8E7A6B]"
                  >
                    即將登場
                  </button>
                ) : isActive ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF8EE] px-3.5 py-1.5 text-xs font-black text-[#2F7854]">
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
                    className="storybook-btn rounded-full border-[#C46A34] bg-[#E58A54] px-4 py-1.5 text-xs font-black text-white"
                  >
                    換牠陪伴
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
                    className="storybook-btn rounded-full border-[#468B6E] bg-[#5BA98B] px-4 py-1.5 text-xs font-black text-white disabled:border-[#C5B8AB] disabled:bg-[#DDD1C6]"
                  >
                    {effectivePrice === 0
                      ? '免費領養'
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
