import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import {
  createAssistantMessageDoc,
  createCommunityRecipeDoc,
  createCustomMenuDoc,
  createFavoriteDoc,
  createMealDoc,
  createWaterLogDoc,
  createWeeklyReportDoc,
  deleteCommunityRecipeDoc,
  deleteCustomMenuDoc,
  deleteFavoriteDoc,
  deleteMealDoc,
  deletePantryItemDoc,
  deleteShoppingListDoc,
  deleteWaterLogDoc,
  deleteWeeklyReportDoc,
  ensureUserProfile,
  subscribeAssistantHistory,
  subscribeChallenges,
  subscribeCommunityRecipes,
  subscribeCustomMenus,
  subscribeFavorites,
  subscribeMealPlans,
  subscribePantryItems,
  subscribeShoppingLists,
  subscribeUserMeals,
  subscribeUserProfile,
  subscribeUserSettings,
  subscribeWaterLogs,
  subscribeWeeklyReports,
  toggleCommunityRecipeLikeDoc,
  updateFavoriteCollectionDoc,
  updateMealDoc,
  updateUserProfileDoc,
  upsertChallengeDoc,
  upsertMealPlanDoc,
  upsertPantryItemDoc,
  upsertShoppingListDoc,
  upsertUserSettingsDoc,
} from '../services/fitaiStore';
import { createSeedMeals, DEFAULT_USER_PROFILE, INITIAL_RECIPES } from '../data/seedData';
import type {
  AppSection,
  AssistantMessage,
  ChallengeProgressDoc,
  CommunityRecipe,
  CustomMenuDoc,
  FavoriteItem,
  MealPlanDoc,
  MealRecord,
  PantryItem,
  RecipeIngredient,
  ShoppingListDoc,
  SmartRecipe,
  UserProfile,
  UserSettingsDoc,
  WaterLog,
  WeeklyReportDoc,
} from '../types/fitai';
import {
  collectMealsForCloudMigration,
  collectMessagesForCloudMigration,
  hasCustomProfileData,
  persistMealsWithQuotaFallback,
  safeReadJson,
  safeWriteJson,
  STORAGE_KEYS,
  type StorageLike,
} from '../utils/persistence';
import { buildShoppingItemsFromIngredients, mergeShoppingItems } from '../utils/fitaiAnalytics';
import { toLocalDateKey } from '../utils/nutrition';

export interface AppNotificationItem {
  id: string;
  title: string;
  body: string;
  targetSection?: AppSection;
  read: boolean;
  createdAt: string;
}

