import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  ChefHat,
  Clock,
  Plus,
  Refrigerator,
  ShoppingCart,
  Trash2,
  Upload,
} from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import { analyzeFridgePhoto, suggestSmartRecipes } from '../services/api';
import type {
  FridgeAnalysisResult,
  PantryItem,
  SmartRecipe,
  StorageLocation,
} from '../types/fitai';
import {
  addDaysDateKey,
  computeExpiryStatus,
  sortPantryByUrgency,
} from '../utils/fitaiAdvanced';
import { compressImageToJpeg } from '../utils/imageHelper';
import { ConfirmActionModal } from './ConfirmActionModal';

type FridgeTab = 'fridge' | 'expiry';

const LOCATION_LABELS: Record<StorageLocation, string> = {
  frigorifico: 'Frigorífico',
  congelador: 'Congelador',
  despensa: 'Despensa',
};

export function FridgeExpiryView() {
  const {
    profile,
    pantryItems,
    upsertPantryItem,
    addPantryItems,
    deletePantryItem,
    addIngredientsToActiveShoppingList,
    openCookingMode,
    setActiveSection,
  } = useFitAI();

  const [tab, setTab] = useState<FridgeTab>('fridge');

  // Fridge AI state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [fridgeError, setFridgeError] = useState<string | null>(null);
  const [fridgeResult, setFridgeResult] = useState<FridgeAnalysisResult | null>(null);
  const [fridgeSyncToast, setFridgeSyncToast] = useState<string | null>(null);
  const [confirmSyncPantryOpen, setConfirmSyncPantryOpen] = useState(false);
  const [confirmSyncShoppingOpen, setConfirmSyncShoppingOpen] = useState(false);
  const [syncingAction, setSyncingAction] = useState(false);

  // Food Expiry AI state
  const [locationFilter, setLocationFilter] = useState<'all' | StorageLocation>('all');
  const [newName, setNewName] = useState('');
  const [newQty, setNewQty] = useState('1 unidade');
  const [newCategory, setNewCategory] = useState('Frescos');
  const [newLocation, setNewLocation] = useState<StorageLocation>('frigorifico');
  const [newExpiryDate, setNewExpiryDate] = useState(() => addDaysDateKey(4));
  const [confirmAddItemOpen, setConfirmAddItemOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PantryItem | null>(null);
  const [expiryActionLoading, setExpiryActionLoading] = useState(false);

  // Zero-waste recipe suggestions from expiring items
  const [zeroWasteLoading, setZeroWasteLoading] = useState(false);
  const [zeroWasteError, setZeroWasteError] = useState<string | null>(null);
  const [zeroWasteRecipes, setZeroWasteRecipes] = useState<SmartRecipe[]>([]);

  const handleFridgeFile = async (file: File | undefined) => {
    if (!file) return;
    setFridgeError(null);
    setFridgeSyncToast(null);
    setAnalyzing(true);
    setFridgeResult(null);
    try {
      const compressed = await compressImageToJpeg(file);
      setPreviewUrl(compressed.dataUrl);
      const res = await analyzeFridgePhoto({
        imageBase64: compressed.base64,
        mimeType: compressed.mimeType,
        allergies: profile.allergies,
        dietaryPreferences: profile.dietaryPreferences,
      });
      setFridgeResult(res);
    } catch (err: unknown) {
      setFridgeError(
        err instanceof Error ? err.message : 'Não foi possível analisar a fotografia do frigorífico.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleConfirmSyncToPantry = async () => {
    if (!fridgeResult) return;
    setSyncingAction(true);
    try {
      const now = new Date().toISOString();
      const mapped: PantryItem[] = fridgeResult.detectedIngredients.map((ing, idx) => ({
        id: `pantry_${Date.now()}_${idx}`,
        userId: 'local',
        name: ing.name,
        quantityLabel: ing.quantityLabel,
        category: ing.category,
        storageLocation: ing.storageLocation,
        expiryDate: addDaysDateKey(Math.max(1, ing.estimatedDaysLeft || 4)),
        source: 'fridge_ai',
        createdAt: now,
        updatedAt: now,
      }));
      await addPantryItems(mapped);
      setConfirmSyncPantryOpen(false);
      setFridgeSyncToast(`${mapped.length} alimentos adicionados ao Food Expiry AI.`);
    } finally {
      setSyncingAction(false);
    }
  };

  const handleConfirmSyncMissingToShopping = async () => {
    if (!fridgeResult) return;
    setSyncingAction(true);
    try {
      const ings = fridgeResult.detectedIngredients.map((ing) => ({
        name: ing.name,
        amount: ing.quantityLabel,
        swapAlternative: '',
      }));
      await addIngredientsToActiveShoppingList(ings, 'Fridge AI');
      setConfirmSyncShoppingOpen(false);
      setFridgeSyncToast('Ingredientes enviados para a tua Smart Shopping List.');
    } finally {
      setSyncingAction(false);
    }
  };

  const handleAddManualPantryItem = async () => {
    if (!newName.trim()) return;
    setExpiryActionLoading(true);
    try {
      const now = new Date().toISOString();
      await upsertPantryItem({
        id: `pantry_${Date.now()}`,
        userId: 'local',
        name: newName.trim(),
        quantityLabel: newQty.trim() || '1 unidade',
        category: newCategory.trim() || 'Frescos',
        storageLocation: newLocation,
        expiryDate: newExpiryDate,
        source: 'manual',
        createdAt: now,
        updatedAt: now,
      });
      setNewName('');
      setNewQty('1 unidade');
      setConfirmAddItemOpen(false);
    } finally {
      setExpiryActionLoading(false);
    }
  };

  const handleConfirmDeletePantry = async () => {
    if (!deleteTarget) return;
    setExpiryActionLoading(true);
    try {
      await deletePantryItem(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setExpiryActionLoading(false);
    }
  };

  const sortedPantry = sortPantryByUrgency(pantryItems);
  const filteredPantry = sortedPantry.filter(
    (item) => locationFilter === 'all' || item.storageLocation === locationFilter
  );
  const urgentItems = sortedPantry.filter(
    (item) => item.expiryInfo.status === 'expired' || item.expiryInfo.status === 'expiring_soon'
  );

  const handleGenerateZeroWasteRecipes = async () => {
    const priorityNames = (urgentItems.length > 0 ? urgentItems : sortedPantry)
      .slice(0, 6)
      .map((i) => i.name);
    if (priorityNames.length === 0) return;

    setZeroWasteLoading(true);
    setZeroWasteError(null);
    try {
      const recipes = await suggestSmartRecipes({
        query: `Criar receitas práticas anti-desperdício usando prioritariamente: ${priorityNames.join(', ')}`,
        maxPrepTimeMin: 35,
        allergies: profile.allergies,
        dietaryPreferences: profile.dietaryPreferences,
        wellnessGoals: profile.wellnessGoals,
      });
      setZeroWasteRecipes(recipes);
    } catch (err: unknown) {
      setZeroWasteError(
        err instanceof Error ? err.message : 'Não foi possível gerar receitas com estes ingredientes.'
      );
    } finally {
      setZeroWasteLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Fridge AI & Food Expiry AI
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Reconhece ingredientes através de fotos do frigorífico, monitoriza datas de validade e
            evita desperdício alimentar.
          </p>
        </div>

        <div className="inline-flex bg-[#111215] border border-white/10 rounded-xl p-1 gap-1 self-start">
          <button
            type="button"
            onClick={() => setTab('fridge')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              tab === 'fridge' ? 'bg-[#A3E635] text-black' : 'text-zinc-300 hover:text-white'
            }`}
          >
            Fridge AI (Foto)
          </button>
          <button
            type="button"
            onClick={() => setTab('expiry')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              tab === 'expiry' ? 'bg-[#A3E635] text-black' : 'text-zinc-300 hover:text-white'
            }`}
          >
            Food Expiry AI ({pantryItems.length})
          </button>
        </div>
      </div>

      {tab === 'fridge' && (
        <div className="space-y-6">
          <div className="bg-[#111215] border border-dashed border-white/20 rounded-2xl p-6 sm:p-8 text-center space-y-5">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center">
              <Refrigerator className="w-6 h-6 text-[#A3E635]" aria-hidden="true" />
            </div>
            <div className="max-w-lg mx-auto space-y-1.5">
              <h3 className="font-display text-lg font-semibold text-white">
                Fotografa o interior do teu frigorífico ou despensa
              </h3>
              <p className="text-xs text-zinc-400">
                A IA identifica os ingredientes visíveis, estima validade aproximada e sugere
                refeições imediatas.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                Fotografar frigorífico
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:bg-zinc-800 cursor-pointer"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                Carregar fotografia
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleFridgeFile(e.target.files?.[0])}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleFridgeFile(e.target.files?.[0])}
              />
            </div>

            {analyzing && (
              <div className="pt-2 flex flex-col items-center gap-2">
                <div className="w-7 h-7 border-2 border-[#A3E635] border-t-transparent rounded-full animate-spin" />
                <p className="text-xs text-zinc-300">
                  A identificar alimentos no frigorífico com visão multimodal...
                </p>
              </div>
            )}

            {fridgeError && (
              <div className="max-w-lg mx-auto text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg px-4 py-2.5">
                {fridgeError}
              </div>
            )}
          </div>

          {fridgeSyncToast && (
            <div className="px-4 py-3 rounded-xl bg-zinc-900 border border-[#A3E635]/40 text-xs text-[#A3E635] flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                <Check className="w-4 h-4" />
                {fridgeSyncToast}
              </span>
              <button
                type="button"
                onClick={() => setTab('expiry')}
                className="underline font-semibold cursor-pointer"
              >
                Ver Food Expiry AI
              </button>
            </div>
          )}

          {fridgeResult && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-[#111215] border border-white/10 rounded-2xl p-5 space-y-4">
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="Fotografia do frigorífico"
                    className="w-full aspect-[4/3] object-cover rounded-xl border border-white/10"
                  />
                )}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                    Leitura do frigorífico (estimativa IA)
                  </div>
                  <p className="text-sm text-zinc-200 leading-relaxed">{fridgeResult.summary}</p>
                </div>

                <div className="flex flex-col gap-2 pt-2">
                  <button
                    type="button"
                    disabled={fridgeResult.detectedIngredients.length === 0}
                    onClick={() => setConfirmSyncPantryOpen(true)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 cursor-pointer"
                  >
                    <Clock className="w-4 h-4" />
                    Guardar no Food Expiry AI ({fridgeResult.detectedIngredients.length})
                  </button>
                  <button
                    type="button"
                    disabled={fridgeResult.detectedIngredients.length === 0}
                    onClick={() => setConfirmSyncShoppingOpen(true)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium bg-zinc-900 border border-white/10 text-white rounded-lg hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
                  >
                    <ShoppingCart className="w-4 h-4 text-[#A3E635]" />
                    Adicionar ingredientes à Lista de Compras
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 space-y-6">
                <div className="bg-[#111215] border border-white/10 rounded-2xl p-5 space-y-3">
                  <h3 className="font-display text-base font-semibold text-white">
                    Alimentos reconhecidos ({fridgeResult.detectedIngredients.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {fridgeResult.detectedIngredients.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-white">{item.name}</span>
                          <span className="text-[11px] font-mono text-[#A3E635]">
                            ~{item.estimatedDaysLeft}d
                          </span>
                        </div>
                        <div className="text-xs text-zinc-400">
                          {item.quantityLabel} · {item.category} ·{' '}
                          {LOCATION_LABELS[item.storageLocation]}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#111215] border border-white/10 rounded-2xl p-5 space-y-3">
                  <h3 className="font-display text-base font-semibold text-white">
                    Sugestões rápidas com o que tens
                  </h3>
                  <div className="space-y-3">
                    {fridgeResult.quickMealIdeas.map((idea, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-white">{idea.title}</span>
                          <span className="font-mono text-xs text-zinc-300 tabular-nums">
                            {idea.prepTimeMin} min · ~{idea.estimatedCalories} kcal
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400">{idea.description}</p>
                        <div className="text-[11px] text-[#A3E635]">
                          Usa: {idea.usedIngredients.join(', ')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'expiry' && (
        <div className="space-y-6">
          {urgentItems.length > 0 && (
            <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3 text-sm text-amber-200">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">
                    {urgentItems.length}{' '}
                    {urgentItems.length === 1 ? 'alimento precisa' : 'alimentos precisam'} de
                    atenção prioritária:
                  </span>{' '}
                  {urgentItems
                    .slice(0, 4)
                    .map((i) => `${i.name} (${i.expiryInfo.label})`)
                    .join(' · ')}
                </div>
              </div>
              <button
                type="button"
                onClick={handleGenerateZeroWasteRecipes}
                disabled={zeroWasteLoading}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <ChefHat className="w-4 h-4" />
                {zeroWasteLoading ? 'A criar receitas...' : 'Usar antes de expirar'}
              </button>
            </div>
          )}

          {/* Add manual pantry item form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newName.trim()) return;
              setConfirmAddItemOpen(true);
            }}
            className="bg-[#111215] border border-white/10 rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-base font-semibold text-white">
                Adicionar alimento ao controlo de validade
              </h3>
              {pantryItems.length > 0 && urgentItems.length === 0 && (
                <button
                  type="button"
                  onClick={handleGenerateZeroWasteRecipes}
                  disabled={zeroWasteLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-900 border border-white/10 text-zinc-200 rounded-lg hover:border-[#A3E635] cursor-pointer"
                >
                  <ChefHat className="w-3.5 h-3.5 text-[#A3E635]" />
                  {zeroWasteLoading ? 'A sugerir...' : 'Gerar receitas com a despensa'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label htmlFor="pantry-name" className="block text-xs text-zinc-400 mb-1">
                  Alimento
                </label>
                <input
                  id="pantry-name"
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ex: Iogurte grego"
                  className="w-full px-3 py-2 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#A3E635]"
                />
              </div>
              <div>
                <label htmlFor="pantry-qty" className="block text-xs text-zinc-400 mb-1">
                  Quantidade
                </label>
                <input
                  id="pantry-qty"
                  type="text"
                  value={newQty}
                  onChange={(e) => setNewQty(e.target.value)}
                  placeholder="Ex: 500 g"
                  className="w-full px-3 py-2 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
                />
              </div>
              <div>
                <label htmlFor="pantry-loc" className="block text-xs text-zinc-400 mb-1">
                  Localização
                </label>
                <select
                  id="pantry-loc"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value as StorageLocation)}
                  className="w-full px-3 py-2 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
                >
                  <option value="frigorifico">Frigorífico</option>
                  <option value="congelador">Congelador</option>
                  <option value="despensa">Despensa</option>
                </select>
              </div>
              <div>
                <label htmlFor="pantry-date" className="block text-xs text-zinc-400 mb-1">
                  Data de validade
                </label>
                <input
                  id="pantry-date"
                  type="date"
                  required
                  value={newExpiryDate}
                  onChange={(e) => setNewExpiryDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Adicionar
                </button>
              </div>
            </div>
          </form>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(['all', 'frigorifico', 'congelador', 'despensa'] as const).map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setLocationFilter(loc)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                    locationFilter === loc
                      ? 'bg-white text-black border-white font-semibold'
                      : 'bg-[#111215] text-zinc-300 border-white/10 hover:text-white'
                  }`}
                >
                  {loc === 'all' ? 'Todos os locais' : LOCATION_LABELS[loc]}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('shopping')}
              className="text-xs text-[#A3E635] hover:underline cursor-pointer"
            >
              Abrir Lista de Compras
            </button>
          </div>

          {filteredPantry.length === 0 ? (
            <div className="bg-[#111215] border border-white/10 rounded-2xl p-8 text-center space-y-2">
              <p className="text-sm font-medium text-white">
                Ainda não tens alimentos registados nesta vista.
              </p>
              <p className="text-xs text-zinc-400">
                Adiciona um alimento acima ou utiliza o separador Fridge AI para digitalizar o
                frigorífico.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPantry.map((item) => {
                const status = computeExpiryStatus(item.expiryDate);
                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl bg-[#111215] border border-white/10 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-semibold text-white">{item.name}</h4>
                        <div className="text-xs text-zinc-400 mt-0.5">
                          {item.quantityLabel} · {LOCATION_LABELS[item.storageLocation]}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remover ${item.name}`}
                        onClick={() => setDeleteTarget(item)}
                        className="p-1.5 text-zinc-500 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="pt-2 border-t border-white/5 flex items-center justify-between text-xs">
                      <span className="font-mono text-zinc-400">{item.expiryDate}</span>
                      <span
                        className={`font-semibold ${
                          status.status === 'expired'
                            ? 'text-red-400'
                            : status.status === 'expiring_soon'
                            ? 'text-amber-300'
                            : 'text-[#A3E635]'
                        }`}
                      >
                        {status.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {zeroWasteError && (
            <div className="text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg px-4 py-2.5">
              {zeroWasteError}
            </div>
          )}

          {zeroWasteRecipes.length > 0 && (
            <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-white">
                Receitas recomendadas para aproveitar os ingredientes
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {zeroWasteRecipes.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-4 rounded-xl bg-zinc-950 border border-white/10 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="font-semibold text-sm text-white">{rec.title}</div>
                      <div className="font-mono text-xs text-[#A3E635]">
                        ~{rec.nutritionEstimate.calories} kcal · P {rec.nutritionEstimate.proteinG}g ·{' '}
                        {rec.prepTimeMin} min
                      </div>
                      <p className="text-xs text-zinc-400 line-clamp-2">{rec.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openCookingMode(rec)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
                    >
                      <ChefHat className="w-3.5 h-3.5" />
                      AI Cooking Mode
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Confirmation Modals */}
      <ConfirmActionModal
        open={confirmSyncPantryOpen}
        title="Guardar ingredientes no Food Expiry AI"
        description={`Confirmas adicionar ${fridgeResult?.detectedIngredients.length || 0} ingredientes detetados ao teu controlo de validade?`}
        confirmLabel="Guardar na despensa"
        loading={syncingAction}
        onConfirm={handleConfirmSyncToPantry}
        onCancel={() => setConfirmSyncPantryOpen(false)}
      />

      <ConfirmActionModal
        open={confirmSyncShoppingOpen}
        title="Enviar para Lista de Compras"
        description="Queres adicionar estes ingredientes à tua lista de compras ativa?"
        confirmLabel="Adicionar à lista"
        loading={syncingAction}
        onConfirm={handleConfirmSyncMissingToShopping}
        onCancel={() => setConfirmSyncShoppingOpen(false)}
      />

      <ConfirmActionModal
        open={confirmAddItemOpen}
        title="Confirmar registo de validade"
        description={`Queres guardar "${newName.trim()}" (${newQty}) em ${LOCATION_LABELS[newLocation]} com validade até ${newExpiryDate}?`}
        confirmLabel="Guardar alimento"
        loading={expiryActionLoading}
        onConfirm={handleAddManualPantryItem}
        onCancel={() => setConfirmAddItemOpen(false)}
      />

      <ConfirmActionModal
        open={Boolean(deleteTarget)}
        title="Remover alimento do controlo"
        description={
          deleteTarget
            ? `Tens a certeza que queres marcar "${deleteTarget.name}" como consumido e removê-lo da lista?`
            : ''
        }
        confirmLabel="Remover alimento"
        tone="danger"
        loading={expiryActionLoading}
        onConfirm={handleConfirmDeletePantry}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
