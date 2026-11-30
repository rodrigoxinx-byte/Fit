import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFitAI } from '../context/FitAIContext';
import { computeFoodVariety, computeTopConsumedFoods } from '../utils/fitaiAnalytics';
import {
  aggregatePeriodSeries,
  calculateConsistencyStreak,
  calculateMacroPercentages,
  roundInt,
  roundOne,
} from '../utils/nutrition';

const MACRO_COLORS = ['#A3E635', '#E4E4E7', '#71717A'];

export function StatisticsView() {
  const { meals, setActiveSection } = useFitAI();
  const [periodDays, setPeriodDays] = useState<7 | 30>(7);

  const topFoods = computeTopConsumedFoods(meals, 6);
  const variety = computeFoodVariety(meals);

  const series = aggregatePeriodSeries(meals, new Date(), periodDays);
  const { activeDaysLast30, currentStreak } = calculateConsistencyStreak(meals, new Date());

  const activeDaysInPeriod = series.filter((d) => d.mealCount > 0);
  const divisor = Math.max(1, activeDaysInPeriod.length);
  const totalCalPeriod = series.reduce((acc, d) => acc + d.calories, 0);
  const totalProtPeriod = series.reduce((acc, d) => acc + d.proteinG, 0);
  const totalCarbsPeriod = series.reduce((acc, d) => acc + d.carbsG, 0);
  const totalFatPeriod = series.reduce((acc, d) => acc + d.fatG, 0);
  const totalMealsPeriod = series.reduce((acc, d) => acc + d.mealCount, 0);

  const avgDailyCalories = roundInt(totalCalPeriod / divisor);
  const avgDailyProtein = roundOne(totalProtPeriod / divisor);

  const macroSplit = calculateMacroPercentages(
    totalProtPeriod,
    totalCarbsPeriod,
    totalFatPeriod
  );

  const pieData = [
    { name: 'Proteína', value: macroSplit.proteinKcal, pct: macroSplit.proteinPct },
    { name: 'Hidratos', value: macroSplit.carbsKcal, pct: macroSplit.carbsPct },
    { name: 'Gordura', value: macroSplit.fatKcal, pct: macroSplit.fatPct },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Estatísticas e Evolução
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Visualiza a tua consistência, distribuição de macronutrientes e histórico alimentar.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#111215] border border-white/10 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setPeriodDays(7)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              periodDays === 7 ? 'bg-[#A3E635] text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Resumo semanal (7d)
          </button>
          <button
            type="button"
            onClick={() => setPeriodDays(30)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              periodDays === 30 ? 'bg-[#A3E635] text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Resumo mensal (30d)
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111215] border border-white/10 rounded-xl p-5">
          <div className="text-xs text-zinc-400">Média diária (dias ativos)</div>
          <div className="font-mono text-2xl font-semibold text-white tabular-nums mt-2">
            ~{avgDailyCalories} kcal
          </div>
        </div>
        <div className="bg-[#111215] border border-white/10 rounded-xl p-5">
          <div className="text-xs text-zinc-400">Proteína média / dia</div>
          <div className="font-mono text-2xl font-semibold text-[#A3E635] tabular-nums mt-2">
            {avgDailyProtein} g
          </div>
        </div>
        <div className="bg-[#111215] border border-white/10 rounded-xl p-5">
          <div className="text-xs text-zinc-400">Refeições no período</div>
          <div className="font-mono text-2xl font-semibold text-white tabular-nums mt-2">
            {totalMealsPeriod}
          </div>
        </div>
        <div className="bg-[#111215] border border-white/10 rounded-xl p-5">
          <div className="text-xs text-zinc-400">Consistência (30d)</div>
          <div className="font-mono text-2xl font-semibold text-white tabular-nums mt-2">
            {activeDaysLast30} dias · {currentStreak}d seguidos
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Caloric Evolution */}
        <div className="lg:col-span-8 bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Evolução dos registos alimentares
            </h3>
            <p className="text-xs text-zinc-400">
              Estimativa diária de calorias ao longo dos últimos {periodDays} dias
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="statsCalGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#A3E635" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#A3E635" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="label" stroke="#71717A" fontSize={11} tickLine={false} />
                <YAxis stroke="#71717A" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#18181B',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#fff',
                  }}
                  formatter={(val: unknown) => [`~${val} kcal`, 'Calorias estimadas']}
                />
                <Area
                  type="monotone"
                  dataKey="calories"
                  stroke="#A3E635"
                  strokeWidth={2}
                  fill="url(#statsCalGrad)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Macro Distribution Pie */}
        <div className="lg:col-span-4 bg-[#111215] border border-white/10 rounded-2xl p-6 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Distribuição de macronutrientes
            </h3>
            <p className="text-xs text-zinc-400">Proporção energética no período</p>
          </div>

          <div className="h-48 w-full">
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={72}
                    stroke="#111215"
                    strokeWidth={2}
                    isAnimationActive={false}
                  >
                    {pieData.map((entry, idx) => (
                      <Cell key={entry.name} fill={MACRO_COLORS[idx % MACRO_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#18181B',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#fff',
                    }}
                    formatter={(val: unknown) => [`${val} kcal`, 'Energia']}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-zinc-500">
                Sem registos neste período
              </div>
            )}
          </div>

          <div className="space-y-2 pt-3 border-t border-white/10 text-xs font-mono tabular-nums">
            <div className="flex justify-between">
              <span className="text-zinc-300">Proteína</span>
              <span className="text-[#A3E635]">{macroSplit.proteinPct}% ({roundOne(totalProtPeriod)} g)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-300">Hidratos</span>
              <span className="text-white">{macroSplit.carbsPct}% ({roundOne(totalCarbsPeriod)} g)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-300">Gorduras</span>
              <span className="text-zinc-300">{macroSplit.fatPct}% ({roundOne(totalFatPeriod)} g)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Consistency & Macros Bar Chart */}
      <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-white">
            Consistência de utilização e macronutrientes por dia
          </h3>
          <p className="text-xs text-zinc-400">
            Comparação diária de proteína (g) e hidratos de carbono (g) nos últimos {periodDays}{' '}
            dias
          </p>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={series} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="label" stroke="#71717A" fontSize={11} tickLine={false} />
              <YAxis stroke="#71717A" fontSize={11} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#18181B',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '8px',
                  fontSize: '12px',
                  color: '#fff',
                }}
              />
              <Bar dataKey="proteinG" name="Proteína (g)" fill="#A3E635" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="carbsG" name="Hidratos (g)" fill="#52525B" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      {/* Top Consumed Foods & Dietary Variety */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Alimentos mais consumidos
              </h3>
              <p className="text-xs text-zinc-400">
                Frequência e estimativa calórica média nos teus registos
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('compare')}
              className="text-xs font-medium text-[#A3E635] hover:underline cursor-pointer"
            >
              Comparar alimentos
            </button>
          </div>

          {topFoods.length === 0 ? (
            <p className="text-xs text-zinc-500">Ainda sem alimentos registados.</p>
          ) : (
            <div className="space-y-2.5">
              {topFoods.map((item, idx) => {
                const maxCount = Math.max(1, topFoods[0]?.count || 1);
                const widthPct = Math.round((item.count / maxCount) * 100);
                return (
                  <div key={item.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-200 font-medium">
                        {idx + 1}. {item.name}
                      </span>
                      <span className="font-mono tabular-nums text-zinc-400">
                        {item.count}x · ~{item.avgCalories} kcal méd.
                      </span>
                    </div>
                    <div className="h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                      <div className="h-full bg-[#A3E635]" style={{ width: `${widthPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#111215] border border-white/10 rounded-2xl p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <h3 className="font-display text-base font-semibold text-white">
              Variedade alimentar
            </h3>
            <p className="text-xs text-zinc-400">
              Mede a diversidade de alimentos diferentes ao longo do teu diário alimentar.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-zinc-950 border border-white/5 space-y-3">
            <div className="flex items-baseline justify-between font-mono tabular-nums">
              <span className="text-3xl font-bold text-[#A3E635]">
                {variety.varietyScorePct}%
              </span>
              <span className="text-xs text-zinc-400">
                {variety.distinctFoodsCount} alimentos distintos
              </span>
            </div>
            <div className="h-2 bg-zinc-900 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#A3E635]"
                style={{ width: `${variety.varietyScorePct}%` }}
              />
            </div>
            <div className="text-xs text-zinc-400">
              Total de ocorrências analisadas: {variety.totalOccurrences}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveSection('planner')}
            className="w-full py-2.5 px-4 text-xs font-semibold bg-zinc-950 border border-white/15 text-white rounded-lg hover:border-[#A3E635] cursor-pointer"
          >
            Gerar novas ideias no Planeador Semanal
          </button>
        </div>
      </div>
    </div>
  );
}
