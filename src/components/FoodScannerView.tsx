import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Camera,
  Check,
  Eye,
  FlaskConical,
  Heart,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useFitAI } from '../context/FitAIContext';
import { GENERATED_IMAGES } from '../data/seedData';
import { analyzeMealImage, runIngredientDetective } from '../services/api';
import type {
  FoodItem,
  IngredientDetectiveResult,
  MealAnalysis,
  MealCategory,
  MealRecord,
} from '../types/fitai';
import { PORTION_REFERENCE_PRESETS } from '../utils/fitaiAdvanced';
import { computeMealDiff } from '../utils/fitaiAnalytics';
import { compressImageToJpeg, urlToCompressedJpeg } from '../utils/imageHelper';
import {
  calculateMacroPercentages,
  detectUserAllergens,
  recalculateMealTotals,
  scaleFoodItem,
} from '../utils/nutrition';
import { ConfirmActionModal } from './ConfirmActionModal';
import { MealImage } from './MealImage';

const MACRO_COLORS = {
  protein: '#A3E635',
  carbs: '#E4E4E7',
  fat: '#71717A',
};

const ZONE_ACCENTS = ['#A3E635', '#38BDF8', '#F59E0B', '#E879F9', '#34D399', '#FB7185'];

const SAMPLE_TEST_PHOTOS = [
  { label: 'Taça de Salmão e Quinoa', url: GENERATED_IMAGES.heroSalmonBowl },
  { label: 'Iogurte Grego e Frutos', url: GENERATED_IMAGES.breakfastYogurt },
  { label: 'Frango e Batata-doce', url: GENERATED_IMAGES.chickenPlate },
];

