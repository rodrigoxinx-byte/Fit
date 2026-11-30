import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysDateKey,
  applyFoodMultiplier,
  buildFoodTimelineGroups,
  computeExpiryStatus,
  computeWeeklyReportMetrics,
  evaluateAchievements,
  evaluateChallenges,
  parseStepDurationMinutes,
  searchMealMemoryLocal,
  simulateMealModification,
  sortPantryByUrgency,
} from './fitaiAdvanced.ts';
import type { FavoriteItem, MealRecord, PantryItem, WaterLog } from '../types/fitai.ts';

const sampleMeal = (overrides: Partial<MealRecord> = {}): MealRecord => ({
  id: 'm1',
  userId: 'u1',
  mealName: 'Salmão com Quinoa',
  mealCategory: 'Almoço',
  analyzedAt: '2026-11-28T13:00:00.000Z',
  isEdited: false,
  totalCalories: 600,
  totalProteinG: 40,
  totalCarbsG: 45,
  totalFatG: 26,
  totalFiberG: 9,
  micronutrients: [],
  allergens: ['Peixe'],
  nutritionalEvaluation: 'Estimativa equilibrada.',
  suggestions: [],
  foods: [
    {
      id: 'f1',
      name: 'Salmão grelhado',
      quantityLabel: '140 g',
      grams: 140,
      calories: 300,
      proteinG: 30,
      carbsG: 0,
      fatG: 20,
      fiberG: 0,
      probableIngredients: ['Salmão', 'Azeite'],
      confidence: 'alta',
      plateZone: 'Centro',
    },
    {
      id: 'f2',
      name: 'Quinoa cozida',
      quantityLabel: '150 g',
      grams: 150,
      calories: 300,
      proteinG: 10,
      carbsG: 45,
      fatG: 6,
      fiberG: 9,
      probableIngredients: ['Quinoa'],
      confidence: 'alta',
      plateZone: 'Direita',
    },
  ],
  ...overrides,
});

describe('Meal Simulator & Portion AI', () => {
  it('recalculates simulated totals and deltas accurately when scaling and removing items', () => {
    const base = sampleMeal().foods;
    const scaledSalmon = applyFoodMultiplier(base[0], 1.5); // 1.5x salmon -> +150 kcal, +15g P
    const sim = simulateMealModification(base, [scaledSalmon, base[1]]);

    assert.equal(sim.totals.totalCalories, 750);
    assert.equal(sim.totals.totalProteinG, 55);
    assert.equal(sim.deltas.calories, 150);
    assert.equal(sim.deltas.proteinG, 15);
  });
});

describe('Food Expiry AI', () => {
  const refDate = new Date(2026, 10, 29, 12, 0, 0); // 2026-11-29

  it('classifies expired, expiring_soon, and fresh items and sorts by urgency', () => {
    const items: PantryItem[] = [
      {
        id: 'p1',
        userId: 'u1',
        name: 'Quinoa',
        quantityLabel: '500 g',
        category: 'Cereais',
        storageLocation: 'despensa',
        expiryDate: addDaysDateKey(30, refDate),
        source: 'manual',
        createdAt: '2026-11-20T10:00:00Z',
        updatedAt: '2026-11-20T10:00:00Z',
      },
      {
        id: 'p2',
        userId: 'u1',
        name: 'Espinafres',
        quantityLabel: '200 g',
        category: 'Hortícolas',
        storageLocation: 'frigorifico',
        expiryDate: addDaysDateKey(2, refDate),
        source: 'fridge_ai',
        createdAt: '2026-11-27T10:00:00Z',
        updatedAt: '2026-11-27T10:00:00Z',
      },
      {
        id: 'p3',
        userId: 'u1',
        name: 'Iogurte natural',
        quantityLabel: '170 g',
        category: 'Lacticínios',
        storageLocation: 'frigorifico',
        expiryDate: addDaysDateKey(-1, refDate),
        source: 'manual',
        createdAt: '2026-11-15T10:00:00Z',
        updatedAt: '2026-11-15T10:00:00Z',
      },
    ];

    assert.equal(computeExpiryStatus(items[2].expiryDate, refDate).status, 'expired');
    assert.equal(computeExpiryStatus(items[1].expiryDate, refDate).status, 'expiring_soon');
    assert.equal(computeExpiryStatus(items[0].expiryDate, refDate).status, 'fresh');

    const sorted = sortPantryByUrgency(items, refDate);
    assert.deepEqual(
      sorted.map((i) => i.id),
      ['p3', 'p2', 'p1']
    );
  });
});

