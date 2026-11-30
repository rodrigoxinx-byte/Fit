import { auth } from '../lib/firebase';
import type {
  BarcodeProduct,
  FoodComparisonResult,
  FoodLabResult,
  FoodSwapResult,
  FridgeAnalysisResult,
  IngredientDetectiveResult,
  MealAnalysis,
  MealMemoryResponse,
  MealPlanDay,
  MealRecord,
  RestaurantMenuAnalysisResult,
  SmartRecipe,
  TasteRecommendationResult,
  WeeklyReportMetrics,
} from '../types/fitai';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (auth.currentUser) {
    try {
      const token = await auth.currentUser.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    } catch {
      // Proceed without token if refresh fails
    }
  }
  return headers;
}

export async function analyzeMealImage(params: {
  imageBase64: string;
  mimeType: string;
  note?: string;
  userAllergies?: string[];
  dietaryPreferences?: string[];
}): Promise<MealAnalysis> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/analyze-meal', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Erro ao analisar a fotografia da refeição.');
  }
  return data as MealAnalysis;
}

export async function askNutritionAssistant(params: {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  userContext: {
    displayName?: string;
    allergies?: string[];
    dietaryPreferences?: string[];
    wellnessGoals?: string[];
    recentMealsSummary?: string;
  };
}): Promise<string> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/assistant', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Não foi possível obter resposta do AI Food Coach.');
  }
  return String(data.reply || '');
}

export async function analyzeEatingPatterns(params: {
  meals: MealRecord[];
  userContext: {
    displayName?: string;
    allergies?: string[];
    dietaryPreferences?: string[];
    wellnessGoals?: string[];
    dailyCalorieTarget?: number;
    dailyProteinTarget?: number;
  };
}): Promise<string> {
  const headers = await getAuthHeaders();
  const mealsSummary = params.meals.slice(0, 20).map((m) => ({
    mealName: m.mealName,
    mealCategory: m.mealCategory,
    analyzedAt: m.analyzedAt,
    calories: m.totalCalories,
    proteinG: m.totalProteinG,
    carbsG: m.totalCarbsG,
    fatG: m.totalFatG,
    fiberG: m.totalFiberG,
    foods: m.foods.map((f) => f.name),
  }));

  const res = await fetch('/api/coach/analyze-patterns', {
    method: 'POST',
    headers,
    body: JSON.stringify({ mealsSummary, userContext: params.userContext }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Não foi possível analisar os padrões alimentares.');
  }
  return String(data.analysis || '');
}

export async function suggestSmartRecipes(params: {
  query: string;
  mealType?: string;
  maxPrepTimeMin?: number;
  allergies?: string[];
  dietaryPreferences?: string[];
  wellnessGoals?: string[];
}): Promise<SmartRecipe[]> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/recipes/suggest', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Não foi possível gerar sugestões de receitas.');
  }
  return Array.isArray(data.recipes) ? (data.recipes as SmartRecipe[]) : [];
}

export async function generateWeeklyMealPlan(params: {
  focus?: string;
  allergies?: string[];
  dietaryPreferences?: string[];
  dailyCalorieTarget?: number;
  dailyProteinTarget?: number;
}): Promise<{ weekLabel: string; days: MealPlanDay[] }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/meal-plan', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Não foi possível gerar o plano semanal.');
  }
  return {
    weekLabel: String(data.weekLabel || 'Semana Equilibrada'),
    days: Array.isArray(data.days) ? (data.days as MealPlanDay[]) : [],
  };
}

export async function compareTwoFoods(params: {
  foodA: string;
  foodB: string;
}): Promise<FoodComparisonResult> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/food-compare', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Não foi possível comparar os alimentos.');
  }
  return data as FoodComparisonResult;
}

