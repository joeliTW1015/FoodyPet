import { useState } from 'react';
import { Check, ShoppingBag, PackageMinus, Plus } from 'lucide-react';
import { DECO_LIST } from '../data/catalog';
import { soundManager } from '../lib/soundManager';
import { useFoodyPetStore } from '../store/useFoodyPetStore';
import type { DecoSlot } from '../types/models';

const TABS: { id: DecoSlot; label: string; emoji: string }[] = [
  { id: 'TOY', label: '玩具', emoji: '🧶' },
  { id: 'FACILITY', label: '設施', emoji: '🏡' },
  { id: 'FLOOR', label: '地毯盆栽', emoji: '🪴' },
  { id: 'WALL', label: '小屋背景', emoji: '🖼️' },
];

export function ShopView() {
  const userProfile = useFoodyPetStore((s) => s.userProfile);
  const room = useFoodyPetStore((s) => s.room);
  const buyDeco = useFoodyPetStore((s) => s.buyDeco);
  const equipDeco = useFoodyPetStore((s) => s.equipDeco);
  const placeItemInRoom = useFoodyPetStore((s) => s.placeItemInRoom);
  const removeItemFromRoom = useFoodyPetStore((s) => s.removeItemFromRoom);

  const [tab, setTab] = useState<DecoSlot>('TOY');

  const items = DECO_LIST.filter((d) => d.slot === tab);
  const placedItems = room.placedItems ?? [];
  const activeWallId =
    room.equippedDecos.find((d) => d.slot === 'WALL')?.decoId ??
    'wall_sunny_cream';

  return (
    <div className="storybook-paper h-full overflow-y-auto px-4 pt-4 pb-24">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-1.5 text-lg font-black text-[#4E392C]">
            <ShoppingBag className="h-5 w-5 text-[#E58A54]" />
            小屋雜貨店
          </h1>
          <p className="text-xs font-medium text-[#8C7564]">
            挑選玩具與佈置，多件物品可以一起擺進小屋喔！
          </p>
        </div>
        <div
          data-testid="shop-coin-balance"
          className="rounded-full border-[1.5px] border-[#E8C984] bg-[#FFF7DF] px-3 py-1 text-xs font-black text-[#A36A0F]"
        >
          🪙 {userProfile.coins}
        </div>
      </div>

      {/* Category Tabs */}
      <div className="storybook-card mb-4 grid grid-cols-4 gap-1 rounded-2xl p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              soundManager.playSfx('tap');
              setTab(t.id);
            }}
            className={`flex flex-col items-center rounded-xl py-1.5 text-[11px] font-black transition ${
              tab === t.id
                ? 'bg-[#FFF0E0] text-[#C86E38]'
                : 'text-[#8C7564] hover:bg-[#FAF4EC]'
            }`}
          >
            <span className="text-sm">{t.emoji}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {items.map((item) => {
          const owned = userProfile.unlockedDecos.includes(item.id);
          const isWall = item.layer === 'WALL';
          const isPlaced = isWall
            ? activeWallId === item.id
            : placedItems.some((p) => p.itemId === item.id);
          const canAfford = userProfile.coins >= item.price;

          return (
            <div
              key={item.id}
              className={`storybook-card flex flex-col overflow-hidden rounded-[1.4rem] transition ${
                isPlaced ? 'border-[#E58A54]' : ''
              }`}
            >
              <div className="relative flex h-28 items-center justify-center bg-[#FAF3E8] p-2">
                <img
                  src={item.image}
                  alt={item.nameZh}
                  className={`h-full w-full ${
                    isWall
                      ? 'rounded-xl object-cover'
                      : 'object-contain item-sprite-shadow'
                  }`}
                />
                {isPlaced && (
                  <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 rounded-full bg-[#E58A54] px-2 py-0.5 text-[10px] font-black text-white">
                    <Check className="h-2.5 w-2.5" />
                    擺放中
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between p-3">
                <div>
                  <h3 className="text-xs font-black text-[#4E392C]">
                    {item.nameZh}
                  </h3>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#8C7564]">
                    {item.description}
                  </p>
                </div>

                <div className="mt-3">
                  {!owned ? (
                    <button
                      type="button"
                      data-testid={`buy-${item.id}`}
                      disabled={!canAfford}
                      onClick={() => {
                        if (buyDeco(item.id)) {
                          soundManager.playSfx('coin');
                        }
                      }}
                      className="storybook-btn w-full rounded-xl border-[#C86E38] bg-[#E58A54] py-1.5 text-xs font-black text-white hover:bg-[#D77B45] disabled:border-[#C5B8AB] disabled:bg-[#DDD1C6]"
                    >
                      🪙 {item.price} 帶回家
                    </button>
                  ) : isWall ? (
                    isPlaced ? (
                      <div className="w-full rounded-xl bg-[#EAF8EE] py-1.5 text-center text-[11px] font-black text-[#2F7854]">
                        使用中
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid={`equip-${item.id}`}
                        onClick={() => {
                          soundManager.playSfx('tap');
                          equipDeco(item.id);
                        }}
                        className="storybook-btn w-full rounded-xl border-[#D5C2AE] bg-[#F5ECE1] py-1.5 text-xs font-black text-[#5A4537]"
                      >
                        換上背景
                      </button>
                    )
                  ) : isPlaced ? (
                    <button
                      type="button"
                      data-testid={`remove-${item.id}`}
                      onClick={() => {
                        soundManager.playSfx('tap');
                        removeItemFromRoom(item.id);
                      }}
                      className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-[#E2D2C0] bg-[#FAF4EC] py-1.5 text-[11px] font-black text-[#8C7564] hover:bg-[#F3E8DB]"
                    >
                      <PackageMinus className="h-3.5 w-3.5" />
                      收進倉庫
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid={`place-${item.id}`}
                      onClick={() => {
                        soundManager.playSfx('tap');
                        placeItemInRoom(item.id);
                      }}
                      className="storybook-btn inline-flex w-full items-center justify-center gap-1 rounded-xl border-[#4C9476] bg-[#64B091] py-1.5 text-xs font-black text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      擺進小屋
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
