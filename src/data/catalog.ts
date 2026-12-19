import type {
  DecoSlot,
  OverallPetState,
  PetSpeciesId,
  RoomCoordinate,
} from '../types/models';

export interface PetStateSprites {
  idle1: string;
  idle2: string;
  walk1: string;
  walk2: string;
  walk3: string;
  walk4: string;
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
  unlockLevel?: number;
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

export type ItemInteractionMotion =
  | 'roll'
  | 'bounce'
  | 'wiggle'
  | 'spin'
  | 'perch'
  | 'sip'
  | 'stretch'
  | 'workout';

export interface ItemInteractionProfile {
  kind: 'TOY' | 'FACILITY';
  motionStyle: ItemInteractionMotion;
  itemAnimClass: string;
  /** 玩具需要健康狀態才會興奮玩耍；部分舒緩設施即使疲倦/脹氣也能溫柔使用 */
  requiresHealthyForExcitement: boolean;
  /** 預留給未來每種玩具與設施各自專屬寵物互動幀的擴充鍵 */
  customPetSpriteKey?: string;
  actionText: string;
  gentleUnhealthyText?: string;
  emoji: string;
}

export interface DecoCatalogItem {
  id: string;
  slot: DecoSlot;
  layer: 'WALL' | 'RUG' | 'STANDING';
  nameZh: string;
  description: string;
  price: number;
  image: string;
  /** 物件在前景基準高度（px），再乘上 2.5D 地板深度縮放 */
  baseHeightPx: number;
  /** 地板防重疊碰撞半徑（百分比） */
  footprint: { rx: number; ry: number };
  defaultSpot: RoomCoordinate;
  interaction?: ItemInteractionProfile;
}

export const PET_CATALOG: Record<PetSpeciesId, PetCatalogItem> = {
  veggie_cat: {
    id: 'veggie_cat',
    nameZh: '蔬果貓',
    nameEn: 'Veggie Cat',
    tagline: '嫩葉元氣小橘貓',
    description: '頭頂嫩綠小芽的暖暖橘白貓，最喜歡新鮮蔬果與滿滿元氣。',
    buffTitle: '鮮蔬獎勵 +20%',
    buffDescription: '記錄蔬果餐點時，食光幣獎勵額外 +20%。',
    price: 0,
    comingSoon: false,
    feedCelebrationText: '抱著小胡蘿蔔開心轉圈圈！',
    toyExcitedText: '喵嗚～雙爪撲撲！好好玩再多陪我玩一下嘛！',
    toyDeclineFatiguedText: '喵…現在沒什麼力氣跑跳，補充點蔬果或蛋白再玩好嗎？',
    toyDeclineBloatedText: '嗚喵…肚肚脹脹的跑不動，喝口水清爽一下再陪你玩～',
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
        walk3: '/assets/pets/veggie_cat_radiant_walk3.webp',
        walk4: '/assets/pets/veggie_cat_radiant_walk4.webp',
      },
      HEALTHY: {
        idle1: '/assets/pets/veggie_cat_healthy.webp',
        idle2: '/assets/pets/veggie_cat_healthy_idle2.webp',
        walk1: '/assets/pets/veggie_cat_healthy_walk1.webp',
        walk2: '/assets/pets/veggie_cat_healthy_walk2.webp',
        walk3: '/assets/pets/veggie_cat_healthy_walk3.webp',
        walk4: '/assets/pets/veggie_cat_healthy_walk4.webp',
      },
      FATIGUED: {
        idle1: '/assets/pets/veggie_cat_fatigued.webp',
        idle2: '/assets/pets/veggie_cat_fatigued_idle2.webp',
        walk1: '/assets/pets/veggie_cat_fatigued_walk1.webp',
        walk2: '/assets/pets/veggie_cat_fatigued_walk2.webp',
        walk3: '/assets/pets/veggie_cat_fatigued_walk3.webp',
        walk4: '/assets/pets/veggie_cat_fatigued_walk4.webp',
      },
      BLOATED: {
        idle1: '/assets/pets/veggie_cat_bloated.webp',
        idle2: '/assets/pets/veggie_cat_bloated_idle2.webp',
        walk1: '/assets/pets/veggie_cat_bloated_walk1.webp',
        walk2: '/assets/pets/veggie_cat_bloated_walk2.webp',
        walk3: '/assets/pets/veggie_cat_bloated_walk3.webp',
        walk4: '/assets/pets/veggie_cat_bloated_walk4.webp',
      },
    },
    toyExcitedSprite: '/assets/pets/veggie_cat_toy_play.webp',
  },
  fitness_dog: {
    id: 'fitness_dog',
    nameZh: '健身狗',
    nameEn: 'Fitness Dog',
    tagline: '活力頭帶元氣柴',
    description: '戴著薄荷頭帶的元氣柴柴，最愛陪你一起吃優質蛋白動起來！',
    buffTitle: '蛋白獎勵 +20%',
    buffDescription: '記錄高蛋白餐點時，食光幣獎勵額外 +20%。',
    price: 0,
    comingSoon: false,
    feedCelebrationText: '舉起小啞鈴開心地歡呼！',
    toyExcitedText: '汪汪！太棒了快丟過來，尾巴搖不停！',
    toyDeclineFatiguedText: '嗚…軟趴趴沒力氣奔跑，補充點營養再一起玩吧！',
    toyDeclineBloatedText: '呼…肚肚油膩膩有點暈，先喝杯水恢復清爽再玩喔！',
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
        walk3: '/assets/pets/fitness_dog_radiant_walk3.webp',
        walk4: '/assets/pets/fitness_dog_radiant_walk4.webp',
      },
      HEALTHY: {
        idle1: '/assets/pets/fitness_dog_healthy.webp',
        idle2: '/assets/pets/fitness_dog_healthy_idle2.webp',
        walk1: '/assets/pets/fitness_dog_healthy_walk1.webp',
        walk2: '/assets/pets/fitness_dog_healthy_walk2.webp',
        walk3: '/assets/pets/fitness_dog_healthy_walk3.webp',
        walk4: '/assets/pets/fitness_dog_healthy_walk4.webp',
      },
      FATIGUED: {
        idle1: '/assets/pets/fitness_dog_fatigued.webp',
        idle2: '/assets/pets/fitness_dog_fatigued_idle2.webp',
        walk1: '/assets/pets/fitness_dog_fatigued_walk1.webp',
        walk2: '/assets/pets/fitness_dog_fatigued_walk2.webp',
        walk3: '/assets/pets/fitness_dog_fatigued_walk3.webp',
        walk4: '/assets/pets/fitness_dog_fatigued_walk4.webp',
      },
      BLOATED: {
        idle1: '/assets/pets/fitness_dog_bloated.webp',
        idle2: '/assets/pets/fitness_dog_bloated_idle2.webp',
        walk1: '/assets/pets/fitness_dog_bloated_walk1.webp',
        walk2: '/assets/pets/fitness_dog_bloated_walk2.webp',
        walk3: '/assets/pets/fitness_dog_bloated_walk3.webp',
        walk4: '/assets/pets/fitness_dog_bloated_walk4.webp',
      },
    },
    toyExcitedSprite: '/assets/pets/fitness_dog_toy_play.webp',
  },
  hydration_capybara: {
    id: 'hydration_capybara',
    nameZh: '清泉水豚',
    nameEn: 'Hydration Capybara',
    tagline: '頭頂橘子溫泉派',
    description: '泡在暖呼呼木桶裡的淡定水豚，頭頂橘子陪你一起補水保持清爽。',
    buffTitle: '清爽回復 +3',
    buffDescription: '喝水與無糖茶時，額外增加清爽值。',
    price: 150,
    comingSoon: false,
    feedCelebrationText: '頭頂橘子咕嚕冒泡放鬆中～',
    toyExcitedText: '淡定地跟著晃呀晃，水花都噴起來了～',
    toyDeclineFatiguedText: '有點想打盹了…先喝口好水補充精神吧。',
    toyDeclineBloatedText: '肚肚有點脹，想喝口清涼好水清爽一下…',
    feedAnimation: 'yuzu-bubble',
    accentColor: '#5B9BBF',
    softBg: '#EAF5FB',
    sprites: {
      RADIANT: '/assets/pets/hydration_capybara_radiant.webp',
      HEALTHY: '/assets/pets/hydration_capybara_healthy.webp',
      FATIGUED: '/assets/pets/hydration_capybara_fatigued.webp',
      BLOATED: '/assets/pets/hydration_capybara_bloated.webp',
    },
    animations: {
      RADIANT: {
        idle1: '/assets/pets/hydration_capybara_radiant.webp',
        idle2: '/assets/pets/hydration_capybara_radiant_idle2.webp',
        walk1: '/assets/pets/hydration_capybara_radiant_walk1.webp',
        walk2: '/assets/pets/hydration_capybara_radiant_walk2.webp',
        walk3: '/assets/pets/hydration_capybara_radiant_walk3.webp',
        walk4: '/assets/pets/hydration_capybara_radiant_walk4.webp',
      },
      HEALTHY: {
        idle1: '/assets/pets/hydration_capybara_healthy.webp',
        idle2: '/assets/pets/hydration_capybara_healthy_idle2.webp',
        walk1: '/assets/pets/hydration_capybara_healthy_walk1.webp',
        walk2: '/assets/pets/hydration_capybara_healthy_walk2.webp',
        walk3: '/assets/pets/hydration_capybara_healthy_walk3.webp',
        walk4: '/assets/pets/hydration_capybara_healthy_walk4.webp',
      },
      FATIGUED: {
        idle1: '/assets/pets/hydration_capybara_fatigued.webp',
        idle2: '/assets/pets/hydration_capybara_fatigued_idle2.webp',
        walk1: '/assets/pets/hydration_capybara_fatigued_walk1.webp',
        walk2: '/assets/pets/hydration_capybara_fatigued_walk2.webp',
        walk3: '/assets/pets/hydration_capybara_fatigued_walk3.webp',
        walk4: '/assets/pets/hydration_capybara_fatigued_walk4.webp',
      },
      BLOATED: {
        idle1: '/assets/pets/hydration_capybara_bloated.webp',
        idle2: '/assets/pets/hydration_capybara_bloated_idle2.webp',
        walk1: '/assets/pets/hydration_capybara_bloated_walk1.webp',
        walk2: '/assets/pets/hydration_capybara_bloated_walk2.webp',
        walk3: '/assets/pets/hydration_capybara_bloated_walk3.webp',
        walk4: '/assets/pets/hydration_capybara_bloated_walk4.webp',
      },
    },
    toyExcitedSprite: '/assets/pets/hydration_capybara_toy_play.webp',
  },
  balance_panda: {
    id: 'balance_panda',
    nameZh: '全能熊貓',
    nameEn: 'Balance Panda',
    tagline: '均衡飯糰圓滾滾',
    description: '抱著竹筍與飯糰的圓滾滾熊貓，最愛陪你吃得均衡又開心。',
    buffTitle: '健康餐 +15%',
    buffDescription: '記錄清淡均衡餐時，食光幣獎勵額外 +15%。',
    price: 250,
    unlockLevel: 5,
    comingSoon: false,
    feedCelebrationText: '抱緊竹筍飯糰開心地搖擺！',
    toyExcitedText: '抱著竹筍滾來滾去，玩得超開心！',
    toyDeclineFatiguedText: '好想吃點鮮脆竹筍補充元氣…',
    toyDeclineBloatedText: '肚肚圓滾滾的，先喝點茶清爽一下…',
    feedAnimation: 'bamboo-bounce',
    accentColor: '#7E8E6B',
    softBg: '#F1F5EC',
    sprites: {
      RADIANT: '/assets/pets/balance_panda_radiant.webp',
      HEALTHY: '/assets/pets/balance_panda_healthy.webp',
      FATIGUED: '/assets/pets/balance_panda_fatigued.webp',
      BLOATED: '/assets/pets/balance_panda_bloated.webp',
    },
    animations: {
      RADIANT: {
        idle1: '/assets/pets/balance_panda_radiant.webp',
        idle2: '/assets/pets/balance_panda_radiant_idle2.webp',
        walk1: '/assets/pets/balance_panda_radiant_walk1.webp',
        walk2: '/assets/pets/balance_panda_radiant_walk2.webp',
        walk3: '/assets/pets/balance_panda_radiant_walk3.webp',
        walk4: '/assets/pets/balance_panda_radiant_walk4.webp',
      },
      HEALTHY: {
        idle1: '/assets/pets/balance_panda_healthy.webp',
        idle2: '/assets/pets/balance_panda_healthy_idle2.webp',
        walk1: '/assets/pets/balance_panda_healthy_walk1.webp',
        walk2: '/assets/pets/balance_panda_healthy_walk2.webp',
        walk3: '/assets/pets/balance_panda_healthy_walk3.webp',
        walk4: '/assets/pets/balance_panda_healthy_walk4.webp',
      },
      FATIGUED: {
        idle1: '/assets/pets/balance_panda_fatigued.webp',
        idle2: '/assets/pets/balance_panda_fatigued_idle2.webp',
        walk1: '/assets/pets/balance_panda_fatigued_walk1.webp',
        walk2: '/assets/pets/balance_panda_fatigued_walk2.webp',
        walk3: '/assets/pets/balance_panda_fatigued_walk3.webp',
        walk4: '/assets/pets/balance_panda_fatigued_walk4.webp',
      },
      BLOATED: {
        idle1: '/assets/pets/balance_panda_bloated.webp',
        idle2: '/assets/pets/balance_panda_bloated_idle2.webp',
        walk1: '/assets/pets/balance_panda_bloated_walk1.webp',
        walk2: '/assets/pets/balance_panda_bloated_walk2.webp',
        walk3: '/assets/pets/balance_panda_bloated_walk3.webp',
        walk4: '/assets/pets/balance_panda_bloated_walk4.webp',
      },
    },
    toyExcitedSprite: '/assets/pets/balance_panda_toy_play.webp',
  },
};

