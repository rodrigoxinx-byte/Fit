import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  ChefHat,
  FlaskConical,
  Heart,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShoppingCart,
  Sliders,
  Trash2,
} from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import { runFoodLab, runIngredientDetective, suggestFoodSwaps } from '../services/api';
import type {
  FoodItem,
  FoodLabResult,
  FoodSwapResult,
  IngredientDetectiveResult,
  MealRecord,
  SmartRecipe,
} from '../types/fitai';
import { applyFoodMultiplier, simulateMealModification } from '../utils/fitaiAdvanced';
import { scaleFoodItem } from '../utils/nutrition';
import { ConfirmActionModal } from './ConfirmActionModal';

type LabTab = 'simulator' | 'swap' | 'foodlab' | 'detective';

export function FoodLabView() {
  const {
    profile,
    meals,
    simulatorDraftMeal,
    saveMeal,
    saveFavorite,
    addIngredientsToActiveShoppingList,
    openCookingMode,
    firebaseUser,
    setActiveSection,
  } = useFitAI();

  const [tab, setTab] = useState<LabTab>('simulator');

  // --- Tab 1: Meal Simulator ---
  const initialBaseline = simulatorDraftMeal || meals[0] || null;
  const [selectedBaseId, setSelectedBaseId] = useState<string>(initialBaseline?.id || '');
  const [simFoods, setSimFoods] = useState<FoodItem[]>(() =>
    initialBaseline ? initialBaseline.foods.map((f) => ({ ...f })) : []
  );
  const [newIngredientName, setNewIngredientName] = useState('');
  const [newIngredientGrams, setNewIngredientGrams] = useState(100);
  const [newIngredientKcal, setNewIngredientKcal] = useState(130);
  const [newIngredientProt, setNewIngredientProt] = useState(12);
  const [newIngredientCarbs, setNewIngredientCarbs] = useState(14);
  const [newIngredientFat, setNewIngredientFat] = useState(3);
  const [confirmSaveSimOpen, setConfirmSaveSimOpen] = useState(false);
  const [simSaving, setSimSaving] = useState(false);
  const [simToast, setSimToast] = useState<string | null>(null);

  const baselineMeal: MealRecord | null =
    simulatorDraftMeal && simulatorDraftMeal.id === selectedBaseId
      ? simulatorDraftMeal
      : meals.find((m) => m.id === selectedBaseId) || simulatorDraftMeal || meals[0] || null;

  useEffect(() => {
    if (simulatorDraftMeal) {
      setSelectedBaseId(simulatorDraftMeal.id);
      setSimFoods(simulatorDraftMeal.foods.map((f) => ({ ...f })));
      setTab('simulator');
    }
  }, [simulatorDraftMeal]);

  const handleSelectBaseline = (id: string) => {
    setSelectedBaseId(id);
    const target = meals.find((m) => m.id === id);
    if (target) {
      setSimFoods(target.foods.map((f) => ({ ...f })));
      setSimToast(null);
    }
  };

  const simulation = simulateMealModification(baselineMeal?.foods || [], simFoods);

  const handleAddSimFood = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIngredientName.trim()) return;
    const added: FoodItem = {
      id: `sim_add_${Date.now()}`,
      name: newIngredientName.trim(),
      quantityLabel: `${newIngredientGrams} g`,
      grams: Math.max(5, newIngredientGrams),
      calories: Math.max(0, newIngredientKcal),
      proteinG: Math.max(0, newIngredientProt),
      carbsG: Math.max(0, newIngredientCarbs),
      fatG: Math.max(0, newIngredientFat),
      fiberG: 1,
      probableIngredients: ['Simulação manual'],
      confidence: 'alta',
      plateZone: 'Simulador',
    };
    setSimFoods((prev) => [...prev, added]);
    setNewIngredientName('');
  };

  const handleSaveSimulatedMeal = async () => {
    if (!baselineMeal || simFoods.length === 0) return;
    setSimSaving(true);
    try {
      await saveMeal({
        ...baselineMeal,
        id: `meal_sim_${Date.now()}`,
        userId: firebaseUser?.uid || 'guest-demo',
        mealName: `${baselineMeal.mealName} (Simulada)`,
        analyzedAt: new Date().toISOString(),
        isEdited: true,
        foods: simulation.foods,
        totalCalories: simulation.totals.totalCalories,
        totalProteinG: simulation.totals.totalProteinG,
        totalCarbsG: simulation.totals.totalCarbsG,
        totalFatG: simulation.totals.totalFatG,
        totalFiberG: simulation.totals.totalFiberG,
        nutritionalEvaluation: `Refeição ajustada no Meal Simulator (${simulation.deltas.calories >= 0 ? '+' : ''}${simulation.deltas.calories} kcal face à original).`,
      });
      setConfirmSaveSimOpen(false);
      setSimToast('Refeição simulada guardada no teu Diário Alimentar.');
    } finally {
      setSimSaving(false);
    }
  };

  // --- Tab 2: Smart Food Swap ---
  const [swapFoodInput, setSwapFoodInput] = useState('');
  const [swapGoalInput, setSwapGoalInput] = useState('Mais proteína e menos calorias');
  const [swapLoading, setSwapLoading] = useState(false);
  const [swapError, setSwapError] = useState<string | null>(null);
  const [swapResult, setSwapResult] = useState<FoodSwapResult | null>(null);

  const handleRunSwap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!swapFoodInput.trim()) return;
    setSwapLoading(true);
    setSwapError(null);
    setSwapResult(null);
    try {
      const res = await suggestFoodSwaps({
        foodName: swapFoodInput.trim(),
        goalFocus: swapGoalInput,
        allergies: profile.allergies,
      });
      setSwapResult(res);
    } catch (err: unknown) {
      setSwapError(err instanceof Error ? err.message : 'Erro ao procurar substituições.');
    } finally {
      setSwapLoading(false);
    }
  };

  // --- Tab 3: AI Food Lab ---
  const [labDishInput, setLabDishInput] = useState('');
  const [labGoalInput, setLabGoalInput] = useState('Versão rica em proteína e menos gordura saturada');
  const [labLoading, setLabLoading] = useState(false);
  const [labError, setLabError] = useState<string | null>(null);
  const [labResult, setLabResult] = useState<FoodLabResult | null>(null);
  const [labToast, setLabToast] = useState<string | null>(null);

  const handleRunFoodLab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!labDishInput.trim()) return;
    setLabLoading(true);
    setLabError(null);
    setLabToast(null);
    setLabResult(null);
    try {
      const res = await runFoodLab({
        dishName: labDishInput.trim(),
        transformationGoal: labGoalInput,
        allergies: profile.allergies,
      });
      setLabResult(res);
    } catch (err: unknown) {
      setLabError(err instanceof Error ? err.message : 'Erro ao criar variante no AI Food Lab.');
    } finally {
      setLabLoading(false);
    }
  };

  // --- Tab 4: Ingredient Detective ---
  const [detectiveInput, setDetectiveInput] = useState('');
  const [detectiveLoading, setDetectiveLoading] = useState(false);
  const [detectiveError, setDetectiveError] = useState<string | null>(null);
  const [detectiveResult, setDetectiveResult] = useState<IngredientDetectiveResult | null>(null);

  const handleRunDetective = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detectiveInput.trim()) return;
    setDetectiveLoading(true);
    setDetectiveError(null);
    setDetectiveResult(null);
    try {
      const res = await runIngredientDetective({
        dishDescription: detectiveInput.trim(),
      });
      setDetectiveResult(res);
    } catch (err: unknown) {
      setDetectiveError(err instanceof Error ? err.message : 'Erro no Ingredient Detective.');
    } finally {
      setDetectiveLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Food Lab & Meal Simulator
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Simula alterações em refeições, descobre trocas inteligentes, reinventa pratos clássicos
            e investiga ingredientes ocultos.
          </p>
        </div>

        <div className="inline-flex flex-wrap bg-[#111215] border border-white/10 rounded-xl p-1 gap-1">
          {(
            [
              { id: 'simulator', label: 'Meal Simulator', icon: Sliders },
              { id: 'swap', label: 'Smart Swap', icon: ArrowLeftRight },
              { id: 'foodlab', label: 'AI Food Lab', icon: FlaskConical },
              { id: 'detective', label: 'Ingredient Detective', icon: Search },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                  tab === t.id ? 'bg-[#A3E635] text-black' : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: MEAL SIMULATOR */}
      {tab === 'simulator' && (
        <div className="space-y-6">
          {simToast && (
            <div className="px-4 py-3 rounded-xl bg-zinc-900 border border-[#A3E635]/40 text-xs text-[#A3E635] flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                <Check className="w-4 h-4" />
                {simToast}
              </span>
              <button
                type="button"
                onClick={() => setActiveSection('diary')}
                className="underline font-semibold cursor-pointer"
              >
                Ver Diário Alimentar
              </button>
            </div>
          )}

          {!baselineMeal ? (
            <div className="bg-[#111215] border border-white/10 rounded-2xl p-8 text-center space-y-2">
              <p className="text-sm text-white font-medium">
                Ainda não existem refeições para simular.
              </p>
              <p className="text-xs text-zinc-400">
                Analisa uma refeição no AI Scanner ou regista no Voice Food AI para simular
                alterações.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex-1 min-w-[200px]">
                    <label htmlFor="sim-base-meal" className="block text-xs text-zinc-400 mb-1">
                      Refeição base da simulação
                    </label>
                    <select
                      id="sim-base-meal"
                      value={baselineMeal.id}
                      onChange={(e) => handleSelectBaseline(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-zinc-950 border border-white/15 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
                    >
                      {meals.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.mealName} (~{m.totalCalories} kcal)
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSimFoods(baselineMeal.foods.map((f) => ({ ...f })))}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-zinc-900 border border-white/10 text-zinc-300 rounded-lg hover:text-white cursor-pointer mt-4"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Repor original
                  </button>
                </div>

                <div className="space-y-3">
                  {simFoods.map((food) => (
                    <div
                      key={food.id}
                      className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-semibold text-white">{food.name}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-[#A3E635] tabular-nums">
                            ~{food.calories} kcal · P {food.proteinG}g
                          </span>
                          <button
                            type="button"
                            aria-label={`Remover ${food.name} da simulação`}
                            onClick={() =>
                              setSimFoods((prev) => prev.filter((item) => item.id !== food.id))
                            }
                            className="p-1 text-zinc-500 hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="range"
                          min={10}
                          max={Math.max(400, food.grams * 2)}
                          step={5}
                          aria-label={`Ajustar gramas de ${food.name}`}
                          value={food.grams}
                          onChange={(e) => {
                            const nextGrams = Number(e.target.value);
                            setSimFoods((prev) =>
                              prev.map((item) =>
                                item.id === food.id ? scaleFoodItem(item, nextGrams) : item
                              )
                            );
                          }}
                          className="flex-1 min-w-[120px] accent-[#A3E635]"
                        />
                        <span className="font-mono text-xs text-white w-14 text-right tabular-nums">
                          {food.grams} g
                        </span>
                        <div className="flex items-center gap-1">
                          {[0.5, 1.5, 2].map((mult) => (
                            <button
                              key={mult}
                              type="button"
                              onClick={() =>
                                setSimFoods((prev) =>
                                  prev.map((item) =>
                                    item.id === food.id ? applyFoodMultiplier(item, mult) : item
                                  )
                                )
                              }
                              className="px-2 py-0.5 text-[11px] font-mono bg-[#111215] border border-white/10 rounded text-zinc-300 hover:border-[#A3E635] cursor-pointer"
                            >
                              {mult}x
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add custom ingredient to simulation */}
                <form
                  onSubmit={handleAddSimFood}
                  className="pt-4 border-t border-white/10 space-y-3"
                >
                  <div className="text-xs font-medium text-zinc-400">
                    Adicionar extra ou ingrediente à simulação
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
                    <div className="col-span-2">
                      <label htmlFor="sim-add-name" className="block text-[11px] text-zinc-500 mb-1">
                        Alimento
                      </label>
                      <input
                        id="sim-add-name"
                        type="text"
                        value={newIngredientName}
                        onChange={(e) => setNewIngredientName(e.target.value)}
                        placeholder="Ex: Ovo cozido"
                        className="w-full px-3 py-1.5 text-xs bg-zinc-950 border border-white/10 rounded-lg text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="sim-add-grams" className="block text-[11px] text-zinc-500 mb-1">
                        Gramas
                      </label>
                      <input
                        id="sim-add-grams"
                        type="number"
                        min={5}
                        value={newIngredientGrams}
                        onChange={(e) => setNewIngredientGrams(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-zinc-950 border border-white/10 rounded-lg text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="sim-add-kcal" className="block text-[11px] text-zinc-500 mb-1">
                        Calorias
                      </label>
                      <input
                        id="sim-add-kcal"
                        type="number"
                        min={0}
                        value={newIngredientKcal}
                        onChange={(e) => setNewIngredientKcal(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-zinc-950 border border-white/10 rounded-lg text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="sim-add-prot" className="block text-[11px] text-zinc-500 mb-1">
                        Prot. (g)
                      </label>
                      <input
                        id="sim-add-prot"
                        type="number"
                        min={0}
                        value={newIngredientProt}
                        onChange={(e) => setNewIngredientProt(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-zinc-950 border border-white/10 rounded-lg text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold bg-zinc-900 border border-white/15 text-white rounded-lg hover:border-[#A3E635] cursor-pointer h-[30px]"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#A3E635]" />
                      Incluir
                    </button>
                  </div>
                </form>
              </div>

              {/* Right: Live Delta Comparison Panel */}
              <div className="lg:col-span-5 bg-[#111215] border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div>
                    <div className="text-xs font-mono uppercase tracking-wider text-[#A3E635]">
                      Resultado em tempo real
                    </div>
                    <h3 className="font-display text-lg font-bold text-white mt-0.5">
                      Impacto nutricional da alteração
                    </h3>
                  </div>

                  <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
                    {[
                      {
                        label: 'Calorias',
                        total: `${simulation.totals.totalCalories} kcal`,
                        delta: `${simulation.deltas.calories >= 0 ? '+' : ''}${simulation.deltas.calories} kcal`,
                        val: simulation.deltas.calories,
                      },
                      {
                        label: 'Proteína',
                        total: `${simulation.totals.totalProteinG} g`,
                        delta: `${simulation.deltas.proteinG >= 0 ? '+' : ''}${simulation.deltas.proteinG} g`,
                        val: simulation.deltas.proteinG,
                      },
                      {
                        label: 'Hidratos',
                        total: `${simulation.totals.totalCarbsG} g`,
                        delta: `${simulation.deltas.carbsG >= 0 ? '+' : ''}${simulation.deltas.carbsG} g`,
                        val: simulation.deltas.carbsG,
                      },
                      {
                        label: 'Gordura',
                        total: `${simulation.totals.totalFatG} g`,
                        delta: `${simulation.deltas.fatG >= 0 ? '+' : ''}${simulation.deltas.fatG} g`,
                        val: simulation.deltas.fatG,
                      },
                    ].map((row) => (
                      <div key={row.label} className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
                        <div className="text-[11px] font-sans text-zinc-400">{row.label}</div>
                        <div className="text-lg font-bold text-white mt-1">{row.total}</div>
                        <div
                          className={`text-xs mt-0.5 ${
                            row.val === 0
                              ? 'text-zinc-500'
                              : row.label === 'Proteína'
                              ? row.val > 0
                                ? 'text-[#A3E635]'
                                : 'text-amber-300'
                              : row.val < 0
                              ? 'text-[#A3E635]'
                              : 'text-amber-300'
                          }`}
                        >
                          Delta: {row.delta}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={simFoods.length === 0}
                  onClick={() => setConfirmSaveSimOpen(true)}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  Guardar simulação como nova refeição
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SMART FOOD SWAP */}
      {tab === 'swap' && (
        <div className="space-y-6">
          <form
            onSubmit={handleRunSwap}
            className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="swap-food-input" className="block text-xs text-zinc-400 mb-1">
                  Alimento ou prato atual
                </label>
                <input
                  id="swap-food-input"
                  type="text"
                  required
                  value={swapFoodInput}
                  onChange={(e) => setSwapFoodInput(e.target.value)}
                  placeholder="Ex: Arroz branco, Batata frita, Croissant..."
                  className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#A3E635]"
                />
              </div>
              <div>
                <label htmlFor="swap-goal-input" className="block text-xs text-zinc-400 mb-1">
                  Objetivo da substituição
                </label>
                <input
                  id="swap-goal-input"
                  type="text"
                  value={swapGoalInput}
                  onChange={(e) => setSwapGoalInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {['Natas culinárias', 'Arroz branco', 'Pão de forma branco', 'Refrigerante'].map(
                  (quick) => (
                    <button
                      key={quick}
                      type="button"
                      onClick={() => setSwapFoodInput(quick)}
                      className="px-2.5 py-1 text-xs bg-zinc-950 border border-white/10 text-zinc-300 rounded-lg hover:border-[#A3E635] cursor-pointer"
                    >
                      {quick}
                    </button>
                  )
                )}
              </div>
              <button
                type="submit"
                disabled={swapLoading}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4" />
                {swapLoading ? 'A calcular trocas...' : 'Descobrir trocas inteligentes'}
              </button>
            </div>
            {swapError && (
              <div className="text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg px-4 py-2">
                {swapError}
              </div>
            )}
          </form>

          {swapResult && (
            <div className="space-y-4">
              <div className="bg-[#111215] border border-white/10 rounded-2xl p-5">
                <div className="text-xs text-zinc-400">Alimento base: {swapResult.originalFood}</div>
                <p className="text-sm text-zinc-200 mt-1">{swapResult.originalSummary}</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {swapResult.swaps.map((sw, idx) => (
                  <div
                    key={idx}
                    className="bg-[#111215] border border-white/10 rounded-2xl p-5 space-y-3"
                  >
                    <div>
                      <h3 className="font-display text-base font-bold text-white">
                        {sw.substituteName}
                      </h3>
                      <div className="text-xs font-mono text-zinc-400">{sw.portionLabel}</div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 font-mono text-xs bg-zinc-950 border border-white/10 rounded-xl p-3">
                      <div className={sw.caloriesDelta <= 0 ? 'text-[#A3E635]' : 'text-amber-300'}>
                        {sw.caloriesDelta >= 0 ? `+${sw.caloriesDelta}` : sw.caloriesDelta} kcal
                      </div>
                      <div className={sw.proteinDeltaG >= 0 ? 'text-[#A3E635]' : 'text-zinc-300'}>
                        Prot: {sw.proteinDeltaG >= 0 ? `+${sw.proteinDeltaG}` : sw.proteinDeltaG}g
                      </div>
                      <div className="text-zinc-300">
                        HC: {sw.carbsDeltaG >= 0 ? `+${sw.carbsDeltaG}` : sw.carbsDeltaG}g
                      </div>
                      <div className="text-zinc-300">
                        Fibra: {sw.fiberDeltaG >= 0 ? `+${sw.fiberDeltaG}` : sw.fiberDeltaG}g
                      </div>
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed">{sw.reason}</p>
                    <div className="text-[11px] text-[#A3E635]">Ideal para: {sw.bestUseCase}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: AI FOOD LAB */}
      {tab === 'foodlab' && (
        <div className="space-y-6">
          <form
            onSubmit={handleRunFoodLab}
            className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="lab-dish" className="block text-xs text-zinc-400 mb-1">
                  Prato clássico a reinventar
                </label>
                <input
                  id="lab-dish"
                  type="text"
                  required
                  value={labDishInput}
                  onChange={(e) => setLabDishInput(e.target.value)}
                  placeholder="Ex: Bacalhau à Brás, Francesinha, Carbonara..."
                  className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#A3E635]"
                />
              </div>
              <div>
                <label htmlFor="lab-goal" className="block text-xs text-zinc-400 mb-1">
                  Transformação pretendida
                </label>
                <input
                  id="lab-goal"
                  type="text"
                  value={labGoalInput}
                  onChange={(e) => setLabGoalInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {['Bacalhau à Brás', 'Massa Carbonara', 'Pizza Marguerita'].map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setLabDishInput(ex)}
                    className="px-2.5 py-1 text-xs bg-zinc-950 border border-white/10 text-zinc-300 rounded-lg hover:border-[#A3E635] cursor-pointer"
                  >
                    {ex}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={labLoading}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 cursor-pointer"
              >
                <FlaskConical className="w-4 h-4" />
                {labLoading ? 'A formular receita...' : 'Transformar prato no Food Lab'}
              </button>
            </div>
            {labError && (
              <div className="text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg px-4 py-2">
                {labError}
              </div>
            )}
          </form>

          {labToast && (
            <div className="px-4 py-3 rounded-xl bg-zinc-900 border border-[#A3E635]/40 text-xs text-[#A3E635] flex items-center gap-2">
              <Check className="w-4 h-4" />
              {labToast}
            </div>
          )}

          {labResult && (
            <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-[#A3E635] uppercase">
                    {labResult.goalLabel}
                  </div>
                  <h3 className="font-display text-xl font-bold text-white mt-0.5">
                    {labResult.variantTitle}
                  </h3>
                  <p className="text-sm text-zinc-300 mt-1">{labResult.summary}</p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const asRecipe: SmartRecipe = {
                        id: `lab_${Date.now()}`,
                        title: labResult.variantTitle,
                        mealType: 'Almoço',
                        prepTimeMin: 25,
                        servings: 1,
                        description: labResult.summary,
                        ingredients: labResult.ingredients,
                        steps: labResult.steps,
                        nutritionEstimate: labResult.variantEstimate,
                        allergenFreeNotes: [],
                      };
                      openCookingMode(asRecipe);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
                  >
                    <ChefHat className="w-3.5 h-3.5" />
                    AI Cooking Mode
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await saveFavorite({
                        itemType: 'recipe',
                        title: labResult.variantTitle,
                        subtitle: `AI Food Lab · vs ${labResult.originalDish}`,
                        collectionName: 'Favoritos da semana',
                        calories: labResult.variantEstimate.calories,
                        proteinG: labResult.variantEstimate.proteinG,
                        carbsG: labResult.variantEstimate.carbsG,
                        fatG: labResult.variantEstimate.fatG,
                        fiberG: labResult.variantEstimate.fiberG,
                        isDeclaredNutrition: false,
                        ingredients: labResult.ingredients.map((i) => `${i.name} (${i.amount})`),
                        steps: labResult.steps,
                        allergens: [],
                      });
                      setLabToast('Variante guardada nos Favoritos.');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-zinc-900 border border-white/10 text-zinc-200 rounded-lg hover:border-[#A3E635] cursor-pointer"
                  >
                    <Heart className="w-3.5 h-3.5" />
                    Favorito
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await addIngredientsToActiveShoppingList(
                        labResult.ingredients,
                        labResult.variantTitle
                      );
                      setLabToast('Ingredientes adicionados à Lista de Compras.');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-zinc-900 border border-white/10 text-zinc-200 rounded-lg hover:border-[#A3E635] cursor-pointer"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    Comprar
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
                <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
                  <div className="text-zinc-400 font-sans">Clássico ({labResult.originalDish})</div>
                  <div className="text-base font-bold text-white">
                    ~{labResult.originalEstimate.calories} kcal · P {labResult.originalEstimate.proteinG}g · HC{' '}
                    {labResult.originalEstimate.carbsG}g · G {labResult.originalEstimate.fatG}g
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-zinc-950 border border-[#A3E635]/40 space-y-1">
                  <div className="text-[#A3E635] font-sans font-semibold">Variante AI Food Lab</div>
                  <div className="text-base font-bold text-white">
                    ~{labResult.variantEstimate.calories} kcal · P {labResult.variantEstimate.proteinG}g · HC{' '}
                    {labResult.variantEstimate.carbsG}g · G {labResult.variantEstimate.fatG}g
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase text-zinc-400">Ingredientes</div>
                  <ul className="space-y-1.5 text-xs text-zinc-300">
                    {labResult.ingredients.map((ing, i) => (
                      <li key={i}>
                        • <strong className="text-white">{ing.name}</strong> — {ing.amount}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase text-zinc-400">Alterações-chave</div>
                  <ul className="space-y-1.5 text-xs text-zinc-300">
                    {labResult.keyChanges.map((ch, i) => (
                      <li key={i} className="text-[#A3E635]">
                        ✓ <span className="text-zinc-300">{ch}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: INGREDIENT DETECTIVE */}
      {tab === 'detective' && (
        <div className="space-y-6">
          <form
            onSubmit={handleRunDetective}
            className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4"
          >
            <label htmlFor="detective-dish" className="block text-xs text-zinc-400">
              Descreve um prato ou refeição para investigar óleos, molhos e alergénios prováveis
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="detective-dish"
                type="text"
                required
                value={detectiveInput}
                onChange={(e) => setDetectiveInput(e.target.value)}
                placeholder="Ex: Salada César com frango crocante, Arroz de pato no forno..."
                className="flex-1 px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#A3E635]"
              />
              <button
                type="submit"
                disabled={detectiveLoading}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 cursor-pointer"
              >
                <Search className="w-4 h-4" />
                {detectiveLoading ? 'A investigar...' : 'Investigar ingredientes'}
              </button>
            </div>
            {detectiveError && (
              <div className="text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg px-4 py-2">
                {detectiveError}
              </div>
            )}
          </form>

          {detectiveResult && (
            <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-5">
              <div>
                <h3 className="font-display text-lg font-bold text-white">
                  {detectiveResult.dishName}
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Método estimado: {detectiveResult.cookingMethodEstimate} ·{' '}
                  {detectiveResult.transparencyNote}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {detectiveResult.probableHiddenIngredients.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">{item.name}</span>
                      {item.allergenRisk && (
                        <span className="text-[11px] font-mono text-amber-300">
                          {item.allergenRisk}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400">{item.reason}</p>
                    <div className="text-[11px] text-[#A3E635]">{item.impactNote}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmActionModal
        open={confirmSaveSimOpen}
        title="Confirmar gravação da refeição simulada"
        description={
          baselineMeal
            ? `Queres guardar "${baselineMeal.mealName} (Simulada)" (~${simulation.totals.totalCalories} kcal estimadas) no teu Diário Alimentar?`
            : ''
        }
        confirmLabel="Guardar simulação"
        loading={simSaving}
        details={[
          `Diferença face à original: ${simulation.deltas.calories >= 0 ? '+' : ''}${simulation.deltas.calories} kcal · Proteína ${simulation.deltas.proteinG >= 0 ? '+' : ''}${simulation.deltas.proteinG} g`,
        ]}
        onConfirm={handleSaveSimulatedMeal}
        onCancel={() => setConfirmSaveSimOpen(false)}
      />
    </div>
  );
}
