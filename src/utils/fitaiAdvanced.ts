import type {
  ChallengeProgressDoc,
  FavoriteItem,
  FoodItem,
  MealRecord,
  PantryItem,
  WaterLog,
  WeeklyReportMetrics,
} from '../types/fitai';
import {
  calculateConsistencyStreak,
  recalculateMealTotals,
  roundInt,
  roundOne,
  scaleFoodItem,
  toLocalDateKey,
} from './nutrition';
import { computeFoodVariety } from './fitaiAnalytics';

// --- Portion AI Household Reference Presets ---

export const PORTION_REFERENCE_PRESETS: Array<{
  id: string;
  label: string;
  description: string;
  grams: number;
}> = [
  { id: 'colher-sopa', label: '1 colher de sopa', description: 'Azeite, sementes ou molhos (~15 g)', grams: 15 },
  { id: 'mao-concha', label: '1 mão em concha', description: 'Frutos secos, bagas ou grãos (~45 g)', grams: 45 },
  { id: 'chavena', label: '1 chávena cozida', description: 'Arroz, quinoa ou massa (~140 g)', grams: 140 },
  { id: 'palma', label: '1 palma da mão', description: 'Carne, peixe ou tofu (~130 g)', grams: 130 },
  { id: 'punho', label: '1 punho fechado', description: 'Vegetais ou salada (~110 g)', grams: 110 },
];

// --- Meal Simulator ---

export interface MealSimulationResult {
  foods: FoodItem[];
  totals: {
    totalCalories: number;
    totalProteinG: number;
    totalCarbsG: number;
    totalFatG: number;
    totalFiberG: number;
  };
  deltas: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  };
}

export function simulateMealModification(
  baselineFoods: FoodItem[],
  simulatedFoods: FoodItem[]
): MealSimulationResult {
  const baseTotals = recalculateMealTotals(baselineFoods);
  const nextTotals = recalculateMealTotals(simulatedFoods);
  return {
    foods: simulatedFoods,
    totals: nextTotals,
    deltas: {
      calories: roundInt(nextTotals.totalCalories - baseTotals.totalCalories),
      proteinG: roundOne(nextTotals.totalProteinG - baseTotals.totalProteinG),
      carbsG: roundOne(nextTotals.totalCarbsG - baseTotals.totalCarbsG),
      fatG: roundOne(nextTotals.totalFatG - baseTotals.totalFatG),
      fiberG: roundOne(nextTotals.totalFiberG - baseTotals.totalFiberG),
    },
  };
}

export function applyFoodMultiplier(food: FoodItem, factor: number): FoodItem {
  const safeFactor = Number.isFinite(factor) && factor > 0 ? Math.min(5, Math.max(0.1, factor)) : 1;
  const baseGrams = food.grams > 0 ? food.grams : 100;
  return scaleFoodItem(food, Math.max(5, Math.round(baseGrams * safeFactor)));
}

// --- Food Expiry AI ---

export type ExpiryStatus = 'expired' | 'expiring_soon' | 'fresh';

export interface ExpiryEvaluation {
  status: ExpiryStatus;
  daysLeft: number;
  label: string;
}

export function computeExpiryStatus(
  expiryDateStr: string,
  referenceDate: Date = new Date()
): ExpiryEvaluation {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryDateStr)) {
    return { status: 'fresh', daysLeft: 7, label: 'Data por validar' };
  }
  const [y, m, d] = expiryDateStr.split('-').map(Number);
  const targetUtc = Date.UTC(y, m - 1, d);
  const refUtc = Date.UTC(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const daysLeft = Math.round((targetUtc - refUtc) / (1000 * 60 * 60 * 24));

  if (daysLeft < 0) {
    return {
      status: 'expired',
      daysLeft,
      label: `Expirou há ${Math.abs(daysLeft)} ${Math.abs(daysLeft) === 1 ? 'dia' : 'dias'}`,
    };
  }
  if (daysLeft === 0) {
    return { status: 'expiring_soon', daysLeft: 0, label: 'Expira hoje' };
  }
  if (daysLeft <= 3) {
    return {
      status: 'expiring_soon',
      daysLeft,
      label: `Expira em ${daysLeft} ${daysLeft === 1 ? 'dia' : 'dias'}`,
    };
  }
  return { status: 'fresh', daysLeft, label: `${daysLeft} dias restantes` };
}

export function sortPantryByUrgency(
  items: PantryItem[],
  referenceDate: Date = new Date()
): Array<PantryItem & { expiryInfo: ExpiryEvaluation }> {
  return items
    .map((item) => ({
      ...item,
      expiryInfo: computeExpiryStatus(item.expiryDate, referenceDate),
    }))
    .sort((a, b) => a.expiryInfo.daysLeft - b.expiryInfo.daysLeft || a.name.localeCompare(b.name));
}

