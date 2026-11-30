import type { AssistantMessage, MealRecord, UserProfile } from '../types/fitai';

export const STORAGE_KEYS = {
  meals: 'fitai_meals_v1',
  profile: 'fitai_profile_v1',
  assistant: 'fitai_assistant_v1',
  pendingSyncMeals: 'fitai_pending_sync_meals_v1',
  pendingSyncMessages: 'fitai_pending_sync_messages_v1',
  waterLogs: 'fitai_water_logs_v1',
  favorites: 'fitai_favorites_v1',
  shoppingLists: 'fitai_shopping_lists_v1',
  mealPlan: 'fitai_meal_plan_v1',
  settings: 'fitai_settings_v1',
  pantryItems: 'fitai_pantry_items_v1',
  challenges: 'fitai_challenges_v1',
  customMenus: 'fitai_custom_menus_v1',
  weeklyReports: 'fitai_weekly_reports_v1',
  communityRecipes: 'fitai_community_recipes_v1',
} as const;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function safeReadJson<T>(storage: StorageLike | null, key: string): T | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function safeWriteJson(storage: StorageLike | null, key: string, value: unknown): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/**
 * Persists meal records to localStorage. If browser storage quota is exceeded
 * due to base64 meal thumbnails, strips imageDataUrl starting from the oldest
 * records first so nutritional data and history are never lost.
 */
export function persistMealsWithQuotaFallback(
  storage: StorageLike | null,
  key: string,
  meals: MealRecord[]
): boolean {
  if (!storage) return false;
  if (safeWriteJson(storage, key, meals)) {
    return true;
  }

  // Strip images progressively from oldest meals (end of array) until it fits
  const cloned = meals.map((m) => ({ ...m }));
  for (let i = cloned.length - 1; i >= 0; i--) {
    if (cloned[i].imageDataUrl && cloned[i].imageDataUrl!.startsWith('data:')) {
      cloned[i].imageDataUrl = undefined;
      if (safeWriteJson(storage, key, cloned)) {
        return true;
      }
    }
  }

  return false;
}

export function isUserCreatedMeal(meal: MealRecord): boolean {
  return !meal.id.startsWith('seed-meal-');
}

export function collectMealsForCloudMigration(
  localMeals: MealRecord[],
  pendingMeals: MealRecord[]
): MealRecord[] {
  const byId = new Map<string, MealRecord>();
  for (const meal of pendingMeals) {
    if (meal && meal.id && Array.isArray(meal.foods) && meal.foods.length > 0) {
      byId.set(meal.id, meal);
    }
  }
  for (const meal of localMeals) {
    if (
      meal &&
      meal.id &&
      isUserCreatedMeal(meal) &&
      Array.isArray(meal.foods) &&
      meal.foods.length > 0 &&
      !byId.has(meal.id)
    ) {
      byId.set(meal.id, meal);
    }
  }
  return Array.from(byId.values());
}

export function collectMessagesForCloudMigration(
  localMessages: AssistantMessage[],
  pendingMessages: AssistantMessage[]
): AssistantMessage[] {
  const byId = new Map<string, AssistantMessage>();
  for (const msg of [...pendingMessages, ...localMessages]) {
    if (msg && msg.id && msg.id !== 'welcome-msg' && msg.content.trim().length > 0) {
      byId.set(msg.id, msg);
    }
  }
  return Array.from(byId.values());
}

export function hasCustomProfileData(
  localProfile: UserProfile,
  defaultProfile: UserProfile
): boolean {
  return (
    localProfile.displayName !== defaultProfile.displayName ||
    localProfile.age !== defaultProfile.age ||
    localProfile.dailyCalorieTarget !== defaultProfile.dailyCalorieTarget ||
    localProfile.dailyProteinTarget !== defaultProfile.dailyProteinTarget ||
    localProfile.dailyCarbsTarget !== defaultProfile.dailyCarbsTarget ||
    localProfile.dailyFatTarget !== defaultProfile.dailyFatTarget ||
    JSON.stringify(localProfile.allergies) !== JSON.stringify(defaultProfile.allergies) ||
    JSON.stringify(localProfile.dietaryPreferences) !==
      JSON.stringify(defaultProfile.dietaryPreferences) ||
    JSON.stringify(localProfile.wellnessGoals) !== JSON.stringify(defaultProfile.wellnessGoals)
  );
}
