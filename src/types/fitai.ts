export type MealCategory = 'Pequeno-almoço' | 'Almoço' | 'Jantar' | 'Lanche';

export type AppSection =
  | 'landing'
  | 'dashboard'
  | 'scanner'
  | 'diary'
  | 'history'
  | 'planner'
  | 'assistant'
  | 'recipes'
  | 'shopping'
  | 'barcode'
  | 'water'
  | 'compare'
  | 'favorites'
  | 'statistics'
  | 'premium'
  | 'profile'
  | 'fridge'
  | 'restaurant'
  | 'lab'
  | 'voice'
  | 'challenges'
  | 'community'
  | 'insights'
  | 'menus';

export interface FoodItem {
  id: string;
  name: string;
  quantityLabel: string;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  probableIngredients: string[];
  confidence: 'alta' | 'média' | 'baixa';
  plateZone?: string;
}

export interface Micronutrient {
  name: string;
  amount: string;
  unit: string;
}

export interface MealAnalysis {
  mealName: string;
  mealCategory: MealCategory;
  foods: FoodItem[];
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  totalFiberG: number;
  micronutrients: Micronutrient[];
  allergens: string[];
  nutritionalEvaluation: string;
  suggestions: string[];
}

export interface MealRecord extends MealAnalysis {
  id: string;
  userId: string;
  imageDataUrl?: string;
  analyzedAt: string; // ISO string
  isEdited: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoUrl?: string;
  age?: number;
  dietaryPreferences: string[];
  allergies: string[];
  wellnessGoals: string[];
  dailyCalorieTarget: number;
  dailyProteinTarget: number;
  dailyCarbsTarget: number;
  dailyFatTarget: number;
}

export interface AssistantMessage {
  id: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface RecipeIngredient {
  name: string;
  amount: string;
  swapAlternative: string;
}

export interface SmartRecipe {
  id: string;
  title: string;
  mealType: MealCategory;
  prepTimeMin: number;
  servings: number;
  description: string;
  imageUrl?: string;
  ingredients: RecipeIngredient[];
  steps: string[];
  nutritionEstimate: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  };
  allergenFreeNotes: string[];
}

export interface MealPlanSlot {
  id: string;
  mealCategory: MealCategory;
  title: string;
  prepTimeMin: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  ingredients: RecipeIngredient[];
  steps: string[];
}

export interface MealPlanDay {
  dayKey: string; // seg, ter, qua, qui, sex, sab, dom
  dayLabel: string;
  slots: MealPlanSlot[];
}

export interface MealPlanDoc {
  id: string;
  userId: string;
  weekLabel: string;
  days: MealPlanDay[];
  createdAt?: string;
  updatedAt?: string;
}

export type ShoppingCategory =
  | 'Hortícolas e Fruta'
  | 'Proteínas e Peixe'
  | 'Lacticínios e Ovos'
  | 'Cereais e Leguminosas'
  | 'Despensa e Outros';

export interface ShoppingItem {
  id: string;
  name: string;
  amount: string;
  category: ShoppingCategory;
  checked: boolean;
  sourceRecipe?: string;
}

export interface ShoppingListDoc {
  id: string;
  userId: string;
  name: string;
  items: ShoppingItem[];
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WaterLog {
  id: string;
  userId: string;
  amountMl: number;
  dateKey: string;
  loggedAt: string;
  note?: string;
}

export interface BarcodeProduct {
  barcode: string;
  name: string;
  brand: string;
  imageUrl?: string;
  servingSizeLabel?: string;
  nutriScore?: string;
  ingredientsText: string;
  allergens: string[];
  per100g: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
    saltG: number;
    sugarsG: number;
  };
  perServing?: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  };
  sourceLabel: string;
}

export interface FoodCompareEntry {
  name: string;
  ingredientsSummary: string;
  per100g: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  };
  highlights: string[];
}

export interface FoodComparisonResult {
  foodA: FoodCompareEntry;
  foodB: FoodCompareEntry;
  summary: string;
  pairingTip: string;
}

export type FavoriteItemType = 'meal' | 'recipe' | 'food' | 'product';

export interface FavoriteItem {
  id: string;
  userId: string;
  itemType: FavoriteItemType;
  title: string;
  subtitle?: string;
  collectionName: string;
  imageUrl?: string;
  refId?: string;
  barcode?: string;
  brand?: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  isDeclaredNutrition: boolean;
  ingredients: string[];
  steps: string[];
  allergens: string[];
  createdAt: string;
  updatedAt: string;
}

