export type PlanTier = 'free' | 'premium';

export type AIFeatureKey =
  | 'food_vision'
  | 'food_xray'
  | 'fitai_brain'
  | 'recipes'
  | 'menu_intelligence'
  | 'fridge_intelligence'
  | 'nutrition_reports'
  | 'voice_food'
  | 'food_swap'
  | 'food_lab'
  | 'tts';

export type NutritionSourceType =
  | 'verified_food_db'
  | 'open_food_facts'
  | 'ai_visual_estimate';

export type MealCategoryPT = 'Pequeno-almoço' | 'Almoço' | 'Jantar' | 'Lanche';

export interface NutritionEstimateBlock {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}

export interface FoodIntelligenceItem {
  id: string;
  name: string;
  quantityLabel: string;
  grams: number;
  estimated_quantity_g: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  probableIngredients: string[];
  probable_ingredients: string[];
  confidence: 'alta' | 'média' | 'baixa';
  confidence_score: number;
  plateZone: string;
  nutrition_source: NutritionSourceType;
  nutrition_matched_food?: string;
  nutrition_estimates: NutritionEstimateBlock;
}

export interface UsageLogSnapshot {
  userId: string;
  plan: PlanTier;
  feature: AIFeatureKey;
  model: string;
  dateKey: string;
  requestCountToday: number;
  dailyLimit: number;
  remainingToday: number;
  estimatedTokens: number;
  estimatedCostUsd: number;
  estimatedCostEur: number;
}

export interface FoodIntelligenceAnalysisResult {
  status: 'ok' | 'no_food_detected';
  scanId: string;
  storagePath?: string;
  imageUrl?: string;
  mealName: string;
  mealCategory: MealCategoryPT;
  foods: FoodIntelligenceItem[];
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  totalFiberG: number;
  micronutrients: Array<{ name: string; amount: string; unit: string }>;
  allergens: string[];
  nutritionalEvaluation: string;
  suggestions: string[];
  requires_user_confirmation: true;
  nutrition_summary_sources: {
    verifiedCount: number;
    openFoodFactsCount: number;
    aiEstimatedCount: number;
  };
  usage?: UsageLogSnapshot;
}

export interface UsageSummaryResponse {
  userId: string;
  plan: PlanTier;
  dateKey: string;
  monthKey: string;
  limits: {
    dailyRequests: number;
    monthlyRequests: number;
    dailyVisionScans: number;
  };
  usage: {
    dailyRequests: number;
    monthlyRequests: number;
    dailyVisionScans: number;
    estimatedTokensToday: number;
    estimatedTokensMonth: number;
    estimatedCostEurToday: number;
    estimatedCostEurMonth: number;
  };
  byFeature: Record<string, number>;
}