export function addDaysDateKey(daysFromNow: number, referenceDate: Date = new Date()): string {
  const d = new Date(referenceDate);
  d.setDate(d.getDate() + Math.round(daysFromNow));
  return toLocalDateKey(d.toISOString());
}

// --- Food Challenges & Achievement System ---

export interface ChallengeDefinition {
  key: string;
  title: string;
  description: string;
  target: number;
  unit: string;
  category: 'hidratação' | 'proteína' | 'variedade' | 'consistência' | 'sustentabilidade';
}

export const CHALLENGE_CATALOG: ChallengeDefinition[] = [
  {
    key: 'hydration_streak_3',
    title: 'Hidratação Consistente (3 Dias)',
    description: 'Atinge pelo menos 1 500 ml de água em 3 dias diferentes nos últimos 7 dias.',
    target: 3,
    unit: 'dias',
    category: 'hidratação',
  },
  {
    key: 'protein_anchor_5',
    title: 'Âncora Proteica',
    description: 'Regista 5 refeições equilibradas com pelo menos 25 g de proteína estimada.',
    target: 5,
    unit: 'refeições',
    category: 'proteína',
  },
  {
    key: 'food_variety_12',
    title: 'Arco-Íris Nutricional',
    description: 'Acumula pelo menos 12 alimentos distintos nas refeições do teu diário.',
    target: 12,
    unit: 'alimentos',
    category: 'variedade',
  },
  {
    key: 'zero_waste_pantry',
    title: 'Despensa Zero Desperdício',
    description: 'Mantém pelo menos 3 alimentos monitorizados no Food Expiry AI dentro da validade.',
    target: 3,
    unit: 'itens frescos',
    category: 'sustentabilidade',
  },
  {
    key: 'daily_logging_5',
    title: 'Ritmo Saudável (5 Dias)',
    description: 'Regista refeições em 5 dias ativos ao longo do último mês.',
    target: 5,
    unit: 'dias',
    category: 'consistência',
  },
];

export interface EvaluatedChallenge extends ChallengeDefinition {
  current: number;
  pct: number;
  isGoalMet: boolean;
  joinedRecord?: ChallengeProgressDoc;
}

export interface AchievementBadge {
  key: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressLabel: string;
}

export function evaluateChallenges(
  meals: MealRecord[],
  waterLogs: WaterLog[],
  pantryItems: PantryItem[],
  joinedDocs: ChallengeProgressDoc[],
  referenceDate: Date = new Date()
): EvaluatedChallenge[] {
  const joinedMap = new Map(joinedDocs.map((doc) => [doc.challengeKey, doc]));

  // Hydration days >= 1500ml in last 7 days
  const last7Keys = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const d = new Date(referenceDate);
    d.setDate(referenceDate.getDate() - i);
    last7Keys.add(toLocalDateKey(d.toISOString()));
  }
  const waterPerDay = new Map<string, number>();
  for (const log of waterLogs) {
    const k = log.dateKey || toLocalDateKey(log.loggedAt);
    if (last7Keys.has(k)) {
      waterPerDay.set(k, (waterPerDay.get(k) || 0) + (Number(log.amountMl) || 0));
    }
  }
  const hydrationDaysMet = Array.from(waterPerDay.values()).filter((ml) => ml >= 1500).length;

  const highProteinMeals = meals.filter((m) => (Number(m.totalProteinG) || 0) >= 25).length;
  const variety = computeFoodVariety(meals);
  const freshPantryCount = pantryItems.filter(
    (item) => computeExpiryStatus(item.expiryDate, referenceDate).status !== 'expired'
  ).length;
  const streak = calculateConsistencyStreak(meals, referenceDate);

  const metricByKey: Record<string, number> = {
    hydration_streak_3: hydrationDaysMet,
    protein_anchor_5: highProteinMeals,
    food_variety_12: variety.distinctFoodsCount,
    zero_waste_pantry: freshPantryCount,
    daily_logging_5: streak.activeDaysLast30,
  };

  return CHALLENGE_CATALOG.map((def) => {
    const current = Math.min(def.target, metricByKey[def.key] || 0);
    const pct = Math.min(100, Math.round((current / Math.max(1, def.target)) * 100));
    return {
      ...def,
      current,
      pct,
      isGoalMet: current >= def.target,
      joinedRecord: joinedMap.get(def.key),
    };
  });
}

