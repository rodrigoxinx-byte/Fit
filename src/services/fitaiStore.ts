import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AssistantMessage,
  ChallengeProgressDoc,
  CommunityRecipe,
  CustomMenuDoc,
  FavoriteItem,
  MealCategory,
  MealPlanDoc,
  MealRecord,
  PantryItem,
  ShoppingListDoc,
  UserProfile,
  UserSettingsDoc,
  WaterLog,
  WeeklyReportDoc,
} from '../types/fitai';

const VALID_CATEGORIES = new Set<MealCategory>([
  'Pequeno-almoço',
  'Almoço',
  'Jantar',
  'Lanche',
]);

function normalizeCategory(cat: unknown): MealCategory {
  if (typeof cat === 'string' && VALID_CATEGORIES.has(cat as MealCategory)) {
    return cat as MealCategory;
  }
  return 'Almoço';
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

function normalizeIsoTimestamp(raw: unknown): string {
  if (typeof raw === 'string' && raw.length >= 10 && raw.length <= 40) {
    return raw;
  }
  return new Date().toISOString();
}

export async function ensureUserProfile(
  user: User,
  localSeedProfile?: UserProfile
): Promise<boolean> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const displayName = (
        user.displayName ||
        localSeedProfile?.displayName ||
        user.email?.split('@')[0] ||
        'Utilizador'
      ).slice(0, 100);
      const email = (user.email || 'utilizador@fitai.app').slice(0, 200);
      const photo =
        user.photoURL && user.photoURL.length <= 150000
          ? user.photoURL
          : localSeedProfile?.photoUrl && localSeedProfile.photoUrl.length <= 150000
            ? localSeedProfile.photoUrl
            : undefined;

      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        ...(photo ? { photoUrl: photo } : {}),
        ...(typeof localSeedProfile?.age === 'number' &&
        localSeedProfile.age >= 13 &&
        localSeedProfile.age <= 120
          ? { age: Math.round(localSeedProfile.age) }
          : {}),
        dietaryPreferences: (localSeedProfile?.dietaryPreferences?.length
          ? localSeedProfile.dietaryPreferences
          : ['Equilibrada']
        ).slice(0, 12),
        allergies: (localSeedProfile?.allergies ?? []).slice(0, 15),
        wellnessGoals: (localSeedProfile?.wellnessGoals?.length
          ? localSeedProfile.wellnessGoals
          : ['Bem-estar geral', 'Consistência alimentar']
        ).slice(0, 10),
        dailyCalorieTarget: Math.min(
          10000,
          Math.max(800, Number(localSeedProfile?.dailyCalorieTarget) || 2100)
        ),
        dailyProteinTarget: Math.min(
          600,
          Math.max(10, Number(localSeedProfile?.dailyProteinTarget) || 130)
        ),
        dailyCarbsTarget: Math.min(
          1000,
          Math.max(10, Number(localSeedProfile?.dailyCarbsTarget) || 230)
        ),
        dailyFatTarget: Math.min(
          400,
          Math.max(10, Number(localSeedProfile?.dailyFatTarget) || 70)
        ),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return true;
    }
    return false;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        uid: d.uid,
        displayName: d.displayName ?? 'Utilizador',
        email: d.email ?? '',
        photoUrl: d.photoUrl,
        age: typeof d.age === 'number' ? d.age : undefined,
        dietaryPreferences: Array.isArray(d.dietaryPreferences) ? d.dietaryPreferences : [],
        allergies: Array.isArray(d.allergies) ? d.allergies : [],
        wellnessGoals: Array.isArray(d.wellnessGoals) ? d.wellnessGoals : [],
        dailyCalorieTarget: Number(d.dailyCalorieTarget) || 2100,
        dailyProteinTarget: Number(d.dailyProteinTarget) || 130,
        dailyCarbsTarget: Number(d.dailyCarbsTarget) || 230,
        dailyFatTarget: Number(d.dailyFatTarget) || 70,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function updateUserProfileDoc(
  uid: string,
  profile: UserProfile
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const payload: Record<string, unknown> = {
      displayName: profile.displayName.trim().slice(0, 100) || 'Utilizador',
      email: (profile.email.trim() || 'utilizador@fitai.app').slice(0, 200),
      dietaryPreferences: profile.dietaryPreferences.slice(0, 12),
      allergies: profile.allergies.slice(0, 15),
      wellnessGoals: profile.wellnessGoals.slice(0, 10),
      dailyCalorieTarget: Math.min(10000, Math.max(800, Number(profile.dailyCalorieTarget) || 2100)),
      dailyProteinTarget: Math.min(600, Math.max(10, Number(profile.dailyProteinTarget) || 130)),
      dailyCarbsTarget: Math.min(1000, Math.max(10, Number(profile.dailyCarbsTarget) || 230)),
      dailyFatTarget: Math.min(400, Math.max(10, Number(profile.dailyFatTarget) || 70)),
      updatedAt: serverTimestamp(),
    };
    if (profile.photoUrl && profile.photoUrl.length <= 150000) {
      payload.photoUrl = profile.photoUrl;
    }
    if (typeof profile.age === 'number' && profile.age >= 13 && profile.age <= 120) {
      payload.age = Math.round(profile.age);
    }
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserMeals(
  uid: string,
  onData: (meals: MealRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/meals`;
  const q = query(
    collection(db, 'users', uid, 'meals'),
    where('userId', '==', uid),
    orderBy('analyzedAt', 'desc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: MealRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          userId: data.userId,
          mealName: data.mealName,
          mealCategory: normalizeCategory(data.mealCategory),
          imageDataUrl: data.imageDataUrl,
          analyzedAt: data.analyzedAt,
          foods: Array.isArray(data.foods) ? data.foods : [],
          totalCalories: Number(data.totalCalories) || 0,
          totalProteinG: Number(data.totalProteinG) || 0,
          totalCarbsG: Number(data.totalCarbsG) || 0,
          totalFatG: Number(data.totalFatG) || 0,
          totalFiberG: Number(data.totalFiberG) || 0,
          micronutrients: Array.isArray(data.micronutrients) ? data.micronutrients : [],
          allergens: Array.isArray(data.allergens) ? data.allergens : [],
          nutritionalEvaluation: data.nutritionalEvaluation || '',
          suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
          isEdited: Boolean(data.isEdited),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createMealDoc(uid: string, meal: MealRecord): Promise<void> {
  if (!Array.isArray(meal.foods) || meal.foods.length === 0) {
    return;
  }
  const mealId = sanitizeId(meal.id);
  const path = `users/${uid}/meals/${mealId}`;
  const ref = doc(db, 'users', uid, 'meals', mealId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateMealDoc(uid, { ...meal, id: mealId });
      return;
    }

    const safeImage =
      meal.imageDataUrl && meal.imageDataUrl.length <= 350000
        ? meal.imageDataUrl
        : undefined;

    await setDoc(ref, {
      id: mealId,
      userId: uid,
      mealName: (meal.mealName || '').trim().slice(0, 140) || 'Refeição analisada',
      mealCategory: normalizeCategory(meal.mealCategory),
      ...(safeImage ? { imageDataUrl: safeImage } : {}),
      analyzedAt: normalizeIsoTimestamp(meal.analyzedAt),
      foods: meal.foods.slice(0, 25),
      totalCalories: Math.max(0, Math.min(10000, Number(meal.totalCalories) || 0)),
      totalProteinG: Math.max(0, Math.min(1000, Number(meal.totalProteinG) || 0)),
      totalCarbsG: Math.max(0, Math.min(1500, Number(meal.totalCarbsG) || 0)),
      totalFatG: Math.max(0, Math.min(1000, Number(meal.totalFatG) || 0)),
      totalFiberG: Math.max(0, Math.min(500, Number(meal.totalFiberG) || 0)),
      micronutrients: (meal.micronutrients || []).slice(0, 20),
      allergens: (meal.allergens || []).filter((a) => typeof a === 'string').slice(0, 20),
      nutritionalEvaluation: (meal.nutritionalEvaluation || '').slice(0, 2000),
      suggestions: (meal.suggestions || []).filter((s) => typeof s === 'string').slice(0, 10),
      isEdited: Boolean(meal.isEdited),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMealDoc(uid: string, meal: MealRecord): Promise<void> {
  if (!Array.isArray(meal.foods) || meal.foods.length === 0) {
    return;
  }
  const mealId = sanitizeId(meal.id);
  const path = `users/${uid}/meals/${mealId}`;
  const ref = doc(db, 'users', uid, 'meals', mealId);
  try {
    await updateDoc(ref, {
      mealName: (meal.mealName || '').trim().slice(0, 140) || 'Refeição analisada',
      mealCategory: normalizeCategory(meal.mealCategory),
      foods: meal.foods.slice(0, 25),
      totalCalories: Math.max(0, Math.min(10000, Number(meal.totalCalories) || 0)),
      totalProteinG: Math.max(0, Math.min(1000, Number(meal.totalProteinG) || 0)),
      totalCarbsG: Math.max(0, Math.min(1500, Number(meal.totalCarbsG) || 0)),
      totalFatG: Math.max(0, Math.min(1000, Number(meal.totalFatG) || 0)),
      totalFiberG: Math.max(0, Math.min(500, Number(meal.totalFiberG) || 0)),
      micronutrients: (meal.micronutrients || []).slice(0, 20),
      allergens: (meal.allergens || []).filter((a) => typeof a === 'string').slice(0, 20),
      nutritionalEvaluation: (meal.nutritionalEvaluation || '').slice(0, 2000),
      suggestions: (meal.suggestions || []).filter((s) => typeof s === 'string').slice(0, 10),
      isEdited: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMealDoc(uid: string, mealId: string): Promise<void> {
  const safeId = sanitizeId(mealId);
  const path = `users/${uid}/meals/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'meals', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeAssistantHistory(
  uid: string,
  onData: (messages: AssistantMessage[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/assistantMessages`;
  const q = query(
    collection(db, 'users', uid, 'assistantMessages'),
    where('userId', '==', uid),
    orderBy('createdAt', 'asc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AssistantMessage[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          userId: data.userId,
          role: data.role,
          content: data.content,
          createdAt:
            typeof data.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : new Date().toISOString(),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createAssistantMessageDoc(
  uid: string,
  message: Omit<AssistantMessage, 'createdAt'>
): Promise<void> {
  const msgId = sanitizeId(message.id);
  const path = `users/${uid}/assistantMessages/${msgId}`;
  const ref = doc(db, 'users', uid, 'assistantMessages', msgId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) return;
    await setDoc(ref, {
      id: msgId,
      userId: uid,
      role: message.role,
      content: message.content.slice(0, 6000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- Water Logs ---

export function subscribeWaterLogs(
  uid: string,
  onData: (logs: WaterLog[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/waterLogs`;
  const q = query(
    collection(db, 'users', uid, 'waterLogs'),
    where('userId', '==', uid),
    orderBy('loggedAt', 'desc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: WaterLog[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          userId: data.userId,
          amountMl: Number(data.amountMl) || 250,
          dateKey: String(data.dateKey || ''),
          loggedAt: String(data.loggedAt || new Date().toISOString()),
          note: typeof data.note === 'string' ? data.note : undefined,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createWaterLogDoc(uid: string, log: WaterLog): Promise<void> {
  const logId = sanitizeId(log.id);
  const path = `users/${uid}/waterLogs/${logId}`;
  const ref = doc(db, 'users', uid, 'waterLogs', logId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) return;
    await setDoc(ref, {
      id: logId,
      userId: uid,
      amountMl: Math.min(5000, Math.max(10, Math.round(Number(log.amountMl) || 250))),
      dateKey: log.dateKey.slice(0, 10),
      loggedAt: normalizeIsoTimestamp(log.loggedAt),
      ...(log.note ? { note: log.note.slice(0, 80) } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteWaterLogDoc(uid: string, logId: string): Promise<void> {
  const safeId = sanitizeId(logId);
  const path = `users/${uid}/waterLogs/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'waterLogs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Favorites & Collections ---

export function subscribeFavorites(
  uid: string,
  onData: (items: FavoriteItem[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/favorites`;
  const q = query(
    collection(db, 'users', uid, 'favorites'),
    where('userId', '==', uid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: FavoriteItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          userId: data.userId,
          itemType: data.itemType,
          title: data.title,
          subtitle: data.subtitle,
          collectionName: data.collectionName || 'Geral',
          imageUrl: data.imageUrl,
          refId: data.refId,
          barcode: data.barcode,
          brand: data.brand,
          calories: Number(data.calories) || 0,
          proteinG: Number(data.proteinG) || 0,
          carbsG: Number(data.carbsG) || 0,
          fatG: Number(data.fatG) || 0,
          fiberG: Number(data.fiberG) || 0,
          isDeclaredNutrition: Boolean(data.isDeclaredNutrition),
          ingredients: Array.isArray(data.ingredients) ? data.ingredients : [],
          steps: Array.isArray(data.steps) ? data.steps : [],
          allergens: Array.isArray(data.allergens) ? data.allergens : [],
          createdAt:
            typeof data.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : new Date().toISOString(),
          updatedAt:
            typeof data.updatedAt?.toDate === 'function'
              ? data.updatedAt.toDate().toISOString()
              : new Date().toISOString(),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createFavoriteDoc(uid: string, item: FavoriteItem): Promise<void> {
  const favId = sanitizeId(item.id);
  const path = `users/${uid}/favorites/${favId}`;
  const ref = doc(db, 'users', uid, 'favorites', favId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        title: item.title.trim().slice(0, 140) || 'Favorito',
        ...(item.subtitle ? { subtitle: item.subtitle.slice(0, 200) } : {}),
        collectionName: item.collectionName.trim().slice(0, 60) || 'Geral',
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const safeImg =
      item.imageUrl && item.imageUrl.length <= 350000 ? item.imageUrl : undefined;

    await setDoc(ref, {
      id: favId,
      userId: uid,
      itemType: item.itemType,
      title: item.title.trim().slice(0, 140) || 'Favorito',
      ...(item.subtitle ? { subtitle: item.subtitle.slice(0, 200) } : {}),
      collectionName: item.collectionName.trim().slice(0, 60) || 'Geral',
      ...(safeImg ? { imageUrl: safeImg } : {}),
      ...(item.refId ? { refId: item.refId.slice(0, 128) } : {}),
      ...(item.barcode ? { barcode: item.barcode.slice(0, 32) } : {}),
      ...(item.brand ? { brand: item.brand.slice(0, 100) } : {}),
      calories: Math.max(0, Math.min(10000, Number(item.calories) || 0)),
      proteinG: Math.max(0, Math.min(1000, Number(item.proteinG) || 0)),
      carbsG: Math.max(0, Math.min(1500, Number(item.carbsG) || 0)),
      fatG: Math.max(0, Math.min(1000, Number(item.fatG) || 0)),
      fiberG: Math.max(0, Math.min(500, Number(item.fiberG) || 0)),
      isDeclaredNutrition: Boolean(item.isDeclaredNutrition),
      ingredients: (item.ingredients || []).filter((s) => typeof s === 'string').slice(0, 25),
      steps: (item.steps || []).filter((s) => typeof s === 'string').slice(0, 20),
      allergens: (item.allergens || []).filter((s) => typeof s === 'string').slice(0, 20),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFavoriteCollectionDoc(
  uid: string,
  favId: string,
  collectionName: string
): Promise<void> {
  const safeId = sanitizeId(favId);
  const path = `users/${uid}/favorites/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'favorites', safeId), {
      collectionName: collectionName.trim().slice(0, 60) || 'Geral',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFavoriteDoc(uid: string, favId: string): Promise<void> {
  const safeId = sanitizeId(favId);
  const path = `users/${uid}/favorites/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'favorites', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Smart Shopping Lists ---

export function subscribeShoppingLists(
  uid: string,
  onData: (lists: ShoppingListDoc[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/shoppingLists`;
  const q = query(
    collection(db, 'users', uid, 'shoppingLists'),
    where('userId', '==', uid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ShoppingListDoc[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          userId: data.userId,
          name: data.name || 'Lista de compras',
          items: Array.isArray(data.items) ? data.items : [],
          isArchived: Boolean(data.isArchived),
          createdAt:
            typeof data.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : new Date().toISOString(),
          updatedAt:
            typeof data.updatedAt?.toDate === 'function'
              ? data.updatedAt.toDate().toISOString()
              : new Date().toISOString(),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function upsertShoppingListDoc(
  uid: string,
  list: ShoppingListDoc
): Promise<void> {
  const listId = sanitizeId(list.id);
  const path = `users/${uid}/shoppingLists/${listId}`;
  const ref = doc(db, 'users', uid, 'shoppingLists', listId);
  try {
    const existing = await getDoc(ref);
    const safeItems = (list.items || []).slice(0, 80);
    if (existing.exists()) {
      await updateDoc(ref, {
        name: list.name.trim().slice(0, 100) || 'Lista de compras',
        items: safeItems,
        isArchived: Boolean(list.isArchived),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: listId,
        userId: uid,
        name: list.name.trim().slice(0, 100) || 'Lista de compras',
        items: safeItems,
        isArchived: Boolean(list.isArchived),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteShoppingListDoc(uid: string, listId: string): Promise<void> {
  const safeId = sanitizeId(listId);
  const path = `users/${uid}/shoppingLists/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'shoppingLists', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- AI Meal Planner ---

export function subscribeMealPlans(
  uid: string,
  onData: (plans: MealPlanDoc[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/mealPlans`;
  const q = query(collection(db, 'users', uid, 'mealPlans'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const plans: MealPlanDoc[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          userId: data.userId,
          weekLabel: data.weekLabel || 'Plano Semanal',
          days: Array.isArray(data.days) ? data.days : [],
        };
      });
      onData(plans);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function upsertMealPlanDoc(uid: string, plan: MealPlanDoc): Promise<void> {
  if (!Array.isArray(plan.days) || plan.days.length === 0) return;
  const planId = sanitizeId(plan.id || 'current_week');
  const path = `users/${uid}/mealPlans/${planId}`;
  const ref = doc(db, 'users', uid, 'mealPlans', planId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        weekLabel: plan.weekLabel.trim().slice(0, 80) || 'Plano Semanal',
        days: plan.days.slice(0, 7),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: planId,
        userId: uid,
        weekLabel: plan.weekLabel.trim().slice(0, 80) || 'Plano Semanal',
        days: plan.days.slice(0, 7),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- User App Settings (Water Goal, Collections, Notifications, Auto-Save, Premium Waitlist) ---

export function subscribeUserSettings(
  uid: string,
  onData: (settings: UserSettingsDoc | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/settings/preferences`;
  const ref = doc(db, 'users', uid, 'settings', 'preferences');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        id: d.id || 'preferences',
        userId: d.userId,
        dailyWaterTargetMl: Number(d.dailyWaterTargetMl) || 2000,
        favoriteCollections: Array.isArray(d.favoriteCollections)
          ? d.favoriteCollections
          : ['Geral', 'Pós-treino', 'Favoritos rápidos'],
        notifications: d.notifications || {
          mealRemindersEnabled: false,
          breakfastTime: '08:30',
          lunchTime: '13:00',
          dinnerTime: '20:00',
          waterRemindersEnabled: false,
          waterIntervalHours: 2,
          weeklySummaryEnabled: true,
          recipeSuggestionsEnabled: true,
        },
        autoSaveScans: d.autoSaveScans !== false,
        premiumWaitlist: Boolean(d.premiumWaitlist),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function upsertUserSettingsDoc(
  uid: string,
  settings: UserSettingsDoc
): Promise<void> {
  const path = `users/${uid}/settings/preferences`;
  const ref = doc(db, 'users', uid, 'settings', 'preferences');
  try {
    const existing = await getDoc(ref);
    const payload = {
      dailyWaterTargetMl: Math.min(10000, Math.max(500, Number(settings.dailyWaterTargetMl) || 2000)),
      favoriteCollections: (settings.favoriteCollections?.length
        ? settings.favoriteCollections
        : ['Geral']
      ).slice(0, 20),
      notifications: settings.notifications,
      autoSaveScans: Boolean(settings.autoSaveScans),
      premiumWaitlist: Boolean(settings.premiumWaitlist),
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        id: 'preferences',
        userId: uid,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Pantry & Food Expiry AI ---

export function subscribePantryItems(
  uid: string,
  onData: (items: PantryItem[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/pantryItems`;
  const q = query(collection(db, 'users', uid, 'pantryItems'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PantryItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          userId: data.userId,
          name: data.name || '',
          quantityLabel: data.quantityLabel || '1 unidade',
          category: data.category || 'Outros',
          storageLocation: data.storageLocation || 'frigorifico',
          expiryDate: data.expiryDate || new Date().toISOString().slice(0, 10),
          source: data.source || 'manual',
          notes: typeof data.notes === 'string' ? data.notes : undefined,
          createdAt:
            typeof data.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : new Date().toISOString(),
          updatedAt:
            typeof data.updatedAt?.toDate === 'function'
              ? data.updatedAt.toDate().toISOString()
              : new Date().toISOString(),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function upsertPantryItemDoc(uid: string, item: PantryItem): Promise<void> {
  const itemId = sanitizeId(item.id);
  const path = `users/${uid}/pantryItems/${itemId}`;
  const ref = doc(db, 'users', uid, 'pantryItems', itemId);
  try {
    const existing = await getDoc(ref);
    const base = {
      name: item.name.trim().slice(0, 120) || 'Alimento',
      quantityLabel: item.quantityLabel.trim().slice(0, 60) || '1 unidade',
      category: item.category.trim().slice(0, 60) || 'Outros',
      storageLocation:
        item.storageLocation === 'congelador' || item.storageLocation === 'despensa'
          ? item.storageLocation
          : 'frigorifico',
      expiryDate: item.expiryDate.slice(0, 10),
      ...(item.notes ? { notes: item.notes.trim().slice(0, 200) } : {}),
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(ref, base);
    } else {
      await setDoc(ref, {
        id: itemId,
        userId: uid,
        ...base,
        source:
          item.source === 'fridge_ai' || item.source === 'shopping' ? item.source : 'manual',
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePantryItemDoc(uid: string, itemId: string): Promise<void> {
  const safeId = sanitizeId(itemId);
  const path = `users/${uid}/pantryItems/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'pantryItems', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Food Challenges ---

export function subscribeChallenges(
  uid: string,
  onData: (items: ChallengeProgressDoc[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/challenges`;
  const q = query(collection(db, 'users', uid, 'challenges'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ChallengeProgressDoc[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          userId: data.userId,
          challengeKey: data.challengeKey,
          title: data.title,
          status: data.status === 'completed' ? 'completed' : 'active',
          joinedAt: data.joinedAt || new Date().toISOString(),
          completedAt: typeof data.completedAt === 'string' ? data.completedAt : undefined,
          createdAt:
            typeof data.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : new Date().toISOString(),
          updatedAt:
            typeof data.updatedAt?.toDate === 'function'
              ? data.updatedAt.toDate().toISOString()
              : new Date().toISOString(),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function upsertChallengeDoc(
  uid: string,
  challenge: ChallengeProgressDoc
): Promise<void> {
  const chId = sanitizeId(challenge.id || challenge.challengeKey);
  const path = `users/${uid}/challenges/${chId}`;
  const ref = doc(db, 'users', uid, 'challenges', chId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        status: challenge.status === 'completed' ? 'completed' : 'active',
        ...(challenge.completedAt
          ? { completedAt: normalizeIsoTimestamp(challenge.completedAt) }
          : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: chId,
        userId: uid,
        challengeKey: challenge.challengeKey.slice(0, 64),
        title: challenge.title.slice(0, 120),
        status: challenge.status === 'completed' ? 'completed' : 'active',
        joinedAt: normalizeIsoTimestamp(challenge.joinedAt),
        ...(challenge.completedAt
          ? { completedAt: normalizeIsoTimestamp(challenge.completedAt) }
          : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Smart Menu Creator ---

export function subscribeCustomMenus(
  uid: string,
  onData: (menus: CustomMenuDoc[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/customMenus`;
  const q = query(collection(db, 'users', uid, 'customMenus'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const menus: CustomMenuDoc[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          userId: data.userId,
          title: data.title || 'Menu Personalizado',
          theme: data.theme || 'Equilibrado',
          daysCount: Number(data.daysCount) || 3,
          summary: data.summary || '',
          days: Array.isArray(data.days) ? data.days : [],
          createdAt:
            typeof data.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : new Date().toISOString(),
          updatedAt:
            typeof data.updatedAt?.toDate === 'function'
              ? data.updatedAt.toDate().toISOString()
              : new Date().toISOString(),
        };
      });
      onData(menus);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createCustomMenuDoc(uid: string, menu: CustomMenuDoc): Promise<void> {
  if (!Array.isArray(menu.days) || menu.days.length === 0) return;
  const menuId = sanitizeId(menu.id);
  const path = `users/${uid}/customMenus/${menuId}`;
  const ref = doc(db, 'users', uid, 'customMenus', menuId);
  try {
    await setDoc(ref, {
      id: menuId,
      userId: uid,
      title: menu.title.trim().slice(0, 120) || 'Menu Inteligente',
      theme: menu.theme.trim().slice(0, 80) || 'Equilibrado',
      daysCount: Math.min(7, Math.max(1, menu.days.length)),
      summary: (menu.summary || '').slice(0, 600),
      days: menu.days.slice(0, 7),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCustomMenuDoc(uid: string, menuId: string): Promise<void> {
  const safeId = sanitizeId(menuId);
  const path = `users/${uid}/customMenus/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'customMenus', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Weekly AI Reports ---

export function subscribeWeeklyReports(
  uid: string,
  onData: (reports: WeeklyReportDoc[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/weeklyReports`;
  const q = query(collection(db, 'users', uid, 'weeklyReports'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: WeeklyReportDoc[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          userId: data.userId,
          weekLabel: data.weekLabel || 'Últimos 7 dias',
          summary: data.summary || '',
          wins: Array.isArray(data.wins) ? data.wins : [],
          focusAreas: Array.isArray(data.focusAreas) ? data.focusAreas : [],
          patterns: Array.isArray(data.patterns) ? data.patterns : [],
          metrics: data.metrics || {},
          createdAt:
            typeof data.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : new Date().toISOString(),
        };
      });
      onData(items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createWeeklyReportDoc(
  uid: string,
  report: WeeklyReportDoc
): Promise<void> {
  const reportId = sanitizeId(report.id);
  const path = `users/${uid}/weeklyReports/${reportId}`;
  const ref = doc(db, 'users', uid, 'weeklyReports', reportId);
  try {
    await setDoc(ref, {
      id: reportId,
      userId: uid,
      weekLabel: report.weekLabel.trim().slice(0, 80) || 'Últimos 7 dias',
      summary: report.summary.slice(0, 2500),
      wins: (report.wins || []).slice(0, 10),
      focusAreas: (report.focusAreas || []).slice(0, 10),
      patterns: (report.patterns || []).slice(0, 10),
      metrics: report.metrics,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteWeeklyReportDoc(uid: string, reportId: string): Promise<void> {
  const safeId = sanitizeId(reportId);
  const path = `users/${uid}/weeklyReports/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'weeklyReports', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Recipe Community ---

export function subscribeCommunityRecipes(
  onData: (recipes: CommunityRecipe[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'communityRecipes';
  const q = query(collection(db, 'communityRecipes'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const recipes: CommunityRecipe[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          authorUid: data.authorUid,
          authorName: data.authorName || 'Membro FitAI',
          title: data.title || 'Receita',
          description: data.description || '',
          mealType: normalizeCategory(data.mealType),
          prepTimeMin: Number(data.prepTimeMin) || 20,
          servings: Number(data.servings) || 1,
          ingredients: Array.isArray(data.ingredients) ? data.ingredients : [],
          steps: Array.isArray(data.steps) ? data.steps : [],
          nutritionEstimate: data.nutritionEstimate || {
            calories: 0,
            proteinG: 0,
            carbsG: 0,
            fatG: 0,
            fiberG: 0,
          },
          tags: Array.isArray(data.tags) ? data.tags : [],
          likesCount: Number(data.likesCount) || 0,
          likedByUids: Array.isArray(data.likedByUids) ? data.likedByUids : [],
          createdAt:
            typeof data.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : new Date().toISOString(),
          updatedAt:
            typeof data.updatedAt?.toDate === 'function'
              ? data.updatedAt.toDate().toISOString()
              : new Date().toISOString(),
        };
      });
      onData(recipes);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createCommunityRecipeDoc(
  uid: string,
  recipe: CommunityRecipe
): Promise<void> {
  const recipeId = sanitizeId(recipe.id);
  const path = `communityRecipes/${recipeId}`;
  const ref = doc(db, 'communityRecipes', recipeId);
  try {
    await setDoc(ref, {
      id: recipeId,
      authorUid: uid,
      authorName: recipe.authorName.trim().slice(0, 80) || 'Membro FitAI',
      title: recipe.title.trim().slice(0, 120) || 'Receita FitAI',
      description: recipe.description.trim().slice(0, 500) || 'Receita equilibrada da comunidade.',
      mealType: normalizeCategory(recipe.mealType),
      prepTimeMin: Math.min(360, Math.max(1, Number(recipe.prepTimeMin) || 20)),
      servings: Math.min(24, Math.max(1, Number(recipe.servings) || 1)),
      ingredients: (recipe.ingredients || []).slice(0, 25),
      steps: (recipe.steps || []).filter((s) => typeof s === 'string').slice(0, 20),
      nutritionEstimate: recipe.nutritionEstimate,
      tags: (recipe.tags || []).filter((t) => typeof t === 'string').slice(0, 10),
      likesCount: 0,
      likedByUids: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleCommunityRecipeLikeDoc(
  uid: string,
  recipe: CommunityRecipe
): Promise<void> {
  const recipeId = sanitizeId(recipe.id);
  const path = `communityRecipes/${recipeId}`;
  const ref = doc(db, 'communityRecipes', recipeId);
  const alreadyLiked = recipe.likedByUids.includes(uid);
  const nextLiked = alreadyLiked
    ? recipe.likedByUids.filter((id) => id !== uid)
    : [...recipe.likedByUids, uid].slice(0, 500);
  const nextCount = alreadyLiked
    ? Math.max(0, recipe.likesCount - 1)
    : recipe.likesCount + 1;

  try {
    await updateDoc(ref, {
      likesCount: nextCount,
      likedByUids: nextLiked,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCommunityRecipeDoc(recipeId: string): Promise<void> {
  const safeId = sanitizeId(recipeId);
  const path = `communityRecipes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'communityRecipes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

