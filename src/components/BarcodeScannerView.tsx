import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Barcode,
  Camera,
  Check,
  Heart,
  Loader2,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import { lookupBarcodeProduct } from '../services/api';
import type { BarcodeProduct, MealRecord } from '../types/fitai';

const SAMPLE_BARCODES = [
  { label: 'Nutella (3017620422003)', code: '3017620422003' },
  { label: 'Pão Integral (3228857000166)', code: '3228857000166' },
  { label: 'Bebida Aveia (5411188110835)', code: '5411188110835' },
];

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

export function BarcodeScannerView() {
  const { profile, saveFavorite, saveMeal, setActiveSection } = useFitAI();

  const [barcodeInput, setBarcodeInput] = useState('');
  const [product, setProduct] = useState<BarcodeProduct | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedFavoriteOk, setSavedFavoriteOk] = useState(false);
  const [loggedDiaryOk, setLoggedDiaryOk] = useState(false);

  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (scanTimerRef.current) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const handleLookup = async (codeToLookup: string) => {
    const clean = codeToLookup.replace(/\s+/g, '').trim();
    if (!/^[0-9]{6,14}$/.test(clean)) {
      setError('Introduz um código de barras numérico válido (6 a 14 dígitos EAN/UPC).');
      return;
    }

    setBarcodeInput(clean);
    setError(null);
    setSavedFavoriteOk(false);
    setLoggedDiaryOk(false);
    setIsLoading(true);
    try {
      const found = await lookupBarcodeProduct(clean);
      setProduct(found);
    } catch (err: unknown) {
      setProduct(null);
      setError(
        err instanceof Error ? err.message : 'Produto não encontrado na base de dados Open Food Facts.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartCamera = async () => {
    setCameraNotice(null);
    setError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraNotice(
        'A câmara não está disponível neste navegador. Usa a pesquisa manual de código de barras abaixo.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setIsCameraOpen(true);

      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);

      const BarcodeDetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
        }
      ).BarcodeDetector;

      if (!BarcodeDetectorCtor) {
        setCameraNotice(
          'Câmara ativa, mas este navegador não suporta leitura automática de código de barras. Digita os números da embalagem abaixo.'
        );
        return;
      }

      const detector = new BarcodeDetectorCtor({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
      });

      scanTimerRef.current = window.setInterval(async () => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;
        try {
          const codes = await detector.detect(videoRef.current);
          const raw = codes[0]?.rawValue?.trim();
          if (raw && /^[0-9]{6,14}$/.test(raw)) {
            stopCamera();
            handleLookup(raw);
          }
        } catch {
          // Ignore single-frame detection errors
        }
      }, 450);
    } catch {
      setCameraNotice(
        'Não foi possível aceder à câmara (permissão negada ou ausente). Podes introduzir o código manualmente.'
      );
    }
  };

  const matchedUserAllergens = (product?.allergens || []).filter((al) =>
    profile.allergies.some(
      (userAl) =>
        al.toLowerCase().includes(userAl.toLowerCase()) ||
        userAl.toLowerCase().includes(al.toLowerCase())
    )
  );

  const handleSaveFavorite = async () => {
    if (!product) return;
    await saveFavorite({
      itemType: 'product',
      title: product.name,
      subtitle: `${product.brand} · Código ${product.barcode}`,
      collectionName: 'Geral',
      imageUrl: product.imageUrl,
      barcode: product.barcode,
      brand: product.brand,
      calories: product.per100g.calories,
      proteinG: product.per100g.proteinG,
      carbsG: product.per100g.carbsG,
      fatG: product.per100g.fatG,
      fiberG: product.per100g.fiberG,
      isDeclaredNutrition: true,
      ingredients: product.ingredientsText ? [product.ingredientsText] : [],
      steps: [],
      allergens: product.allergens,
    });
    setSavedFavoriteOk(true);
  };

  const handleLogServingToDiary = async () => {
    if (!product) return;
    const nut = product.perServing || product.per100g;
    const record: MealRecord = {
      id: `barcode_meal_${Date.now()}`,
      userId: profile.uid,
      mealName: `${product.name} (${product.brand})`,
      mealCategory: 'Lanche',
      imageDataUrl: product.imageUrl,
      foods: [
        {
          id: `food_${Date.now()}`,
          name: product.name,
          quantityLabel: product.perServing && product.servingSizeLabel ? product.servingSizeLabel : '100 g',
          grams: 100,
          calories: nut.calories,
          proteinG: nut.proteinG,
          carbsG: nut.carbsG,
          fatG: nut.fatG,
          fiberG: nut.fiberG,
          probableIngredients: product.ingredientsText ? [product.ingredientsText] : [],
          confidence: 'alta',
        },
      ],
      totalCalories: nut.calories,
      totalProteinG: nut.proteinG,
      totalCarbsG: nut.carbsG,
      totalFatG: nut.fatG,
      totalFiberG: nut.fiberG,
      micronutrients: [],
      allergens: product.allergens,
      nutritionalEvaluation: `Produto embalado consultado via código de barras ${product.barcode} (${product.sourceLabel}). Valores declarados pelo fabricante.`,
      suggestions: [],
      analyzedAt: new Date().toISOString(),
      isEdited: false,
    };
    await saveMeal(record);
    setLoggedDiaryOk(true);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Scanner de Produtos & Código de Barras
        </h2>
        <p className="text-sm text-zinc-400 mt-1">
          Lê o código de barras pela câmara ou introduz o número EAN para consultar ingredientes e
          informação nutricional declarada pelo fabricante (Open Food Facts).
        </p>
      </div>

      {/* Input & Camera Card */}
      <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleLookup(barcodeInput);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Barcode
              className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              inputMode="numeric"
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              placeholder="Introduz código EAN/UPC (ex: 3017620422003)..."
              className="w-full pl-10 pr-4 py-2.5 text-sm font-mono bg-zinc-950 border border-white/10 rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#A3E635]"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />A pesquisar...
              </>
            ) : (
              <>
                <Search className="w-4 h-4" aria-hidden="true" />
                Consultar produto
              </>
            )}
          </button>

          <button
            type="button"
            onClick={isCameraOpen ? stopCamera : handleStartCamera}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:bg-zinc-800 cursor-pointer"
          >
            {isCameraOpen ? (
              <>
                <X className="w-4 h-4 text-red-400" aria-hidden="true" />
                Fechar câmara
              </>
            ) : (
              <>
                <Camera className="w-4 h-4 text-[#A3E635]" aria-hidden="true" />
                Ler com câmara
              </>
            )}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-zinc-500">Exemplos reais:</span>
          {SAMPLE_BARCODES.map((sample) => (
            <button
              key={sample.code}
              type="button"
              onClick={() => handleLookup(sample.code)}
              className="px-3 py-1 text-xs bg-zinc-950 border border-white/10 text-zinc-300 rounded-lg hover:border-[#A3E635]/60 cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>

        {cameraNotice && (
          <div className="px-4 py-2.5 text-xs text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-lg">
            {cameraNotice}
          </div>
        )}

        {isCameraOpen && (
          <div className="relative rounded-xl overflow-hidden border border-[#A3E635]/40 bg-black aspect-video max-h-72">
            <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
            <div className="absolute inset-x-0 bottom-3 text-center">
              <span className="px-3 py-1 text-xs bg-black/80 text-white rounded-lg border border-white/15">
                Aponta a câmara para o código de barras
              </span>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="px-4 py-3 text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-xl">
          {error}
        </div>
      )}

      {/* Product Result */}
      {product && (
        <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-6">
          <div className="flex flex-col md:flex-row gap-6 justify-between">
            <div className="flex items-start gap-4">
              {product.imageUrl && (
                <div className="w-24 h-24 rounded-xl overflow-hidden border border-white/10 bg-white shrink-0">
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-[#A3E635]">
                  {product.sourceLabel}
                </div>
                <h3 className="font-display text-xl font-bold text-white">{product.name}</h3>
                <div className="text-sm text-zinc-300">
                  {product.brand} · <span className="font-mono text-zinc-400">{product.barcode}</span>
                  {product.nutriScore && (
                    <span className="ml-2 font-mono uppercase text-xs px-2 py-0.5 bg-zinc-900 border border-white/15 rounded text-white">
                      Nutri-Score {product.nutriScore}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-start gap-2 shrink-0">
              <button
                type="button"
                onClick={handleSaveFavorite}
                disabled={savedFavoriteOk}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                  savedFavoriteOk
                    ? 'bg-[#A3E635]/15 border-[#A3E635]/50 text-[#A3E635]'
                    : 'bg-zinc-950 border-white/15 text-zinc-200 hover:bg-zinc-900'
                }`}
              >
                {savedFavoriteOk ? <Check className="w-3.5 h-3.5" /> : <Heart className="w-3.5 h-3.5" />}
                {savedFavoriteOk ? 'Guardado nos favoritos' : 'Guardar produto favorito'}
              </button>

              <button
                type="button"
                onClick={handleLogServingToDiary}
                disabled={loggedDiaryOk}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-70 cursor-pointer"
              >
                {loggedDiaryOk ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Registado no Diário
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" /> Registar no Diário
                  </>
                )}
              </button>
            </div>
          </div>

          {loggedDiaryOk && (
            <div className="text-xs text-[#A3E635] flex items-center justify-between bg-zinc-950 px-4 py-2.5 rounded-lg border border-[#A3E635]/30">
              <span>Produto adicionado ao teu Diário Alimentar de hoje.</span>
              <button
                type="button"
                onClick={() => setActiveSection('diary')}
                className="underline font-semibold cursor-pointer"
              >
                Ver Diário
              </button>
            </div>
          )}

          {/* Allergen Warnings */}
          {product.allergens.length > 0 && (
            <div
              className={`p-4 rounded-xl border space-y-1.5 ${
                matchedUserAllergens.length > 0
                  ? 'bg-red-950/40 border-red-500/40 text-red-200'
                  : 'bg-amber-950/30 border-amber-500/30 text-amber-200'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                {matchedUserAllergens.length > 0
                  ? `Alerta para o teu perfil (${matchedUserAllergens.join(', ')})`
                  : 'Alergénios declarados no rótulo'}
              </div>
              <p className="text-xs">{product.allergens.join(' · ')}</p>
            </div>
          )}

          {/* Nutrition Table: Per 100g & Per Serving */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-3">
              <div className="text-xs font-semibold text-white">Informação nutricional por 100 g</div>
              <div className="space-y-1.5 text-xs font-mono tabular-nums">
                <div className="flex justify-between py-1 border-b border-white/5">
                  <span className="text-zinc-400">Energia</span>
                  <span className="text-white font-semibold">{product.per100g.calories} kcal</span>
                </div>
                <div className="flex justify-between py-1 border-b border-white/5">
                  <span className="text-zinc-400">Proteínas</span>
                  <span className="text-[#A3E635]">{product.per100g.proteinG} g</span>
                </div>
                <div className="flex justify-between py-1 border-b border-white/5">
                  <span className="text-zinc-400">Hidratos de carbono (Açúcares)</span>
                  <span className="text-zinc-200">
                    {product.per100g.carbsG} g ({product.per100g.sugarsG} g)
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-white/5">
                  <span className="text-zinc-400">Lípidos / Gordura</span>
                  <span className="text-zinc-200">{product.per100g.fatG} g</span>
                </div>
                <div className="flex justify-between py-1 border-b border-white/5">
                  <span className="text-zinc-400">Fibra</span>
                  <span className="text-zinc-300">{product.per100g.fiberG} g</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-zinc-400">Sal</span>
                  <span className="text-zinc-300">{product.per100g.saltG} g</span>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-3">
              <div className="text-xs font-semibold text-white">
                Informação por porção{' '}
                {product.servingSizeLabel ? `(${product.servingSizeLabel})` : ''}
              </div>
              {product.perServing ? (
                <div className="space-y-1.5 text-xs font-mono tabular-nums">
                  <div className="flex justify-between py-1 border-b border-white/5">
                    <span className="text-zinc-400">Energia</span>
                    <span className="text-white font-semibold">
                      {product.perServing.calories} kcal
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-white/5">
                    <span className="text-zinc-400">Proteínas</span>
                    <span className="text-[#A3E635]">{product.perServing.proteinG} g</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-white/5">
                    <span className="text-zinc-400">Hidratos de carbono</span>
                    <span className="text-zinc-200">{product.perServing.carbsG} g</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-white/5">
                    <span className="text-zinc-400">Lípidos / Gordura</span>
                    <span className="text-zinc-200">{product.perServing.fatG} g</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-zinc-400">Fibra</span>
                    <span className="text-zinc-300">{product.perServing.fiberG} g</span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-zinc-500">
                  O fabricante não especificou porção individual; utiliza a tabela de referência por
                  100 g ao lado.
                </p>
              )}
            </div>
          </div>

          {/* Declared Ingredients */}
          <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-1.5">
            <div className="text-xs font-semibold text-white">Ingredientes declarados</div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              {product.ingredientsText || 'Lista de ingredientes não disponibilizada na base de dados.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
