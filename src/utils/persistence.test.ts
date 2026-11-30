import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectMealsForCloudMigration,
  collectMessagesForCloudMigration,
  persistMealsWithQuotaFallback,
  type StorageLike,
} from './persistence.ts';
import type { AssistantMessage, MealRecord } from '../types/fitai.ts';

function makeMeal(id: string, imageDataUrl?: string): MealRecord {
  return {
    id,
    userId: 'guest-demo',
    mealName: `Prato ${id}`,
    mealCategory: 'Almoço',
    imageDataUrl,
    analyzedAt: '2026-11-29T12:00:00.000Z',
    isEdited: false,
    totalCalories: 450,
    totalProteinG: 30,
    totalCarbsG: 45,
    totalFatG: 15,
    totalFiberG: 6,
    allergens: [],
    micronutrients: [],
    nutritionalEvaluation: 'Estimativa equilibrada.',
    suggestions: [],
    foods: [
      {
        id: 'f1',
        name: 'Salmão',
        quantityLabel: '150 g',
        grams: 150,
        calories: 300,
        proteinG: 30,
        carbsG: 0,
        fatG: 15,
        fiberG: 0,
        probableIngredients: ['Salmão'],
        confidence: 'alta',
      },
    ],
  };
}

test('persistMealsWithQuotaFallback strips oldest data URLs when quota is tight', () => {
  const hugeBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(600);
  const meals = [
    makeMeal('meal_newest', 'data:image/jpeg;base64,BBB'),
    makeMeal('meal_oldest', hugeBase64),
  ];
  const expectedStrippedSize = JSON.stringify([meals[0], makeMeal('meal_oldest')]).length;

  const store = new Map<string, string>();
  const tightStorage: StorageLike = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      if (v.length > expectedStrippedSize + 20) {
        throw new Error('QuotaExceededError');
      }
      store.set(k, v);
    },
    removeItem: (k) => store.delete(k),
  };

  const ok = persistMealsWithQuotaFallback(tightStorage, 'meals', meals);
  assert.equal(ok, true);

  const saved = JSON.parse(store.get('meals')!) as MealRecord[];
  assert.equal(saved.length, 2);
  assert.equal(saved[0].imageDataUrl, 'data:image/jpeg;base64,BBB');
  assert.equal(saved[1].imageDataUrl, undefined);
});

test('collectMealsForCloudMigration excludes unmodified seed meals and deduplicates', () => {
  const localMeals = [
    makeMeal('meal_1'),
    makeMeal('seed-meal-1'),
  ];
  const pendingMeals = [makeMeal('meal_1'), makeMeal('meal_2')];

  const migrated = collectMealsForCloudMigration(localMeals, pendingMeals);
  const ids = migrated.map((m) => m.id).sort();
  assert.deepEqual(ids, ['meal_1', 'meal_2']);
});

test('collectMessagesForCloudMigration ignores welcome message and deduplicates', () => {
  const welcome: AssistantMessage = {
    id: 'welcome-msg',
    userId: 'guest-demo',
    role: 'assistant',
    content: 'Olá!',
    createdAt: '2026-11-29T10:00:00.000Z',
  };
  const userMsg: AssistantMessage = {
    id: 'msg_1',
    userId: 'guest-demo',
    role: 'user',
    content: 'Que alimentos têm proteína?',
    createdAt: '2026-11-29T10:01:00.000Z',
  };

  const migrated = collectMessagesForCloudMigration([welcome, userMsg], [userMsg]);
  assert.equal(migrated.length, 1);
  assert.equal(migrated[0].id, 'msg_1');
});
