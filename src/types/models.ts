export type FrequencyTier = 'HIGH' | 'MEDIUM' | 'LOW';
export type PetSpeciesId =
  | 'veggie_cat'
  | 'fitness_dog'
  | 'hydration_capybara'
  | 'balance_panda';
export type OverallPetState = 'RADIANT' | 'HEALTHY' | 'FATIGUED' | 'BLOATED';

export type DietaryGoal = 'VEGGIE' | 'PROTEIN' | 'LOW_SUGAR';

export type CategoryTag =
  | 'VEGGIE_FRUIT'
  | 'HIGH_PROTEIN'
  | 'WHOLE_GRAIN'
  | 'HIGH_SUGAR'
  | 'DEEP_FRIED'
  | 'ULTRA_PROCESSED'
  | 'WATER_CLEAN';

export type DecoSlot = 'WALL' | 'FLOOR' | 'TOY' | 'FACILITY';

export interface UserProfile {
  uid: string;
  displayName: string;
  level: number;
  xp: number;
  coins: number; // FoodyCoins
  frequencyTier: FrequencyTier; // HIGH=3, MEDIUM=1, LOW=0.5
  dietaryGoals: DietaryGoal[];
  unlockedPets: PetSpeciesId[];
  unlockedDecos: string[];
  dailyFeedCount: number;
  lastFeedDate: string; // YYYY-MM-DD
}

export interface MemberSubPool {
  uid: string;
  displayName: string;
  frequencyTier: FrequencyTier;
  weight: number; // 平方根平滑權重，總和為 1
  vitality: number; // 0-100
  muscle: number; // 0-100
  purity: number; // 0-100
  lastUpdatedAt: number; // Unix timestamp (ms)
  isSimulated?: boolean;
}

export interface EquippedDeco {
  slot: DecoSlot;
  decoId: string;
}

export interface AggregatedStats {
  vitality: number;
  muscle: number;
  purity: number;
  overallState: OverallPetState;
}

export interface RoomCoordinate {
  x: number; // percentage 0..100
  y: number; // percentage from bottom 0..100
}

export interface PlacedRoomItem {
  instanceId: string;
  itemId: string;
  x: number; // floor percentage 12..88
  y: number; // floor percentage from bottom 4..26
}

export interface PetRoomState {
  roomId: string;
  mode: 'SOLO' | 'COOP';
  activePetSpecies: PetSpeciesId;
  petName: string;
  equippedDecos: EquippedDeco[];
  placedItems?: PlacedRoomItem[];
  decoPositions?: Partial<Record<'FLOOR' | 'TOY', RoomCoordinate>>;
  members: Record<string, MemberSubPool>;
  aggregatedStats: AggregatedStats;
  lastRewardSettledAt: number;
  pendingChestCoins: number;
}

export interface NutritionOverrideInput {
  caloriesKcal?: number;
  proteinGrams?: number;
  sugarGrams?: number;
  fatGrams?: number;
  veggieServings?: number;
}

export interface MealNutrition {
  caloriesKcal: number;
  proteinGrams: number;
  sugarGrams: number;
  fatGrams: number;
  veggieServings: number;
  isOverrideApplied: boolean;
}

export interface HealthAssessment {
  junkFoodSeverity: 0 | 1 | 2 | 3;
  isCleanHydration: boolean;
}

export interface MealAnalysisResult {
  foodName: string;
  categoryTags: CategoryTag[];
  nutrition: MealNutrition;
  healthAssessment: HealthAssessment;
  petReactionText: string;
}

export interface MealDelta {
  vitality: number;
  muscle: number;
  purity: number;
  capybaraPurityBonus: number;
}

export interface FeedRewardResult {
  baseCoins: number;
  balancedBonus: number;
  petBuffApplied: boolean;
  petBuffLabel: string | null;
  totalCoins: number;
  xpGained: number;
  dailyCapReached: boolean;
}

export interface MealLogEntry {
  id: string;
  timestamp: number;
  dateStr: string; // YYYY-MM-DD
  photoId?: string;
  userNote?: string;
  portionMultiplier: 0.5 | 1 | 1.5;
  analysis: MealAnalysisResult;
  delta: MealDelta;
  reward: FeedRewardResult;
  activePetSpecies: PetSpeciesId;
  actorName: string;
  isDemoMode: boolean;
}

export interface AudioSettings {
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  bgmVolume: number;
}

export interface NotificationSettings {
  enabled: boolean;
  lastRemindedAt: number;
}