interface FitAIContextValue {
  activeSection: AppSection;
  setActiveSection: (section: AppSection) => void;
  firebaseUser: User | null;
  authLoading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  profile: UserProfile;
  saveProfile: (nextProfile: UserProfile) => Promise<void>;
  meals: MealRecord[];
  mealsLoading: boolean;
  saveMeal: (meal: MealRecord) => Promise<void>;
  updateMeal: (meal: MealRecord) => Promise<void>;
  deleteMeal: (mealId: string) => Promise<void>;
  assistantMessages: AssistantMessage[];
  appendAssistantMessage: (role: 'user' | 'assistant', content: string) => Promise<void>;
  waterLogs: WaterLog[];
  addWaterLog: (amountMl: number, note?: string) => Promise<void>;
  deleteWaterLog: (logId: string) => Promise<void>;
  favorites: FavoriteItem[];
  saveFavorite: (item: Omit<FavoriteItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateFavoriteCollection: (favId: string, collectionName: string) => Promise<void>;
  removeFavorite: (favId: string) => Promise<void>;
  shoppingLists: ShoppingListDoc[];
  saveShoppingList: (list: ShoppingListDoc) => Promise<void>;
  deleteShoppingList: (listId: string) => Promise<void>;
  addIngredientsToActiveShoppingList: (
    ingredients: RecipeIngredient[],
    sourceTitle?: string
  ) => Promise<void>;
  mealPlan: MealPlanDoc | null;
  saveMealPlan: (plan: MealPlanDoc) => Promise<void>;
  settings: UserSettingsDoc;
  saveSettings: (next: UserSettingsDoc) => Promise<void>;
  notificationsFeed: AppNotificationItem[];
  markAllNotificationsRead: () => void;
  triggerNotificationPreview: (title: string, body: string, targetSection?: AppSection) => void;
  dataNotice: string | null;
  pantryItems: PantryItem[];
  upsertPantryItem: (item: PantryItem) => Promise<void>;
  addPantryItems: (items: PantryItem[]) => Promise<void>;
  deletePantryItem: (itemId: string) => Promise<void>;
  challenges: ChallengeProgressDoc[];
  joinChallenge: (challengeKey: string, title: string) => Promise<void>;
  completeChallenge: (challengeKey: string, title: string) => Promise<void>;
  customMenus: CustomMenuDoc[];
  saveCustomMenu: (menu: CustomMenuDoc) => Promise<void>;
  deleteCustomMenu: (menuId: string) => Promise<void>;
  weeklyReports: WeeklyReportDoc[];
  saveWeeklyReport: (report: WeeklyReportDoc) => Promise<void>;
  deleteWeeklyReport: (reportId: string) => Promise<void>;
  communityRecipes: CommunityRecipe[];
  publishCommunityRecipe: (
    recipe: Omit<
      CommunityRecipe,
      'id' | 'authorUid' | 'authorName' | 'likesCount' | 'likedByUids' | 'createdAt' | 'updatedAt'
    >
  ) => Promise<void>;
  toggleCommunityRecipeLike: (recipe: CommunityRecipe) => Promise<void>;
  deleteCommunityRecipe: (recipeId: string) => Promise<void>;
  simulatorDraftMeal: MealRecord | null;
  openMealInSimulator: (meal: MealRecord) => void;
  cookingRecipe: SmartRecipe | null;
  openCookingMode: (recipe: SmartRecipe | null) => void;
}

const FitAIContext = createContext<FitAIContextValue | null>(null);

const LEGACY_SESSION_MEALS_KEY = 'fitai_guest_meals_v1';
const LEGACY_SESSION_PROFILE_KEY = 'fitai_guest_profile_v1';

const VALID_SECTIONS = new Set<AppSection>([
  'landing',
  'dashboard',
  'scanner',
  'diary',
  'history',
  'planner',
  'assistant',
  'recipes',
  'shopping',
  'barcode',
  'water',
  'compare',
  'favorites',
  'statistics',
  'premium',
  'profile',
  'fridge',
  'restaurant',
  'lab',
  'voice',
  'challenges',
  'community',
  'insights',
  'menus',
]);

export const DEFAULT_USER_SETTINGS: UserSettingsDoc = {
  id: 'preferences',
  userId: 'guest-demo',
  dailyWaterTargetMl: 2000,
  favoriteCollections: ['Geral', 'Pós-treino', 'Rápidas', 'Favoritos da semana'],
  notifications: {
    mealRemindersEnabled: false,
    breakfastTime: '08:30',
    lunchTime: '13:00',
    dinnerTime: '20:00',
    waterRemindersEnabled: false,
    waterIntervalHours: 2,
    weeklySummaryEnabled: true,
    recipeSuggestionsEnabled: true,
  },
  autoSaveScans: true,
  premiumWaitlist: false,
};

function makeDefaultShoppingList(userId = 'guest-demo'): ShoppingListDoc {
  const now = new Date().toISOString();
  return {
    id: 'list_active_default',
    userId,
    name: 'Lista da Semana',
    isArchived: false,
    createdAt: now,
    updatedAt: now,
    items: [
      {
        id: 'init-1',
        name: 'Salmão fresco',
        amount: '300 g',
        category: 'Proteínas e Peixe',
        checked: false,
      },
      {
        id: 'init-2',
        name: 'Quinoa tricolor',
        amount: '250 g',
        category: 'Cereais e Leguminosas',
        checked: false,
      },
      {
        id: 'init-3',
        name: 'Iogurte grego natural',
        amount: '500 g',
        category: 'Lacticínios e Ovos',
        checked: false,
      },
      {
        id: 'init-4',
        name: 'Abacate maduro',
        amount: '2 unidades',
        category: 'Hortícolas e Fruta',
        checked: false,
      },
    ],
  };
}

function makeWelcomeMessage(userId = 'guest-demo'): AssistantMessage {
  return {
    id: 'welcome-msg',
    userId,
    role: 'assistant',
    content:
      'Olá! Sou o teu AI Food Coach da FitAI. Podes perguntar-me sobre combinações de alimentos, nutrientes, fontes de proteína ou pedir uma análise dos padrões do teu diário alimentar.',
    createdAt: new Date().toISOString(),
  };
}

function getBrowserLocalStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function getBrowserSessionStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function loadGuestMeals(): MealRecord[] {
  const local = getBrowserLocalStorage();
  const stored = safeReadJson<MealRecord[]>(local, STORAGE_KEYS.meals);
  if (Array.isArray(stored)) return stored;

  const legacy = safeReadJson<MealRecord[]>(getBrowserSessionStorage(), LEGACY_SESSION_MEALS_KEY);
  if (Array.isArray(legacy) && legacy.length > 0) {
    persistMealsWithQuotaFallback(local, STORAGE_KEYS.meals, legacy);
    return legacy;
  }

  const seeded = createSeedMeals('guest-demo');
  persistMealsWithQuotaFallback(local, STORAGE_KEYS.meals, seeded);
  return seeded;
}

function loadGuestProfile(): UserProfile {
  const local = getBrowserLocalStorage();
  const stored = safeReadJson<UserProfile>(local, STORAGE_KEYS.profile);
  if (stored && typeof stored.displayName === 'string') return stored;

  const legacy = safeReadJson<UserProfile>(getBrowserSessionStorage(), LEGACY_SESSION_PROFILE_KEY);
  if (legacy && typeof legacy.displayName === 'string') {
    safeWriteJson(local, STORAGE_KEYS.profile, legacy);
    return legacy;
  }

  return DEFAULT_USER_PROFILE;
}

function loadGuestAssistantMessages(): AssistantMessage[] {
  const local = getBrowserLocalStorage();
  const stored = safeReadJson<AssistantMessage[]>(local, STORAGE_KEYS.assistant);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  return [makeWelcomeMessage('guest-demo')];
}

function loadGuestWaterLogs(): WaterLog[] {
  const local = getBrowserLocalStorage();
  const stored = safeReadJson<WaterLog[]>(local, STORAGE_KEYS.waterLogs);
  if (Array.isArray(stored)) return stored;
  return [];
}

function loadGuestFavorites(): FavoriteItem[] {
  const local = getBrowserLocalStorage();
  const stored = safeReadJson<FavoriteItem[]>(local, STORAGE_KEYS.favorites);
  if (Array.isArray(stored)) return stored;
  return [];
}

function loadGuestShoppingLists(): ShoppingListDoc[] {
  const local = getBrowserLocalStorage();
  const stored = safeReadJson<ShoppingListDoc[]>(local, STORAGE_KEYS.shoppingLists);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  const starter = [makeDefaultShoppingList('guest-demo')];
  safeWriteJson(local, STORAGE_KEYS.shoppingLists, starter);
  return starter;
}

function loadGuestMealPlan(): MealPlanDoc | null {
  return safeReadJson<MealPlanDoc>(getBrowserLocalStorage(), STORAGE_KEYS.mealPlan);
}

function loadGuestSettings(): UserSettingsDoc {
  const stored = safeReadJson<UserSettingsDoc>(getBrowserLocalStorage(), STORAGE_KEYS.settings);
  if (stored && typeof stored.dailyWaterTargetMl === 'number') {
    return {
      ...DEFAULT_USER_SETTINGS,
      ...stored,
      notifications: {
        ...DEFAULT_USER_SETTINGS.notifications,
        ...(stored.notifications || {}),
      },
    };
  }
  return DEFAULT_USER_SETTINGS;
}

function makeStarterCommunityRecipes(): CommunityRecipe[] {
  const now = new Date().toISOString();
  return INITIAL_RECIPES.map((r, idx) => ({
    id: `community_seed_${idx + 1}`,
    authorUid: 'fitai-community-chef',
    authorName: idx === 0 ? 'Mariana Costa' : idx === 1 ? 'Diogo Almeida' : 'Inês Ferreira',
    title: r.title,
    description: r.description,
    mealType: r.mealType,
    prepTimeMin: r.prepTimeMin,
    servings: r.servings,
    ingredients: r.ingredients,
    steps: r.steps,
    nutritionEstimate: r.nutritionEstimate,
    tags: r.allergenFreeNotes,
    likesCount: 4 + idx * 3,
    likedByUids: [],
    createdAt: now,
    updatedAt: now,
  }));
}

function loadGuestPantryItems(): PantryItem[] {
  const stored = safeReadJson<PantryItem[]>(getBrowserLocalStorage(), STORAGE_KEYS.pantryItems);
  return Array.isArray(stored) ? stored : [];
}

function loadGuestChallenges(): ChallengeProgressDoc[] {
  const stored = safeReadJson<ChallengeProgressDoc[]>(
    getBrowserLocalStorage(),
    STORAGE_KEYS.challenges
  );
  return Array.isArray(stored) ? stored : [];
}

function loadGuestCustomMenus(): CustomMenuDoc[] {
  const stored = safeReadJson<CustomMenuDoc[]>(getBrowserLocalStorage(), STORAGE_KEYS.customMenus);
  return Array.isArray(stored) ? stored : [];
}

function loadGuestWeeklyReports(): WeeklyReportDoc[] {
  const stored = safeReadJson<WeeklyReportDoc[]>(
    getBrowserLocalStorage(),
    STORAGE_KEYS.weeklyReports
  );
  return Array.isArray(stored) ? stored : [];
}

function loadGuestCommunityRecipes(): CommunityRecipe[] {
  const local = getBrowserLocalStorage();
  const stored = safeReadJson<CommunityRecipe[]>(local, STORAGE_KEYS.communityRecipes);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  const starter = makeStarterCommunityRecipes();
  safeWriteJson(local, STORAGE_KEYS.communityRecipes, starter);
  return starter;
}

function getInitialSection(): AppSection {
  if (typeof window === 'undefined') return 'landing';
  const hash = window.location.hash.replace('#', '') as AppSection;
  if (VALID_SECTIONS.has(hash)) {
    return hash === 'history' ? 'diary' : hash;
  }
  if (new URLSearchParams(window.location.search).get('autostart') === '1') {
    return 'dashboard';
  }
  return 'landing';
}

export function FitAIProvider({ children }: { children: React.ReactNode }) {
  const [activeSection, setActiveSectionState] = useState<AppSection>(() => getInitialSection());
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile>(() => loadGuestProfile());
  const [meals, setMeals] = useState<MealRecord[]>(() => loadGuestMeals());
  const [mealsLoading, setMealsLoading] = useState(false);
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessage[]>(() =>
    loadGuestAssistantMessages()
  );
  const [waterLogs, setWaterLogs] = useState<WaterLog[]>(() => loadGuestWaterLogs());
  const [favorites, setFavorites] = useState<FavoriteItem[]>(() => loadGuestFavorites());
  const [shoppingLists, setShoppingLists] = useState<ShoppingListDoc[]>(() =>
    loadGuestShoppingLists()
  );
  const [mealPlan, setMealPlan] = useState<MealPlanDoc | null>(() => loadGuestMealPlan());
  const [settings, setSettings] = useState<UserSettingsDoc>(() => loadGuestSettings());
  const [pantryItems, setPantryItems] = useState<PantryItem[]>(() => loadGuestPantryItems());
  const [challenges, setChallenges] = useState<ChallengeProgressDoc[]>(() => loadGuestChallenges());
  const [customMenus, setCustomMenus] = useState<CustomMenuDoc[]>(() => loadGuestCustomMenus());
  const [weeklyReports, setWeeklyReports] = useState<WeeklyReportDoc[]>(() =>
    loadGuestWeeklyReports()
  );
  const [communityRecipes, setCommunityRecipes] = useState<CommunityRecipe[]>(() =>
    loadGuestCommunityRecipes()
  );
  const [simulatorDraftMeal, setSimulatorDraftMeal] = useState<MealRecord | null>(null);
  const [cookingRecipe, setCookingRecipe] = useState<SmartRecipe | null>(null);
  const [notificationsFeed, setNotificationsFeed] = useState<AppNotificationItem[]>([
    {
      id: 'notif-welcome',
      title: 'Resumo semanal disponível',
      body: 'Consulta a evolução alimentar, relatórios semanais e insights do Nutrition Detective.',
      targetSection: 'insights',
      read: false,
      createdAt: new Date().toISOString(),
    },
  ]);
  const [dataNotice, setDataNotice] = useState<string | null>(null);

  const setActiveSection = useCallback((section: AppSection) => {
    const normalized = section === 'history' ? 'diary' : section;
    setActiveSectionState(normalized);
    setCookingRecipe(null);
    if (typeof window !== 'undefined') {
      const base = window.location.pathname + window.location.search;
      const nextUrl = normalized === 'landing' ? base : `${base}#${normalized}`;
      window.history.replaceState(null, '', nextUrl);
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setCookingRecipe(null);
      const hash = window.location.hash.replace('#', '') as AppSection;
      if (VALID_SECTIONS.has(hash)) {
        setActiveSectionState(hash === 'history' ? 'diary' : hash);
      } else if (!window.location.hash) {
        setActiveSectionState('landing');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthLoading(false);

      if (!user) {
        setProfile(loadGuestProfile());
        setMeals(loadGuestMeals());
        setAssistantMessages(loadGuestAssistantMessages());
        setWaterLogs(loadGuestWaterLogs());
        setFavorites(loadGuestFavorites());
        setShoppingLists(loadGuestShoppingLists());
        setMealPlan(loadGuestMealPlan());
        setSettings(loadGuestSettings());
        setPantryItems(loadGuestPantryItems());
        setChallenges(loadGuestChallenges());
        setCustomMenus(loadGuestCustomMenus());
        setWeeklyReports(loadGuestWeeklyReports());
        setCommunityRecipes(loadGuestCommunityRecipes());
        setMealsLoading(false);
        return;
      }

      setMealsLoading(true);
      setDataNotice(null);
      try {
        const local = getBrowserLocalStorage();
        const localProfile = loadGuestProfile();
        const customProfile = hasCustomProfileData(localProfile, DEFAULT_USER_PROFILE)
          ? localProfile
          : undefined;

        await ensureUserProfile(user, customProfile);

        // Migrate pending/user-created local meals & messages
        const localMeals = safeReadJson<MealRecord[]>(local, STORAGE_KEYS.meals) ?? [];
        const pendingMeals =
          safeReadJson<MealRecord[]>(local, STORAGE_KEYS.pendingSyncMeals) ?? [];
        const mealsToMigrate = collectMealsForCloudMigration(localMeals, pendingMeals);
        if (mealsToMigrate.length > 0) {
          for (const m of mealsToMigrate) {
            await createMealDoc(user.uid, { ...m, userId: user.uid });
          }
          local?.removeItem(STORAGE_KEYS.pendingSyncMeals);
        }

        const localMessages = safeReadJson<AssistantMessage[]>(local, STORAGE_KEYS.assistant) ?? [];
        const pendingMessages =
          safeReadJson<AssistantMessage[]>(local, STORAGE_KEYS.pendingSyncMessages) ?? [];
        const messagesToMigrate = collectMessagesForCloudMigration(localMessages, pendingMessages);
        if (messagesToMigrate.length > 0) {
          for (const msg of messagesToMigrate) {
            await createAssistantMessageDoc(user.uid, { ...msg, userId: user.uid });
          }
          local?.removeItem(STORAGE_KEYS.pendingSyncMessages);
        }
      } catch (err) {
        console.error(err);
        setDataNotice('Não foi possível sincronizar o perfil na nuvem.');
      }
    });

    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!firebaseUser) return;

    const uid = firebaseUser.uid;
    const unsubProfile = subscribeUserProfile(
      uid,
      (cloudProfile) => {
        if (cloudProfile) setProfile(cloudProfile);
      },
      () => setDataNotice('Erro ao carregar perfil privado.')
    );

    const unsubMeals = subscribeUserMeals(
      uid,
      (cloudMeals) => {
        setMeals(cloudMeals);
        setMealsLoading(false);
      },
      () => {
        setMealsLoading(false);
        setDataNotice('Erro ao sincronizar histórico de refeições.');
      }
    );

    const unsubChat = subscribeAssistantHistory(
      uid,
      (cloudMessages) => {
        setAssistantMessages(
          cloudMessages.length > 0 ? cloudMessages : [makeWelcomeMessage(uid)]
        );
      },
      () => {}
    );

    const unsubWater = subscribeWaterLogs(uid, setWaterLogs, () => {});
    const unsubFavs = subscribeFavorites(uid, setFavorites, () => {});
    const unsubShopping = subscribeShoppingLists(
      uid,
      (lists) => {
        setShoppingLists(lists.length > 0 ? lists : [makeDefaultShoppingList(uid)]);
      },
      () => {}
    );
    const unsubPlan = subscribeMealPlans(
      uid,
      (plans) => {
        setMealPlan(plans[0] || null);
      },
      () => {}
    );
    const unsubSettings = subscribeUserSettings(
      uid,
      (cloudSettings) => {
        if (cloudSettings) setSettings(cloudSettings);
      },
      () => {}
    );
    const unsubPantry = subscribePantryItems(uid, setPantryItems, () => {});
    const unsubChallenges = subscribeChallenges(uid, setChallenges, () => {});
    const unsubCustomMenus = subscribeCustomMenus(uid, setCustomMenus, () => {});
    const unsubWeeklyReports = subscribeWeeklyReports(uid, setWeeklyReports, () => {});
    const unsubCommunity = subscribeCommunityRecipes(
      (cloudRecipes) => {
        setCommunityRecipes(
          cloudRecipes.length > 0 ? cloudRecipes : makeStarterCommunityRecipes()
        );
      },
      () => {}
    );

    return () => {
      unsubProfile();
      unsubMeals();
      unsubChat();
      unsubWater();
      unsubFavs();
      unsubShopping();
      unsubPlan();
      unsubSettings();
      unsubPantry();
      unsubChallenges();
      unsubCustomMenus();
      unsubWeeklyReports();
      unsubCommunity();
    };
  }, [firebaseUser]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : 'Não foi possível iniciar sessão com Google.';
      setAuthError(message);
      throw error;
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const saveProfile = useCallback(
    async (nextProfile: UserProfile) => {
      if (firebaseUser) {
        await updateUserProfileDoc(firebaseUser.uid, nextProfile);
      } else {
        setProfile(nextProfile);
        safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.profile, nextProfile);
      }
    },
    [firebaseUser]
  );

