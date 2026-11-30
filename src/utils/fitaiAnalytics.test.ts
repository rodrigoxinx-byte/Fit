import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateWaterByDay,
  buildShoppingItemsFromIngredients,
  categorizeIngredient,
  computeFoodVariety,
  computeMealDiff,
  computeTopConsumedFoods,
  mergeShoppingItems,
} from './fitaiAnalytics';
import type { MealRecord, WaterLog } from '../types/fitai';

function sampleMeal(id: string, foodNames: string[], cal: number): MealRecord {
  return {
    id,
    userId: 'u1',
    mealName: `Refeição ${id}`,
    mealCategory: 'Almoço',
    analyzedAt: '2026-11-29T12:00:00.000Z',
    isEdited: false,
    totalCalories: cal,
    totalProteinG: 30,
    totalCarbsG: 40,
    totalFatG: 15,
    totalFiberG: 8,
    micronutrients: [],
    allergens: [],
    nutritionalEvaluation: 'Equilibrado',
    suggestions: [],
    foods: foodNames.map((name, idx) => ({
      id: `${id}_${idx}`,
      name,
      quantityLabel: '100 g',
      grams: 100,
      calories: Math.round(cal / foodNames.length),
      proteinG: 10,
      carbsG: 15,
      fatG: 5,
      fiberG: 2,
      probableIngredients: [name],
      confidence: 'alta',
    })),
  };
}

test('computeTopConsumedFoods and computeFoodVariety rank recurring foods', () => {
  const meals = [
    sampleMeal('m1', ['Salmão grelhado', 'Quinoa cozida', 'Abacate'], 600),
    sampleMeal('m2', ['Salmão grelhado', 'Brócolos'], 480),
  ];

  const top = computeTopConsumedFoods(meals);
  assert.equal(top[0].name, 'Salmão grelhado');
  assert.equal(top[0].count, 2);

  const variety = computeFoodVariety(meals);
  assert.equal(variety.distinctFoodsCount, 4);
  assert.equal(variety.totalOccurrences, 5);
  assert.equal(variety.varietyScorePct, 80);
});

test('categorizeIngredient and mergeShoppingItems group and deduplicate ingredients', () => {
  assert.equal(categorizeIngredient('Lombo de salmão fresco'), 'Proteínas e Peixe');
  assert.equal(categorizeIngredient('Iogurte grego natural'), 'Lacticínios e Ovos');
  assert.equal(categorizeIngredient('Espinafres baby'), 'Hortícolas e Fruta');
  assert.equal(categorizeIngredient('Quinoa tricolor'), 'Cereais e Leguminosas');

  const itemsA = buildShoppingItemsFromIngredients(
    [{ name: 'Salmão fresco', amount: '200 g', swapAlternative: 'Truta' }],
    'Receita 1'
  );
  itemsA[0].checked = true;

  const itemsB = buildShoppingItemsFromIngredients(
    [
      { name: 'Salmão fresco', amount: '300 g', swapAlternative: 'Truta' },
      { name: 'Abacate maduro', amount: '1 un', swapAlternative: 'Azeite' },
    ],
    'Receita 2'
  );

  const merged = mergeShoppingItems(itemsA, itemsB);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].checked, false);
  assert.equal(merged[0].amount, '300 g');
});

test('aggregateWaterByDay sums daily logs over 7 days', () => {
  const logs: WaterLog[] = [
    { id: 'w1', userId: 'u1', amountMl: 250, dateKey: '2026-11-29', loggedAt: '2026-11-29T09:00:00.000Z' },
    { id: 'w2', userId: 'u1', amountMl: 500, dateKey: '2026-11-29', loggedAt: '2026-11-29T13:00:00.000Z' },
    { id: 'w3', userId: 'u1', amountMl: 300, dateKey: '2026-11-28', loggedAt: '2026-11-28T11:00:00.000Z' },
  ];
  const series = aggregateWaterByDay(logs, new Date('2026-11-29T12:00:00.000Z'), 7);
  assert.equal(series.length, 7);
  assert.equal(series[6].totalMl, 750);
  assert.equal(series[5].totalMl, 300);
});

test('computeMealDiff calculates accurate differences between two meals', () => {
  const diff = computeMealDiff(sampleMeal('a', ['Frango'], 620), sampleMeal('b', ['Salmão'], 500));
  assert.equal(diff.caloriesDiff, 120);
});