export function FoodScannerView() {
  const {
    profile,
    meals,
    saveMeal,
    updateMeal,
    saveFavorite,
    settings,
    saveSettings,
    setActiveSection,
    openMealInSimulator,
    firebaseUser,
  } = useFitAI();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraCaptureInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [pendingBase64, setPendingBase64] = useState<string | null>(null);
  const [pendingMime, setPendingMime] = useState<string>('image/jpeg');
  const [userNote, setUserNote] = useState('');

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<MealAnalysis | null>(null);
  const [savedMealId, setSavedMealId] = useState<string | null>(null);
  const [savedAnalyzedAt, setSavedAnalyzedAt] = useState<string | null>(null);
  const [isEdited, setIsEdited] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [favAddedToast, setFavAddedToast] = useState(false);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);

  // AI Food Vision focused food ID
  const [focusedFoodId, setFocusedFoodId] = useState<string | null>(null);

  // Ingredient Detective inside scanner
  const [detectiveLoading, setDetectiveLoading] = useState(false);
  const [detectiveError, setDetectiveError] = useState<string | null>(null);
  const [detectiveResult, setDetectiveResult] = useState<IngredientDetectiveResult | null>(null);

  // Meal comparison state
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareMealId, setCompareMealId] = useState<string>('');

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const openLiveCamera = async () => {
    setCameraError(null);
    setAnalysisError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      cameraCaptureInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(
        'Não foi possível aceder diretamente à câmara neste navegador. Podes carregar uma foto da galeria.'
      );
    }
  };

  const captureFromCamera = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 960;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const rawDataUrl = canvas.toDataURL('image/jpeg', 0.85);
    stopCamera();

    const compressed = await compressImageToJpeg(rawDataUrl);
    await runAnalysis(compressed.dataUrl, compressed.base64, compressed.mimeType);
  };

  const runAnalysis = async (dataUrl: string, base64: string, mimeType: string) => {
    setPreviewDataUrl(dataUrl);
    setPendingBase64(base64);
    setPendingMime(mimeType);
    setAnalysisError(null);
    setSavedToast(false);
    setFavAddedToast(false);
    setSavedMealId(null);
    setSavedAnalyzedAt(null);
    setIsEdited(false);
    setFocusedFoodId(null);
    setDetectiveResult(null);
    setDetectiveError(null);
    setIsAnalyzing(true);
    setAnalysisResult(null);

    try {
      const result = await analyzeMealImage({
        imageBase64: base64,
        mimeType,
        note: userNote,
        userAllergies: profile.allergies,
        dietaryPreferences: profile.dietaryPreferences,
      });
      setAnalysisResult(result);

      if (result.foods.length > 0 && settings.autoSaveScans) {
        const autoId = `meal_${Date.now()}`;
        const analyzedAt = new Date().toISOString();
        const record: MealRecord = {
          ...result,
          id: autoId,
          userId: firebaseUser?.uid || 'guest-demo',
          imageDataUrl: dataUrl,
          analyzedAt,
          isEdited: false,
        };
        try {
          await saveMeal(record);
          setSavedMealId(autoId);
          setSavedAnalyzedAt(analyzedAt);
          setSavedToast(true);
        } catch {
          // User can manually save if needed
        }
      }
    } catch (err: unknown) {
      setAnalysisError(
        err instanceof Error
          ? err.message
          : 'Não foi possível analisar a refeição. Verifica a ligação e tenta novamente.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setAnalysisError(null);
    setCameraError(null);
    try {
      const compressed = await compressImageToJpeg(file);
      await runAnalysis(compressed.dataUrl, compressed.base64, compressed.mimeType);
    } catch (err: unknown) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Não foi possível processar o ficheiro selecionado.'
      );
    }
  };

  const handleSamplePhoto = async (url: string) => {
    setAnalysisError(null);
    setCameraError(null);
    try {
      const compressed = await urlToCompressedJpeg(url);
      await runAnalysis(compressed.dataUrl, compressed.base64, compressed.mimeType);
    } catch (err: unknown) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Erro ao carregar fotografia de demonstração.'
      );
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    await handleFileSelected(file);
  };

  const handleFoodGramsChange = (foodId: string, nextGrams: number) => {
    if (!analysisResult) return;
    const updatedFoods = analysisResult.foods.map((item) =>
      item.id === foodId ? scaleFoodItem(item, nextGrams) : item
    );
    const totals = recalculateMealTotals(updatedFoods);
    setAnalysisResult({ ...analysisResult, foods: updatedFoods, ...totals });
    setIsEdited(true);
  };

  const handleFoodNameChange = (foodId: string, nextName: string) => {
    if (!analysisResult) return;
    const updatedFoods = analysisResult.foods.map((item) =>
      item.id === foodId ? { ...item, name: nextName } : item
    );
    setAnalysisResult({ ...analysisResult, foods: updatedFoods });
    setIsEdited(true);
  };

  const handleRemoveFood = (foodId: string) => {
    if (!analysisResult) return;
    const updatedFoods = analysisResult.foods.filter((item) => item.id !== foodId);
    const totals = recalculateMealTotals(updatedFoods);
    setAnalysisResult({ ...analysisResult, foods: updatedFoods, ...totals });
    setIsEdited(true);
  };

  const handleAddFood = () => {
    if (!analysisResult) return;
    const newFood: FoodItem = {
      id: `custom_${Date.now()}`,
      name: 'Novo alimento',
      quantityLabel: '100 g',
      grams: 100,
      calories: 120,
      proteinG: 5,
      carbsG: 15,
      fatG: 4,
      fiberG: 2,
      probableIngredients: ['Adicionado manualmente'],
      confidence: 'alta',
      plateZone: 'Manual',
    };
    const updatedFoods = [...analysisResult.foods, newFood];
    const totals = recalculateMealTotals(updatedFoods);
    setAnalysisResult({ ...analysisResult, foods: updatedFoods, ...totals });
    setIsEdited(true);
  };

  useEffect(() => {
    if (!isEdited || !savedMealId || !analysisResult || analysisResult.foods.length === 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      const record: MealRecord = {
        ...analysisResult,
        id: savedMealId,
        userId: firebaseUser?.uid || 'guest-demo',
        imageDataUrl: previewDataUrl || undefined,
        analyzedAt: savedAnalyzedAt || new Date().toISOString(),
        isEdited: true,
      };
      updateMeal(record)
        .then(() => setSavedToast(true))
        .catch(() => {});
    }, 350);
    return () => window.clearTimeout(timer);
  }, [analysisResult, isEdited, savedMealId, savedAnalyzedAt, previewDataUrl, firebaseUser, updateMeal]);

  const handleSaveMeal = async () => {
    if (!analysisResult || analysisResult.foods.length === 0) return;
    setIsSaving(true);
    try {
      const mealId = savedMealId || `meal_${Date.now()}`;
      const analyzedAt = savedAnalyzedAt || new Date().toISOString();
      const record: MealRecord = {
        ...analysisResult,
        id: mealId,
        userId: firebaseUser?.uid || 'guest-demo',
        imageDataUrl: previewDataUrl || undefined,
        analyzedAt,
        isEdited,
      };
      if (savedMealId) {
        await updateMeal(record);
      } else {
        await saveMeal(record);
        setSavedMealId(mealId);
        setSavedAnalyzedAt(analyzedAt);
      }
      setSavedToast(true);
    } catch (err: unknown) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Não foi possível guardar a refeição.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleFavoriteCurrentMeal = async () => {
    if (!analysisResult) return;
    await saveFavorite({
      itemType: 'meal',
      title: analysisResult.mealName,
      subtitle: `${analysisResult.mealCategory} · ${analysisResult.foods.length} alimentos`,
      collectionName: settings.favoriteCollections[0] || 'Geral',
      imageUrl: previewDataUrl || undefined,
      refId: savedMealId || undefined,
      calories: analysisResult.totalCalories,
      proteinG: analysisResult.totalProteinG,
      carbsG: analysisResult.totalCarbsG,
      fatG: analysisResult.totalFatG,
      fiberG: analysisResult.totalFiberG,
      isDeclaredNutrition: false,
      ingredients: analysisResult.foods.map((f) => `${f.name} (${f.quantityLabel})`),
      steps: [],
      allergens: analysisResult.allergens,
    });
    setFavAddedToast(true);
  };

  const resetScanner = () => {
    stopCamera();
    setPreviewDataUrl(null);
    setPendingBase64(null);
    setAnalysisResult(null);
    setAnalysisError(null);
    setSavedMealId(null);
    setSavedAnalyzedAt(null);
    setSavedToast(false);
    setFavAddedToast(false);
    setIsEdited(false);
    setFocusedFoodId(null);
    setDetectiveResult(null);
    setDetectiveError(null);
    setConfirmSaveOpen(false);
    setCompareOpen(false);
  };

  const handleRunIngredientDetective = async () => {
    if (!analysisResult) return;
    setDetectiveLoading(true);
    setDetectiveError(null);
    try {
      const desc = `${analysisResult.mealName}: ${analysisResult.foods
        .map((f) => `${f.name} (${f.quantityLabel})`)
        .join(', ')}`;
      const res = await runIngredientDetective({
        dishDescription: desc,
        imageBase64: pendingBase64 || undefined,
        mimeType: pendingBase64 ? pendingMime : undefined,
      });
      setDetectiveResult(res);
    } catch (err: unknown) {
      setDetectiveError(
        err instanceof Error ? err.message : 'Não foi possível executar o Ingredient Detective.'
      );
    } finally {
      setDetectiveLoading(false);
    }
  };

  const macroSplit = analysisResult
    ? calculateMacroPercentages(
        analysisResult.totalProteinG,
        analysisResult.totalCarbsG,
        analysisResult.totalFatG
      )
    : null;

  const pieData = macroSplit
    ? [
        { name: 'Proteína', value: macroSplit.proteinKcal, pct: macroSplit.proteinPct, color: MACRO_COLORS.protein },
        { name: 'Hidratos', value: macroSplit.carbsKcal, pct: macroSplit.carbsPct, color: MACRO_COLORS.carbs },
        { name: 'Gordura', value: macroSplit.fatKcal, pct: macroSplit.fatPct, color: MACRO_COLORS.fat },
      ].filter((d) => d.value > 0)
    : [];

  const matchedAllergens = analysisResult
    ? detectUserAllergens(analysisResult.allergens, profile.allergies)
    : [];

  const comparisonTarget = meals.find((m) => m.id === (compareMealId || meals[0]?.id)) || null;
  const currentAsRecord: MealRecord | null = analysisResult
    ? {
        ...analysisResult,
        id: savedMealId || 'current_scan',
        userId: firebaseUser?.uid || 'guest-demo',
        analyzedAt: savedAnalyzedAt || new Date().toISOString(),
        isEdited,
      }
    : null;
  const mealDiff =
    currentAsRecord && comparisonTarget ? computeMealDiff(currentAsRecord, comparisonTarget) : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            AI Food Scanner 2.0
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Reconhecimento visual multi-alimentos por zona do prato, estimativa nutricional e
            comparação com o teu histórico.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-zinc-300 bg-[#111215] border border-white/10 px-3 py-2 rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={settings.autoSaveScans}
              onChange={(e) =>
                saveSettings({ ...settings, autoSaveScans: e.target.checked }).catch(() => {})
              }
              className="accent-[#A3E635]"
            />
            Guardar automaticamente após análise
          </label>
          {(previewDataUrl || analysisResult) && (
            <button
              type="button"
              onClick={resetScanner}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-zinc-200 bg-zinc-900 border border-white/10 rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Nova análise
            </button>
          )}
        </div>
      </div>

      {/* Upload / Camera Capture Zone */}
      {!isAnalyzing && !analysisResult && (
        <div className="space-y-6">
          {cameraOpen ? (
            <div className="bg-[#111215] border border-white/10 rounded-2xl overflow-hidden">
              <div className="relative aspect-video bg-black flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-4 flex items-center justify-between gap-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-zinc-300 bg-zinc-900 border border-white/10 rounded-lg hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={captureFromCamera}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  Capturar fotografia
                </button>
              </div>
            </div>
          ) : (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              className="bg-[#111215] border border-dashed border-white/20 rounded-2xl p-8 sm:p-10 text-center space-y-6"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center">
                <Camera className="w-7 h-7 text-[#A3E635]" aria-hidden="true" />
              </div>

              <div className="space-y-2 max-w-md mx-auto">
                <h3 className="font-display text-lg font-semibold text-white">
                  Envia ou fotografa a tua refeição
                </h3>
                <p className="text-sm text-zinc-400">
                  Suporta fotografias diretas da câmara, galeria do telemóvel ou arrastar e largar
                  (JPEG, PNG, WebP).
                </p>
              </div>

              <div className="max-w-md mx-auto text-left">
                <label
                  htmlFor="scanner-note"
                  className="block text-xs font-medium text-zinc-400 mb-1.5"
                >
                  Contexto opcional (ex: tipo de óleo, molho ou confeção)
                </label>
                <input
                  id="scanner-note"
                  type="text"
                  value={userNote}
                  onChange={(e) => setUserNote(e.target.value)}
                  placeholder="Ex: Grelhado com 1 colher de azeite"
                  className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#A3E635]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={openLiveCamera}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  Tirar fotografia
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-zinc-300" aria-hidden="true" />
                  Carregar da galeria
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleFileSelected(e.target.files?.[0])}
                />
                <input
                  ref={cameraCaptureInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => handleFileSelected(e.target.files?.[0])}
                />
              </div>

              {cameraError && (
                <div className="max-w-lg mx-auto text-xs text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-lg px-4 py-2.5">
                  {cameraError}
                </div>
              )}

              {analysisError && (
                <div className="max-w-lg mx-auto text-sm text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg px-4 py-3 space-y-2">
                  <p>{analysisError}</p>
                  {pendingBase64 && previewDataUrl && (
                    <button
                      type="button"
                      onClick={() => runAnalysis(previewDataUrl, pendingBase64, pendingMime)}
                      className="text-xs font-semibold text-white underline cursor-pointer"
                    >
                      Tentar analisar novamente
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Real sample meal images */}
          <div className="space-y-3">
            <div className="text-xs font-medium text-zinc-400">
              Ou testa a análise por IA com uma fotografia de exemplo:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {SAMPLE_TEST_PHOTOS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => handleSamplePhoto(sample.url)}
                  className="group text-left bg-[#111215] border border-white/10 rounded-xl overflow-hidden hover:border-[#A3E635]/60 transition-colors cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    <MealImage
                      src={sample.url}
                      alt={sample.label}
                      className="w-full h-full group-hover:scale-[1.02] transition-transform duration-200"
                    />
                  </div>
                  <div className="p-3.5 flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-white truncate">{sample.label}</span>
                    <ImageIcon className="w-4 h-4 text-zinc-500 group-hover:text-[#A3E635] shrink-0" aria-hidden="true" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Processing Animation */}
      {isAnalyzing && (
        <div
          data-testid="scanner-loading"
          className="bg-[#111215] border border-white/10 rounded-2xl p-8 sm:p-12 flex flex-col items-center text-center space-y-6"
        >
          {previewDataUrl && (
            <div className="relative w-full max-w-md aspect-[4/3] rounded-xl overflow-hidden border border-[#A3E635]/40">
              <img
                src={previewDataUrl}
                alt="Refeição em análise"
                className="w-full h-full object-cover opacity-75"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-1/2 h-0.5 bg-[#A3E635] shadow-[0_0_16px_#A3E635] animate-pulse"
              />
            </div>
          )}
          <div className="space-y-2">
            <div className="w-8 h-8 mx-auto border-2 border-[#A3E635] border-t-transparent rounded-full animate-spin" />
            <p className="font-display text-lg font-semibold text-white">
              A analisar a tua refeição com inteligência artificial...
            </p>
            <p className="text-xs text-zinc-400">
              A separar visualmente cada alimento, ingredientes prováveis e estimativas nutricionais.
            </p>
          </div>
        </div>
      )}

      {/* Analysis Result Card */}
      {!isAnalyzing && analysisResult && (
        <div className="space-y-6" data-testid="scanner-results">
          <div className="px-4 py-3 rounded-xl bg-zinc-900/90 border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-300">
            <span>
              Estimativa nutricional assistida por IA: os valores são aproximações visuais e não
              medições confirmadas em laboratório. Podes corrigir alimentos e gramas abaixo.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {isEdited && (
                <span className="font-medium text-[#A3E635]">Editado manualmente</span>
              )}
              <button
                type="button"
                onClick={handleRunIngredientDetective}
                disabled={detectiveLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-zinc-200 hover:border-[#A3E635] cursor-pointer disabled:opacity-50"
              >
                <Search className="w-3.5 h-3.5 text-[#A3E635]" aria-hidden="true" />
                {detectiveLoading ? 'A investigar...' : 'Ingredient Detective'}
              </button>
              {currentAsRecord && (
                <button
                  type="button"
                  onClick={() => openMealInSimulator(currentAsRecord)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-zinc-200 hover:border-[#A3E635] cursor-pointer"
                >
                  <FlaskConical className="w-3.5 h-3.5 text-[#A3E635]" aria-hidden="true" />
                  Simular alterações
                </button>
              )}
              <button
                type="button"
                onClick={handleFavoriteCurrentMeal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-zinc-200 hover:border-[#A3E635] cursor-pointer"
              >
                <Heart
                  className={`w-3.5 h-3.5 ${favAddedToast ? 'text-[#A3E635] fill-[#A3E635]' : 'text-zinc-400'}`}
                  aria-hidden="true"
                />
                {favAddedToast ? 'Nos favoritos' : 'Favorito'}
              </button>
              {meals.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCompareOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-zinc-200 hover:border-[#A3E635] cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-[#A3E635]" aria-hidden="true" />
                  Comparar refeição
                </button>
              )}
            </div>
          </div>

          {matchedAllergens.length > 0 && (
            <div className="px-4 py-3 rounded-xl bg-amber-950/50 border border-amber-500/40 flex items-center gap-3 text-sm text-amber-200">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
              <span>
                Alerta do teu perfil: possíveis alergénios detetados —{' '}
                <strong className="font-semibold">{matchedAllergens.join(', ')}</strong>.
              </span>
            </div>
          )}

          {/* Side-by-Side Meal Comparison Drawer */}
          {compareOpen && meals.length > 0 && mealDiff && comparisonTarget && (
            <div className="bg-[#111215] border border-[#A3E635]/40 rounded-2xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-white">
                    Comparar com refeição do histórico
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Diferença nutricional estimada face a uma refeição anterior.
                  </p>
                </div>
                <select
                  aria-label="Selecionar refeição para comparar"
                  value={comparisonTarget.id}
                  onChange={(e) => setCompareMealId(e.target.value)}
                  className="px-3 py-2 text-xs bg-zinc-950 border border-white/15 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
                >
                  {meals.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.mealName} (~{m.totalCalories} kcal)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 font-mono text-xs tabular-nums">
                {[
                  { label: 'Calorias', val: mealDiff.caloriesDiff, unit: 'kcal' },
                  { label: 'Proteína', val: mealDiff.proteinDiff, unit: 'g' },
                  { label: 'Hidratos', val: mealDiff.carbsDiff, unit: 'g' },
                  { label: 'Gordura', val: mealDiff.fatDiff, unit: 'g' },
                  { label: 'Fibra', val: mealDiff.fiberDiff, unit: 'g' },
                ].map((metric) => (
                  <div key={metric.label} className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                    <div className="text-zinc-400">{metric.label}</div>
                    <div
                      className={`text-sm font-semibold mt-1 ${
                        metric.val > 0 ? 'text-amber-300' : metric.val < 0 ? 'text-[#A3E635]' : 'text-zinc-300'
                      }`}
                    >
                      {metric.val > 0 ? `+${metric.val}` : metric.val} {metric.unit}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Header Grid: Photo + Visual Separation Legend + Totals + Pie Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-[#111215] border border-white/10 rounded-2xl overflow-hidden flex flex-col">
              <div className="relative aspect-[4/3] w-full bg-zinc-950">
                <MealImage
                  src={previewDataUrl || undefined}
                  alt={analysisResult.mealName}
                  className="w-full h-full"
                />
                {analysisResult.foods.length > 0 && (
                  <div className="absolute bottom-2 inset-x-2 flex flex-wrap gap-1.5 bg-black/80 backdrop-blur-sm p-2 rounded-lg border border-white/10">
                    <button
                      type="button"
                      onClick={() => setFocusedFoodId(null)}
                      className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded border cursor-pointer ${
                        focusedFoodId === null
                          ? 'bg-[#A3E635] text-black border-[#A3E635] font-semibold'
                          : 'bg-zinc-900/90 text-zinc-300 border-white/10'
                      }`}
                    >
                      <Eye className="w-3 h-3" aria-hidden="true" />
                      Tudo
                    </button>
                    {analysisResult.foods.map((food, idx) => (
                      <button
                        key={food.id}
                        type="button"
                        onClick={() =>
                          setFocusedFoodId((prev) => (prev === food.id ? null : food.id))
                        }
                        className={`inline-flex items-center gap-1.5 text-[11px] px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                          focusedFoodId === food.id
                            ? 'bg-white text-black border-white font-semibold'
                            : 'bg-zinc-900/90 text-white border-white/10 hover:border-white/30'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-sm shrink-0"
                          style={{ backgroundColor: ZONE_ACCENTS[idx % ZONE_ACCENTS.length] }}
                        />
                        <span>
                          {idx + 1}. {food.name}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="p-5 space-y-4">
                <div>
                  <label htmlFor="result-meal-name" className="block text-xs text-zinc-400 mb-1">
                    Nome da refeição
                  </label>
                  <input
                    id="result-meal-name"
                    type="text"
                    value={analysisResult.mealName}
                    onChange={(e) => {
                      setAnalysisResult({ ...analysisResult, mealName: e.target.value });
                      setIsEdited(true);
                    }}
                    className="w-full px-3 py-2 text-base font-semibold bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
                  />
                </div>
                <div>
                  <label htmlFor="result-meal-cat" className="block text-xs text-zinc-400 mb-1">
                    Categoria
                  </label>
                  <select
                    id="result-meal-cat"
                    value={analysisResult.mealCategory}
                    onChange={(e) => {
                      setAnalysisResult({
                        ...analysisResult,
                        mealCategory: e.target.value as MealCategory,
                      });
                      setIsEdited(true);
                    }}
                    className="w-full px-3 py-2 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
                  >
                    <option value="Pequeno-almoço">Pequeno-almoço</option>
                    <option value="Almoço">Almoço</option>
                    <option value="Jantar">Jantar</option>
                    <option value="Lanche">Lanche</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-[#111215] border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-6">
              <div>
                <div className="text-xs font-medium text-zinc-400 mb-4">
                  Resumo nutricional estimado
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                  <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
                    <div className="text-xs text-zinc-400">Calorias</div>
                    <div className="font-mono text-xl font-semibold text-white tabular-nums mt-1">
                      ~{analysisResult.totalCalories}
                    </div>
                    <div className="text-[11px] text-zinc-500">kcal</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
                    <div className="text-xs text-zinc-400">Proteína</div>
                    <div className="font-mono text-xl font-semibold text-[#A3E635] tabular-nums mt-1">
                      {analysisResult.totalProteinG}
                    </div>
                    <div className="text-[11px] text-zinc-500">gramas</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
                    <div className="text-xs text-zinc-400">Hidratos</div>
                    <div className="font-mono text-xl font-semibold text-white tabular-nums mt-1">
                      {analysisResult.totalCarbsG}
                    </div>
                    <div className="text-[11px] text-zinc-500">gramas</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
                    <div className="text-xs text-zinc-400">Gordura</div>
                    <div className="font-mono text-xl font-semibold text-zinc-200 tabular-nums mt-1">
                      {analysisResult.totalFatG}
                    </div>
                    <div className="text-[11px] text-zinc-500">gramas</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 col-span-2 sm:col-span-1">
                    <div className="text-xs text-zinc-400">Fibra</div>
                    <div className="font-mono text-xl font-semibold text-zinc-300 tabular-nums mt-1">
                      {analysisResult.totalFiberG}
                    </div>
                    <div className="text-[11px] text-zinc-500">gramas</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center pt-4 border-t border-white/10">
                <div className="h-44 w-full">
                  {pieData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={44}
                          outerRadius={70}
                          stroke="#111215"
                          strokeWidth={2}
                          isAnimationActive={false}
                        >
                          {pieData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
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
                      Sem distribuição calórica disponível
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="text-xs font-medium text-zinc-400">
                    Distribuição calórica de macronutrientes
                  </div>
                  {macroSplit && (
                    <div className="space-y-2.5 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-zinc-200">
                          <span className="w-2.5 h-2.5 rounded-sm bg-[#A3E635]" />
                          Proteínas
                        </span>
                        <span className="font-mono tabular-nums text-white">
                          {macroSplit.proteinPct}% · {macroSplit.proteinKcal} kcal
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-zinc-200">
                          <span className="w-2.5 h-2.5 rounded-sm bg-zinc-200" />
                          Hidratos de carbono
                        </span>
                        <span className="font-mono tabular-nums text-white">
                          {macroSplit.carbsPct}% · {macroSplit.carbsKcal} kcal
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-zinc-200">
                          <span className="w-2.5 h-2.5 rounded-sm bg-zinc-500" />
                          Gorduras
                        </span>
                        <span className="font-mono tabular-nums text-white">
                          {macroSplit.fatPct}% · {macroSplit.fatKcal} kcal
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Visually Separated Individual Foods Table */}
          <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-white">
                  Alimentos separados no prato e quantidades estimadas
                </h3>
                <p className="text-xs text-zinc-400">
                  Cada alimento identificado aparece isoladamente com a respetiva zona do prato; ajusta
                  gramas ou nome em tempo real.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddFood}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-zinc-900 border border-white/10 text-white rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#A3E635]" aria-hidden="true" />
                Adicionar alimento
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {analysisResult.foods.map((food, idx) => {
                const accent = ZONE_ACCENTS[idx % ZONE_ACCENTS.length];
                const isDimmed = focusedFoodId !== null && focusedFoodId !== food.id;
                return (
                  <div
                    key={food.id}
                    className={`p-4 rounded-xl bg-zinc-950 border transition-all space-y-3 ${
                      focusedFoodId === food.id
                        ? 'border-[#A3E635]'
                        : isDimmed
                        ? 'border-white/5 opacity-55'
                        : 'border-white/10'
                    }`}
                  >
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                      <div className="md:col-span-5 space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: accent }}
                          />
                          <span className="font-mono text-[11px] text-zinc-400">
                            0{idx + 1} · {food.plateZone || 'Prato'}
                          </span>
                        </div>
                        <input
                          type="text"
                          aria-label={`Nome de ${food.name}`}
                          value={food.name}
                          onChange={(e) => handleFoodNameChange(food.id, e.target.value)}
                          className="w-full px-3 py-1.5 text-sm font-medium bg-[#111215] border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
                        />
                        <div className="text-xs text-zinc-400">
                          Ingredientes prováveis: {food.probableIngredients.join(', ') || '—'} ·
                          Confiança {food.confidence}
                        </div>
                      </div>

                      <div className="md:col-span-2 flex items-center gap-2">
                        <label htmlFor={`grams-${food.id}`} className="sr-only">
                          Gramas para {food.name}
                        </label>
                        <input
                          id={`grams-${food.id}`}
                          type="number"
                          min={1}
                          max={5000}
                          value={food.grams}
                          onChange={(e) => handleFoodGramsChange(food.id, Number(e.target.value))}
                          className="w-24 px-2.5 py-1.5 text-sm font-mono tabular-nums bg-[#111215] border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
                        />
                        <span className="text-xs text-zinc-400">g</span>
                      </div>

                      <div className="md:col-span-4 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-zinc-300">
                        <span className="text-white font-semibold">~{food.calories} kcal</span>
                        <span className="text-[#A3E635]">P {food.proteinG}g</span>
                        <span>HC {food.carbsG}g</span>
                        <span>G {food.fatG}g</span>
                        <span>Fib {food.fiberG}g</span>
                      </div>

                      <div className="md:col-span-1 flex justify-end">
                        <button
                          type="button"
                          aria-label={`Remover ${food.name}`}
                          onClick={() => handleRemoveFood(food.id)}
                          className="p-2 text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Portion AI Calibration Row */}
                    <div className="pt-2 border-t border-white/5 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-zinc-500 mr-1">Portion AI:</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleFoodGramsChange(food.id, Math.max(5, Math.round(food.grams * 0.75)))
                        }
                        className="px-2 py-0.5 rounded bg-[#111215] border border-white/10 text-zinc-300 hover:border-[#A3E635] font-mono cursor-pointer"
                      >
                        -25%
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFoodGramsChange(food.id, Math.round(food.grams * 1.25))}
                        className="px-2 py-0.5 rounded bg-[#111215] border border-white/10 text-zinc-300 hover:border-[#A3E635] font-mono cursor-pointer"
                      >
                        +25%
                      </button>
                      {PORTION_REFERENCE_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          title={preset.description}
                          onClick={() => handleFoodGramsChange(food.id, preset.grams)}
                          className="px-2 py-0.5 rounded bg-[#111215] border border-white/10 text-zinc-300 hover:text-white hover:border-[#A3E635] cursor-pointer"
                        >
                          {preset.label} ({preset.grams}g)
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Ingredient Detective Panel */}
          {(detectiveError || detectiveResult) && (
            <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-white">
                    Ingredient Detective · Ingredientes Ocultos Prováveis
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Estimativa de molhos, óleos de confeção, temperos e potenciais alergénios ocultos.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDetectiveResult(null);
                    setDetectiveError(null);
                  }}
                  aria-label="Fechar Ingredient Detective"
                  className="text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {detectiveError && (
                <div className="text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg px-4 py-2.5">
                  {detectiveError}
                </div>
              )}

              {detectiveResult && (
                <div className="space-y-4">
                  <div className="text-xs text-zinc-300 bg-zinc-950 border border-white/10 rounded-xl p-3">
                    <span className="text-zinc-400">Confeção estimada: </span>
                    <span className="text-white font-medium">
                      {detectiveResult.cookingMethodEstimate}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {detectiveResult.probableHiddenIngredients.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-white">{item.name}</span>
                          {item.allergenRisk && (
                            <span className="text-[11px] font-mono text-amber-300">
                              Alergénio: {item.allergenRisk}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-400">{item.reason}</p>
                        <p className="text-[11px] text-[#A3E635]">{item.impactNote}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Micronutrients, Allergens & Evaluation */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-white">
                Avaliação nutricional e sugestões
              </h3>
              <p className="text-sm text-zinc-300 leading-relaxed">
                {analysisResult.nutritionalEvaluation}
              </p>
              {analysisResult.suggestions.length > 0 && (
                <ul className="space-y-2 pt-3 border-t border-white/10 text-sm text-zinc-400">
                  {analysisResult.suggestions.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="text-[#A3E635] font-mono text-xs mt-0.5">
                        0{idx + 1}.
                      </span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-5">
              <div>
                <h3 className="font-display text-base font-semibold text-white mb-2">
                  Possíveis alergénios identificados
                </h3>
                <p className="text-sm text-zinc-300">
                  {analysisResult.allergens.length > 0
                    ? analysisResult.allergens.join(' · ')
                    : 'Sem alergénios comuns evidentes na fotografia.'}
                </p>
              </div>

              <div className="pt-4 border-t border-white/10">
                <h3 className="font-display text-base font-semibold text-white mb-3">
                  Outros nutrientes estimados
                </h3>
                {analysisResult.micronutrients.length > 0 ? (
                  <div className="grid grid-cols-2 gap-3">
                    {analysisResult.micronutrients.map((m) => (
                      <div
                        key={m.name}
                        className="flex items-center justify-between py-2 px-3 bg-zinc-950 border border-white/10 rounded-lg text-xs"
                      >
                        <span className="text-zinc-400">{m.name}</span>
                        <span className="font-mono text-white tabular-nums">
                          {m.amount} {m.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500">
                    Informação detalhada de micronutrientes não disponível para esta imagem.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Save Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            {savedToast ? (
              <div className="inline-flex items-center gap-2 text-sm text-[#A3E635] font-medium">
                <Check className="w-4 h-4" aria-hidden="true" />
                {isEdited
                  ? 'Alterações guardadas automaticamente no histórico.'
                  : 'Refeição guardada automaticamente no teu histórico.'}
              </div>
            ) : (
              <span className="text-xs text-zinc-400">
                Confirma para guardar esta refeição no teu diário e atualizar as estatísticas.
              </span>
            )}

            <div className="flex items-center gap-3">
              {savedToast && (
                <button
                  type="button"
                  onClick={() => setActiveSection('diary')}
                  className="px-4 py-2.5 text-sm font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:bg-zinc-800 cursor-pointer"
                >
                  Ver diário alimentar
                </button>
              )}
              <button
                type="button"
                disabled={isSaving || analysisResult.foods.length === 0}
                onClick={() => {
                  if (savedMealId && savedToast) {
                    handleSaveMeal();
                  } else {
                    setConfirmSaveOpen(true);
                  }
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                {isSaving ? 'A guardar...' : savedToast ? 'Guardado no Histórico' : 'Confirmar e Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmActionModal
        open={confirmSaveOpen}
        title="Confirmar registo no Diário Alimentar"
        description={
          analysisResult
            ? `Queres guardar "${analysisResult.mealName}" (${analysisResult.foods.length} alimentos, ~${analysisResult.totalCalories} kcal estimadas) no teu diário?`
            : ''
        }
        confirmLabel="Guardar refeição"
        loading={isSaving}
        details={
          analysisResult
            ? [
                `Proteína ~${analysisResult.totalProteinG} g · Hidratos ~${analysisResult.totalCarbsG} g · Gordura ~${analysisResult.totalFatG} g`,
                'Os valores são estimativas assistidas por IA e podem ser editados a qualquer momento.',
              ]
            : undefined
        }
        onConfirm={async () => {
          await handleSaveMeal();
          setConfirmSaveOpen(false);
        }}
        onCancel={() => setConfirmSaveOpen(false)}
      />
    </div>
  );
}
