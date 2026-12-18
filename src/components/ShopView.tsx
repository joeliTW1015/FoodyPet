import { useState } from 'react';
import { Check, ShoppingBag, Sparkles } from 'lucide-react';
import { DECO_LIST, PET_LIST } from '../data/catalog';
import { soundManager } from '../lib/soundManager';
import { useFoodyPetStore } from '../store/useFoodyPetStore';
import type { DecoSlot } from '../types/models';

type ShopTab = DecoSlot | 'PET';

const TABS: { id: ShopTab; label: string; emoji: string }[] = [
  { id: 'WALL', label: '房間壁紙', emoji: '🏡' },
  { id: 'FLOOR', label: '地毯盆栽', emoji: '🪴' },
  { id: 'TOY', label: '互動玩具', emoji: '🧸' },
  { id: 'PET', label: '萌寵夥伴', emoji: '🐾' },
];

export function ShopView() {
  const userProfile = useFoodyPetStore((s) => s.userProfile);
  const room = useFoodyPetStore((s) => s.room);
  const buyDeco = useFoodyPetStore((s) => s.buyDeco);
  const equipDeco = useFoodyPetStore((s) => s.equipDeco);
  const unlockPet = useFoodyPetStore((s) => s.unlockPet);
  const switchActivePet = useFoodyPetStore((s) => s.switchActivePet);

  const [tab, setTab] = useState<ShopTab>('WALL');

  const decoItems = DECO_LIST.filter((d) => d.slot === tab);

  return (
    <div className="h-full overflow-y-auto px-4 pt-4 pb-24">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-1.5 text-lg font-extrabold text-[#4A3B32]">
            <ShoppingBag className="h-5 w-5 text-[#E58A54]" />
            食光療癒商店
          </h1>
          <p className="text-xs text-[#867467]">
            用食光幣佈置你的寵物小屋，擺放玩具還能點擊互動！
          </p>
        </div>
        <div
          data-testid="shop-coin-balance"
          className="rounded-full border border-[#F5D89B] bg-[#FFF8E4] px-3 py-1 text-xs font-extrabold text-[#B87A14]"
        >
          🪙 {userProfile.coins}
        </div>
      </div>

      {/* Category Pills */}
      <div className="mb-4 grid grid-cols-4 gap-1.5 rounded-2xl bg-[#F4EBE0] p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              soundManager.playSfx('tap');
              setTab(t.id);
            }}
            className={`flex flex-col items-center rounded-xl py-2 text-[11px] font-extrabold transition ${
              tab === t.id
                ? 'bg-white text-[#C86E38] shadow-xs'
                : 'text-[#867467]'
            }`}
          >
            <span className="text-sm">{t.emoji}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {tab !== 'PET' ? (
        <div className="grid grid-cols-2 gap-3">
          {decoItems.map((item) => {
            const owned = userProfile.unlockedDecos.includes(item.id);
            const equipped = room.equippedDecos.some(
              (d) => d.decoId === item.id
            );
            const canAfford = userProfile.coins >= item.price;

            return (
              <div
                key={item.id}
                className={`flex flex-col overflow-hidden rounded-3xl border-2 bg-white shadow-xs transition ${
                  equipped ? 'border-[#E58A54]' : 'border-[#EFE2D3]'
                }`}
              >
                <div className="relative flex h-32 items-center justify-center bg-[#FAF4EC] p-2">
                  <img
                    src={item.image}
                    alt={item.nameZh}
                    className={`h-full w-full ${
                      item.slot === 'WALL'
                        ? 'rounded-2xl object-cover'
                        : 'object-contain item-sprite-shadow'
                    }`}
                  />
                  {equipped && (
                    <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 rounded-full bg-[#E58A54] px-2 py-0.5 text-[10px] font-extrabold text-white shadow-xs">
                      <Check className="h-2.5 w-2.5" />
                      擺放中
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-3">
                  <div>
                    <h3 className="text-xs font-extrabold text-[#4A3B32]">
                      {item.nameZh}
                    </h3>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#867467]">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-3">
                    {equipped ? (
                      <div className="w-full rounded-xl bg-[#E9F7EF] py-1.5 text-center text-[11px] font-extrabold text-[#35805B]">
                        已佈置於房間
                      </div>
                    ) : owned ? (
                      <button
                        type="button"
                        data-testid={`equip-${item.id}`}
                        onClick={() => {
                          soundManager.playSfx('tap');
                          equipDeco(item.id);
                        }}
                        className="w-full rounded-xl bg-[#F4EAE0] py-1.5 text-xs font-extrabold text-[#5A493E] hover:bg-[#EBDDCE]"
                      >
                        換上使用
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid={`buy-${item.id}`}
                        disabled={!canAfford}
                        onClick={() => {
                          if (buyDeco(item.id)) {
                            soundManager.playSfx('coin');
                          }
                        }}
                        className="w-full rounded-xl bg-[#E58A54] py-1.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#D77B45] disabled:bg-[#DDD1C6]"
                      >
                        🪙 {item.price} 購買
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {PET_LIST.map((pet) => {
            const isComingSoon = Boolean(pet.comingSoon);
            const owned = !isComingSoon && userProfile.unlockedPets.includes(pet.id);
            const active = !isComingSoon && room.activePetSpecies === pet.id;
            const freeByLv =
              pet.unlockLevel !== undefined &&
              userProfile.level >= pet.unlockLevel;
            const price = freeByLv ? 0 : pet.price;
            const canAfford = !isComingSoon && userProfile.coins >= price;

            return (
              <div
                key={pet.id}
                className={`flex flex-col overflow-hidden rounded-3xl border-2 bg-white p-3 shadow-xs ${
                  isComingSoon
                    ? 'border-[#EFE5DA] opacity-80'
                    : 'border-[#EFE2D3]'
                }`}
              >
                <div
                  className="relative flex h-28 items-center justify-center rounded-2xl"
                  style={{ backgroundColor: pet.softBg }}
                >
                  <img
                    src={pet.sprites.RADIANT}
                    alt={pet.nameZh}
                    className={`h-24 w-24 object-contain pet-sprite-shadow ${
                      isComingSoon ? 'opacity-65 grayscale-[45%]' : ''
                    }`}
                  />
                  {isComingSoon && (
                    <span className="absolute top-1.5 right-1.5 rounded-full bg-white/90 px-2 py-0.5 text-[9px] font-extrabold text-[#867467] shadow-2xs">
                      Coming Soon
                    </span>
                  )}
                </div>
                <h3 className="mt-2.5 text-sm font-extrabold text-[#4A3B32]">
                  {pet.nameZh}
                </h3>
                <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-[#C46E35]">
                  <Sparkles className="h-3 w-3" />
                  {pet.buffTitle}
                </span>
                <div className="mt-3">
                  {isComingSoon ? (
                    <button
                      type="button"
                      disabled
                      className="w-full rounded-xl bg-[#E8DFD5] py-1.5 text-xs font-extrabold text-[#8E7A6B]"
                    >
                      即將登場
                    </button>
                  ) : active ? (
                    <div className="w-full rounded-xl bg-[#E9F7EF] py-1.5 text-center text-[11px] font-extrabold text-[#35805B]">
                      陪伴中
                    </div>
                  ) : owned ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playSfx('petPat');
                        switchActivePet(pet.id);
                      }}
                      className="w-full rounded-xl bg-[#F4EAE0] py-1.5 text-xs font-extrabold text-[#5A493E]"
                    >
                      切換陪伴
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => {
                        if (unlockPet(pet.id)) {
                          soundManager.playSfx('levelUp');
                          switchActivePet(pet.id);
                        }
                      }}
                      className="w-full rounded-xl bg-[#5BA98B] py-1.5 text-xs font-extrabold text-white disabled:bg-[#DDD1C6]"
                    >
                      {price === 0 ? '免費解鎖' : `🪙 ${price} 解鎖`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