export function evaluateAchievements(
  meals: MealRecord[],
  waterLogs: WaterLog[],
  favorites: FavoriteItem[],
  pantryItems: PantryItem[],
  joinedDocs: ChallengeProgressDoc[],
  referenceDate: Date = new Date()
): AchievementBadge[] {
  const variety = computeFoodVariety(meals);
  const streak = calculateConsistencyStreak(meals, referenceDate);
  const completedChallenges = joinedDocs.filter((c) => c.status === 'completed').length;
  const totalWaterMl = waterLogs.reduce((acc, w) => acc + (Number(w.amountMl) || 0), 0);

  return [
    {
      key: 'first_scan',
      title: 'Primeiro Olhar IA',
      description: 'Analisou ou registou pelo menos 3 refeições no diário FitAI.',
      unlocked: meals.length >= 3,
      progressLabel: `${Math.min(meals.length, 3)}/3 refeições`,
    },
    {
      key: 'consistency_3',
      title: 'Consistência de Ferro',
      description: 'Manteve uma sequência de 3 dias consecutivos de registos.',
      unlocked: streak.currentStreak >= 3,
      progressLabel: `${Math.min(streak.currentStreak, 3)}/3 dias seguidos`,
    },
    {
      key: 'variety_master',
      title: 'Explorador Nutricional',
      description: 'Registou 10 ou mais alimentos distintos no seu historial.',
      unlocked: variety.distinctFoodsCount >= 10,
      progressLabel: `${Math.min(variety.distinctFoodsCount, 10)}/10 alimentos`,
    },
    {
      key: 'hydration_hero',
      title: 'Fonte de Energia',
      description: 'Registou pelo menos 2 000 ml de hidratação acumulada.',
      unlocked: totalWaterMl >= 2000,
      progressLabel: `${Math.min(totalWaterMl, 2000)}/2000 ml`,
    },
    {
      key: 'curator_favs',
      title: 'Curador de Favoritos',
      description: 'Guardou pelo menos 2 receitas, refeições ou produtos favoritos.',
      unlocked: favorites.length >= 2,
      progressLabel: `${Math.min(favorites.length, 2)}/2 favoritos`,
    },
    {
      key: 'pantry_guardian',
      title: 'Guardião da Despensa',
      description: 'Adicionou pelo menos 3 itens ao controlo de validade ou completou 1 desafio.',
      unlocked: pantryItems.length >= 3 || completedChallenges >= 1,
      progressLabel:
        completedChallenges >= 1
          ? '1 desafio concluído'
          : `${Math.min(pantryItems.length, 3)}/3 itens`,
    },
  ];
}

// --- Food Timeline ---

export type TimelineEntry =
  | {
      id: string;
      kind: 'meal';
      timestamp: string;
      dateKey: string;
      timeLabel: string;
      meal: MealRecord;
    }
  | {
      id: string;
      kind: 'water';
      timestamp: string;
      dateKey: string;
      timeLabel: string;
      water: WaterLog;
    };

export interface TimelineDayGroup {
  dateKey: string;
  dateLabel: string;
  totalCalories: number;
  totalProteinG: number;
  totalWaterMl: number;
  entries: TimelineEntry[];
}

function formatTimeHHMM(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '--:--';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function buildFoodTimelineGroups(
  meals: MealRecord[],
  waterLogs: WaterLog[]
): TimelineDayGroup[] {
  const dayMap = new Map<string, TimelineDayGroup>();

  const ensureDay = (dateKey: string): TimelineDayGroup => {
    let group = dayMap.get(dateKey);
    if (!group) {
      const [y, m, d] = dateKey.split('-').map(Number);
      const parsed = new Date(y, (m || 1) - 1, d || 1);
      const dateLabel = Number.isNaN(parsed.getTime())
        ? dateKey
        : parsed.toLocaleDateString('pt-PT', {
            weekday: 'long',
            day: '2-digit',
            month: 'long',
          });
      group = {
        dateKey,
        dateLabel,
        totalCalories: 0,
        totalProteinG: 0,
        totalWaterMl: 0,
        entries: [],
      };
      dayMap.set(dateKey, group);
    }
    return group;
  };

  for (const meal of meals) {
    const dk = toLocalDateKey(meal.analyzedAt);
    if (!dk) continue;
    const g = ensureDay(dk);
    g.totalCalories += Number(meal.totalCalories) || 0;
    g.totalProteinG += Number(meal.totalProteinG) || 0;
    g.entries.push({
      id: `tl_meal_${meal.id}`,
      kind: 'meal',
      timestamp: meal.analyzedAt,
      dateKey: dk,
      timeLabel: formatTimeHHMM(meal.analyzedAt),
      meal,
    });
  }

  for (const w of waterLogs) {
    const dk = w.dateKey || toLocalDateKey(w.loggedAt);
    if (!dk) continue;
    const g = ensureDay(dk);
    g.totalWaterMl += Number(w.amountMl) || 0;
    g.entries.push({
      id: `tl_water_${w.id}`,
      kind: 'water',
      timestamp: w.loggedAt,
      dateKey: dk,
      timeLabel: formatTimeHHMM(w.loggedAt),
      water: w,
    });
  }

  return Array.from(dayMap.values())
    .map((group) => ({
      ...group,
      totalCalories: roundInt(group.totalCalories),
      totalProteinG: roundOne(group.totalProteinG),
      totalWaterMl: roundInt(group.totalWaterMl),
      entries: [...group.entries].sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      ),
    }))
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
}

