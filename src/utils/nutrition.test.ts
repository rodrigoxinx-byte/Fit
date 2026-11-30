import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateDailySummary,
  aggregatePeriodSeries,
  calculateConsistencyStreak,
  calculateMacroPercentages,
  clampNutritionalTargets,
  computeNutrientGoalProgress,
  detectUserAllergens,
  recalculateMealTotals,
  scaleFoodItem,
} from './nutrition';
import type { FoodItem, MealRecord } from '../types/fitai';

const sampleFood: FoodItem = {
  id: 'f1',
  name: 'Salmão grelhado',
  quantityLabel: '150 g',
  grams: 150,
  calories: 312,
  proteinG: 34,
  carbsG: 0,
  fatG: 19.5,
  fiberG: 0,
  probableIngredients: ['Salmão', 'Azeite', 'Sésamo'],
  confidence: 'alta',
};

test('scaleFoodItem scales macros and calories proportionally', () => {
  const scaled = scaleFoodItem(sampleFood, 300);
  assert.equal(scaled.grams, 300);
  assert.equal(scaled.calories, 624);
  assert.equal(scaled.proteinG, 68);
  assert.equal(scaled.fatG, 39);
  assert.equal(scaled.quantityLabel, '300 g');
});

test('recalculateMealTotals sums all food items cleanly', () => {
  const second: FoodItem = {
    ...sampleFood,
    id: 'f2',
    name: 'Quinoa cozida',
    grams: 120,
    calories: 144,
    proteinG: 5.2,
    carbsG: 25.6,
    fatG: 2.3,
    fiberG: 3.4,
  };
  const totals = recalculateMealTotals([sampleFood, second]);
  assert.equal(totals.totalCalories, 456);
  assert.equal(totals.totalProteinG, 39.2);
  assert.equal(totals.totalCarbsG, 25.6);
  assert.equal(totals.totalFatG, 21.8);
  assert.equal(totals.totalFiberG, 3.4);
});

test('calculateMacroPercentages returns 4/4/9 kcal split summing to 100%', () => {
  const split = calculateMacroPercentages(40, 50, 20); // 160 + 200 + 180 = 540 kcal
  assert.equal(split.proteinKcal, 160);
  assert.equal(split.carbsKcal, 200);
  assert.equal(split.fatKcal, 180);
  assert.equal(split.proteinPct + split.carbsPct + split.fatPct, 100);
});

test('aggregateDailySummary and aggregatePeriodSeries group meals by local date', () => {
  const meals: MealRecord[] = [
    {
      id: 'm1',
      userId: 'u1',
      mealName: 'Taça de Salmão',
      mealCategory: 'Almoço',
      analyzedAt: '2026-11-29T12:30:00.000Z',
      foods: [sampleFood],
      totalCalories: 580,
      totalProteinG: 42,
      totalCarbsG: 48,
      totalFatG: 22,
      totalFiberG: 8,
      micronutrients: [],
      allergens: ['Peixe', 'Sésamo'],
      nutritionalEvaluation: 'Refeição equilibrada.',
      suggestions: [],
      isEdited: false,
    },
    {
      id: 'm2',
      userId: 'u1',
      mealName: 'Iogurte Grego',
      mealCategory: 'Pequeno-almoço',
      analyzedAt: '2026-11-28T08:15:00.000Z',
      foods: [sampleFood],
      totalCalories: 360,
      totalProteinG: 24,
      totalCarbsG: 35,
      totalFatG: 12,
      totalFiberG: 6,
      micronutrients: [],
      allergens: ['Lacticínios'],
      nutritionalEvaluation: 'Bom aporte proteico.',
      suggestions: [],
      isEdited: false,
    },
  ];

  const day = aggregateDailySummary(meals, '2026-11-29');
  assert.equal(day.mealCount, 1);
  assert.equal(day.calories, 580);

  const series = aggregatePeriodSeries(meals, new Date('2026-11-29T12:00:00.000Z'), 7);
  assert.equal(series.length, 7);
  assert.equal(series[6].calories, 580);
  assert.equal(series[5].calories, 360);

  const streak = calculateConsistencyStreak(meals, new Date('2026-11-29T12:00:00.000Z'));
  assert.equal(streak.activeDaysLast30, 2);
  assert.equal(streak.currentStreak, 2);
});

test('detectUserAllergens matches accent-insensitively', () => {
  const matches = detectUserAllergens(['Peixe', 'Sésamo', 'Soja'], ['sesamo', 'Amendoim']);
  assert.deepEqual(matches, ['Sésamo']);
});

test('clampNutritionalTargets enforces Firestore schema bounds', () => {
  const clamped = clampNutritionalTargets({
    dailyCalorieTarget: 200,
    dailyProteinTarget: 999,
    dailyCarbsTarget: 250,
    dailyFatTarget: -5,
  });
  assert.deepEqual(clamped, {
    dailyCalorieTarget: 800,
    dailyProteinTarget: 600,
    dailyCarbsTarget: 250,
    dailyFatTarget: 10,
  });
});

test('computeNutrientGoalProgress computes remaining, excess, and status accurately', () => {
  const under = computeNutrientGoalProgress(1010, 2100);
  assert.equal(under.status, 'em_progresso');
  assert.equal(under.remaining, 1090);
  assert.equal(under.excess, 0);
  assert.equal(under.rawPct, 48);

  const nearGoal = computeNutrientGoalProgress(195, 200);
  assert.equal(nearGoal.status, 'atingida');
  assert.equal(nearGoal.remaining, 5);
  assert.equal(nearGoal.rawPct, 98);

  const over = computeNutrientGoalProgress(2350, 2100);
  assert.equal(over.status, 'excedida');
  assert.equal(over.remaining, 0);
  assert.equal(over.excess, 250);
  assert.equal(over.rawPct, 112);
  assert.equal(over.barPct, 100);
});