  const saveMeal = useCallback(
    async (meal: MealRecord) => {
      if (firebaseUser) {
        await createMealDoc(firebaseUser.uid, { ...meal, userId: firebaseUser.uid });
      } else {
        const local = getBrowserLocalStorage();
        setMeals((prev) => {
          const next = [meal, ...prev.filter((m) => m.id !== meal.id)];
          persistMealsWithQuotaFallback(local, STORAGE_KEYS.meals, next);
          return next;
        });
        const pending = safeReadJson<MealRecord[]>(local, STORAGE_KEYS.pendingSyncMeals) ?? [];
        persistMealsWithQuotaFallback(local, STORAGE_KEYS.pendingSyncMeals, [
          meal,
          ...pending.filter((m) => m.id !== meal.id),
        ]);
      }
    },
    [firebaseUser]
  );

  const updateMeal = useCallback(
    async (meal: MealRecord) => {
      if (firebaseUser) {
        await updateMealDoc(firebaseUser.uid, meal);
      } else {
        const local = getBrowserLocalStorage();
        const editedMeal = { ...meal, isEdited: true };
        setMeals((prev) => {
          const exists = prev.some((m) => m.id === meal.id);
          const next = exists
            ? prev.map((m) => (m.id === meal.id ? editedMeal : m))
            : [editedMeal, ...prev];
          persistMealsWithQuotaFallback(local, STORAGE_KEYS.meals, next);
          return next;
        });
        const pending = safeReadJson<MealRecord[]>(local, STORAGE_KEYS.pendingSyncMeals) ?? [];
        persistMealsWithQuotaFallback(local, STORAGE_KEYS.pendingSyncMeals, [
          editedMeal,
          ...pending.filter((m) => m.id !== meal.id),
        ]);
      }
    },
    [firebaseUser]
  );

