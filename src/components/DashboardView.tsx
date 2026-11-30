import React, { useEffect, useState } from 'react';
import { ArrowRight, Camera, Check, Droplets, Plus, SlidersHorizontal, X } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFitAI } from '../context/FitAIContext';
import { computeFoodVariety, computeTopConsumedFoods } from '../utils/fitaiAnalytics';
import {
  aggregateDailySummary,
  aggregatePeriodSeries,
  BALANCED_TARGET_PRESETS,
  clampNutritionalTargets,
  computeNutrientGoalProgress,
  toLocalDateKey,
  type NutrientGoalProgress,
  type NutritionalTargets,
} from '../utils/nutrition';
import { MealImage } from './MealImage';

export function DashboardView() {
  const {
    profile,
    saveProfile,
    meals,
    mealsLoading,
    waterLogs,
    addWaterLog,
    settings,
    setActiveSection,
  } = useFitAI();

  const [isEditingGoals, setIsEditingGoals] = useState(false);
  const [draftTargets, setDraftTargets] = useState<NutritionalTargets>(() =>
    clampNutritionalTargets(profile)
  );
  const [isSavingGoals, setIsSavingGoals] = useState(false);
  const [goalsSavedNotice, setGoalsSavedNotice] = useState(false);
  const [goalsError, setGoalsError] = useState<string | null>(null);

  useEffect(() => {
    if (!isEditingGoals) {
      setDraftTargets(clampNutritionalTargets(profile));
    }
  }, [profile, isEditingGoals]);

  const activeTargets = isEditingGoals
    ? clampNutritionalTargets(draftTargets)
    : clampNutritionalTargets(profile);

  const todayKey = toLocalDateKey(new Date().toISOString());
  const todaySummary = aggregateDailySummary(meals, todayKey);
  const weeklySeries = aggregatePeriodSeries(meals, new Date(), 7);
  const todayMeals = meals.filter((m) => toLocalDateKey(m.analyzedAt) === todayKey);
  const todayWaterMl = waterLogs
    .filter((l) => (l.dateKey || toLocalDateKey(l.loggedAt)) === todayKey)
    .reduce((acc, l) => acc + (Number(l.amountMl) || 0), 0);
  const waterTargetMl = Math.max(500, settings.dailyWaterTargetMl || 2000);
  const waterPct = Math.min(100, Math.round((todayWaterMl / waterTargetMl) * 100));
  const topFoods = computeTopConsumedFoods(meals, 4);
  const varietyStats = computeFoodVariety(meals);

  const calProgress = computeNutrientGoalProgress(
    todaySummary.calories,
    activeTargets.dailyCalorieTarget
  );
  const protProgress = computeNutrientGoalProgress(
    todaySummary.proteinG,
    activeTargets.dailyProteinTarget
  );
  const carbsProgress = computeNutrientGoalProgress(
    todaySummary.carbsG,
    activeTargets.dailyCarbsTarget
  );
  const fatProgress = computeNutrientGoalProgress(
    todaySummary.fatG,
    activeTargets.dailyFatTarget
  );

  const macroKcalEstimate =
    draftTargets.dailyProteinTarget * 4 +
    draftTargets.dailyCarbsTarget * 4 +
    draftTargets.dailyFatTarget * 9;

  const handleOpenGoalEditor = () => {
    setDraftTargets(clampNutritionalTargets(profile));
    setGoalsError(null);
    setGoalsSavedNotice(false);
    setIsEditingGoals(true);
  };

  const handleCancelGoalEditor = () => {
    setDraftTargets(clampNutritionalTargets(profile));
    setGoalsError(null);
    setIsEditingGoals(false);
  };

  const handleSaveGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingGoals(true);
    setGoalsError(null);
    try {
      const clamped = clampNutritionalTargets(draftTargets);
      await saveProfile({
        ...profile,
        ...clamped,
      });
      setIsEditingGoals(false);
      setGoalsSavedNotice(true);
      window.setTimeout(() => setGoalsSavedNotice(false), 3500);
    } catch (err: unknown) {
      setGoalsError(
        err instanceof Error ? err.message : 'Não foi possível guardar as metas diárias.'
      );
    } finally {
      setIsSavingGoals(false);
    }
  };

  const goalCards: Array<{
    key: string;
    label: string;
    unit: string;
    prefix?: string;
    progress: NutrientGoalProgress;
    valueClass: string;
    barClass: string;
  }> = [
    {
      key: 'calories',
      label: 'Calorias estimadas',
      unit: 'kcal',
      prefix: '~',
      progress: calProgress,
      valueClass: 'text-white',
      barClass: 'bg-[#A3E635]',
    },
    {
      key: 'protein',
      label: 'Proteínas consumidas',
      unit: 'g',
      progress: protProgress,
      valueClass: 'text-[#A3E635]',
      barClass: 'bg-[#A3E635]',
    },
    {
      key: 'carbs',
      label: 'Hidratos de carbono',
      unit: 'g',
      progress: carbsProgress,
      valueClass: 'text-white',
      barClass: 'bg-zinc-300',
    },
    {
      key: 'fat',
      label: 'Gorduras',
      unit: 'g',
      progress: fatProgress,
      valueClass: 'text-zinc-200',
      barClass: 'bg-zinc-500',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-zinc-400">
            Resumo diário ·{' '}
            {new Date().toLocaleDateString('pt-PT', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
            Olá, {profile.displayName.split(' ')[0]}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => (isEditingGoals ? handleCancelGoalEditor() : handleOpenGoalEditor())}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isEditingGoals
                ? 'bg-zinc-800 border-[#A3E635]/60 text-white'
                : 'bg-[#111215] border-white/15 text-zinc-200 hover:bg-zinc-900'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 text-[#A3E635]" aria-hidden="true" />
            {isEditingGoals ? 'Fechar metas' : 'Definir metas'}
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('scanner')}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
            Analisar Refeição
          </button>
        </div>
      </div>

      {/* Saved Confirmation Banner */}
      {goalsSavedNotice && (
        <div className="px-4 py-2.5 text-xs font-medium text-[#A3E635] bg-[#111215] border border-[#A3E635]/40 rounded-lg inline-flex items-center gap-2">
          <Check className="w-4 h-4" aria-hidden="true" />
          Metas nutricionais diárias guardadas e sincronizadas.
        </div>
      )}

      {/* Inline Daily Nutritional Targets Configuration Panel */}
      {isEditingGoals && (
        <form
          onSubmit={handleSaveGoals}
          data-testid="goals-editor"
          className="bg-[#111215] border border-[#A3E635]/40 rounded-2xl p-6 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div>
              <h3 className="font-display text-lg font-semibold text-white">
                Definir metas nutricionais diárias
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Ajusta os teus limites de calorias e macronutrientes. Os cartões abaixo atualizam em
                tempo real para pré-visualizares o progresso de hoje.
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-zinc-400 shrink-0">
              Energia dos macros: <span className="text-white">~{macroKcalEstimate} kcal</span>
            </div>
          </div>

          {/* Balanced Presets */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-zinc-400">Referências equilibradas rápidas:</div>
            <div className="flex flex-wrap gap-2">
              {BALANCED_TARGET_PRESETS.map((preset) => {
                const isSelected =
                  draftTargets.dailyCalorieTarget === preset.targets.dailyCalorieTarget &&
                  draftTargets.dailyProteinTarget === preset.targets.dailyProteinTarget;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setDraftTargets({ ...preset.targets })}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#A3E635]/15 border-[#A3E635] text-[#A3E635]'
                        : 'bg-zinc-950 border-white/10 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4 Numeric + Range Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="space-y-2 p-4 rounded-xl bg-zinc-950 border border-white/10">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="goal-calories" className="text-xs font-medium text-zinc-300">
                  Calorias (kcal)
                </label>
                <input
                  id="goal-calories"
                  type="number"
                  min={800}
                  max={10000}
                  step={50}
                  value={draftTargets.dailyCalorieTarget}
                  onChange={(e) =>
                    setDraftTargets({
                      ...draftTargets,
                      dailyCalorieTarget: Number(e.target.value) || 800,
                    })
                  }
                  className="w-24 px-2.5 py-1 text-right text-sm font-mono tabular-nums bg-[#111215] border border-white/15 rounded-md text-white focus:outline-none focus:border-[#A3E635]"
                />
              </div>
              <input
                type="range"
                aria-label="Ajustar limite de calorias"
                min={1200}
                max={4000}
                step={50}
                value={Math.min(4000, Math.max(1200, draftTargets.dailyCalorieTarget))}
                onChange={(e) =>
                  setDraftTargets({
                    ...draftTargets,
                    dailyCalorieTarget: Number(e.target.value),
                  })
                }
                className="w-full accent-[#A3E635] cursor-pointer"
              />
            </div>

            <div className="space-y-2 p-4 rounded-xl bg-zinc-950 border border-white/10">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="goal-protein" className="text-xs font-medium text-zinc-300">
                  Proteínas (g)
                </label>
                <input
                  id="goal-protein"
                  type="number"
                  min={10}
                  max={600}
                  value={draftTargets.dailyProteinTarget}
                  onChange={(e) =>
                    setDraftTargets({
                      ...draftTargets,
                      dailyProteinTarget: Number(e.target.value) || 10,
                    })
                  }
                  className="w-24 px-2.5 py-1 text-right text-sm font-mono tabular-nums bg-[#111215] border border-white/15 rounded-md text-[#A3E635] focus:outline-none focus:border-[#A3E635]"
                />
              </div>
              <input
                type="range"
                aria-label="Ajustar limite de proteínas"
                min={40}
                max={300}
                step={5}
                value={Math.min(300, Math.max(40, draftTargets.dailyProteinTarget))}
                onChange={(e) =>
                  setDraftTargets({
                    ...draftTargets,
                    dailyProteinTarget: Number(e.target.value),
                  })
                }
                className="w-full accent-[#A3E635] cursor-pointer"
              />
            </div>

            <div className="space-y-2 p-4 rounded-xl bg-zinc-950 border border-white/10">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="goal-carbs" className="text-xs font-medium text-zinc-300">
                  Hidratos (g)
                </label>
                <input
                  id="goal-carbs"
                  type="number"
                  min={10}
                  max={1000}
                  value={draftTargets.dailyCarbsTarget}
                  onChange={(e) =>
                    setDraftTargets({
                      ...draftTargets,
                      dailyCarbsTarget: Number(e.target.value) || 10,
                    })
                  }
                  className="w-24 px-2.5 py-1 text-right text-sm font-mono tabular-nums bg-[#111215] border border-white/15 rounded-md text-white focus:outline-none focus:border-[#A3E635]"
                />
              </div>
              <input
                type="range"
                aria-label="Ajustar limite de hidratos de carbono"
                min={50}
                max={450}
                step={5}
                value={Math.min(450, Math.max(50, draftTargets.dailyCarbsTarget))}
                onChange={(e) =>
                  setDraftTargets({
                    ...draftTargets,
                    dailyCarbsTarget: Number(e.target.value),
                  })
                }
                className="w-full accent-[#A3E635] cursor-pointer"
              />
            </div>

            <div className="space-y-2 p-4 rounded-xl bg-zinc-950 border border-white/10">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="goal-fat" className="text-xs font-medium text-zinc-300">
                  Gorduras (g)
                </label>
                <input
                  id="goal-fat"
                  type="number"
                  min={10}
                  max={400}
                  value={draftTargets.dailyFatTarget}
                  onChange={(e) =>
                    setDraftTargets({
                      ...draftTargets,
                      dailyFatTarget: Number(e.target.value) || 10,
                    })
                  }
                  className="w-24 px-2.5 py-1 text-right text-sm font-mono tabular-nums bg-[#111215] border border-white/15 rounded-md text-zinc-200 focus:outline-none focus:border-[#A3E635]"
                />
              </div>
              <input
                type="range"
                aria-label="Ajustar limite de gorduras"
                min={20}
                max={180}
                step={5}
                value={Math.min(180, Math.max(20, draftTargets.dailyFatTarget))}
                onChange={(e) =>
                  setDraftTargets({
                    ...draftTargets,
                    dailyFatTarget: Number(e.target.value),
                  })
                }
                className="w-full accent-[#A3E635] cursor-pointer"
              />
            </div>
          </div>

          {goalsError && (
            <div className="px-4 py-2.5 text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg">
              {goalsError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs text-zinc-400">
              Valores orientativos para bem-estar geral, nunca prescrições médicas restritivas.
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleCancelGoalEditor}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-zinc-300 bg-zinc-900 border border-white/10 rounded-lg hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSavingGoals}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                {isSavingGoals ? 'A guardar...' : 'Guardar metas'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* 4-Column Real-Time Macro & Calorie Progress */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {goalCards.map((card) => {
          const { progress } = card;
          const isOver = progress.status === 'excedida';
          const isNear = progress.status === 'atingida';

          return (
            <div
              key={card.key}
              data-testid={`goal-card-${card.key}`}
              className="bg-[#111215] border border-white/10 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">{card.label}</span>
                <span
                  className={`font-mono tabular-nums font-medium ${
                    isOver ? 'text-amber-400' : isNear ? 'text-[#A3E635]' : 'text-zinc-300'
                  }`}
                >
                  {progress.rawPct}%
                </span>
              </div>

              <div className={`font-mono text-2xl font-semibold tabular-nums ${card.valueClass}`}>
                {card.prefix || ''}
                {progress.consumed}
                {card.unit === 'g' ? ' g' : ''}{' '}
                <span className="text-sm font-normal text-zinc-500">
                  / {progress.target} {card.unit}
                </span>
              </div>

              <div className="h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-300 ${
                    isOver ? 'bg-amber-400' : card.barClass
                  }`}
                  style={{ width: `${progress.barPct}%` }}
                />
              </div>

              <div className="text-[11px] font-mono tabular-nums">
                {isOver ? (
                  <span className="text-amber-400">
                    Excedido em {progress.excess} {card.unit}
                  </span>
                ) : isNear ? (
                  <span className="text-[#A3E635]">
                    Meta atingida · Faltam {progress.remaining} {card.unit}
                  </span>
                ) : (
                  <span className="text-zinc-400">
                    Restam {progress.remaining} {card.unit}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Main 2-column grid: Weekly Evolution Chart + Today's Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Evolução semanal de calorias estimadas
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Últimos 7 dias · Linha tracejada: meta diária de {activeTargets.dailyCalorieTarget}{' '}
                kcal
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('statistics')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#A3E635] hover:underline whitespace-nowrap cursor-pointer"
            >
              Ver estatísticas
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklySeries} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="fitaiCalGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#A3E635" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#A3E635" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="label" stroke="#71717A" fontSize={12} tickLine={false} />
                <YAxis stroke="#71717A" fontSize={12} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#18181B',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#fff',
                  }}
                  formatter={(value: unknown) => [`~${value} kcal`, 'Estimativa']}
                />
                <ReferenceLine
                  y={activeTargets.dailyCalorieTarget}
                  stroke="#A3E635"
                  strokeDasharray="4 4"
                  strokeOpacity={0.55}
                />
                <Area
                  type="monotone"
                  dataKey="calories"
                  stroke="#A3E635"
                  strokeWidth={2}
                  fill="url(#fitaiCalGrad)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Daily Meal Summary */}
        <div className="lg:col-span-5 bg-[#111215] border border-white/10 rounded-2xl p-6 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Resumo diário da alimentação
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                {todayMeals.length} refeições registadas hoje · Fibra: {todaySummary.fiberG} g
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('history')}
              className="text-xs font-medium text-zinc-400 hover:text-white whitespace-nowrap cursor-pointer"
            >
              Ver tudo
            </button>
          </div>

          {mealsLoading ? (
            <div className="space-y-3 py-4">
              <div className="h-14 rounded-xl bg-zinc-900 animate-pulse" />
              <div className="h-14 rounded-xl bg-zinc-900 animate-pulse" />
            </div>
          ) : todayMeals.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-zinc-400">
                Ainda não registaste nenhuma refeição hoje.
              </p>
              <button
                type="button"
                onClick={() => setActiveSection('scanner')}
                className="px-4 py-2 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
              >
                Analisar primeira refeição
              </button>
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {todayMeals.slice(0, 4).map((meal) => (
                <button
                  key={meal.id}
                  type="button"
                  onClick={() => setActiveSection('history')}
                  className="w-full py-3 flex items-center gap-3.5 text-left hover:bg-zinc-900/50 rounded-lg px-2 transition-colors cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-lg overflow-hidden border border-white/10 shrink-0">
                    <MealImage
                      src={meal.imageDataUrl}
                      alt={meal.mealName}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-white truncate">{meal.mealName}</div>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      {meal.mealCategory} ·{' '}
                      {new Date(meal.analyzedAt).toLocaleTimeString('pt-PT', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs tabular-nums shrink-0">
                    <div className="text-white font-semibold">~{meal.totalCalories} kcal</div>
                    <div className="text-[#A3E635]">{meal.totalProteinG}g prot</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Water Tracker & Dietary Variety Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Droplets className="w-4 h-4 text-[#A3E635]" aria-hidden="true" />
              <h3 className="font-display text-base font-semibold text-white">Hidratação de hoje</h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('water')}
              className="text-xs font-medium text-[#A3E635] hover:underline cursor-pointer"
            >
              Abrir Water Tracker
            </button>
          </div>

          <div className="flex items-baseline justify-between font-mono tabular-nums">
            <span className="text-2xl font-semibold text-white">
              {todayWaterMl} ml{' '}
              <span className="text-sm font-normal text-zinc-500">/ {waterTargetMl} ml</span>
            </span>
            <span className="text-xs text-[#A3E635]">{waterPct}%</span>
          </div>

          <div className="h-2 bg-zinc-900 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#A3E635] transition-[width] duration-300"
              style={{ width: `${waterPct}%` }}
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {[200, 250, 500].map((ml) => (
              <button
                key={ml}
                type="button"
                onClick={() => addWaterLog(ml)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-mono font-medium bg-zinc-950 border border-white/15 text-white rounded-lg hover:border-[#A3E635] hover:text-[#A3E635] cursor-pointer"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                {ml} ml
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Variedade & alimentos mais consumidos
              </h3>
              <p className="text-xs text-zinc-400">
                {varietyStats.distinctFoodsCount} alimentos distintos registados · Índice de
                variedade{' '}
                <span className="font-mono text-[#A3E635]">{varietyStats.varietyScorePct}%</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('statistics')}
              className="text-xs font-medium text-zinc-400 hover:text-white whitespace-nowrap cursor-pointer"
            >
              Detalhes
            </button>
          </div>

          {topFoods.length === 0 ? (
            <p className="text-xs text-zinc-500">
              Regista refeições para veres os alimentos que mais repetes e a tua variedade alimentar.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {topFoods.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-zinc-950 border border-white/5 text-xs"
                >
                  <span className="text-zinc-200 font-medium truncate">{item.name}</span>
                  <span className="font-mono tabular-nums text-zinc-400 shrink-0">
                    {item.count}x · ~{item.avgCalories} kcal
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Analyzed Meals History Strip */}
      <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="font-display text-base font-semibold text-white">
            Histórico alimentar recente
          </h3>
          <button
            type="button"
            onClick={() => setActiveSection('diary')}
            className="text-xs font-medium text-[#A3E635] hover:underline cursor-pointer"
          >
            Gerir Diário completo
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {meals.slice(0, 3).map((meal) => (
            <button
              key={meal.id}
              type="button"
              onClick={() => setActiveSection('history')}
              className="text-left rounded-xl overflow-hidden border border-white/10 bg-zinc-950 hover:border-white/25 transition-colors cursor-pointer"
            >
              <div className="aspect-[16/10] w-full">
                <MealImage
                  src={meal.imageDataUrl}
                  alt={meal.mealName}
                  className="w-full h-full"
                />
              </div>
              <div className="p-4 space-y-1.5">
                <div className="text-xs text-zinc-400">
                  {meal.mealCategory} ·{' '}
                  {new Date(meal.analyzedAt).toLocaleDateString('pt-PT', {
                    day: '2-digit',
                    month: 'short',
                  })}
                </div>
                <div className="text-sm font-semibold text-white line-clamp-1">
                  {meal.mealName}
                </div>
                <div className="font-mono text-xs text-zinc-300 tabular-nums pt-1">
                  ~{meal.totalCalories} kcal · P {meal.totalProteinG}g · HC {meal.totalCarbsG}g · G{' '}
                  {meal.totalFatG}g
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
