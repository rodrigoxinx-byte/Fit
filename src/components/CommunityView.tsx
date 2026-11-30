import React, { useState } from 'react';
import {
  ChefHat,
  Heart,
  Plus,
  Search,
  ShoppingCart,
  ThumbsUp,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import type { CommunityRecipe, MealCategory, SmartRecipe } from '../types/fitai';
import { ConfirmActionModal } from './ConfirmActionModal';

export function CommunityView() {
  const {
    communityRecipes,
    publishCommunityRecipe,
    toggleCommunityRecipeLike,
    deleteCommunityRecipe,
    saveFavorite,
    addIngredientsToActiveShoppingList,
    openCookingMode,
    firebaseUser,
  } = useFitAI();

  const currentUid = firebaseUser?.uid || 'guest-demo';
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MealCategory>('all');
  const [createOpen, setCreateOpen] = useState(false);

  // Publish form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mealType, setMealType] = useState<MealCategory>('Almoço');
  const [prepTimeMin, setPrepTimeMin] = useState(20);
  const [calories, setCalories] = useState(420);
  const [proteinG, setProteinG] = useState(30);
  const [ingredientsText, setIngredientsText] = useState('Frango grelhado (150 g)\nQuinoa (120 g)\nEspinafres (60 g)');
  const [stepsText, setStepsText] = useState('Grelhar o frango temperado.\nServir sobre quinoa e espinafres.');
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CommunityRecipe | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const filtered = communityRecipes.filter((rec) => {
    const matchesCat = categoryFilter === 'all' || rec.mealType === categoryFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      rec.title.toLowerCase().includes(q) ||
      rec.description.toLowerCase().includes(q) ||
      rec.authorName.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const handleConfirmPublish = async () => {
    if (!title.trim()) return;
    setBusy(true);
    try {
      const parsedIngs = ingredientsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const match = line.match(/^(.+?)\s*\((.+)\)$/);
          return {
            name: match ? match[1].trim() : line,
            amount: match ? match[2].trim() : 'q.b.',
            swapAlternative: '',
          };
        });
      const parsedSteps = stepsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      await publishCommunityRecipe({
        title: title.trim(),
        description: description.trim() || 'Receita partilhada pela comunidade FitAI.',
        mealType,
        prepTimeMin: Math.max(1, prepTimeMin),
        servings: 1,
        ingredients: parsedIngs,
        steps: parsedSteps.length > 0 ? parsedSteps : ['Preparar os ingredientes e servir.'],
        nutritionEstimate: {
          calories: Math.max(10, calories),
          proteinG: Math.max(0, proteinG),
          carbsG: 35,
          fatG: 12,
          fiberG: 5,
        },
        tags: ['Comunidade FitAI'],
      });
      setConfirmPublishOpen(false);
      setCreateOpen(false);
      setTitle('');
      setDescription('');
      setToast('Receita publicada na Recipe Community.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteCommunityRecipe(deleteTarget.id);
      setDeleteTarget(null);
      setToast('Receita removida da comunidade.');
    } finally {
      setBusy(false);
    }
  };

  const toSmartRecipe = (rec: CommunityRecipe): SmartRecipe => ({
    id: rec.id,
    title: rec.title,
    mealType: rec.mealType,
    prepTimeMin: rec.prepTimeMin,
    servings: rec.servings,
    description: rec.description,
    ingredients: rec.ingredients,
    steps: rec.steps,
    nutritionEstimate: rec.nutritionEstimate,
    allergenFreeNotes: rec.tags,
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Recipe Community
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Explora receitas saudáveis da comunidade, inicia o AI Cooking Mode ou partilha as tuas
            criações sem expor dados pessoais.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] self-start cursor-pointer"
        >
          {createOpen ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {createOpen ? 'Fechar formulário' : 'Partilhar receita'}
        </button>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-zinc-900 border border-[#A3E635]/40 text-xs text-[#A3E635]">
          {toast}
        </div>
      )}

      {createOpen && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            setConfirmPublishOpen(true);
          }}
          className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4"
        >
          <h3 className="font-display text-base font-semibold text-white">
            Nova receita para a comunidade
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="comm-title" className="block text-xs text-zinc-400 mb-1">
                Título da receita
              </label>
              <input
                id="comm-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Bowl de Salmão com Edamame"
                className="w-full px-3 py-2 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white"
              />
            </div>
            <div>
              <label htmlFor="comm-cat" className="block text-xs text-zinc-400 mb-1">
                Refeição
              </label>
              <select
                id="comm-cat"
                value={mealType}
                onChange={(e) => setMealType(e.target.value as MealCategory)}
                className="w-full px-3 py-2 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white"
              >
                <option value="Pequeno-almoço">Pequeno-almoço</option>
                <option value="Almoço">Almoço</option>
                <option value="Jantar">Jantar</option>
                <option value="Lanche">Lanche</option>
              </select>
            </div>
            <div>
              <label htmlFor="comm-prep" className="block text-xs text-zinc-400 mb-1">
                Preparação (min)
              </label>
              <input
                id="comm-prep"
                type="number"
                min={1}
                value={prepTimeMin}
                onChange={(e) => setPrepTimeMin(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono bg-zinc-950 border border-white/10 rounded-lg text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label htmlFor="comm-kcal" className="block text-xs text-zinc-400 mb-1">
                Calorias estimadas (kcal)
              </label>
              <input
                id="comm-kcal"
                type="number"
                min={10}
                value={calories}
                onChange={(e) => setCalories(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono bg-zinc-950 border border-white/10 rounded-lg text-white"
              />
            </div>
            <div className="sm:col-span-1">
              <label htmlFor="comm-prot" className="block text-xs text-zinc-400 mb-1">
                Proteína estimada (g)
              </label>
              <input
                id="comm-prot"
                type="number"
                min={0}
                value={proteinG}
                onChange={(e) => setProteinG(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono bg-zinc-950 border border-white/10 rounded-lg text-white"
              />
            </div>
            <div className="sm:col-span-1">
              <label htmlFor="comm-desc" className="block text-xs text-zinc-400 mb-1">
                Descrição breve
              </label>
              <input
                id="comm-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex: Rápida e rica em ómega-3"
                className="w-full px-3 py-2 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="comm-ings" className="block text-xs text-zinc-400 mb-1">
                Ingredientes (1 por linha)
              </label>
              <textarea
                id="comm-ings"
                rows={4}
                value={ingredientsText}
                onChange={(e) => setIngredientsText(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-zinc-950 border border-white/10 rounded-lg text-white"
              />
            </div>
            <div>
              <label htmlFor="comm-steps" className="block text-xs text-zinc-400 mb-1">
                Passos de preparação (1 por linha)
              </label>
              <textarea
                id="comm-steps"
                rows={4}
                value={stepsText}
                onChange={(e) => setStepsText(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-zinc-950 border border-white/10 rounded-lg text-white"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
            >
              Publicar receita na comunidade
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Pesquisar receitas por nome, autor ou descrição..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#111215] border border-white/10 rounded-xl text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#A3E635]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'Pequeno-almoço', 'Almoço', 'Jantar', 'Lanche'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-2 text-xs rounded-xl border cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-white text-black border-white font-semibold'
                  : 'bg-[#111215] text-zinc-300 border-white/10 hover:text-white'
              }`}
            >
              {cat === 'all' ? 'Todas' : cat}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-[#111215] border border-white/10 rounded-2xl p-8 text-center text-sm text-zinc-400">
          Nenhuma receita encontrada com estes filtros.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((rec) => {
            const liked = rec.likedByUids.includes(currentUid);
            const isAuthor = rec.authorUid === currentUid;
            return (
              <div
                key={rec.id}
                className="bg-[#111215] border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono text-zinc-400">
                        {rec.mealType} · {rec.prepTimeMin} min
                      </div>
                      <h3 className="font-display text-base font-bold text-white mt-0.5">
                        {rec.title}
                      </h3>
                    </div>
                    {isAuthor && (
                      <button
                        type="button"
                        aria-label={`Apagar ${rec.title}`}
                        onClick={() => setDeleteTarget(rec)}
                        className="p-1 text-zinc-500 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-zinc-400 leading-relaxed">{rec.description}</p>

                  <div className="font-mono text-xs text-zinc-300 bg-zinc-950 border border-white/10 rounded-xl p-2.5 tabular-nums">
                    ~{rec.nutritionEstimate.calories} kcal · P {rec.nutritionEstimate.proteinG}g · HC{' '}
                    {rec.nutritionEstimate.carbsG}g · G {rec.nutritionEstimate.fatG}g
                  </div>

                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-zinc-500" />
                      {rec.authorName}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleCommunityRecipeLike(rec)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer ${
                        liked
                          ? 'bg-[#A3E635]/15 border-[#A3E635] text-[#A3E635]'
                          : 'bg-zinc-950 border-white/10 text-zinc-300 hover:border-white/30'
                      }`}
                    >
                      <ThumbsUp className="w-3 h-3" />
                      <span className="font-mono">{rec.likesCount}</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-white/5">
                  <button
                    type="button"
                    onClick={() => openCookingMode(toSmartRecipe(rec))}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
                  >
                    <ChefHat className="w-3.5 h-3.5" />
                    Cozinhar
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await saveFavorite({
                        itemType: 'recipe',
                        title: rec.title,
                        subtitle: `Comunidade · ${rec.authorName}`,
                        collectionName: 'Favoritos da semana',
                        calories: rec.nutritionEstimate.calories,
                        proteinG: rec.nutritionEstimate.proteinG,
                        carbsG: rec.nutritionEstimate.carbsG,
                        fatG: rec.nutritionEstimate.fatG,
                        fiberG: rec.nutritionEstimate.fiberG,
                        isDeclaredNutrition: false,
                        ingredients: rec.ingredients.map((i) => `${i.name} (${i.amount})`),
                        steps: rec.steps,
                        allergens: [],
                      });
                      setToast(`"${rec.title}" guardada nos Favoritos.`);
                    }}
                    aria-label="Guardar nos favoritos"
                    className="p-2 bg-zinc-900 border border-white/10 text-zinc-300 rounded-lg hover:border-[#A3E635] cursor-pointer"
                  >
                    <Heart className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await addIngredientsToActiveShoppingList(rec.ingredients, rec.title);
                      setToast(`Ingredientes de "${rec.title}" enviados para a Lista de Compras.`);
                    }}
                    aria-label="Adicionar à lista de compras"
                    className="p-2 bg-zinc-900 border border-white/10 text-zinc-300 rounded-lg hover:border-[#A3E635] cursor-pointer"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmActionModal
        open={confirmPublishOpen}
        title="Publicar receita na comunidade"
        description={`Queres publicar "${title.trim()}" na Recipe Community? Apenas o teu primeiro nome/alcunha de exibição será mostrado.`}
        confirmLabel="Publicar receita"
        loading={busy}
        onConfirm={handleConfirmPublish}
        onCancel={() => setConfirmPublishOpen(false)}
      />

      <ConfirmActionModal
        open={Boolean(deleteTarget)}
        title="Apagar receita publicada"
        description={
          deleteTarget
            ? `Tens a certeza que queres remover "${deleteTarget.title}" da comunidade?`
            : ''
        }
        confirmLabel="Remover receita"
        tone="danger"
        loading={busy}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
