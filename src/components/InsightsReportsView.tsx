import React, { useState } from 'react';
import {
  Download,
  FileBarChart2,
  Heart,
  Save,
  SearchCode,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import { fetchTasteRecommendations, generateWeeklyAIReport } from '../services/api';
import type { TasteRecommendationResult, WeeklyReportDoc } from '../types/fitai';
import { computeWeeklyReportMetrics } from '../utils/fitaiAdvanced';
import { ConfirmActionModal } from './ConfirmActionModal';

type InsightsTab = 'report' | 'taste';

export function InsightsReportsView() {
  const {
    profile,
    meals,
    waterLogs,
    favorites,
    settings,
    weeklyReports,
    saveWeeklyReport,
    deleteWeeklyReport,
    saveFavorite,
    firebaseUser,
  } = useFitAI();

  const [tab, setTab] = useState<InsightsTab>('report');

  // Weekly AI Report + Nutrition Detective
  const liveMetrics = computeWeeklyReportMetrics(meals, waterLogs);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [generatedReport, setGeneratedReport] = useState<{
    summary: string;
    wins: string[];
    focusAreas: string[];
    patterns: string[];
  } | null>(null);
  const [confirmSaveReportOpen, setConfirmSaveReportOpen] = useState(false);
  const [deleteReportTarget, setDeleteReportTarget] = useState<WeeklyReportDoc | null>(null);
  const [savingReport, setSavingReport] = useState(false);
  const [reportToast, setReportToast] = useState<string | null>(null);

  // Taste AI
  const [cravingMood, setCravingMood] = useState('');
  const [tasteLoading, setTasteLoading] = useState(false);
  const [tasteError, setTasteError] = useState<string | null>(null);
  const [tasteResult, setTasteResult] = useState<TasteRecommendationResult | null>(null);
  const [tasteToast, setTasteToast] = useState<string | null>(null);

  const handleGenerateReport = async () => {
    setReportLoading(true);
    setReportError(null);
    setReportToast(null);
    try {
      const res = await generateWeeklyAIReport({
        metrics: liveMetrics,
        targets: {
          dailyCalorieTarget: profile.dailyCalorieTarget,
          dailyProteinTarget: profile.dailyProteinTarget,
          dailyCarbsTarget: profile.dailyCarbsTarget,
          dailyFatTarget: profile.dailyFatTarget,
          dailyWaterTargetMl: settings.dailyWaterTargetMl,
        },
        mealsSample: meals.slice(0, 15).map((m) => ({
          mealName: m.mealName,
          mealCategory: m.mealCategory,
          analyzedAt: m.analyzedAt,
          totalCalories: m.totalCalories,
          totalProteinG: m.totalProteinG,
          totalFiberG: m.totalFiberG,
        })),
      });
      setGeneratedReport(res);
    } catch (err: unknown) {
      setReportError(
        err instanceof Error ? err.message : 'Não foi possível gerar o relatório semanal.'
      );
    } finally {
      setReportLoading(false);
    }
  };

  const handleConfirmSaveReport = async () => {
    if (!generatedReport) return;
    setSavingReport(true);
    try {
      const now = new Date();
      const weekLabel = `Semana de ${now.toLocaleDateString('pt-PT', {
        day: '2-digit',
        month: 'short',
      })}`;
      await saveWeeklyReport({
        id: `wrep_${Date.now()}`,
        userId: firebaseUser?.uid || 'guest-demo',
        weekLabel,
        summary: generatedReport.summary,
        wins: generatedReport.wins,
        focusAreas: generatedReport.focusAreas,
        patterns: generatedReport.patterns,
        metrics: liveMetrics,
        createdAt: now.toISOString(),
      });
      setConfirmSaveReportOpen(false);
      setReportToast('Relatório semanal guardado no histórico.');
    } finally {
      setSavingReport(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      metricsLast7Days: liveMetrics,
      aiNarrative: generatedReport,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fitai-relatorio-semanal.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunTasteAI = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setTasteLoading(true);
    setTasteError(null);
    setTasteToast(null);
    try {
      const res = await fetchTasteRecommendations({
        preferences: profile.dietaryPreferences,
        allergies: profile.allergies,
        favoriteTitles: favorites.slice(0, 6).map((f) => f.title),
        recentMealNames: meals.slice(0, 8).map((m) => m.mealName),
        cravingMood: cravingMood.trim() || undefined,
      });
      setTasteResult(res);
    } catch (err: unknown) {
      setTasteError(
        err instanceof Error ? err.message : 'Não foi possível gerar recomendações personalizadas.'
      );
    } finally {
      setTasteLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Insights, Relatórios & Taste AI
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Relatórios semanais baseados nos teus registos reais, análise do Nutrition Detective e
            sugestões personalizadas ao teu paladar.
          </p>
        </div>

        <div className="inline-flex bg-[#111215] border border-white/10 rounded-xl p-1 gap-1 self-start shrink-0">
          <button
            type="button"
            onClick={() => setTab('report')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
              tab === 'report' ? 'bg-[#A3E635] text-black' : 'text-zinc-300 hover:text-white'
            }`}
          >
            <FileBarChart2 className="w-3.5 h-3.5" />
            Weekly AI Report & Detective
          </button>
          <button
            type="button"
            onClick={() => setTab('taste')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
              tab === 'taste' ? 'bg-[#A3E635] text-black' : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Taste AI
          </button>
        </div>
      </div>

      {tab === 'report' && (
        <div className="space-y-6">
          {/* Real computed 7-day metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono tabular-nums">
            {[
              { label: 'Refeições (7d)', value: String(liveMetrics.mealsLogged) },
              { label: 'Média Calorias', value: `~${liveMetrics.avgCalories} kcal` },
              { label: 'Média Proteína', value: `${liveMetrics.avgProteinG} g` },
              { label: 'Média Fibra', value: `${liveMetrics.avgFiberG} g` },
              { label: 'Média Água', value: `${liveMetrics.avgWaterMl} ml` },
              { label: 'Variedade', value: `${liveMetrics.uniqueFoodsCount} alim.` },
            ].map((m) => (
              <div
                key={m.label}
                className="p-4 rounded-xl bg-[#111215] border border-white/10 space-y-1"
              >
                <div className="text-[11px] font-sans text-zinc-400">{m.label}</div>
                <div className="text-lg font-bold text-white">{m.value}</div>
              </div>
            ))}
          </div>

          <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Diagnóstico Semanal & Nutrition Detective
                </h3>
                <p className="text-xs text-zinc-400">
                  Calculado estritamente com base nas {liveMetrics.mealsLogged} refeições e registos
                  dos últimos 7 dias.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-zinc-900 border border-white/10 text-zinc-200 rounded-lg hover:border-white/25 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exportar JSON
                </button>
                <button
                  type="button"
                  onClick={handleGenerateReport}
                  disabled={reportLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 cursor-pointer"
                >
                  <SearchCode className="w-4 h-4" />
                  {reportLoading ? 'A analisar semana...' : 'Gerar Relatório & Padrões IA'}
                </button>
              </div>
            </div>

            {reportError && (
              <div className="text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg px-4 py-2">
                {reportError}
              </div>
            )}

            {reportToast && (
              <div className="text-xs text-[#A3E635] bg-zinc-950 border border-[#A3E635]/40 rounded-lg px-4 py-2">
                {reportToast}
              </div>
            )}

            {generatedReport && (
              <div className="space-y-5 pt-2 border-t border-white/10">
                <p className="text-sm text-zinc-200 leading-relaxed">{generatedReport.summary}</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-2">
                    <div className="font-semibold text-[#A3E635] uppercase tracking-wider text-[11px]">
                      Pontos Fortes
                    </div>
                    <ul className="space-y-1.5 text-zinc-300">
                      {generatedReport.wins.map((w, i) => (
                        <li key={i}>• {w}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-2">
                    <div className="font-semibold text-amber-300 uppercase tracking-wider text-[11px]">
                      Áreas de Melhoria
                    </div>
                    <ul className="space-y-1.5 text-zinc-300">
                      {generatedReport.focusAreas.map((f, i) => (
                        <li key={i}>• {f}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-2">
                    <div className="font-semibold text-white uppercase tracking-wider text-[11px]">
                      Nutrition Detective (Padrões)
                    </div>
                    <ul className="space-y-1.5 text-zinc-300">
                      {generatedReport.patterns.map((p, i) => (
                        <li key={i}>• {p}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setConfirmSaveReportOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Guardar snapshot no histórico
                  </button>
                </div>
              </div>
            )}
          </div>

          {weeklyReports.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-display text-base font-semibold text-white">
                Relatórios Semanais Guardados ({weeklyReports.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {weeklyReports.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-5 rounded-2xl bg-[#111215] border border-white/10 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white">{rep.weekLabel}</div>
                        <div className="font-mono text-xs text-[#A3E635]">
                          {rep.metrics.mealsLogged} refeições · ~{rep.metrics.avgCalories} kcal/dia
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remover relatório ${rep.weekLabel}`}
                        onClick={() => setDeleteReportTarget(rep)}
                        className="p-1 text-zinc-500 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed">{rep.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'taste' && (
        <div className="space-y-6">
          <form
            onSubmit={handleRunTasteAI}
            className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4"
          >
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Motor de Recomendações Taste AI
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                Aprende com as tuas preferências ({profile.dietaryPreferences.join(', ') || 'Geral'}
                ), alergias, {favorites.length} favoritos e refeições recentes.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={cravingMood}
                onChange={(e) => setCravingMood(e.target.value)}
                placeholder="O que te apetece hoje? Ex: Algo crocante e fresco em 15 min, conforto quente..."
                className="flex-1 px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#A3E635]"
              />
              <button
                type="submit"
                disabled={tasteLoading}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {tasteLoading ? 'A descobrir combinações...' : 'Gerar sugestões Taste AI'}
              </button>
            </div>
            {tasteError && (
              <div className="text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg px-4 py-2">
                {tasteError}
              </div>
            )}
            {tasteToast && (
              <div className="text-xs text-[#A3E635] bg-zinc-950 border border-[#A3E635]/40 rounded-lg px-4 py-2">
                {tasteToast}
              </div>
            )}
          </form>

          {tasteResult && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#111215] border border-white/10 text-xs text-zinc-300">
                <span className="text-[#A3E635] font-semibold">Perfil de sabor detetado: </span>
                {tasteResult.flavorProfileSummary}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {tasteResult.recommendations.map((rec, idx) => (
                  <div
                    key={idx}
                    className="p-5 rounded-2xl bg-[#111215] border border-white/10 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-mono text-zinc-400">
                            {rec.mealCategory}
                          </div>
                          <h4 className="font-display text-base font-bold text-white">
                            {rec.title}
                          </h4>
                        </div>
                        <span className="font-mono text-xs text-[#A3E635] whitespace-nowrap">
                          ~{rec.estimatedCalories} kcal · P {rec.estimatedProteinG}g
                        </span>
                      </div>
                      <p className="text-xs text-zinc-300 leading-relaxed">{rec.whyItFitsYou}</p>
                      <div className="text-[11px] text-zinc-400">
                        Ingredientes: {rec.keyIngredients.join(', ')}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        await saveFavorite({
                          itemType: 'recipe',
                          title: rec.title,
                          subtitle: `Taste AI · ${rec.mealCategory}`,
                          collectionName: 'Favoritos da semana',
                          calories: rec.estimatedCalories,
                          proteinG: rec.estimatedProteinG,
                          carbsG: 30,
                          fatG: 14,
                          fiberG: 5,
                          isDeclaredNutrition: false,
                          ingredients: rec.keyIngredients,
                          steps: [rec.whyItFitsYou],
                          allergens: [],
                        });
                        setTasteToast(`"${rec.title}" guardada nos Favoritos.`);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-zinc-900 border border-white/10 text-white rounded-lg hover:border-[#A3E635] cursor-pointer"
                    >
                      <Heart className="w-3.5 h-3.5 text-[#A3E635]" />
                      Guardar nos Favoritos
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmActionModal
        open={confirmSaveReportOpen}
        title="Guardar Relatório Semanal"
        description="Queres guardar este snapshot semanal e os padrões do Nutrition Detective no teu histórico persistente?"
        confirmLabel="Guardar relatório"
        loading={savingReport}
        onConfirm={handleConfirmSaveReport}
        onCancel={() => setConfirmSaveReportOpen(false)}
      />

      <ConfirmActionModal
        open={Boolean(deleteReportTarget)}
        title="Remover relatório guardado"
        description={
          deleteReportTarget
            ? `Queres apagar "${deleteReportTarget.weekLabel}" do teu arquivo de relatórios?`
            : ''
        }
        confirmLabel="Apagar relatório"
        tone="danger"
        onConfirm={async () => {
          if (deleteReportTarget) {
            await deleteWeeklyReport(deleteReportTarget.id);
            setDeleteReportTarget(null);
          }
        }}
        onCancel={() => setDeleteReportTarget(null)}
      />
    </div>
  );
}