export const PET_LIST: PetCatalogItem[] = [
  PET_CATALOG.veggie_cat,
  PET_CATALOG.fitness_dog,
  PET_CATALOG.hydration_capybara,
  PET_CATALOG.balance_panda,
];

export const DECO_CATALOG: Record<string, DecoCatalogItem> = {
  // === 1. WALL (4款統一正面透視水彩房間) ===
  wall_sunny_cream: {
    id: 'wall_sunny_cream',
    slot: 'WALL',
    layer: 'WALL',
    nameZh: '暖奶油陽光小屋',
    description: '灑滿晨光與微風紗簾的溫馨奶油小屋。',
    price: 0,
    image: '/assets/rooms/wall_sunny_cream.webp',
    baseHeightPx: 0,
    footprint: { rx: 0, ry: 0 },
    defaultSpot: { x: 50, y: 0 },
  },
  wall_forest_tea: {
    id: 'wall_forest_tea',
    slot: 'WALL',
    layer: 'WALL',
    nameZh: '森林抹茶窗景房',
    description: '窗外滿是青翠樹影的靜謐茶香小屋。',
    price: 80,
    image: '/assets/rooms/wall_forest_tea_v2.webp',
    baseHeightPx: 0,
    footprint: { rx: 0, ry: 0 },
    defaultSpot: { x: 50, y: 0 },
  },
  wall_sakura_breeze: {
    id: 'wall_sakura_breeze',
    slot: 'WALL',
    layer: 'WALL',
    nameZh: '春日櫻粉窗景房',
    description: '飄著粉嫩櫻花微風的春日窗景小屋。',
    price: 120,
    image: '/assets/rooms/wall_sakura_breeze_v2.webp',
    baseHeightPx: 0,
    footprint: { rx: 0, ry: 0 },
    defaultSpot: { x: 50, y: 0 },
  },
  wall_starry_loft: {
    id: 'wall_starry_loft',
    slot: 'WALL',
    layer: 'WALL',
    nameZh: '靜謐星夜小屋',
    description: '掛著暖黃小串燈、窗外彎月星空的夜晚小屋。',
    price: 180,
    image: '/assets/rooms/wall_starry_loft_v2.webp',
    baseHeightPx: 0,
    footprint: { rx: 0, ry: 0 },
    defaultSpot: { x: 50, y: 0 },
  },

  // === 2. FLOOR (地毯與植栽佈置，支援多件同時擺放) ===
  floor_woven_rug: {
    id: 'floor_woven_rug',
    slot: 'FLOOR',
    layer: 'RUG',
    nameZh: '暖棕編織地毯',
    description: '踏起來鬆軟溫暖的手工圓形編織地毯。',
    price: 0,
    image: '/assets/items/floor_woven_rug.webp',
    baseHeightPx: 92,
    footprint: { rx: 22, ry: 8 },
    defaultSpot: { x: 50, y: 8 },
  },
  floor_monstera_pot: {
    id: 'floor_monstera_pot',
    slot: 'FLOOR',
    layer: 'STANDING',
    nameZh: '龜背芋盆栽',
    description: '幫房間增添森呼吸綠意的奶油陶盆植栽。',
    price: 60,
    image: '/assets/items/floor_monstera_pot.webp',
    baseHeightPx: 94,
    footprint: { rx: 9, ry: 4 },
    defaultSpot: { x: 20, y: 22 },
  },
  floor_cloud_mat: {
    id: 'floor_cloud_mat',
    slot: 'FLOOR',
    layer: 'RUG',
    nameZh: '雲朵軟地墊',
    description: '軟綿綿的雲朵造型絨毛地墊。',
    price: 100,
    image: '/assets/items/floor_cloud_mat.webp',
    baseHeightPx: 92,
    footprint: { rx: 22, ry: 8 },
    defaultSpot: { x: 35, y: 12 },
  },
  floor_picnic_rug: {
    id: 'floor_picnic_rug',
    slot: 'FLOOR',
    layer: 'RUG',
    nameZh: '野餐格紋地毯',
    description: '陽光午後氛圍的杏色格紋野餐毯。',
    price: 140,
    image: '/assets/items/floor_picnic_rug.webp',
    baseHeightPx: 96,
    footprint: { rx: 24, ry: 9 },
    defaultSpot: { x: 60, y: 10 },
  },

  // === 3. TOY (真正能抓、滾、追、撲的互動玩具！寵物健康時會主動找來玩) ===
  toy_yarn_ball: {
    id: 'toy_yarn_ball',
    slot: 'TOY',
    layer: 'STANDING',
    nameZh: '粉彩毛線球',
    description: '滾來滾去最受歡迎的珊瑚粉毛線球！',
    price: 60,
    image: '/assets/items/toy_yarn_ball.webp',
    baseHeightPx: 54,
    footprint: { rx: 7, ry: 3.5 },
    defaultSpot: { x: 74, y: 10 },
    interaction: {
      kind: 'TOY',
      motionStyle: 'roll',
      itemAnimClass: 'animate-toy-roll',
      requiresHealthyForExcitement: true,
      customPetSpriteKey: 'toy_yarn',
      actionText: '拍拍毛線球滾來滾去，追得超起勁！',
      emoji: '🧶',
    },
  },
  toy_bouncy_ball: {
    id: 'toy_bouncy_ball',
    slot: 'TOY',
    layer: 'STANDING',
    nameZh: '彩虹彈力球',
    description: '輕輕一碰就會高高彈起的繽紛小球！',
    price: 80,
    image: '/assets/items/toy_bouncy_ball.webp',
    baseHeightPx: 50,
    footprint: { rx: 7, ry: 3.5 },
    defaultSpot: { x: 30, y: 9 },
    interaction: {
      kind: 'TOY',
      motionStyle: 'bounce',
      itemAnimClass: 'animate-toy-bounce',
      requiresHealthyForExcitement: true,
      customPetSpriteKey: 'toy_ball',
      actionText: '啵啵啵！跟著彈力球跳高高接住啦！',
      emoji: '⚽',
    },
  },
  toy_feather_wand: {
    id: 'toy_feather_wand',
    slot: 'TOY',
    layer: 'STANDING',
    nameZh: '羽毛逗趣棒',
    description: '綁著柔彩羽毛與小鈴鐺的搖搖逗趣棒。',
    price: 100,
    image: '/assets/items/toy_feather_wand.webp',
    baseHeightPx: 76,
    footprint: { rx: 8, ry: 3.5 },
    defaultSpot: { x: 78, y: 16 },
    interaction: {
      kind: 'TOY',
      motionStyle: 'wiggle',
      itemAnimClass: 'animate-toy-wiggle',
      requiresHealthyForExcitement: true,
      customPetSpriteKey: 'toy_wand',
      actionText: '叮鈴鈴～猛力飛撲抓住飄動的小羽毛！',
      emoji: '🪶',
    },
  },
  toy_soft_frisbee: {
    id: 'toy_soft_frisbee',
    slot: 'TOY',
    layer: 'STANDING',
    nameZh: '薄荷軟飛盤',
    description: '印著可愛肉球圖案的柔軟飛盤！',
    price: 110,
    image: '/assets/items/toy_soft_frisbee.webp',
    baseHeightPx: 58,
    footprint: { rx: 8, ry: 3.5 },
    defaultSpot: { x: 26, y: 15 },
    interaction: {
      kind: 'TOY',
      motionStyle: 'spin',
      itemAnimClass: 'animate-toy-spin',
      requiresHealthyForExcitement: true,
      customPetSpriteKey: 'toy_frisbee',
      actionText: '咻——一個飛撲穩穩接住軟飛盤！',
      emoji: '🥏',
    },
  },

  // === 4. FACILITY (小屋設施：跳台、飲水噴泉、伸展墊、訓練角) ===
  fac_cat_tree: {
    id: 'fac_cat_tree',
    slot: 'FACILITY',
    layer: 'STANDING',
    nameZh: '原木貓跳台',
    description: '可以磨爪、登高看窗外風景的小木跳台。',
    price: 120,
    image: '/assets/items/toy_cat_tree.webp',
    baseHeightPx: 116,
    footprint: { rx: 11, ry: 4.5 },
    defaultSpot: { x: 82, y: 23 },
    interaction: {
      kind: 'FACILITY',
      motionStyle: 'perch',
      itemAnimClass: 'animate-facility-pulse',
      requiresHealthyForExcitement: true,
      customPetSpriteKey: 'fac_cat_tree',
      actionText: '蹭蹭原木跳台，眺望窗外好愜意～',
      emoji: '🪵',
    },
  },
  fac_water_fountain: {
    id: 'fac_water_fountain',
    slot: 'FACILITY',
    layer: 'STANDING',
    nameZh: '陶瓷飲水噴泉',
    description: '潺潺流水聲的飲水小噴泉，隨時補口好水。',
    price: 160,
    image: '/assets/items/toy_water_fountain.webp',
    baseHeightPx: 74,
    footprint: { rx: 9, ry: 4 },
    defaultSpot: { x: 22, y: 20 },
    interaction: {
      kind: 'FACILITY',
      motionStyle: 'sip',
      itemAnimClass: 'animate-facility-pulse',
      requiresHealthyForExcitement: false,
      customPetSpriteKey: 'fac_water',
      actionText: '咕嚕咕嚕喝了一口冰涼好水，真清爽！',
      gentleUnhealthyText: '慢慢舔了幾口涼水，肚肚舒服一點囉💧',
      emoji: '💧',
    },
  },
  fac_yoga_mat: {
    id: 'fac_yoga_mat',
    slot: 'FACILITY',
    layer: 'RUG',
    nameZh: '柔和伸展墊',
    description: '飯後伸個懶腰或趴著小憩的軟軟伸展墊。',
    price: 110,
    image: '/assets/items/toy_yoga_mat.webp',
    baseHeightPx: 84,
    footprint: { rx: 16, ry: 6 },
    defaultSpot: { x: 64, y: 18 },
    interaction: {
      kind: 'FACILITY',
      motionStyle: 'stretch',
      itemAnimClass: 'animate-facility-pulse',
      requiresHealthyForExcitement: false,
      customPetSpriteKey: 'fac_mat',
      actionText: '在伸展墊上深深伸個大懶腰，暖呼呼～',
      gentleUnhealthyText: '趴在軟墊上先喘口氣休息一下…',
      emoji: '🧘',
    },
  },
  fac_dumbbell: {
    id: 'fac_dumbbell',
    slot: 'FACILITY',
    layer: 'STANDING',
    nameZh: '迷你運動角',
    description: '擺放粉彩小啞鈴的輕量健身小角落。',
    price: 90,
    image: '/assets/items/toy_dumbbell.webp',
    baseHeightPx: 62,
    footprint: { rx: 9, ry: 4 },
    defaultSpot: { x: 76, y: 21 },
    interaction: {
      kind: 'FACILITY',
      motionStyle: 'workout',
      itemAnimClass: 'animate-facility-pulse',
      requiresHealthyForExcitement: true,
      customPetSpriteKey: 'fac_dumbbell',
      actionText: '嘿咻嘿咻！做兩組輕量伸展充滿活力！',
      emoji: '💪',
    },
  },
};

export const DECO_LIST: DecoCatalogItem[] = Object.values(DECO_CATALOG);