// --- AI Meal Memory Local Ranking ---

function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function searchMealMemoryLocal(meals: MealRecord[], query: string): MealRecord[] {
  const normQ = normalizeSearch(query);
  if (!normQ) return meals.slice(0, 8);

  const tokens = normQ.split(/\s+/).filter((t) => t.length >= 2);
  const wantsHighProtein = /proteina|proteico|treino/.test(normQ);
  const wantsLight = /leve|poucas calorias|baixo/.test(normQ);
  const wantsFiber = /fibra|vegetal|legumes/.test(normQ);

  const scored = meals
    .map((meal) => {
      const haystack = normalizeSearch(
        [
          meal.mealName,
          meal.mealCategory,
          meal.nutritionalEvaluation,
          ...meal.foods.map((f) => `${f.name} ${f.probableIngredients.join(' ')}`),
          ...meal.allergens,
        ].join(' ')
      );
      let score = 0;
      for (const token of tokens) {
        if (haystack.includes(token)) score += 3;
      }
      if (wantsHighProtein && meal.totalProteinG >= 30) score += 2;
      if (wantsLight && meal.totalCalories <= 480) score += 2;
      if (wantsFiber && meal.totalFiberG >= 8) score += 2;
      return { meal, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || b.meal.analyzedAt.localeCompare(a.meal.analyzedAt));

  return scored.map((s) => s.meal);
}

// --- Weekly AI Report & Nutrition Detective Metrics ---

export function computeWeeklyReportMetrics(
  meals: MealRecord[],
  waterLogs: WaterLog[],
  referenceDate: Date = new Date()
): WeeklyReportMetrics {
  const validDates = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const d = new Date(referenceDate);
    d.setDate(referenceDate.getDate() - i);
    validDates.add(toLocalDateKey(d.toISOString()));
  }

  const weekMeals = meals.filter((m) => validDates.has(toLocalDateKey(m.analyzedAt)));
  const weekWater = waterLogs.filter((w) => validDates.has(w.dateKey || toLocalDateKey(w.loggedAt)));

  const daysWithLogs = new Set(weekMeals.map((m) => toLocalDateKey(m.analyzedAt))).size;
  const divisor = Math.max(1, daysWithLogs);

  const totals = weekMeals.reduce(
    (acc, m) => {
      acc.cal += Number(m.totalCalories) || 0;
      acc.p += Number(m.totalProteinG) || 0;
      acc.c += Number(m.totalCarbsG) || 0;
      acc.f += Number(m.totalFatG) || 0;
      acc.fib += Number(m.totalFiberG) || 0;
      return acc;
    },
    { cal: 0, p: 0, c: 0, f: 0, fib: 0 }
  );

  const totalWater = weekWater.reduce((acc, w) => acc + (Number(w.amountMl) || 0), 0);
  const waterDays = Math.max(
    1,
    new Set(weekWater.map((w) => w.dateKey || toLocalDateKey(w.loggedAt))).size
  );
  const variety = computeFoodVariety(weekMeals);

  return {
    mealsLogged: weekMeals.length,
    avgCalories: roundInt(totals.cal / divisor),
    avgProteinG: roundOne(totals.p / divisor),
    avgCarbsG: roundOne(totals.c / divisor),
    avgFatG: roundOne(totals.f / divisor),
    avgFiberG: roundOne(totals.fib / divisor),
    avgWaterMl: roundInt(totalWater / waterDays),
    uniqueFoodsCount: variety.distinctFoodsCount,
    daysWithLogs,
  };
}

// --- AI Cooking Mode Timer Parser ---

export function parseStepDurationMinutes(stepText: string): number | null {
  const match = stepText.match(/(\d+)\s*(?:a\s*(\d+)\s*)?(?:minutos?|min\b)/i);
  if (!match) return null;
  const first = Number(match[1]);
  const second = match[2] ? Number(match[2]) : first;
  const chosen = Math.max(1, Math.min(180, Math.round((first + second) / 2)));
  return Number.isFinite(chosen) ? chosen : null;
}