describe('Food Challenges & Achievement System', () => {
  const refDate = new Date(2026, 10, 29, 12, 0, 0);

  it('computes real challenge and achievement progress from user logs', () => {
    const meals: MealRecord[] = [
      sampleMeal({ id: 'm1', analyzedAt: '2026-11-29T12:00:00.000Z' }),
      sampleMeal({ id: 'm2', analyzedAt: '2026-11-28T12:00:00.000Z' }),
      sampleMeal({ id: 'm3', analyzedAt: '2026-11-27T12:00:00.000Z' }),
    ];
    const water: WaterLog[] = [
      { id: 'w1', userId: 'u1', amountMl: 1600, dateKey: '2026-11-29', loggedAt: '2026-11-29T10:00:00.000Z' },
      { id: 'w2', userId: 'u1', amountMl: 1700, dateKey: '2026-11-28', loggedAt: '2026-11-28T10:00:00.000Z' },
      { id: 'w3', userId: 'u1', amountMl: 1500, dateKey: '2026-11-27', loggedAt: '2026-11-27T10:00:00.000Z' },
    ];
    const favs: FavoriteItem[] = [];

    const challenges = evaluateChallenges(meals, water, [], [], refDate);
    const hydrationChallenge = challenges.find((c) => c.key === 'hydration_streak_3');
    assert.ok(hydrationChallenge);
    assert.equal(hydrationChallenge.current, 3);
    assert.equal(hydrationChallenge.isGoalMet, true);

    const badges = evaluateAchievements(meals, water, favs, [], [], refDate);
    const consistencyBadge = badges.find((b) => b.key === 'consistency_3');
    assert.equal(consistencyBadge?.unlocked, true);
    assert.equal(badges.find((b) => b.key === 'hydration_hero')?.unlocked, true);
  });
});

describe('Food Timeline, Meal Memory, Weekly Metrics & Cooking Timer', () => {
  it('groups meals and water logs chronologically by day', () => {
    const meals = [sampleMeal({ id: 'm1', analyzedAt: '2026-11-29T13:15:00.000Z' })];
    const water: WaterLog[] = [
      { id: 'w1', userId: 'u1', amountMl: 300, dateKey: '2026-11-29', loggedAt: '2026-11-29T09:00:00.000Z' },
    ];
    const groups = buildFoodTimelineGroups(meals, water);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].totalCalories, 600);
    assert.equal(groups[0].totalWaterMl, 300);
    assert.equal(groups[0].entries[0].kind, 'meal');
    assert.equal(groups[0].entries[1].kind, 'water');
  });

  it('finds meals with accent-insensitive Meal Memory search', () => {
    const meals = [
      sampleMeal({ id: 'm1', mealName: 'Taça de Salmão Grelhado' }),
      sampleMeal({ id: 'm2', mealName: 'Iogurte Grego', totalCalories: 320, totalProteinG: 20, foods: [] }),
    ];
    const hits = searchMealMemoryLocal(meals, 'salmao');
    assert.equal(hits.length, 1);
    assert.equal(hits[0].id, 'm1');
  });

  it('computes 7-day weekly report averages accurately', () => {
    const refDate = new Date(2026, 10, 29, 12, 0, 0);
    const meals = [
      sampleMeal({ id: 'm1', analyzedAt: '2026-11-29T12:00:00.000Z', totalCalories: 600 }),
      sampleMeal({ id: 'm2', analyzedAt: '2026-11-28T12:00:00.000Z', totalCalories: 400 }),
    ];
    const metrics = computeWeeklyReportMetrics(meals, [], refDate);
    assert.equal(metrics.mealsLogged, 2);
    assert.equal(metrics.daysWithLogs, 2);
    assert.equal(metrics.avgCalories, 500);
  });

  it('parses step timer minutes from Portuguese recipe instructions', () => {
    assert.equal(parseStepDurationMinutes('Coze os brócolos a vapor durante 4 minutos.'), 4);
    assert.equal(parseStepDurationMinutes('Grelha o salmão 3 a 5 minutos de cada lado.'), 4);
    assert.equal(parseStepDurationMinutes('Serve de imediato com limão fresco.'), null);
  });
});
