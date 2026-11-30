import React, { useMemo, useState } from 'react';
import { FolderPlus, Heart, Trash2 } from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import type { FavoriteItemType } from '../types/fitai';
import { MealImage } from './MealImage';

const TYPE_FILTERS: Array<{ id: 'all' | FavoriteItemType; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'meal', label: 'Refeições' },
  { id: 'recipe', label: 'Receitas' },
  { id: 'food', label: 'Alimentos' },
  { id: 'product', label: 'Produtos' },
];

export function FavoritesView() {
  const {
    favorites,
    updateFavoriteCollection,
    removeFavorite,
    settings,
    saveSettings,
    setActiveSection,
  } = useFitAI();

  const [typeFilter, setTypeFilter] = useState<'all' | FavoriteItemType>('all');
  const [collectionFilter, setCollectionFilter] = useState<string>('Todas');
  const [newCollection, setNewCollection] = useState('');

  const collections = settings.favoriteCollections.length
    ? settings.favoriteCollections
    : ['Geral', 'Pós-treino', 'Rápidas'];

  const filtered = useMemo(() => {
    return favorites.filter((fav) => {
      if (typeFilter !== 'all' && fav.itemType !== typeFilter) return false;
      if (collectionFilter !== 'Todas' && fav.collectionName !== collectionFilter) return false;
      return true;
    });
  }, [favorites, typeFilter, collectionFilter]);

  const handleAddCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCollection.trim();
    if (!clean || collections.includes(clean)) return;
    await saveSettings({
      ...settings,
      favoriteCollections: [...collections, clean],
    });
    setNewCollection('');
    setCollectionFilter(clean);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Favoritos & Coleções
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Organiza as tuas refeições, receitas, alimentos e produtos embalados em coleções
            personalizadas.
          </p>
        </div>

        <div className="text-xs font-mono text-zinc-400 bg-[#111215] border border-white/10 px-3.5 py-2 rounded-lg self-start">
          Total guardados: <span className="text-white font-semibold">{favorites.length}</span>
        </div>
      </div>

      {/* Filters & Collection Creator */}
      <div className="bg-[#111215] border border-white/10 rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          {TYPE_FILTERS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTypeFilter(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                typeFilter === t.id
                  ? 'bg-[#A3E635] border-[#A3E635] text-black font-semibold'
                  : 'bg-zinc-950 border-white/10 text-zinc-300 hover:border-white/25'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
          <span className="text-xs text-zinc-400">Coleção:</span>
          {['Todas', ...collections].map((col) => (
            <button
              key={col}
              type="button"
              onClick={() => setCollectionFilter(col)}
              className={`px-3 py-1 text-xs rounded-lg border cursor-pointer ${
                collectionFilter === col
                  ? 'border-[#A3E635] bg-[#A3E635]/15 text-[#A3E635]'
                  : 'border-white/10 bg-zinc-950 text-zinc-300 hover:border-white/25'
              }`}
            >
              {col}
            </button>
          ))}
        </div>

        <form onSubmit={handleAddCollection} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={newCollection}
            onChange={(e) => setNewCollection(e.target.value)}
            placeholder="Criar nova coleção (ex: Pequenos-almoços)..."
            className="flex-1 min-w-[200px] px-3 py-2 text-xs bg-zinc-950 border border-white/10 rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#A3E635]"
          />
          <button
            type="submit"
            disabled={!newCollection.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5 text-[#A3E635]" aria-hidden="true" />
            Criar coleção
          </button>
        </form>
      </div>

      {/* Favorites Grid */}
      {filtered.length === 0 ? (
        <div className="bg-[#111215] border border-white/10 rounded-2xl p-10 text-center space-y-3">
          <Heart className="w-8 h-8 text-zinc-500 mx-auto" aria-hidden="true" />
          <h3 className="font-display text-base font-semibold text-white">
            Ainda sem itens nesta vista de favoritos
          </h3>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Guarda refeições do Scanner/Diário, receitas do Gerador, alimentos comparados ou produtos
            de código de barras.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => setActiveSection('recipes')}
              className="px-3.5 py-2 text-xs font-semibold bg-[#A3E635] text-black rounded-lg cursor-pointer"
            >
              Explorar Receitas IA
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('barcode')}
              className="px-3.5 py-2 text-xs font-medium bg-zinc-900 border border-white/15 text-white rounded-lg cursor-pointer"
            >
              Scanner de Produtos
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((fav) => (
            <div
              key={fav.id}
              className="bg-[#111215] border border-white/10 rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                {fav.imageUrl && (
                  <div
                    className={`aspect-[16/9] w-full ${
                      fav.itemType === 'product' ? 'bg-white p-2' : 'bg-zinc-950'
                    }`}
                  >
                    {fav.itemType === 'product' ? (
                      <img
                        src={fav.imageUrl}
                        alt={fav.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <MealImage src={fav.imageUrl} alt={fav.title} className="w-full h-full" />
                    )}
                  </div>
                )}

                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="uppercase tracking-wider text-[#A3E635] font-semibold">
                      {fav.itemType === 'meal'
                        ? 'Refeição'
                        : fav.itemType === 'recipe'
                          ? 'Receita'
                          : fav.itemType === 'product'
                            ? 'Produto'
                            : 'Alimento'}
                    </span>
                    <span className="text-zinc-400">
                      {fav.isDeclaredNutrition ? 'Info declarada' : 'Estimativa IA'}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-base font-semibold text-white">{fav.title}</h3>
                    {fav.subtitle && (
                      <p className="text-xs text-zinc-400 mt-0.5">{fav.subtitle}</p>
                    )}
                  </div>

                  <div className="font-mono text-xs tabular-nums text-zinc-300 bg-zinc-950 px-3 py-2 rounded-lg border border-white/5">
                    {fav.isDeclaredNutrition ? '' : '~'}
                    {fav.calories} kcal · P {fav.proteinG}g · HC {fav.carbsG}g · G {fav.fatG}g
                  </div>

                  {fav.ingredients.length > 0 && (
                    <p className="text-xs text-zinc-400 line-clamp-2">
                      {fav.ingredients.slice(0, 4).join(', ')}
                    </p>
                  )}
                </div>
              </div>

              <div className="px-5 py-3 border-t border-white/10 flex items-center justify-between gap-2 bg-zinc-950/60">
                <select
                  aria-label={`Coleção de ${fav.title}`}
                  value={fav.collectionName}
                  onChange={(e) => updateFavoriteCollection(fav.id, e.target.value)}
                  className="px-2.5 py-1 text-xs bg-[#111215] border border-white/10 rounded-lg text-zinc-200 focus:outline-none focus:border-[#A3E635]"
                >
                  {collections.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => removeFavorite(fav.id)}
                  aria-label={`Remover ${fav.title} dos favoritos`}
                  className="p-1.5 text-zinc-400 hover:text-red-400 rounded hover:bg-zinc-900 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
