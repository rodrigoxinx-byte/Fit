import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Heart,
  Loader2,
  ShoppingCart,
  Sparkles,
} from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import { generateWeeklyMealPlan } from '../services/api';
import type { MealPlanDay, MealPlanDoc, MealPlanSlot } from '../types/fitai';

const FOCUS_PRESETS = [
  'Equilibrado mediterrânico',
  'Rico em proteína e fibra',
  'Prático para marmita (30 min)',
  'Vegetariano variado',
];

export function MealPlannerView() {
  const {
    profile,
    mealPlan,
    saveMealPlan,
    addIngredientsToActiveShoppingList,
    saveFavorite,
    setActiveSection,
  } = useFitAI();

  const [focus, setFocus] = useState('Equilibrado mediterrânico');
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [expandedSlotId, setExpandedSlotId] = useState<string | null>(null);
  const [swappedIngredients, setSwappedIngredients] = useState<Record<string, boolean>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shoppingAddedNotice, setShoppingAddedNotice] = useState<string | null>(null);
  const [savedFavIds, setSavedFavIds] = useState<Record<string, boolean>>({});

  const activeDay: MealPlanDay | null = useMemo(() => {
    if (!mealPlan || !mealPlan.days || mealPlan.days.length === 0) return null;
    return mealPlan.days[selectedDayIndex] || mealPlan.days[0];
  }, [mealPlan, selectedDayIndex]);

  const activeDayTotals = useMemo(() => {
    if (!activeDay) return { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 };
    return activeDay.slots.reduce(
      (acc, slot) => ({
        calories: acc.calories + (Number(slot.calories) || 0),
        proteinG: acc.proteinG + (Number(slot.proteinG) || 0),
        carbsG: acc.carbsG + (Number(slot.carbsG) || 0),
        fatG: acc.fatG + (Number(slot.fatG) || 0),
      }),
      { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
    );
  }, [activeDay]);

  const handleGeneratePlan = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setShoppingAddedNotice(null);
    setIsGenerating(true);
    try {
      const result = await generateWeeklyMealPlan({
        focus: focus.trim() || 'Equilibrado mediterrânico',
        allergies: profile.allergies,
        dietaryPreferences: profile.dietaryPreferences,
        dailyCalorieTarget: profile.dailyCalorieTarget,
        dailyProteinTarget: profile.dailyProteinTarget,
      });

      const doc: MealPlanDoc = {
        id: 'current_week',
        userId: profile.uid,
        weekLabel: result.weekLabel,
        days: result.days,
        createdAt: mealPlan?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await saveMealPlan(doc);
      setSelectedDayIndex(0);
      setSwappedIngredients({});
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível gerar o planeamento semanal.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleToggleSwapIngredient = async (
    dayIdx: number,
    slotId: string,
    ingIndex: number
  ) => {
    if (!mealPlan) return;
    const key = `${dayIdx}_${slotId}_${ingIndex}`;
    const currentlySwapped = !!swappedIngredients[key];

    const updatedDays = mealPlan.days.map((day, dIdx) => {
      if (dIdx !== dayIdx) return day;
      return {
        ...day,
        slots: day.slots.map((slot) => {
          if (slot.id !== slotId) return slot;
          const nextIngredients = slot.ingredients.map((ing, idx) => {
            if (idx !== ingIndex || !ing.swapAlternative) return ing;
            return {
              ...ing,
              name: ing.swapAlternative,
              swapAlternative: ing.name,
            };
          });
          return { ...slot, ingredients: nextIngredients };
        }),
      };
    });

    setSwappedIngredients((prev) => ({ ...prev, [key]: !currentlySwapped }));
    await saveMealPlan({
      ...mealPlan,
      days: updatedDays,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleExportDayToShopping = async (day: MealPlanDay) => {
    const allIngredients = day.slots.flatMap((slot) => slot.ingredients);
    await addIngredientsToActiveShoppingList(allIngredients, `Plano · ${day.dayLabel}`);
    setShoppingAddedNotice(`Ingredientes de ${day.dayLabel} adicionados à Lista de Compras.`);
  };

  const handleExportWeekToShopping = async () => {
    if (!mealPlan) return;
    const allIngredients = mealPlan.days.flatMap((day) =>
      day.slots.flatMap((slot) => slot.ingredients)
    );
    await addIngredientsToActiveShoppingList(allIngredients, mealPlan.weekLabel);
    setShoppingAddedNotice('Todos os ingredientes da semana foram adicionados à Lista de Compras.');
  };

  const handleSaveSlotFavorite = async (slot: MealPlanSlot) => {
    await saveFavorite({
      itemType: 'recipe',
      title: slot.title,
      subtitle: `${slot.mealCategory} · ${slot.prepTimeMin} min`,
      collectionName: 'Favoritos da semana',
      calories: Math.round(slot.calories),
      proteinG: Math.round(slot.proteinG),
      carbsG: Math.round(slot.carbsG),
      fatG: Math.round(slot.fatG),
      fiberG: Math.round(slot.fiberG),
      isDeclaredNutrition: false,
      ingredients: slot.ingredients.map((i) => `${i.amount} ${i.name}`),
      steps: slot.steps,
      allergens: [],
    });
    setSavedFavIds((prev) => ({ ...prev, [slot.id]: true }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            AI Meal Planner Semanal
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Calendário semanal inteligente com 4 refeições por dia, substituição de ingredientes e
            exportação direta para compras.
          </p>
        </div>

        {mealPlan && (
          <button
            type="button"
            onClick={handleExportWeekToShopping}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-zinc-900 border border-white/15 text-white rounded-lg hover:bg-zinc-800 whitespace-nowrap self-start cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4 text-[#A3E635]" aria-hidden="true" />
            Exportar semana p/ Compras
          </button>
        )}
      </div>

      {/* Generator Controls */}
      <form
        onSubmit={handleGeneratePlan}
        className="bg-[#111215] border border-white/10 rounded-2xl p-5 space-y-4"
      >
        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1">
            <label htmlFor="planner-focus" className="block text-xs text-zinc-400 mb-1.5">
              Foco alimentar do plano semanal
            </label>
            <input
              id="planner-focus"
              type="text"
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
              placeholder="Ex: Equilibrado mediterrânico, rico em proteína..."
              className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#A3E635]"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={isGenerating}
              className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />A gerar semana...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  {mealPlan ? 'Gerar novo plano semanal' : 'Gerar plano semanal com IA'}
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-zinc-500">Sugestões rápidas:</span>
          {FOCUS_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setFocus(preset)}
              className={`px-3 py-1 text-xs rounded-lg border transition-colors cursor-pointer ${
                focus === preset
                  ? 'bg-[#A3E635]/15 border-[#A3E635] text-[#A3E635]'
                  : 'bg-zinc-950 border-white/10 text-zinc-300 hover:border-white/25'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        {profile.allergies.length > 0 && (
          <p className="text-xs text-zinc-400">
            Alergias consideradas automaticamente: {profile.allergies.join(', ')}
          </p>
        )}
      </form>

      {error && (
        <div className="px-4 py-3 text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-xl">
          {error}
        </div>
      )}

      {shoppingAddedNotice && (
        <div className="px-4 py-3 text-xs text-[#A3E635] bg-[#111215] border border-[#A3E635]/40 rounded-xl flex flex-wrap items-center justify-between gap-2">
          <span>{shoppingAddedNotice}</span>
          <button
            type="button"
            onClick={() => setActiveSection('shopping')}
            className="font-semibold underline cursor-pointer"
          >
            Abrir Lista de Compras
          </button>
        </div>
      )}

      {/* Weekly Calendar Body */}
      {!mealPlan || !activeDay ? (
        <div className="bg-[#111215] border border-white/10 rounded-2xl p-10 text-center space-y-3">
          <CalendarDays className="w-9 h-9 text-[#A3E635] mx-auto" aria-hidden="true" />
          <h3 className="font-display text-lg font-semibold text-white">
            Ainda não tens um plano semanal ativo
          </h3>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            Clica em &quot;Gerar plano semanal com IA&quot; para criar sugestões variadas de
            pequeno-almoço, almoço, jantar e lanche para os 7 dias da semana.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Week Banner & Day Selector Tabs */}
          <div className="bg-[#111215] border border-white/10 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-zinc-400">
                Plano ativo: <span className="text-white font-semibold">{mealPlan.weekLabel}</span>
              </div>
              <div className="text-xs font-mono tabular-nums text-zinc-300">
                Total estimado do dia: <span className="text-white">~{Math.round(activeDayTotals.calories)} kcal</span> ·{' '}
                <span className="text-[#A3E635]">{Math.round(activeDayTotals.proteinG)}g P</span> ·{' '}
                {Math.round(activeDayTotals.carbsG)}g HC · {Math.round(activeDayTotals.fatG)}g G
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 overflow-x-auto">
              {mealPlan.days.map((day, idx) => {
                const isSelected = idx === selectedDayIndex;
                return (
                  <button
                    key={day.dayKey}
                    type="button"
                    onClick={() => setSelectedDayIndex(idx)}
                    className={`py-2 px-2 rounded-lg text-center border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#A3E635] border-[#A3E635] text-black font-semibold'
                        : 'bg-zinc-950 border-white/10 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs truncate">{day.dayLabel}</div>
                    <div
                      className={`text-[10px] font-mono ${
                        isSelected ? 'text-black/75' : 'text-zinc-500'
                      }`}
                    >
                      {day.slots.length} ref.
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Day Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-lg font-semibold text-white">
              {activeDay.dayLabel}
            </h3>
            <button
              type="button"
              onClick={() => handleExportDayToShopping(activeDay)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-zinc-900 border border-white/15 text-zinc-200 rounded-lg hover:bg-zinc-800 cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5 text-[#A3E635]" aria-hidden="true" />
              Adicionar dia à Lista de Compras
            </button>
          </div>

          {/* 4 Meal Slots for Active Day */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeDay.slots.map((slot) => {
              const isExpanded = expandedSlotId === slot.id;
              const isFavSaved = !!savedFavIds[slot.id];

              return (
                <div
                  key={slot.id}
                  className="bg-[#111215] border border-white/10 rounded-2xl p-5 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#A3E635] font-medium">{slot.mealCategory}</span>
                      <span className="inline-flex items-center gap-1 text-zinc-400 font-mono">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        {slot.prepTimeMin} min
                      </span>
                    </div>

                    <h4 className="font-display text-base font-semibold text-white">
                      {slot.title}
                    </h4>

                    <div className="grid grid-cols-4 gap-2 p-2.5 rounded-lg bg-zinc-950 border border-white/5 font-mono text-xs tabular-nums">
                      <div>
                        <div className="text-[10px] text-zinc-500">Calorias</div>
                        <div className="text-white">~{Math.round(slot.calories)}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-zinc-500">Prot.</div>
                        <div className="text-[#A3E635]">{Math.round(slot.proteinG)}g</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-zinc-500">Hidr.</div>
                        <div className="text-zinc-200">{Math.round(slot.carbsG)}g</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-zinc-500">Gord.</div>
                        <div className="text-zinc-300">{Math.round(slot.fatG)}g</div>
                      </div>
                    </div>

                    {/* Ingredients + One-Click Swap */}
                    <div className="space-y-1.5 pt-1">
                      <div className="text-xs font-medium text-zinc-400">
                        Ingredientes (clica para substituir):
                      </div>
                      <ul className="space-y-1.5">
                        {slot.ingredients.map((ing, idx) => (
                          <li
                            key={`${slot.id}_ing_${idx}`}
                            className="flex items-center justify-between gap-2 text-xs py-1 px-2 rounded-lg bg-zinc-950/70 border border-white/5"
                          >
                            <span className="text-zinc-200 min-w-0 truncate">
                              {ing.name}{' '}
                              <span className="text-zinc-500 font-mono">({ing.amount})</span>
                            </span>
                            {ing.swapAlternative && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleSwapIngredient(selectedDayIndex, slot.id, idx)
                                }
                                title={`Substituir por ${ing.swapAlternative}`}
                                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] text-[#A3E635] hover:bg-zinc-900 rounded border border-white/10 shrink-0 cursor-pointer"
                              >
                                <ArrowLeftRight className="w-3 h-3" aria-hidden="true" />
                                {ing.swapAlternative}
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {isExpanded && slot.steps.length > 0 && (
                      <div className="pt-2 border-t border-white/10 space-y-1.5">
                        <div className="text-xs font-medium text-zinc-300">Preparação:</div>
                        <ol className="list-decimal list-inside space-y-1 text-xs text-zinc-400">
                          {slot.steps.map((step, sIdx) => (
                            <li key={sIdx}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => setExpandedSlotId(isExpanded ? null : slot.id)}
                      className="inline-flex items-center gap-1 text-xs text-zinc-300 hover:text-white cursor-pointer"
                    >
                      {isExpanded ? (
                        <>
                          Ocultar passos <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          Ver preparação <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSaveSlotFavorite(slot)}
                      disabled={isFavSaved}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border cursor-pointer ${
                        isFavSaved
                          ? 'border-[#A3E635]/40 text-[#A3E635] bg-[#A3E635]/10'
                          : 'border-white/10 text-zinc-300 hover:text-white bg-zinc-950'
                      }`}
                    >
                      {isFavSaved ? (
                        <>
                          <Check className="w-3 h-3" aria-hidden="true" /> Favorito
                        </>
                      ) : (
                        <>
                          <Heart className="w-3 h-3" aria-hidden="true" /> Guardar
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
