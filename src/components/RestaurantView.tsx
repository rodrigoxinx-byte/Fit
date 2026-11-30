import React, { useRef, useState } from 'react';
import { AlertTriangle, Camera, Check, Plus, Sparkles, Upload, UtensilsCrossed } from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import { analyzeRestaurantMenu } from '../services/api';
import type {
  MealCategory,
  MealRecord,
  RestaurantDishAnalysis,
  RestaurantMenuAnalysisResult,
} from '../types/fitai';
import { compressImageToJpeg } from '../utils/imageHelper';
import { ConfirmActionModal } from './ConfirmActionModal';

export function RestaurantView() {
  const { profile, saveMeal, firebaseUser, setActiveSection } = useFitAI();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [menuText, setMenuText] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pendingBase64, setPendingBase64] = useState<string | null>(null);
  const [pendingMime, setPendingMime] = useState<string>('image/jpeg');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RestaurantMenuAnalysisResult | null>(null);

  const [logTarget, setLogTarget] = useState<RestaurantDishAnalysis | null>(null);
  const [logCategory, setLogCategory] = useState<MealCategory>('Almoço');
  const [savingDish, setSavingDish] = useState(false);
  const [loggedToast, setLoggedToast] = useState<string | null>(null);

  const handleImageSelected = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setLoggedToast(null);
    setAnalyzing(true);
    setResult(null);
    try {
      const compressed = await compressImageToJpeg(file);
      setPreviewUrl(compressed.dataUrl);
      setPendingBase64(compressed.base64);
      setPendingMime(compressed.mimeType);

      const res = await analyzeRestaurantMenu({
        imageBase64: compressed.base64,
        mimeType: compressed.mimeType,
        menuText: menuText.trim() || undefined,
        allergies: profile.allergies,
        dietaryPreferences: profile.dietaryPreferences,
        wellnessGoals: profile.wellnessGoals,
      });
      setResult(res);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível analisar a fotografia da ementa.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAnalyzeTextOrCurrent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!menuText.trim() && !pendingBase64) {
      setError('Carrega uma foto da ementa ou cola o texto dos pratos para analisar.');
      return;
    }
    setError(null);
    setLoggedToast(null);
    setAnalyzing(true);
    setResult(null);
    try {
      const res = await analyzeRestaurantMenu({
        imageBase64: pendingBase64 || undefined,
        mimeType: pendingBase64 ? pendingMime : undefined,
        menuText: menuText.trim() || undefined,
        allergies: profile.allergies,
        dietaryPreferences: profile.dietaryPreferences,
        wellnessGoals: profile.wellnessGoals,
      });
      setResult(res);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível analisar a ementa.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleConfirmLogDish = async () => {
    if (!logTarget) return;
    setSavingDish(true);
    try {
      const meal: MealRecord = {
        id: `meal_${Date.now()}`,
        userId: firebaseUser?.uid || 'guest-demo',
        mealName: logTarget.dishName,
        mealCategory: logCategory,
        analyzedAt: new Date().toISOString(),
        isEdited: false,
        foods: [
          {
            id: `food_rest_${Date.now()}`,
            name: logTarget.dishName,
            quantityLabel: '1 dose de restaurante',
            grams: 350,
            calories: logTarget.estimatedCalories,
            proteinG: logTarget.estimatedProteinG,
            carbsG: logTarget.estimatedCarbsG,
            fatG: logTarget.estimatedFatG,
            fiberG: 4,
            probableIngredients: logTarget.ingredientsSummary
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
            confidence: 'média',
            plateZone: 'Prato principal',
          },
        ],
        totalCalories: logTarget.estimatedCalories,
        totalProteinG: logTarget.estimatedProteinG,
        totalCarbsG: logTarget.estimatedCarbsG,
        totalFatG: logTarget.estimatedFatG,
        totalFiberG: 4,
        micronutrients: [],
        allergens: logTarget.detectedAllergens,
        nutritionalEvaluation: `Estimativa Restaurant AI · ${logTarget.suitability}. ${logTarget.smartSwapTip}`,
        suggestions: logTarget.smartSwapTip ? [logTarget.smartSwapTip] : [],
      };
      await saveMeal(meal);
      setLoggedToast(`"${logTarget.dishName}" guardado no teu Diário Alimentar.`);
      setLogTarget(null);
    } finally {
      setSavingDish(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Restaurant AI
        </h2>
        <p className="text-sm text-zinc-400 mt-1">
          Fotografa ou cola a ementa de um restaurante para estimar calorias, detetar alergénios do
          teu perfil e escolher o prato mais equilibrado.
        </p>
      </div>

      <form
        onSubmit={handleAnalyzeTextOrCurrent}
        className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-5"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="border border-dashed border-white/20 rounded-xl p-5 text-center space-y-3 bg-zinc-950">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Ementa fotografada"
                  className="w-full max-h-48 object-cover rounded-lg border border-white/10"
                />
              ) : (
                <UtensilsCrossed className="w-7 h-7 text-[#A3E635] mx-auto" />
              )}
              <p className="text-xs text-zinc-400">
                Fotografa a carta do restaurante ou carrega uma imagem da galeria.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Fotografar ementa
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:bg-zinc-800 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Carregar foto
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleImageSelected(e.target.files?.[0])}
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => handleImageSelected(e.target.files?.[0])}
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <label htmlFor="restaurant-menu-text" className="block text-xs font-medium text-zinc-400">
              Ou cola os pratos da ementa em texto (ex: opções do menu do dia)
            </label>
            <textarea
              id="restaurant-menu-text"
              rows={5}
              value={menuText}
              onChange={(e) => setMenuText(e.target.value)}
              placeholder="Ex:&#10;1. Dourada grelhada com batata cozida e legumes&#10;2. Francesinha especial com ovo e batata frita&#10;3. Salada de frango grelhado com molho césar"
              className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-xl text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#A3E635]"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-zinc-500">
                Alergias consideradas: {profile.allergies.length > 0 ? profile.allergies.join(', ') : 'Nenhuma definida'}
              </span>
              <button
                type="submit"
                disabled={analyzing}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {analyzing ? 'A analisar ementa...' : 'Analisar ementa com IA'}
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg px-4 py-2.5">
            {error}
          </div>
        )}
      </form>

      {loggedToast && (
        <div className="px-4 py-3 rounded-xl bg-zinc-900 border border-[#A3E635]/40 text-xs text-[#A3E635] flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2">
            <Check className="w-4 h-4" />
            {loggedToast}
          </span>
          <button
            type="button"
            onClick={() => setActiveSection('diary')}
            className="underline font-semibold cursor-pointer"
          >
            Abrir Diário Alimentar
          </button>
        </div>
      )}

      {result && (
        <div className="space-y-6">
          <div className="bg-[#111215] border border-white/10 rounded-2xl p-5 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Síntese da Ementa (estimativa IA)
            </div>
            <p className="text-sm text-zinc-200 leading-relaxed">{result.restaurantNote}</p>
            {result.topRecommendations.length > 0 && (
              <div className="pt-2 border-t border-white/10 flex flex-wrap gap-2 text-xs text-[#A3E635]">
                <span className="text-zinc-400">Melhores escolhas:</span>
                {result.topRecommendations.map((rec, i) => (
                  <span key={i} className="font-medium">
                    {i > 0 ? '· ' : ''}
                    {rec}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {result.dishes.map((dish, idx) => (
              <div
                key={idx}
                className="bg-[#111215] border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono uppercase text-zinc-500">
                        {dish.section}
                      </div>
                      <h3 className="font-display text-base font-bold text-white mt-0.5">
                        {dish.dishName}
                      </h3>
                    </div>
                    <span
                      className={`text-[11px] font-semibold uppercase px-2 py-0.5 rounded border ${
                        dish.suitability === 'equilibrado'
                          ? 'text-[#A3E635] border-[#A3E635]/40 bg-[#A3E635]/10'
                          : dish.suitability === 'moderado'
                          ? 'text-amber-300 border-amber-500/30 bg-amber-950/30'
                          : 'text-zinc-300 border-white/15 bg-zinc-900'
                      }`}
                    >
                      {dish.suitability}
                    </span>
                  </div>

                  {dish.matchesUserAllergy && (
                    <div className="p-2.5 rounded-lg bg-red-950/40 border border-red-500/40 text-xs text-red-200 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                      <span>
                        Alerta de alergia: {dish.detectedAllergens.join(', ') || 'verificar com o restaurante'}
                      </span>
                    </div>
                  )}

                  <p className="text-xs text-zinc-400">{dish.ingredientsSummary}</p>

                  <div className="grid grid-cols-4 gap-2 font-mono text-xs tabular-nums bg-zinc-950 border border-white/10 rounded-xl p-3">
                    <div>
                      <div className="text-[10px] text-zinc-500">Energia</div>
                      <div className="font-semibold text-white">~{dish.estimatedCalories}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-zinc-500">Prot.</div>
                      <div className="font-semibold text-[#A3E635]">{dish.estimatedProteinG}g</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-zinc-500">Hidr.</div>
                      <div className="font-semibold text-white">{dish.estimatedCarbsG}g</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-zinc-500">Gord.</div>
                      <div className="font-semibold text-zinc-300">{dish.estimatedFatG}g</div>
                    </div>
                  </div>

                  {dish.smartSwapTip && (
                    <div className="text-xs text-zinc-300 bg-zinc-950/70 border border-white/5 rounded-lg p-2.5">
                      <span className="text-[#A3E635] font-semibold">Dica ao pedir: </span>
                      {dish.smartSwapTip}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setLogTarget(dish)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold bg-zinc-900 border border-white/15 text-white rounded-lg hover:border-[#A3E635] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#A3E635]" />
                  Registar no Diário
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(logTarget)}
        title="Registar prato no Diário Alimentar"
        description={
          logTarget
            ? `Confirmas registar "${logTarget.dishName}" (~${logTarget.estimatedCalories} kcal estimadas) no teu diário?`
            : ''
        }
        confirmLabel="Guardar no Diário"
        loading={savingDish}
        details={
          logTarget
            ? [
                `Categoria: ${logCategory}`,
                `Macros estimados: P ${logTarget.estimatedProteinG}g · HC ${logTarget.estimatedCarbsG}g · G ${logTarget.estimatedFatG}g`,
              ]
            : undefined
        }
        onConfirm={handleConfirmLogDish}
        onCancel={() => setLogTarget(null)}
      />

      {logTarget && (
        <div className="hidden">
          {/* Preserves category selector if extended later */}
          <select
            value={logCategory}
            onChange={(e) => setLogCategory(e.target.value as MealCategory)}
            aria-label="Categoria do prato"
          >
            <option value="Almoço">Almoço</option>
          </select>
        </div>
      )}
    </div>
  );
}
