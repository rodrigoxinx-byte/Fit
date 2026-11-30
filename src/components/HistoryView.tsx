import React, { useState } from 'react';
import {
  Calendar,
  Camera,
  Check,
  Clock,
  Droplets,
  Edit3,
  FlaskConical,
  Heart,
  List,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import type { MealCategory, MealRecord } from '../types/fitai';
import { buildFoodTimelineGroups } from '../utils/fitaiAdvanced';
import {
  aggregateDailySummary,
  aggregatePeriodSeries,
  recalculateMealTotals,
  roundInt,
  roundOne,
  scaleFoodItem,
  toLocalDateKey,
} from '../utils/nutrition';
import { MealImage } from './MealImage';

const FILTER_OPTIONS: Array<'Todas' | MealCategory> = [
  'Todas',
  'Pequeno-almoço',
  'Almoço',
  'Jantar',
  'Lanche',
];

export function HistoryView() {
  const {
    meals,
    waterLogs,
    mealsLoading,
    saveMeal,
    updateMeal,
    deleteMeal,
    saveFavorite,
    settings,
    setActiveSection,
    openMealInSimulator,
    firebaseUser,
  } = useFitAI();

  const [viewMode, setViewMode] = useState<'list' | 'timeline'>('list');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Todas' | MealCategory>('Todas');
  const [selectedDate, setSelectedDate] = useState<string>(''); // '' = all days
  const [editingMeal, setEditingMeal] = useState<MealRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedFavIds, setSavedFavIds] = useState<Record<string, boolean>>({});

  // Manual food entry modal/panel state
  const [manualOpen, setManualOpen] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualCategory, setManualCategory] = useState<MealCategory>('Almoço');
  const [manualFoodName, setManualFoodName] = useState('');
  const [manualGrams, setManualGrams] = useState(150);
  const [manualCalories, setManualCalories] = useState(250);
  const [manualProtein, setManualProtein] = useState(20);
  const [manualCarbs, setManualCarbs] = useState(25);
  const [manualFat, setManualFat] = useState(8);
  const [manualFiber, setManualFiber] = useState(4);

  const todayKey = toLocalDateKey(new Date().toISOString());
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterdayDate.toISOString());

  const weeklySeries = aggregatePeriodSeries(meals, new Date(), 7);
  const weeklyMealsCount = weeklySeries.reduce((acc, d) => acc + d.mealCount, 0);
  const weeklyAvgCal = roundInt(
    weeklySeries.reduce((acc, d) => acc + d.calories, 0) /
      Math.max(1, weeklySeries.filter((d) => d.mealCount > 0).length)
  );
  const weeklyAvgProt = roundOne(
    weeklySeries.reduce((acc, d) => acc + d.proteinG, 0) /
      Math.max(1, weeklySeries.filter((d) => d.mealCount > 0).length)
  );

  const activeDaySummary = selectedDate ? aggregateDailySummary(meals, selectedDate) : null;

  const filteredMeals = meals.filter((meal) => {
    const matchesCategory = categoryFilter === 'Todas' || meal.mealCategory === categoryFilter;
    const matchesDate = !selectedDate || toLocalDateKey(meal.analyzedAt) === selectedDate;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      meal.mealName.toLowerCase().includes(q) ||
      meal.foods.some((f) => f.name.toLowerCase().includes(q));
    return matchesCategory && matchesDate && matchesSearch;
  });

  const handleEditGrams = (foodId: string, newGrams: number) => {
    if (!editingMeal) return;
    const updatedFoods = editingMeal.foods.map((f) =>
      f.id === foodId ? scaleFoodItem(f, newGrams) : f
    );
    const totals = recalculateMealTotals(updatedFoods);
    setEditingMeal({ ...editingMeal, foods: updatedFoods, ...totals });
  };

  const handleSaveEdit = async () => {
    if (!editingMeal) return;
    setSavingId(editingMeal.id);
    try {
      await updateMeal({ ...editingMeal, isEdited: true });
      setEditingMeal(null);
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (mealId: string) => {
    setSavingId(mealId);
    try {
      await deleteMeal(mealId);
      setConfirmDeleteId(null);
    } finally {
      setSavingId(null);
    }
  };

  const handleAddManualMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim() || !manualFoodName.trim()) return;

    const targetIso = selectedDate
      ? new Date(`${selectedDate}T12:30:00`).toISOString()
      : new Date().toISOString();

    const record: MealRecord = {
      id: `meal_manual_${Date.now()}`,
      userId: firebaseUser?.uid || 'guest-demo',
      mealName: manualName.trim(),
      mealCategory: manualCategory,
      analyzedAt: targetIso,
      isEdited: false,
      totalCalories: Math.max(0, Math.round(manualCalories)),
      totalProteinG: Math.max(0, roundOne(manualProtein)),
      totalCarbsG: Math.max(0, roundOne(manualCarbs)),
      totalFatG: Math.max(0, roundOne(manualFat)),
      totalFiberG: Math.max(0, roundOne(manualFiber)),
      micronutrients: [],
      allergens: [],
      nutritionalEvaluation:
        'Registo adicionado manualmente ao diário alimentar pelo utilizador.',
      suggestions: [],
      foods: [
        {
          id: `manual_food_${Date.now()}`,
          name: manualFoodName.trim(),
          quantityLabel: `${Math.max(1, Math.round(manualGrams))} g`,
          grams: Math.max(1, Math.round(manualGrams)),
          calories: Math.max(0, Math.round(manualCalories)),
          proteinG: Math.max(0, roundOne(manualProtein)),
          carbsG: Math.max(0, roundOne(manualCarbs)),
          fatG: Math.max(0, roundOne(manualFat)),
          fiberG: Math.max(0, roundOne(manualFiber)),
          probableIngredients: [manualFoodName.trim()],
          confidence: 'alta',
        },
      ],
    };

    await saveMeal(record);
    setManualName('');
    setManualFoodName('');
    setManualOpen(false);
  };

  const handleFavoriteMeal = async (meal: MealRecord) => {
    await saveFavorite({
      itemType: 'meal',
      title: meal.mealName,
      subtitle: `${meal.mealCategory} · ${meal.foods.length} alimentos`,
      collectionName: settings.favoriteCollections[0] || 'Geral',
      imageUrl: meal.imageDataUrl,
      refId: meal.id,
      calories: meal.totalCalories,
      proteinG: meal.totalProteinG,
      carbsG: meal.totalCarbsG,
      fatG: meal.totalFatG,
      fiberG: meal.totalFiberG,
      isDeclaredNutrition: false,
      ingredients: meal.foods.map((f) => `${f.name} (${f.quantityLabel})`),
      steps: [],
      allergens: meal.allergens,
    });
    setSavedFavIds((prev) => ({ ...prev, [meal.id]: true }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Diário Alimentar & Histórico
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Consulta por dia, adiciona alimentos manualmente, edita porções ou guarda refeições nos
            favoritos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#111215] border border-white/10 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                viewMode === 'list' ? 'bg-[#A3E635] text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              Cartões
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                viewMode === 'timeline'
                  ? 'bg-[#A3E635] text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              Food Timeline
            </button>
          </div>
          <button
            type="button"
            onClick={() => setManualOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#111215] border border-white/15 text-white rounded-lg hover:bg-zinc-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#A3E635]" aria-hidden="true" />
            Adicionar manualmente
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('scanner')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
            Analisar com foto
          </button>
        </div>
      </div>

      {/* Weekly Summary Strip + Day Filter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-[#111215] border border-white/10 rounded-xl p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs text-zinc-400">Resumo semanal (7 dias)</div>
            <div className="font-mono text-sm text-white tabular-nums mt-1">
              {weeklyMealsCount} refeições · ~{weeklyAvgCal} kcal/dia · {weeklyAvgProt} g prot/dia
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveSection('statistics')}
            className="text-xs font-medium text-[#A3E635] hover:underline shrink-0 cursor-pointer"
          >
            Ver evolução
          </button>
        </div>

        <div className="lg:col-span-7 bg-[#111215] border border-white/10 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { label: 'Todos os dias', value: '' },
              { label: 'Hoje', value: todayKey },
              { label: 'Ontem', value: yesterdayKey },
            ].map((tab) => (
              <button
                key={tab.label}
                type="button"
                onClick={() => setSelectedDate(tab.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  selectedDate === tab.value
                    ? 'bg-[#A3E635] text-black'
                    : 'text-zinc-400 hover:text-white bg-zinc-950'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-zinc-400">
            <Calendar className="w-3.5 h-3.5 text-[#A3E635]" aria-hidden="true" />
            <input
              type="date"
              aria-label="Filtrar por dia"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-2.5 py-1 text-xs bg-zinc-950 border border-white/15 rounded-md text-white focus:outline-none focus:border-[#A3E635]"
            />
          </label>
        </div>
      </div>

      {/* Selected Day Macro Strip */}
      {activeDaySummary && (
        <div className="bg-[#111215] border border-[#A3E635]/30 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 font-mono text-xs tabular-nums">
          <span className="text-zinc-300 font-sans">
            Totais do dia <strong className="text-white">{selectedDate}</strong> ({activeDaySummary.mealCount} refeições):
          </span>
          <div className="flex flex-wrap gap-4">
            <span className="text-white font-semibold">~{activeDaySummary.calories} kcal</span>
            <span className="text-[#A3E635]">P {activeDaySummary.proteinG} g</span>
            <span className="text-zinc-200">HC {activeDaySummary.carbsG} g</span>
            <span className="text-zinc-300">G {activeDaySummary.fatG} g</span>
            <span className="text-zinc-400">Fib {activeDaySummary.fiberG} g</span>
          </div>
        </div>
      )}

      {/* Manual Meal Creation Form */}
      {manualOpen && (
        <form
          onSubmit={handleAddManualMeal}
          className="bg-[#111215] border border-[#A3E635]/40 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-white">
              Registar alimento ou refeição manualmente
            </h3>
            <button
              type="button"
              onClick={() => setManualOpen(false)}
              className="p-1 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="manual-meal-name" className="block text-xs text-zinc-400 mb-1">
                Nome da refeição
              </label>
              <input
                id="manual-meal-name"
                type="text"
                required
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Ex: Omelete com espinafres"
                className="w-full px-3 py-2 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white"
              />
            </div>
            <div>
              <label htmlFor="manual-food-name" className="block text-xs text-zinc-400 mb-1">
                Alimento principal
              </label>
              <input
                id="manual-food-name"
                type="text"
                required
                value={manualFoodName}
                onChange={(e) => setManualFoodName(e.target.value)}
                placeholder="Ex: 2 ovos + espinafres"
                className="w-full px-3 py-2 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white"
              />
            </div>
            <div>
              <label htmlFor="manual-cat" className="block text-xs text-zinc-400 mb-1">
                Categoria
              </label>
              <select
                id="manual-cat"
                value={manualCategory}
                onChange={(e) => setManualCategory(e.target.value as MealCategory)}
                className="w-full px-3 py-2 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white"
              >
                <option value="Pequeno-almoço">Pequeno-almoço</option>
                <option value="Almoço">Almoço</option>
                <option value="Jantar">Jantar</option>
                <option value="Lanche">Lanche</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 font-mono">
            <div>
              <label htmlFor="manual-grams" className="block font-sans text-xs text-zinc-400 mb-1">
                Peso (g)
              </label>
              <input
                id="manual-grams"
                type="number"
                min={1}
                value={manualGrams}
                onChange={(e) => setManualGrams(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white"
              />
            </div>
            <div>
              <label htmlFor="manual-cal" className="block font-sans text-xs text-zinc-400 mb-1">
                Calorias
              </label>
              <input
                id="manual-cal"
                type="number"
                min={0}
                value={manualCalories}
                onChange={(e) => setManualCalories(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white"
              />
            </div>
            <div>
              <label htmlFor="manual-prot" className="block font-sans text-xs text-zinc-400 mb-1">
                Proteína (g)
              </label>
              <input
                id="manual-prot"
                type="number"
                min={0}
                step="0.5"
                value={manualProtein}
                onChange={(e) => setManualProtein(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-zinc-950 border border-white/10 rounded-lg text-[#A3E635]"
              />
            </div>
            <div>
              <label htmlFor="manual-carbs" className="block font-sans text-xs text-zinc-400 mb-1">
                Hidratos (g)
              </label>
              <input
                id="manual-carbs"
                type="number"
                min={0}
                step="0.5"
                value={manualCarbs}
                onChange={(e) => setManualCarbs(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white"
              />
            </div>
            <div>
              <label htmlFor="manual-fat" className="block font-sans text-xs text-zinc-400 mb-1">
                Gordura (g)
              </label>
              <input
                id="manual-fat"
                type="number"
                min={0}
                step="0.5"
                value={manualFat}
                onChange={(e) => setManualFat(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white"
              />
            </div>
            <div>
              <label htmlFor="manual-fiber" className="block font-sans text-xs text-zinc-400 mb-1">
                Fibra (g)
              </label>
              <input
                id="manual-fiber"
                type="number"
                min={0}
                step="0.5"
                value={manualFiber}
                onChange={(e) => setManualFiber(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setManualOpen(false)}
              className="px-4 py-2 text-xs text-zinc-300 bg-zinc-900 border border-white/10 rounded-lg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
            >
              Guardar no diário
            </button>
          </div>
        </form>
      )}

      {/* Search & Category Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar por prato ou alimento..."
            aria-label="Pesquisar refeições"
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#111215] border border-white/10 rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#A3E635]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#111215] border border-white/10 rounded-lg overflow-x-auto">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setCategoryFilter(opt)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === opt
                  ? 'bg-[#A3E635] text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      {/* Meals List */}
      {mealsLoading ? (
        <div className="space-y-4">
          <div className="h-32 rounded-2xl bg-[#111215] border border-white/10 animate-pulse" />
          <div className="h-32 rounded-2xl bg-[#111215] border border-white/10 animate-pulse" />
        </div>
      ) : filteredMeals.length === 0 ? (
        <div className="bg-[#111215] border border-white/10 rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm text-zinc-400">
            Nenhuma refeição encontrada para os filtros selecionados.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategoryFilter('Todas');
              setSelectedDate('');
            }}
            className="px-4 py-2 text-xs font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:bg-zinc-800 cursor-pointer"
          >
            Limpar filtros
          </button>
        </div>
      ) : viewMode === 'list' ? (
        <div className="space-y-4">
          {filteredMeals.map((meal) => {
            const isEditing = editingMeal?.id === meal.id;
            const current = isEditing && editingMeal ? editingMeal : meal;
            return (
              <div
                key={meal.id}
                className="bg-[#111215] border border-white/10 rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-col md:flex-row gap-5">
                  <div className="w-full md:w-48 aspect-[4/3] rounded-xl overflow-hidden border border-white/10 shrink-0">
                    <MealImage
                      src={meal.imageDataUrl}
                      alt={meal.mealName}
                      className="w-full h-full"
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="text-xs text-zinc-400">
                          {meal.mealCategory} ·{' '}
                          {new Date(meal.analyzedAt).toLocaleString('pt-PT', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                          {meal.isEdited ? ' · Editado' : ''}
                        </div>
                        {isEditing ? (
                          <input
                            type="text"
                            aria-label="Editar nome da refeição"
                            value={current.mealName}
                            onChange={(e) =>
                              setEditingMeal({ ...current, mealName: e.target.value })
                            }
                            className="w-full px-3 py-1.5 text-base font-semibold bg-zinc-950 border border-white/15 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
                          />
                        ) : (
                          <h3 className="font-display text-lg font-semibold text-white">
                            {meal.mealName}
                          </h3>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setEditingMeal(null)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-zinc-300 bg-zinc-900 border border-white/10 rounded-lg hover:bg-zinc-800 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                              Cancelar
                            </button>
                            <button
                              type="button"
                              disabled={savingId === meal.id}
                              onClick={handleSaveEdit}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              Guardar
                            </button>
                          </>
                        ) : confirmDeleteId === meal.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-3 py-1.5 text-xs text-zinc-300 bg-zinc-900 border border-white/10 rounded-lg cursor-pointer"
                            >
                              Manter
                            </button>
                            <button
                              type="button"
                              disabled={savingId === meal.id}
                              onClick={() => handleDelete(meal.id)}
                              className="px-3 py-1.5 text-xs font-semibold bg-red-500 text-white rounded-lg hover:bg-red-400 cursor-pointer"
                            >
                              Confirmar eliminação
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => openMealInSimulator(meal)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-zinc-200 bg-zinc-900 border border-white/10 rounded-lg hover:border-[#A3E635] cursor-pointer"
                            >
                              <FlaskConical className="w-3.5 h-3.5 text-[#A3E635]" aria-hidden="true" />
                              Simular
                            </button>
                            <button
                              type="button"
                              aria-label={`Guardar ${meal.mealName} nos favoritos`}
                              onClick={() => handleFavoriteMeal(meal)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-zinc-300 bg-zinc-900 border border-white/10 rounded-lg hover:border-[#A3E635] cursor-pointer"
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${savedFavIds[meal.id] ? 'text-[#A3E635] fill-[#A3E635]' : ''}`}
                                aria-hidden="true"
                              />
                              {savedFavIds[meal.id] ? 'Favorito' : 'Guardar'}
                            </button>
                            <button
                              type="button"
                              aria-label={`Editar ${meal.mealName}`}
                              onClick={() => setEditingMeal({ ...meal })}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-200 bg-zinc-900 border border-white/10 rounded-lg hover:bg-zinc-800 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              Editar
                            </button>
                            <button
                              type="button"
                              aria-label={`Eliminar ${meal.mealName}`}
                              onClick={() => setConfirmDeleteId(meal.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-400 bg-zinc-900 border border-white/10 rounded-lg hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Eliminar
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 py-2.5 border-y border-white/10 font-mono text-xs tabular-nums">
                      <span className="text-white font-semibold">
                        ~{current.totalCalories} kcal (estimativa)
                      </span>
                      <span className="text-[#A3E635]">Proteína {current.totalProteinG} g</span>
                      <span className="text-zinc-200">Hidratos {current.totalCarbsG} g</span>
                      <span className="text-zinc-300">Gordura {current.totalFatG} g</span>
                      <span className="text-zinc-400">Fibra {current.totalFiberG} g</span>
                    </div>

                    {isEditing ? (
                      <div className="space-y-2 pt-1">
                        {current.foods.map((food) => (
                          <div
                            key={food.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-1.5"
                          >
                            <span className="text-sm text-zinc-200">{food.name}</span>
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min={1}
                                max={5000}
                                aria-label={`Gramas de ${food.name}`}
                                value={food.grams}
                                onChange={(e) => handleEditGrams(food.id, Number(e.target.value))}
                                className="w-20 px-2.5 py-1 text-xs font-mono tabular-nums bg-zinc-950 border border-white/15 rounded text-white"
                              />
                              <span className="text-xs text-zinc-400">g</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-xs text-zinc-400 leading-relaxed">
                        Alimentos:{' '}
                        {meal.foods.map((f) => `${f.name} (${f.quantityLabel})`).join(' · ')}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-6" data-testid="food-timeline-view">
          {buildFoodTimelineGroups(filteredMeals, waterLogs)
            .filter((g) => !selectedDate || g.dateKey === selectedDate)
            .map((group) => (
              <div
                key={group.dateKey}
                className="bg-[#111215] border border-white/10 rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
                  <div>
                    <h3 className="font-display text-base font-bold text-white capitalize">
                      {group.dateLabel}
                    </h3>
                    <span className="font-mono text-[11px] text-zinc-500">{group.dateKey}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums">
                    <span className="text-white font-semibold">~{group.totalCalories} kcal</span>
                    <span className="text-[#A3E635]">P {group.totalProteinG} g</span>
                    <span className="text-sky-300">{group.totalWaterMl} ml água</span>
                  </div>
                </div>

                <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-2 before:top-2 before:bottom-2 before:w-px before:bg-white/10">
                  {group.entries.map((entry) =>
                    entry.kind === 'meal' ? (
                      <div key={entry.id} className="relative">
                        <span className="absolute -left-[21px] top-1.5 w-3 h-3 rounded-full bg-[#A3E635] border-2 border-[#111215]" />
                        <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 text-xs text-zinc-400">
                              <span className="font-mono text-[#A3E635]">{entry.timeLabel}</span>
                              <span>·</span>
                              <span>{entry.meal.mealCategory}</span>
                            </div>
                            <div className="text-sm font-semibold text-white">
                              {entry.meal.mealName}
                            </div>
                            <div className="text-xs text-zinc-400">
                              {entry.meal.foods.map((f) => f.name).join(' · ')}
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right font-mono text-xs tabular-nums">
                              <div className="text-white font-semibold">
                                ~{entry.meal.totalCalories} kcal
                              </div>
                              <div className="text-[#A3E635]">P {entry.meal.totalProteinG} g</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => openMealInSimulator(entry.meal)}
                              className="px-2.5 py-1.5 text-xs bg-[#111215] border border-white/10 rounded-lg text-zinc-300 hover:border-[#A3E635] cursor-pointer"
                            >
                              Simular
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div key={entry.id} className="relative">
                        <span className="absolute -left-[21px] top-1.5 w-3 h-3 rounded-full bg-sky-400 border-2 border-[#111215]" />
                        <div className="px-3.5 py-2.5 rounded-xl bg-zinc-950/70 border border-sky-400/20 flex items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2 text-zinc-300">
                            <span className="font-mono text-sky-300">{entry.timeLabel}</span>
                            <Droplets className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                            <span>Hidratação registada</span>
                          </div>
                          <span className="font-mono text-sky-300 font-semibold">
                            +{entry.water.amountMl} ml
                          </span>
                        </div>
                      </div>
                    )
                  )}
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
