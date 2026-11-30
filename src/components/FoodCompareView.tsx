import React, { useState } from 'react';
import { ArrowLeftRight, Check, Heart, Loader2, Sparkles } from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import { compareTwoFoods } from '../services/api';
import type { FoodCompareEntry, FoodComparisonResult } from '../types/fitai';

const COMPARE_PRESETS = [
  { a: 'Salmão grelhado', b: 'Peito de frango grelhado' },
  { a: 'Quinoa cozida', b: 'Arroz basmati cozido' },
  { a: 'Iogurte grego natural', b: 'Queijo quark / Skyr' },
  { a: 'Aveia em flocos', b: 'Granola simples' },
];

export function FoodCompareView() {
  const { saveFavorite } = useFitAI();

  const [foodA, setFoodA] = useState('Salmão grelhado');
  const [foodB, setFoodB] = useState('Peito de frango grelhado');
  const [result, setResult] = useState<FoodComparisonResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNames, setSavedNames] = useState<Record<string, boolean>>({});

  const runComparison = async (a: string, b: string) => {
    if (!a.trim() || !b.trim()) return;
    setError(null);
    setIsLoading(true);
    try {
      const data = await compareTwoFoods({ foodA: a.trim(), foodB: b.trim() });
      setResult(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Não foi possível comparar os alimentos.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runComparison(foodA, foodB);
  };

  const handleSaveFoodFavorite = async (entry: FoodCompareEntry) => {
    await saveFavorite({
      itemType: 'food',
      title: entry.name,
      subtitle: 'Comparação por 100 g (Estimativa IA)',
      collectionName: 'Geral',
      calories: entry.per100g.calories,
      proteinG: entry.per100g.proteinG,
      carbsG: entry.per100g.carbsG,
      fatG: entry.per100g.fatG,
      fiberG: entry.per100g.fiberG,
      isDeclaredNutrition: false,
      ingredients: [entry.ingredientsSummary],
      steps: entry.highlights,
      allergens: [],
    });
    setSavedNames((prev) => ({ ...prev, [entry.name]: true }));
  };

  const metrics: Array<{
    key: keyof FoodCompareEntry['per100g'];
    label: string;
    unit: string;
  }> = [
    { key: 'calories', label: 'Calorias', unit: 'kcal' },
    { key: 'proteinG', label: 'Proteína', unit: 'g' },
    { key: 'carbsG', label: 'Hidratos de carbono', unit: 'g' },
    { key: 'fatG', label: 'Gordura', unit: 'g' },
    { key: 'fiberG', label: 'Fibra', unit: 'g' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
          AI Food Comparison
        </h2>
        <p className="text-sm text-zinc-400 mt-1">
          Compara dois alimentos lado a lado por 100 g: estimativas de calorias, macronutrientes,
          fibra e composição típica.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-end">
          <div className="md:col-span-4">
            <label htmlFor="compare-a" className="block text-xs text-zinc-400 mb-1.5">
              Alimento A
            </label>
            <input
              id="compare-a"
              type="text"
              required
              value={foodA}
              onChange={(e) => setFoodA(e.target.value)}
              placeholder="Ex: Salmão grelhado"
              className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
            />
          </div>

          <div className="md:col-span-1 flex justify-center pb-2">
            <ArrowLeftRight className="w-4 h-4 text-zinc-500" aria-hidden="true" />
          </div>

          <div className="md:col-span-4">
            <label htmlFor="compare-b" className="block text-xs text-zinc-400 mb-1.5">
              Alimento B
            </label>
            <input
              id="compare-b"
              type="text"
              required
              value={foodB}
              onChange={(e) => setFoodB(e.target.value)}
              placeholder="Ex: Peito de frango"
              className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={isLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              )}
              {isLoading ? 'A comparar' : 'Comparar'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-zinc-500">Comparações rápidas:</span>
          {COMPARE_PRESETS.map((p) => (
            <button
              key={`${p.a}-${p.b}`}
              type="button"
              onClick={() => {
                setFoodA(p.a);
                setFoodB(p.b);
                runComparison(p.a, p.b);
              }}
              className="px-3 py-1 text-xs bg-zinc-950 border border-white/10 text-zinc-300 rounded-lg hover:border-[#A3E635]/60 cursor-pointer"
            >
              {p.a} vs {p.b}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div className="px-4 py-3 text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-xl">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-6">
          {/* Visual Bars per 100g */}
          <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-white">
                Comparação normalizada por 100 g (Estimativas IA)
              </h3>
              <div className="flex items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#A3E635]">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#A3E635]" /> {result.foodA.name}
                </span>
                <span className="inline-flex items-center gap-1.5 text-zinc-300">
                  <span className="w-2.5 h-2.5 rounded-sm bg-zinc-400" /> {result.foodB.name}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              {metrics.map((m) => {
                const valA = Number(result.foodA.per100g[m.key]) || 0;
                const valB = Number(result.foodB.per100g[m.key]) || 0;
                const maxVal = Math.max(1, valA, valB);
                const pctA = Math.round((valA / maxVal) * 100);
                const pctB = Math.round((valB / maxVal) * 100);

                return (
                  <div key={m.key} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-mono tabular-nums">
                      <span className="text-zinc-300">{m.label}</span>
                      <span className="text-zinc-400">
                        <strong className="text-[#A3E635]">
                          {valA} {m.unit}
                        </strong>{' '}
                        vs{' '}
                        <strong className="text-white">
                          {valB} {m.unit}
                        </strong>
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="h-2 bg-zinc-900 rounded-full overflow-hidden">
                        <div className="h-full bg-[#A3E635]" style={{ width: `${pctA}%` }} />
                      </div>
                      <div className="h-2 bg-zinc-900 rounded-full overflow-hidden">
                        <div className="h-full bg-zinc-400" style={{ width: `${pctB}%` }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Side-by-Side Food Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[result.foodA, result.foodB].map((entry, idx) => (
              <div
                key={`${entry.name}_${idx}`}
                className="bg-[#111215] border border-white/10 rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-zinc-400">
                      {idx === 0 ? 'Alimento A' : 'Alimento B'} · por 100 g
                    </div>
                    <h4 className="font-display text-lg font-semibold text-white">{entry.name}</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSaveFoodFavorite(entry)}
                    disabled={!!savedNames[entry.name]}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border cursor-pointer ${
                      savedNames[entry.name]
                        ? 'border-[#A3E635]/40 text-[#A3E635] bg-[#A3E635]/10'
                        : 'border-white/10 text-zinc-300 hover:text-white bg-zinc-950'
                    }`}
                  >
                    {savedNames[entry.name] ? (
                      <>
                        <Check className="w-3 h-3" /> Favorito
                      </>
                    ) : (
                      <>
                        <Heart className="w-3 h-3" /> Guardar
                      </>
                    )}
                  </button>
                </div>

                <p className="text-xs text-zinc-300 leading-relaxed">{entry.ingredientsSummary}</p>

                {entry.highlights.length > 0 && (
                  <ul className="space-y-1 text-xs text-zinc-400 pt-1">
                    {entry.highlights.map((h, hIdx) => (
                      <li key={hIdx}>· {h}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>

          {/* Summary & Pairing Tip */}
          <div className="bg-[#111215] border border-[#A3E635]/30 rounded-2xl p-5 space-y-2">
            <div className="text-xs font-semibold text-[#A3E635]">Síntese nutricional</div>
            <p className="text-sm text-zinc-200 leading-relaxed">{result.summary}</p>
            <p className="text-xs text-zinc-400 pt-1">
              <strong className="text-zinc-200">Sugestão de combinação:</strong> {result.pairingTip}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