  const deleteMeal = useCallback(
    async (mealId: string) => {
      if (firebaseUser) {
        await deleteMealDoc(firebaseUser.uid, mealId);
      } else {
        const local = getBrowserLocalStorage();
        setMeals((prev) => {
          const next = prev.filter((m) => m.id !== mealId);
          persistMealsWithQuotaFallback(local, STORAGE_KEYS.meals, next);
          return next;
        });
        const pending = safeReadJson<MealRecord[]>(local, STORAGE_KEYS.pendingSyncMeals) ?? [];
        if (pending.some((m) => m.id === mealId)) {
          persistMealsWithQuotaFallback(
            local,
            STORAGE_KEYS.pendingSyncMeals,
            pending.filter((m) => m.id !== mealId)
          );
        }
      }
    },
    [firebaseUser]
  );

  const appendAssistantMessage = useCallback(
    async (role: 'user' | 'assistant', content: string) => {
      const msg: AssistantMessage = {
        id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        userId: firebaseUser?.uid || 'guest-demo',
        role,
        content,
        createdAt: new Date().toISOString(),
      };
      setAssistantMessages((prev) => {
        const next = [...prev, msg];
        if (!firebaseUser) {
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.assistant, next);
        }
        return next;
      });
      if (firebaseUser) {
        await createAssistantMessageDoc(firebaseUser.uid, msg);
      } else {
        const local = getBrowserLocalStorage();
        const pending =
          safeReadJson<AssistantMessage[]>(local, STORAGE_KEYS.pendingSyncMessages) ?? [];
        safeWriteJson(local, STORAGE_KEYS.pendingSyncMessages, [...pending, msg]);
      }
    },
    [firebaseUser]
  );

  const addWaterLog = useCallback(
    async (amountMl: number, note?: string) => {
      const nowIso = new Date().toISOString();
      const log: WaterLog = {
        id: `water_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        userId: firebaseUser?.uid || 'guest-demo',
        amountMl: Math.min(5000, Math.max(10, Math.round(amountMl))),
        dateKey: toLocalDateKey(nowIso),
        loggedAt: nowIso,
        note: note?.trim().slice(0, 80) || undefined,
      };
      if (firebaseUser) {
        await createWaterLogDoc(firebaseUser.uid, log);
      } else {
        setWaterLogs((prev) => {
          const next = [log, ...prev];
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.waterLogs, next);
          return next;
        });
      }
    },
    [firebaseUser]
  );

  const deleteWaterLog = useCallback(
    async (logId: string) => {
      if (firebaseUser) {
        await deleteWaterLogDoc(firebaseUser.uid, logId);
      } else {
        setWaterLogs((prev) => {
          const next = prev.filter((l) => l.id !== logId);
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.waterLogs, next);
          return next;
        });
      }
    },
    [firebaseUser]
  );

  const saveFavorite = useCallback(
    async (item: Omit<FavoriteItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
      const nowIso = new Date().toISOString();
      const full: FavoriteItem = {
        ...item,
        id: `fav_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        userId: firebaseUser?.uid || 'guest-demo',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      if (firebaseUser) {
        await createFavoriteDoc(firebaseUser.uid, full);
      } else {
        setFavorites((prev) => {
          const next = [full, ...prev];
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.favorites, next);
          return next;
        });
      }
    },
    [firebaseUser]
  );

  const updateFavoriteCollection = useCallback(
    async (favId: string, collectionName: string) => {
      if (firebaseUser) {
        await updateFavoriteCollectionDoc(firebaseUser.uid, favId, collectionName);
      } else {
        setFavorites((prev) => {
          const next = prev.map((f) =>
            f.id === favId ? { ...f, collectionName, updatedAt: new Date().toISOString() } : f
          );
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.favorites, next);
          return next;
        });
      }
    },
    [firebaseUser]
  );

  const removeFavorite = useCallback(
    async (favId: string) => {
      if (firebaseUser) {
        await deleteFavoriteDoc(firebaseUser.uid, favId);
      } else {
        setFavorites((prev) => {
          const next = prev.filter((f) => f.id !== favId);
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.favorites, next);
          return next;
        });
      }
    },
    [firebaseUser]
  );

  const saveShoppingList = useCallback(
    async (list: ShoppingListDoc) => {
      const updated = { ...list, updatedAt: new Date().toISOString() };
      if (firebaseUser) {
        await upsertShoppingListDoc(firebaseUser.uid, { ...updated, userId: firebaseUser.uid });
      } else {
        setShoppingLists((prev) => {
          const exists = prev.some((l) => l.id === list.id);
          const next = exists
            ? prev.map((l) => (l.id === list.id ? updated : l))
            : [updated, ...prev];
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.shoppingLists, next);
          return next;
        });
      }
    },
    [firebaseUser]
  );

  const deleteShoppingList = useCallback(
    async (listId: string) => {
      if (firebaseUser) {
        await deleteShoppingListDoc(firebaseUser.uid, listId);
      } else {
        setShoppingLists((prev) => {
          const next = prev.filter((l) => l.id !== listId);
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.shoppingLists, next);
          return next;
        });
      }
    },
    [firebaseUser]
  );

  const addIngredientsToActiveShoppingList = useCallback(
    async (ingredients: RecipeIngredient[], sourceTitle?: string) => {
      const incoming = buildShoppingItemsFromIngredients(ingredients, sourceTitle);
      const activeList =
        shoppingLists.find((l) => !l.isArchived) ||
        shoppingLists[0] ||
        makeDefaultShoppingList(firebaseUser?.uid || 'guest-demo');
      const nextList: ShoppingListDoc = {
        ...activeList,
        items: mergeShoppingItems(activeList.items, incoming),
        updatedAt: new Date().toISOString(),
      };
      await saveShoppingList(nextList);
    },
    [shoppingLists, firebaseUser, saveShoppingList]
  );

  const saveMealPlan = useCallback(
    async (plan: MealPlanDoc) => {
      if (firebaseUser) {
        await upsertMealPlanDoc(firebaseUser.uid, { ...plan, userId: firebaseUser.uid });
      } else {
        setMealPlan(plan);
        safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.mealPlan, plan);
      }
    },
    [firebaseUser]
  );

  const saveSettings = useCallback(
    async (next: UserSettingsDoc) => {
      if (firebaseUser) {
        await upsertUserSettingsDoc(firebaseUser.uid, { ...next, userId: firebaseUser.uid });
      } else {
        setSettings(next);
        safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.settings, next);
      }
    },
    [firebaseUser]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotificationsFeed((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const triggerNotificationPreview = useCallback(
    (title: string, body: string, targetSection?: AppSection) => {
      const item: AppNotificationItem = {
        id: `notif_${Date.now()}`,
        title,
        body,
        targetSection,
        read: false,
        createdAt: new Date().toISOString(),
      };
      setNotificationsFeed((prev) => [item, ...prev].slice(0, 12));
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        try {
          new window.Notification(title, { body });
        } catch {
          // Safe fallback in restricted iframe contexts
        }
      }
    },
    []
  );

  const upsertPantryItem = useCallback(
    async (item: PantryItem) => {
      const normalized: PantryItem = {
        ...item,
        userId: firebaseUser?.uid || 'guest-demo',
        updatedAt: new Date().toISOString(),
      };
      if (firebaseUser) {
        await upsertPantryItemDoc(firebaseUser.uid, normalized);
      } else {
        setPantryItems((prev) => {
          const exists = prev.some((p) => p.id === normalized.id);
          const next = exists
            ? prev.map((p) => (p.id === normalized.id ? normalized : p))
            : [normalized, ...prev];
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.pantryItems, next);
          return next;
        });
      }
    },
    [firebaseUser]
  );

  const addPantryItems = useCallback(
    async (items: PantryItem[]) => {
      for (const item of items) {
        await upsertPantryItem(item);
      }
    },
    [upsertPantryItem]
  );

  const deletePantryItem = useCallback(
    async (itemId: string) => {
      if (firebaseUser) {
        await deletePantryItemDoc(firebaseUser.uid, itemId);
      } else {
        setPantryItems((prev) => {
          const next = prev.filter((p) => p.id !== itemId);
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.pantryItems, next);
          return next;
        });
      }
    },
    [firebaseUser]
  );

  const joinChallenge = useCallback(
    async (challengeKey: string, title: string) => {
      const now = new Date().toISOString();
      const docItem: ChallengeProgressDoc = {
        id: `ch_${challengeKey}`,
        userId: firebaseUser?.uid || 'guest-demo',
        challengeKey,
        title,
        status: 'active',
        joinedAt: now,
        createdAt: now,
        updatedAt: now,
      };
      if (firebaseUser) {
        await upsertChallengeDoc(firebaseUser.uid, docItem);
      } else {
        setChallenges((prev) => {
          const exists = prev.some((c) => c.challengeKey === challengeKey);
          const next = exists ? prev : [docItem, ...prev];
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.challenges, next);
          return next;
        });
      }
    },
    [firebaseUser]
  );

  const completeChallenge = useCallback(
    async (challengeKey: string, title: string) => {
      const now = new Date().toISOString();
      const existing = challenges.find((c) => c.challengeKey === challengeKey);
      const docItem: ChallengeProgressDoc = {
        id: existing?.id || `ch_${challengeKey}`,
        userId: firebaseUser?.uid || 'guest-demo',
        challengeKey,
        title,
        status: 'completed',
        joinedAt: existing?.joinedAt || now,
        completedAt: now,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      if (firebaseUser) {
        await upsertChallengeDoc(firebaseUser.uid, docItem);
      } else {
        setChallenges((prev) => {
          const has = prev.some((c) => c.challengeKey === challengeKey);
          const next = has
            ? prev.map((c) => (c.challengeKey === challengeKey ? docItem : c))
            : [docItem, ...prev];
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.challenges, next);
          return next;
        });
      }
    },
    [firebaseUser, challenges]
  );

  const saveCustomMenu = useCallback(
    async (menu: CustomMenuDoc) => {
      const full: CustomMenuDoc = {
        ...menu,
        userId: firebaseUser?.uid || 'guest-demo',
        updatedAt: new Date().toISOString(),
      };
      if (firebaseUser) {
        await createCustomMenuDoc(firebaseUser.uid, full);
      } else {
        setCustomMenus((prev) => {
          const next = [full, ...prev.filter((m) => m.id !== full.id)];
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.customMenus, next);
          return next;
        });
      }
    },
    [firebaseUser]
  );

  const deleteCustomMenu = useCallback(
    async (menuId: string) => {
      if (firebaseUser) {
        await deleteCustomMenuDoc(firebaseUser.uid, menuId);
      } else {
        setCustomMenus((prev) => {
          const next = prev.filter((m) => m.id !== menuId);
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.customMenus, next);
          return next;
        });
      }
    },
    [firebaseUser]
  );

  const saveWeeklyReport = useCallback(
    async (report: WeeklyReportDoc) => {
      const full: WeeklyReportDoc = {
        ...report,
        userId: firebaseUser?.uid || 'guest-demo',
      };
      if (firebaseUser) {
        await createWeeklyReportDoc(firebaseUser.uid, full);
      } else {
        setWeeklyReports((prev) => {
          const next = [full, ...prev.filter((r) => r.id !== full.id)];
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.weeklyReports, next);
          return next;
        });
      }
    },
    [firebaseUser]
  );

  const deleteWeeklyReport = useCallback(
    async (reportId: string) => {
      if (firebaseUser) {
        await deleteWeeklyReportDoc(firebaseUser.uid, reportId);
      } else {
        setWeeklyReports((prev) => {
          const next = prev.filter((r) => r.id !== reportId);
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.weeklyReports, next);
          return next;
        });
      }
    },
    [firebaseUser]
  );

  const publishCommunityRecipe = useCallback(
    async (
      recipe: Omit<
        CommunityRecipe,
        'id' | 'authorUid' | 'authorName' | 'likesCount' | 'likedByUids' | 'createdAt' | 'updatedAt'
      >
    ) => {
      const now = new Date().toISOString();
      const uid = firebaseUser?.uid || 'guest-demo';
      const full: CommunityRecipe = {
        ...recipe,
        id: `crec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        authorUid: uid,
        authorName: profile.displayName || 'Membro FitAI',
        likesCount: 0,
        likedByUids: [],
        createdAt: now,
        updatedAt: now,
      };
      if (firebaseUser) {
        await createCommunityRecipeDoc(firebaseUser.uid, full);
      } else {
        setCommunityRecipes((prev) => {
          const next = [full, ...prev];
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.communityRecipes, next);
          return next;
        });
      }
    },
    [firebaseUser, profile.displayName]
  );

  const toggleCommunityRecipeLike = useCallback(
    async (recipe: CommunityRecipe) => {
      const uid = firebaseUser?.uid || 'guest-demo';
      if (firebaseUser && !recipe.id.startsWith('community_seed_')) {
        await toggleCommunityRecipeLikeDoc(firebaseUser.uid, recipe);
      } else {
        setCommunityRecipes((prev) => {
          const next = prev.map((r) => {
            if (r.id !== recipe.id) return r;
            const liked = r.likedByUids.includes(uid);
            return {
              ...r,
              likesCount: liked ? Math.max(0, r.likesCount - 1) : r.likesCount + 1,
              likedByUids: liked
                ? r.likedByUids.filter((id) => id !== uid)
                : [...r.likedByUids, uid],
            };
          });
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.communityRecipes, next);
          return next;
        });
      }
    },
    [firebaseUser]
  );

  const deleteCommunityRecipe = useCallback(
    async (recipeId: string) => {
      if (firebaseUser && !recipeId.startsWith('community_seed_')) {
        await deleteCommunityRecipeDoc(recipeId);
      } else {
        setCommunityRecipes((prev) => {
          const next = prev.filter((r) => r.id !== recipeId);
          safeWriteJson(getBrowserLocalStorage(), STORAGE_KEYS.communityRecipes, next);
          return next;
        });
      }
    },
    [firebaseUser]
  );

  const openMealInSimulator = useCallback(
    (meal: MealRecord) => {
      setSimulatorDraftMeal(meal);
      setActiveSection('lab');
    },
    [setActiveSection]
  );

  const openCookingMode = useCallback((recipe: SmartRecipe | null) => {
    setCookingRecipe(recipe);
  }, []);

  return (
    <FitAIContext.Provider
      value={{
        activeSection,
        setActiveSection,
        firebaseUser,
        authLoading,
        authError,
        signInWithGoogle,
        signOutUser,
        profile,
        saveProfile,
        meals,
        mealsLoading,
        saveMeal,
        updateMeal,
        deleteMeal,
        assistantMessages,
        appendAssistantMessage,
        waterLogs,
        addWaterLog,
        deleteWaterLog,
        favorites,
        saveFavorite,
        updateFavoriteCollection,
        removeFavorite,
        shoppingLists,
        saveShoppingList,
        deleteShoppingList,
        addIngredientsToActiveShoppingList,
        mealPlan,
        saveMealPlan,
        settings,
        saveSettings,
        notificationsFeed,
        markAllNotificationsRead,
        triggerNotificationPreview,
        dataNotice,
        pantryItems,
        upsertPantryItem,
        addPantryItems,
        deletePantryItem,
        challenges,
        joinChallenge,
        completeChallenge,
        customMenus,
        saveCustomMenu,
        deleteCustomMenu,
        weeklyReports,
        saveWeeklyReport,
        deleteWeeklyReport,
        communityRecipes,
        publishCommunityRecipe,
        toggleCommunityRecipeLike,
        deleteCommunityRecipe,
        simulatorDraftMeal,
        openMealInSimulator,
        cookingRecipe,
        openCookingMode,
      }}
    >
      {children}
    </FitAIContext.Provider>
  );
}

export function useFitAI(): FitAIContextValue {
  const ctx = useContext(FitAIContext);
  if (!ctx) {
    throw new Error('useFitAI must be used within FitAIProvider');
  }
  return ctx;
}