export async function lookupBarcodeProduct(code: string): Promise<BarcodeProduct> {
  const cleanCode = code.trim();
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/barcode/${encodeURIComponent(cleanCode)}`, {
    method: 'GET',
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Produto não encontrado para este código de barras.');
  }
  return data.product as BarcodeProduct;
}

export async function analyzeFridgePhoto(params: {
  imageBase64: string;
  mimeType: string;
  allergies?: string[];
  dietaryPreferences?: string[];
}): Promise<FridgeAnalysisResult> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/fridge-analyze', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erro ao analisar fotografia do frigorífico.');
  return data as FridgeAnalysisResult;
}

export async function analyzeRestaurantMenu(params: {
  imageBase64?: string;
  mimeType?: string;
  menuText?: string;
  allergies?: string[];
  dietaryPreferences?: string[];
  wellnessGoals?: string[];
}): Promise<RestaurantMenuAnalysisResult> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/restaurant-menu', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erro ao analisar ementa do restaurante.');
  return data as RestaurantMenuAnalysisResult;
}

export async function analyzeVoiceFood(params: {
  audioBase64?: string;
  audioMimeType?: string;
  transcriptText?: string;
  allergies?: string[];
}): Promise<{ transcript: string; analysis: MealAnalysis }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/voice-food', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erro ao processar registo alimentar por voz.');
  return data as { transcript: string; analysis: MealAnalysis };
}

export async function suggestFoodSwaps(params: {
  foodName: string;
  goalFocus?: string;
  allergies?: string[];
}): Promise<FoodSwapResult> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/food-swap', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erro ao gerar substituições inteligentes.');
  return data as FoodSwapResult;
}

export async function runFoodLab(params: {
  dishName: string;
  transformationGoal?: string;
  allergies?: string[];
}): Promise<FoodLabResult> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/food-lab', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erro ao gerar experiência no AI Food Lab.');
  return data as FoodLabResult;
}

export async function runIngredientDetective(params: {
  dishDescription?: string;
  imageBase64?: string;
  mimeType?: string;
}): Promise<IngredientDetectiveResult> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ingredient-detective', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erro no Ingredient Detective.');
  return data as IngredientDetectiveResult;
}

export async function fetchTasteRecommendations(params: {
  preferences?: string[];
  allergies?: string[];
  favoriteTitles?: string[];
  recentMealNames?: string[];
  cravingMood?: string;
}): Promise<TasteRecommendationResult> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/taste-recommend', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erro ao obter recomendações Taste AI.');
  return data as TasteRecommendationResult;
}

export async function generateWeeklyAIReport(params: {
  metrics: WeeklyReportMetrics;
  targets: {
    dailyCalorieTarget: number;
    dailyProteinTarget: number;
    dailyCarbsTarget: number;
    dailyFatTarget: number;
    dailyWaterTargetMl: number;
  };
  mealsSample: Array<{
    mealName: string;
    mealCategory: string;
    analyzedAt: string;
    totalCalories: number;
    totalProteinG: number;
    totalFiberG: number;
  }>;
}): Promise<{ summary: string; wins: string[]; focusAreas: string[]; patterns: string[] }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/weekly-report', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erro ao gerar relatório semanal.');
  return data as { summary: string; wins: string[]; focusAreas: string[]; patterns: string[] };
}

export async function generateSmartMenu(params: {
  theme: string;
  daysCount: number;
  allergies?: string[];
  dietaryPreferences?: string[];
  dailyCalorieTarget?: number;
}): Promise<{ title: string; summary: string; days: MealPlanDay[] }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/smart-menu', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erro ao gerar menu inteligente.');
  return data as { title: string; summary: string; days: MealPlanDay[] };
}

export async function searchMealMemoryAI(params: {
  query: string;
  mealsIndex: Array<{
    id: string;
    mealName: string;
    mealCategory: string;
    analyzedAt: string;
    totalCalories: number;
    totalProteinG: number;
    totalCarbsG: number;
    totalFatG: number;
    totalFiberG: number;
    foods: string[];
  }>;
}): Promise<MealMemoryResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/meal-memory', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erro no AI Meal Memory.');
  return data as MealMemoryResponse;
}

export async function synthesizeCookingStepAudio(text: string): Promise<{
  audioBase64: string;
  mimeType: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/tts-step', {
    method: 'POST',
    headers,
    body: JSON.stringify({ text }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erro ao sintetizar voz.');
  return data as { audioBase64: string; mimeType: string };
}

