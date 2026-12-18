import type { DecoSlot, OverallPetState, PetSpeciesId } from '../types/models';

export interface PetStateSprites {
  idle1: string;
  idle2: string;
  walk1: string;
  walk2: string;
}

export interface PetCatalogItem {
  id: PetSpeciesId;
  nameZh: string;
  nameEn: string;
  tagline: string;
  description: string;
  buffTitle: string;
  buffDescription: string;
  price: number; // 0 = 免費初始寵
  unlockLevel?: number; // 達標免費自動解鎖
  comingSoon?: boolean;
  feedCelebrationText: string;
  toyExcitedText: string;
  toyDeclineFatiguedText: string;
  toyDeclineBloatedText: string;
  feedAnimation: 'carrot-spin' | 'dumbbell-pump' | 'yuzu-bubble' | 'bamboo-bounce';
  accentColor: string;
  softBg: string;
  sprites: Record<OverallPetState, string>;
  animations?: Record<OverallPetState, PetStateSprites>;
  toyExcitedSprite?: string;
}

export interface DecoCatalogItem {
  id: string;
  slot: DecoSlot;
  nameZh: string;
  description: string;
  price: number;
  image: string;
  toyActionText?: string;
  toyEmoji?: string;
}

export const PET_CATALOG: Record<PetSpeciesId, PetCatalogItem> = {
  veggie_cat: {
    id: 'veggie_cat',
    nameZh: '蔬果貓',
    nameEn: 'Veggie Cat',
    tagline: '嫩葉元氣小橘貓',
    description: '頭頂兩片嫩綠小芽的粉彩橘白貓，最喜歡新鮮蔬果與滿滿膳食纖維。',
    buffTitle: '鮮蔬代幣 +20%',
    buffDescription: '記錄含蔬果標籤（VEGGIE_FRUIT）餐點時，食光幣獎勵額外 +20%（無條件進位）。',
    price: 0,
    comingSoon: false,
    feedCelebrationText: '抱著小胡蘿蔔開心轉圈圈！',
    toyExcitedText: '喵嗚～雙爪撲撲！玩具好好玩再多晃幾下！',
    toyDeclineFatiguedText: '喵…現在沒什麼力氣跑跳，先補充點蔬果或蛋白再一起玩嘛…',
    toyDeclineBloatedText: '嗚喵…肚肚油膩脹脹的動不了，陪我喝口水恢復清爽再玩喔～',
    feedAnimation: 'carrot-spin',
    accentColor: '#E58A54',
    softBg: '#FFF2E6',
    sprites: {
      RADIANT: '/assets/pets/veggie_cat_radiant.webp',
      HEALTHY: '/assets/pets/veggie_cat_healthy.webp',
      FATIGUED: '/assets/pets/veggie_cat_fatigued.webp',
      BLOATED: '/assets/pets/veggie_cat_bloated.webp',
    },
    animations: {
      RADIANT: {
        idle1: '/assets/pets/veggie_cat_radiant.webp',
        idle2: '/assets/pets/veggie_cat_radiant_idle2.webp',
        walk1: '/assets/pets/veggie_cat_radiant_walk1.webp',
        walk2: '/assets/pets/veggie_cat_radiant_walk2.webp',
      },
      HEALTHY: {
        idle1: '/assets/pets/veggie_cat_healthy.webp',
        idle2: '/assets/pets/veggie_cat_healthy_idle2.webp',
        walk1: '/assets/pets/veggie_cat_healthy_walk1.webp',
        walk2: '/assets/pets/veggie_cat_healthy_walk2.webp',
      },
      FATIGUED: {
        idle1: '/assets/pets/veggie_cat_fatigued.webp',
        idle2: '/assets/pets/veggie_cat_fatigued_idle2.webp',
        walk1: '/assets/pets/veggie_cat_fatigued_walk1.webp',
        walk2: '/assets/pets/veggie_cat_fatigued_walk2.webp',
      },
      BLOATED: {
        idle1: '/assets/pets/veggie_cat_bloated.webp',
        idle2: '/assets/pets/veggie_cat_bloated_idle2.webp',
        walk1: '/assets/pets/veggie_cat_bloated_walk1.webp',
        walk2: '/assets/pets/veggie_cat_bloated_walk2.webp',
      },
    },
    toyExcitedSprite: '/assets/pets/veggie_cat_toy_play.webp',
  },
  fitness_dog: {
    id: 'fitness_dog',
    nameZh: '健身狗',
    nameEn: 'Fitness Dog',
    tagline: '活力頭帶元氣柴',
    description: '繫著薄荷綠運動頭帶的健美小狗，陪你一起補充優質蛋白質長肌肉！',
    buffTitle: '高蛋白代幣 +20%',
    buffDescription: '記錄高蛋白標籤（HIGH_PROTEIN）餐點時，食光幣獎勵額外 +20%（無條件進位）。',
    price: 0,
    comingSoon: false,
    feedCelebrationText: '舉起小啞鈴充血歡呼中！',
    toyExcitedText: '汪汪！太棒了來特訓玩耍吧，尾巴搖不停！',
    toyDeclineFatiguedText: '嗚…肌肉軟趴趴跑不動了，補充蛋白質或蔬果再陪我玩吧！',
    toyDeclineBloatedText: '呼…剛剛吃太油膩頭有點暈，先喝杯水恢復清爽再一起動起來！',
    feedAnimation: 'dumbbell-pump',
    accentColor: '#5BA98B',
    softBg: '#EBF8F2',
    sprites: {
      RADIANT: '/assets/pets/fitness_dog_radiant.webp',
      HEALTHY: '/assets/pets/fitness_dog_healthy.webp',
      FATIGUED: '/assets/pets/fitness_dog_fatigued.webp',
      BLOATED: '/assets/pets/fitness_dog_bloated.webp',
    },
    animations: {
      RADIANT: {
        idle1: '/assets/pets/fitness_dog_radiant.webp',
        idle2: '/assets/pets/fitness_dog_radiant_idle2.webp',
        walk1: '/assets/pets/fitness_dog_radiant_walk1.webp',
        walk2: '/assets/pets/fitness_dog_radiant_walk2.webp',
      },
      HEALTHY: {
        idle1: '/assets/pets/fitness_dog_healthy.webp',
        idle2: '/assets/pets/fitness_dog_healthy_idle2.webp',
        walk1: '/assets/pets/fitness_dog_healthy_walk1.webp',
        walk2: '/assets/pets/fitness_dog_healthy_walk2.webp',
      },
      FATIGUED: {
        idle1: '/assets/pets/fitness_dog_fatigued.webp',
        idle2: '/assets/pets/fitness_dog_fatigued_idle2.webp',
        walk1: '/assets/pets/fitness_dog_fatigued_walk1.webp',
        walk2: '/assets/pets/fitness_dog_fatigued_walk2.webp',
      },
      BLOATED: {
        idle1: '/assets/pets/fitness_dog_bloated.webp',
        idle2: '/assets/pets/fitness_dog_bloated_idle2.webp',
        walk1: '/assets/pets/fitness_dog_bloated_walk1.webp',
        walk2: '/assets/pets/fitness_dog_bloated_walk2.webp',
      },
    },
    toyExcitedSprite: '/assets/pets/fitness_dog_toy_play.webp',
  },
  hydration_capybara: {
    id: 'hydration_capybara',
    nameZh: '清泉水豚',
    nameEn: 'Hydration Capybara',
    tagline: '頭頂橘子溫泉派',
    description: '泡在暖呼呼木桶裡的淡定水豚，喝白開水與無糖茶能讓牠冒出療癒小泡泡。',
    buffTitle: '清爽回復額外 +3',
    buffDescription: '記錄白開水、無糖茶或清淡飲品時，清爽值回復額外 +3 點。',
    price: 150,
    comingSoon: true,
    feedCelebrationText: '頭頂橘子咕嚕咕嚕冒泡放鬆中～',
    toyExcitedText: '淡定地跟著玩具晃呀晃～',
    toyDeclineFatiguedText: '有點想睡覺了…',
    toyDeclineBloatedText: '想喝口冰涼白開水…',
    feedAnimation: 'yuzu-bubble',
    accentColor: '#5B9BBF',
    softBg: '#EAF5FB',
    sprites: {
      RADIANT: '/assets/pets/hydration_capybara_radiant.webp',
      HEALTHY: '/assets/pets/hydration_capybara_healthy.webp',
      FATIGUED: '/assets/pets/hydration_capybara_fatigued.webp',
      BLOATED: '/assets/pets/hydration_capybara_bloated.webp',
    },
  },
  balance_panda: {
    id: 'balance_panda',
    nameZh: '全能熊貓',
    nameEn: 'Balance Panda',
    tagline: '均衡飯糰圓滾滾',
    description: '抱著竹筍與小飯糰的療癒系熊貓，只要吃得清淡均衡就能收穫滿滿好心情。',
    buffTitle: '健康餐代幣 +15%',
    buffDescription: '記錄任意原型健康餐（無糖油負擔）時，食光幣獎勵額外 +15%（Lv.5 免費解鎖）。',
    price: 250,
    unlockLevel: 5,
    comingSoon: true,
    feedCelebrationText: '抱緊竹筍飯糰開心地搖擺！',
    toyExcitedText: '滾來滾去玩得超開心！',
    toyDeclineFatiguedText: '好想補充點竹筍青菜…',
    toyDeclineBloatedText: '肚肚圓滾滾需要喝點茶…',
    feedAnimation: 'bamboo-bounce',
    accentColor: '#7E8E6B',
    softBg: '#F1F5EC',
    sprites: {
      RADIANT: '/assets/pets/balance_panda_radiant.webp',
      HEALTHY: '/assets/pets/balance_panda_healthy.webp',
      FATIGUED: '/assets/pets/balance_panda_fatigued.webp',
      BLOATED: '/assets/pets/balance_panda_bloated.webp',
    },
  },
};

