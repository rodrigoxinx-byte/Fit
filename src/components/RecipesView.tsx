import React, { useState } from 'react';
import {
  Check,
  ChefHat,
  Clock,
  Heart,
  RefreshCw,
  Share2,
  ShoppingCart,
  Sparkles,
  Users,
} from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import { INITIAL_RECIPES } from '../data/seedData';
import { suggestSmartRecipes } from '../services/api';
import type { MealCategory, SmartRecipe } from '../types/fitai';
import { ConfirmActionModal } from './ConfirmActionModal';
import { MealImage } from './MealImage';

export function RecipesView() {
  const {
    profile,
    saveFavorite,
    settings,
    addIngredientsToActiveShoppingList,
    setActiveSection,
    openCookingMode,
    publishCommunityRecipe,
  } = useFitAI();

  const [recipes, setRecipes] = useState<SmartRecipe[]>(INITIAL_RECIPES);
  const [query, setQuery] = useState('');
  const [mealType, setMealType] = useState<'Qualquer' | MealCategory>('Qualquer');
  const [maxPrepTimeMin, setMaxPrepTimeMin] = useState<number>(0);
  const [selectedRecipe, setSelectedRecipe] = useState<SmartRecipe>(INITIAL_RECIPES[0]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [favSavedTitle, setFavSavedTitle] = useState<string | null>(null);
  const [shopAddedTitle, setShopAddedTitle] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<SmartRecipe | null>(null);
  const [sharedTitleId, setSharedTitleId] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState(false);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsGenerating(true);
    try {
      const generated = await suggestSmartRecipes({
        query: query.trim() || 'Refeições equilibradas e rápidas com alimentos frescos',
        mealType,
        maxPrepTimeMin: maxPrepTimeMin > 0 ? maxPrepTimeMin : undefined,
        allergies: profile.allergies,
        dietaryPreferences: profile.dietaryPreferences,
        wellnessGoals: profile.wellnessGoals,
      });
      if (generated.length > 0) {
        setRecipes(generated);
        setSelectedRecipe(generated[0]);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar receitas inteligentes neste momento.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleFavoriteRecipe = async (recipe: SmartRecipe) => {
    await saveFavorite({
      itemType: 'recipe',
      title: recipe.title,
      subtitle: `${recipe.mealType} · ${recipe.prepTimeMin} min`,
      collectionName: settings.favoriteCollections[0] || 'Geral',
      imageUrl: recipe.imageUrl,
      refId: recipe.id,
      calories: recipe.nutritionEstimate.calories,
      proteinG: recipe.nutritionEstimate.proteinG,
      carbsG: recipe.nutritionEstimate.carbsG,
      fatG: recipe.nutritionEstimate.fatG,
      fiberG: recipe.nutritionEstimate.fiberG,
      isDeclaredNutrition: false,
      ingredients: recipe.ingredients.map((i) => `${i.name} (${i.amount})`),
      steps: recipe.steps,
      allergens: [],
    });
    setFavSavedTitle(recipe.id);
  };

  const handleSendToShopping = async (recipe: SmartRecipe) => {
    await addIngredientsToActiveShoppingList(recipe.ingredients, recipe.title);
    setShopAddedTitle(recipe.id);
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
          AI Recipe Generator & Receitas
        </h2>
        <p className="text-sm text-zinc-400 mt-1">
          Escreve os ingredientes que tens em casa, escolhe o tempo máximo de preparação, guarda
          receitas favoritas ou envia tudo para a lista de compras.
        </p>
      </div>

      {/* AI Recipe Generator Form */}
      <form
        onSubmit={handleGenerate}
        className="bg-[#111215] border border-white/10 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
      >
        <div className="md:col-span-5">
          <label htmlFor="recipe-query" className="block text-xs font-medium text-zinc-400 mb-1.5">
            Ingredientes que tens em casa ou prato desejado
          </label>
          <input
            id="recipe-query"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ex: Ovos, espinafres, grão-de-bico e salmão..."
            className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#A3E635]"
          />
        </div>

        <div className="md:col-span-2">
          <label htmlFor="recipe-mealtype" className="block text-xs font-medium text-zinc-400 mb-1.5">
            Refeição
          </label>
          <select
            id="recipe-mealtype"
            value={mealType}
            onChange={(e) => setMealType(e.target.value as 'Qualquer' | MealCategory)}
            className="w-full px-3 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
          >
            <option value="Qualquer">Qualquer</option>
            <option value="Pequeno-almoço">Pequeno-almoço</option>
            <option value="Almoço">Almoço</option>
            <option value="Jantar">Jantar</option>
            <option value="Lanche">Lanche</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <label htmlFor="recipe-preptime" className="block text-xs font-medium text-zinc-400 mb-1.5">
            Tempo máximo
          </label>
          <select
            id="recipe-preptime"
            value={maxPrepTimeMin}
            onChange={(e) => setMaxPrepTimeMin(Number(e.target.value))}
            className="w-full px-3 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
          >
            <option value={0}>Qualquer tempo</option>
            <option value={15}>Até 15 min</option>
            <option value={30}>Até 30 min</option>
            <option value={45}>Até 45 min</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <button
            type="submit"
            disabled={isGenerating}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            {isGenerating ? (
              <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            {isGenerating ? 'A gerar receitas...' : 'Gerar receitas com IA'}
          </button>
        </div>
      </form>

      {error && (
        <div className="px-4 py-3 text-sm text-red-300 bg-red-950/40 border border-red-500/30 rounded-xl">
          {error}
        </div>
      )}

      {/* Recipe Cards Selector + Detail View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          {recipes.map((rec) => {
            const isActive = selectedRecipe.id === rec.id;
            return (
              <button
                key={rec.id}
                type="button"
                onClick={() => setSelectedRecipe(rec)}
                className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-zinc-900 border-[#A3E635]/70'
                    : 'bg-[#111215] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="text-xs text-zinc-400">
                  {rec.mealType} · {rec.prepTimeMin} min · ~{rec.nutritionEstimate.calories} kcal
                </div>
                <div className="font-display text-base font-semibold text-white mt-1">
                  {rec.title}
                </div>
                <p className="text-xs text-zinc-400 mt-1 line-clamp-2">{rec.description}</p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 bg-[#111215] border border-white/10 rounded-2xl overflow-hidden">
          {selectedRecipe.imageUrl && (
            <div className="aspect-[16/9] w-full">
              <MealImage
                src={selectedRecipe.imageUrl}
                alt={selectedRecipe.title}
                className="w-full h-full"
              />
            </div>
          )}

          <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400">
                  <span>{selectedRecipe.mealType}</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    {selectedRecipe.prepTimeMin} min
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    {selectedRecipe.servings}{' '}
                    {selectedRecipe.servings === 1 ? 'porção' : 'porções'}
                  </span>
                </div>
                <h3 className="font-display text-2xl font-bold text-white">
                  {selectedRecipe.title}
                </h3>
                <p className="text-sm text-zinc-300 leading-relaxed">{selectedRecipe.description}</p>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openCookingMode(selectedRecipe)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
                >
                  <ChefHat className="w-3.5 h-3.5" aria-hidden="true" />
                  AI Cooking Mode
                </button>
                <button
                  type="button"
                  onClick={() => handleFavoriteRecipe(selectedRecipe)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:border-[#A3E635] cursor-pointer"
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${favSavedTitle === selectedRecipe.id ? 'text-[#A3E635] fill-[#A3E635]' : 'text-zinc-400'}`}
                    aria-hidden="true"
                  />
                  {favSavedTitle === selectedRecipe.id ? 'Nos favoritos' : 'Guardar receita'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSendToShopping(selectedRecipe)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:border-[#A3E635] cursor-pointer"
                >
                  {shopAddedTitle === selectedRecipe.id ? (
                    <Check className="w-3.5 h-3.5 text-[#A3E635]" aria-hidden="true" />
                  ) : (
                    <ShoppingCart className="w-3.5 h-3.5 text-[#A3E635]" aria-hidden="true" />
                  )}
                  {shopAddedTitle === selectedRecipe.id
                    ? 'Adicionado à lista'
                    : 'Enviar p/ Compras'}
                </button>
                <button
                  type="button"
                  onClick={() => setShareTarget(selectedRecipe)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:border-[#A3E635] cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#A3E635]" aria-hidden="true" />
                  {sharedTitleId === selectedRecipe.id ? 'Partilhada' : 'Partilhar'}
                </button>
              </div>
            </div>

            {shopAddedTitle === selectedRecipe.id && (
              <div className="flex items-center justify-between px-3.5 py-2 text-xs bg-zinc-950 border border-[#A3E635]/30 rounded-lg text-zinc-300">
                <span>Ingredientes adicionados à tua lista de compras ativa.</span>
                <button
                  type="button"
                  onClick={() => setActiveSection('shopping')}
                  className="text-[#A3E635] font-medium hover:underline cursor-pointer"
                >
                  Abrir lista
                </button>
              </div>
            )}

            {/* Estimated Nutrition */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 py-4 border-y border-white/10 font-mono tabular-nums">
              <div>
                <div className="text-[11px] text-zinc-400">Calorias (est.)</div>
                <div className="text-base font-semibold text-white">
                  ~{selectedRecipe.nutritionEstimate.calories} kcal
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">Proteína</div>
                <div className="text-base font-semibold text-[#A3E635]">
                  {selectedRecipe.nutritionEstimate.proteinG} g
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">Hidratos</div>
                <div className="text-base font-semibold text-white">
                  {selectedRecipe.nutritionEstimate.carbsG} g
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">Gordura</div>
                <div className="text-base font-semibold text-zinc-200">
                  {selectedRecipe.nutritionEstimate.fatG} g
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">Fibra</div>
                <div className="text-base font-semibold text-zinc-300">
                  {selectedRecipe.nutritionEstimate.fiberG} g
                </div>
              </div>
            </div>

            {/* Ingredients + Alternatives */}
            <div className="space-y-3">
              <h4 className="font-display text-base font-semibold text-white">
                Ingredientes e alternativas de substituição
              </h4>
              <div className="divide-y divide-white/10">
                {selectedRecipe.ingredients.map((ing, idx) => (
                  <div
                    key={idx}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                  >
                    <div>
                      <span className="text-sm font-medium text-white">{ing.name}</span>{' '}
                      <span className="text-xs font-mono text-zinc-400">({ing.amount})</span>
                    </div>
                    <div className="text-xs text-[#A3E635]">
                      Alternativa: {ing.swapAlternative}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Preparation Steps */}
            <div className="space-y-3 pt-2 border-t border-white/10">
              <h4 className="font-display text-base font-semibold text-white">
                Modo de preparação
              </h4>
              <ol className="space-y-2.5 text-sm text-zinc-300">
                {selectedRecipe.steps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span className="font-mono text-xs text-[#A3E635] mt-0.5 shrink-0">
                      0{idx + 1}.
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>

      <ConfirmActionModal
        open={Boolean(shareTarget)}
        title="Partilhar receita na Recipe Community"
        description={
          shareTarget
            ? `Queres publicar "${shareTarget.title}" na comunidade FitAI para que outros utilizadores a possam consultar e guardar?`
            : ''
        }
        confirmLabel="Confirmar publicação"
        loading={isSharing}
        details={
          shareTarget
            ? [
                `${shareTarget.mealType} · ${shareTarget.prepTimeMin} min`,
                `~${shareTarget.nutritionEstimate.calories} kcal · ${shareTarget.nutritionEstimate.proteinG} g proteína`,
              ]
            : undefined
        }
        onCancel={() => setShareTarget(null)}
        onConfirm={async () => {
          if (!shareTarget) return;
          setIsSharing(true);
          try {
            await publishCommunityRecipe({
              title: shareTarget.title,
              description: shareTarget.description,
              mealType: shareTarget.mealType,
              prepTimeMin: shareTarget.prepTimeMin,
              servings: shareTarget.servings,
              ingredients: shareTarget.ingredients,
              steps: shareTarget.steps,
              nutritionEstimate: shareTarget.nutritionEstimate,
              tags: shareTarget.allergenFreeNotes,
            });
            setSharedTitleId(shareTarget.id);
            setShareTarget(null);
          } finally {
            setIsSharing(false);
          }
        }}
      />
    </div>
  );
}