export interface NotificationSettings {
  mealRemindersEnabled: boolean;
  breakfastTime: string;
  lunchTime: string;
  dinnerTime: string;
  waterRemindersEnabled: boolean;
  waterIntervalHours: number;
  weeklySummaryEnabled: boolean;
  recipeSuggestionsEnabled: boolean;
}

export interface UserSettingsDoc {
  id: string;
  userId: string;
  dailyWaterTargetMl: number;
  favoriteCollections: string[];
  notifications: NotificationSettings;
  autoSaveScans: boolean;
  premiumWaitlist: boolean;
}

// --- New Advanced FitAI Capabilities ---

export type StorageLocation = 'frigorifico' | 'congelador' | 'despensa';
export type PantrySource = 'manual' | 'fridge_ai' | 'shopping';

export interface PantryItem {
  id: string;
  userId: string;
  name: string;
  quantityLabel: string;
  category: string;
  storageLocation: StorageLocation;
  expiryDate: string; // YYYY-MM-DD
  source: PantrySource;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FridgeDetectedIngredient {
  name: string;
  quantityLabel: string;
  category: string;
  storageLocation: StorageLocation;
  estimatedDaysLeft: number;
}

export interface FridgeAnalysisResult {
  summary: string;
  detectedIngredients: FridgeDetectedIngredient[];
  quickMealIdeas: Array<{
    title: string;
    description: string;
    usedIngredients: string[];
    prepTimeMin: number;
    estimatedCalories: number;
  }>;
}

export interface RestaurantDishAnalysis {
  dishName: string;
  section: string;
  estimatedCalories: number;
  estimatedProteinG: number;
  estimatedCarbsG: number;
  estimatedFatG: number;
  suitability: 'equilibrado' | 'moderado' | 'ocasional';
  detectedAllergens: string[];
  matchesUserAllergy: boolean;
  smartSwapTip: string;
  ingredientsSummary: string;
}

export interface RestaurantMenuAnalysisResult {
  restaurantNote: string;
  topRecommendations: string[];
  dishes: RestaurantDishAnalysis[];
}

export interface FoodSwapOption {
  substituteName: string;
  portionLabel: string;
  caloriesDelta: number;
  proteinDeltaG: number;
  carbsDeltaG: number;
  fatDeltaG: number;
  fiberDeltaG: number;
  reason: string;
  bestUseCase: string;
}

export interface FoodSwapResult {
  originalFood: string;
  originalSummary: string;
  swaps: FoodSwapOption[];
}

export interface FoodLabResult {
  originalDish: string;
  variantTitle: string;
  goalLabel: string;
  summary: string;
  originalEstimate: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  };
  variantEstimate: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  };
  hiddenIngredientsDetected: string[];
  keyChanges: string[];
  ingredients: RecipeIngredient[];
  steps: string[];
}

export interface IngredientDetectiveResult {
  dishName: string;
  visibleComponents: string[];
  probableHiddenIngredients: Array<{
    name: string;
    reason: string;
    impactNote: string;
    allergenRisk?: string;
  }>;
  cookingMethodEstimate: string;
  transparencyNote: string;
}

export interface ChallengeProgressDoc {
  id: string;
  userId: string;
  challengeKey: string;
  title: string;
  status: 'active' | 'completed';
  joinedAt: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommunityRecipe {
  id: string;
  authorUid: string;
  authorName: string;
  title: string;
  description: string;
  mealType: MealCategory;
  prepTimeMin: number;
  servings: number;
  ingredients: RecipeIngredient[];
  steps: string[];
  nutritionEstimate: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  };
  tags: string[];
  likesCount: number;
  likedByUids: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CustomMenuDoc {
  id: string;
  userId: string;
  title: string;
  theme: string;
  daysCount: number;
  summary: string;
  days: MealPlanDay[];
  createdAt: string;
  updatedAt: string;
}

export interface WeeklyReportMetrics {
  mealsLogged: number;
  avgCalories: number;
  avgProteinG: number;
  avgCarbsG: number;
  avgFatG: number;
  avgFiberG: number;
  avgWaterMl: number;
  uniqueFoodsCount: number;
  daysWithLogs: number;
}

export interface WeeklyReportDoc {
  id: string;
  userId: string;
  weekLabel: string;
  summary: string;
  wins: string[];
  focusAreas: string[];
  patterns: string[];
  metrics: WeeklyReportMetrics;
  createdAt: string;
}

export interface TasteRecommendationResult {
  flavorProfileSummary: string;
  recommendations: Array<{
    title: string;
    mealCategory: MealCategory;
    whyItFitsYou: string;
    estimatedCalories: number;
    estimatedProteinG: number;
    keyIngredients: string[];
  }>;
}

export interface MealMemoryResponse {
  answer: string;
  matchedMealIds: string[];
  highlights: string[];
}