export const PET_LIST: PetCatalogItem[] = [
  PET_CATALOG.veggie_cat,
  PET_CATALOG.fitness_dog,
  PET_CATALOG.hydration_capybara,
  PET_CATALOG.balance_panda,
];

export const DECO_CATALOG: Record<string, DecoCatalogItem> = {
  // WALL
  wall_sunny_cream: {
    id: 'wall_sunny_cream',
    slot: 'WALL',
    nameZh: '暖奶油陽光小屋',
    description: '灑滿晨光與微風紗簾的溫馨奶油小屋。',
    price: 0,
    image: '/assets/rooms/wall_sunny_cream.webp',
  },
  wall_forest_tea: {
    id: 'wall_forest_tea',
    slot: 'WALL',
    nameZh: '森林抹茶窗景房',
    description: '推開窗就能看見青翠樹影的靜謐茶香房間。',
    price: 80,
    image: '/assets/rooms/wall_forest_tea.webp',
  },
  wall_sakura_breeze: {
    id: 'wall_sakura_breeze',
    slot: 'WALL',
    nameZh: '春日櫻粉陽台房',
    description: '飄落柔和櫻花花瓣的夢幻粉彩陽台小屋。',
    price: 120,
    image: '/assets/rooms/wall_sakura_breeze.webp',
  },
  wall_starry_loft: {
    id: 'wall_starry_loft',
    slot: 'WALL',
    nameZh: '靜謐星夜閣樓房',
    description: '點著暖黃小燈泡、窗外繁星閃爍的療癒閣樓。',
    price: 180,
    image: '/assets/rooms/wall_starry_loft.webp',
  },

  // FLOOR
  floor_woven_rug: {
    id: 'floor_woven_rug',
    slot: 'FLOOR',
    nameZh: '暖棕編織地毯',
    description: '踏起來鬆軟溫暖的手工圓形編織地毯（可在房間內拖曳移動）。',
    price: 0,
    image: '/assets/items/floor_woven_rug.webp',
  },
  floor_monstera_pot: {
    id: 'floor_monstera_pot',
    slot: 'FLOOR',
    nameZh: '龜背芋療癒盆栽',
    description: '幫房間增添滿滿森呼吸綠意的奶油陶盆植栽（可拖曳擺放）。',
    price: 60,
    image: '/assets/items/floor_monstera_pot.webp',
  },
  floor_cloud_mat: {
    id: 'floor_cloud_mat',
    slot: 'FLOOR',
    nameZh: '雲朵軟綿地墊',
    description: '像踩在棉花糖一樣軟綿綿的雲朵造型地墊（可拖曳擺放）。',
    price: 100,
    image: '/assets/items/floor_cloud_mat.webp',
  },
  floor_picnic_rug: {
    id: 'floor_picnic_rug',
    slot: 'FLOOR',
    nameZh: '野餐格紋地毯',
    description: '在房間也能享受陽光草地野餐氛圍的杏色格紋毯（可拖曳擺放）。',
    price: 140,
    image: '/assets/items/floor_picnic_rug.webp',
  },

  // TOY
  toy_dumbbell: {
    id: 'toy_dumbbell',
    slot: 'TOY',
    nameZh: '粉彩小啞鈴組',
    description: '輕巧可愛的薄荷粉彩小啞鈴，拖曳晃動就能逗寵物玩！',
    price: 90,
    image: '/assets/items/toy_dumbbell.webp',
    toyActionText: '一起舉起小啞鈴！嘿咻、嘿咻～',
    toyEmoji: '💪',
  },
  toy_cat_tree: {
    id: 'toy_cat_tree',
    slot: 'TOY',
    nameZh: '迷你木頭貓跳台',
    description: '附有絨球吊飾的原木小跳台，拖曳或點擊就能逗寵物互動！',
    price: 100,
    image: '/assets/items/toy_cat_tree.webp',
    toyActionText: '爬上跳台拍打毛線球，玩得好開心！',
    toyEmoji: '🧶',
  },
  toy_yoga_mat: {
    id: 'toy_yoga_mat',
    slot: 'TOY',
    nameZh: '柔和瑜珈伸展墊',
    description: '飯後伸展與深呼吸的薰衣草粉彩瑜珈墊，拖曳或點擊即可互動！',
    price: 120,
    image: '/assets/items/toy_yoga_mat.webp',
    toyActionText: '深呼吸伸個大懶腰，身體暖呼呼～',
    toyEmoji: '🧘',
  },
  toy_water_fountain: {
    id: 'toy_water_fountain',
    slot: 'TOY',
    nameZh: '流動飲水噴泉',
    description: '發出輕柔流水聲的陶瓷小噴泉，提醒你多喝水保持清爽！',
    price: 180,
    image: '/assets/items/toy_water_fountain.webp',
    toyActionText: '咕嚕咕嚕喝一口冰涼好水，超清爽！',
    toyEmoji: '💧',
  },
};

export const DECO_LIST: DecoCatalogItem[] = Object.values(DECO_CATALOG);
