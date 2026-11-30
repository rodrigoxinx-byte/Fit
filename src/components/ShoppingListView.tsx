import React, { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  Edit3,
  FolderPlus,
  Plus,
  RotateCcw,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import type { ShoppingCategory, ShoppingItem, ShoppingListDoc } from '../types/fitai';
import { categorizeIngredient } from '../utils/fitaiAnalytics';

const CATEGORIES: ShoppingCategory[] = [
  'Hortícolas e Fruta',
  'Proteínas e Peixe',
  'Lacticínios e Ovos',
  'Cereais e Leguminosas',
  'Despensa e Outros',
];

export function ShoppingListView() {
  const { profile, shoppingLists, saveShoppingList, deleteShoppingList } = useFitAI();

  const [selectedListId, setSelectedListId] = useState<string>('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemAmount, setNewItemAmount] = useState('1 un');
  const [newItemCategory, setNewItemCategory] = useState<'auto' | ShoppingCategory>('auto');

  const [newListName, setNewListName] = useState('');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editAmount, setEditAmount] = useState('');

  const activeList: ShoppingListDoc | null = useMemo(() => {
    if (shoppingLists.length === 0) return null;
    if (selectedListId) {
      const found = shoppingLists.find((l) => l.id === selectedListId);
      if (found) return found;
    }
    return shoppingLists.find((l) => !l.isArchived) || shoppingLists[0];
  }, [shoppingLists, selectedListId]);

  const groupedItems = useMemo(() => {
    const groups: Record<ShoppingCategory, ShoppingItem[]> = {
      'Hortícolas e Fruta': [],
      'Proteínas e Peixe': [],
      'Lacticínios e Ovos': [],
      'Cereais e Leguminosas': [],
      'Despensa e Outros': [],
    };
    if (!activeList) return groups;
    for (const item of activeList.items) {
      const cat = CATEGORIES.includes(item.category) ? item.category : 'Despensa e Outros';
      groups[cat].push(item);
    }
    return groups;
  }, [activeList]);

  const totalCount = activeList?.items.length || 0;
  const checkedCount = activeList?.items.filter((i) => i.checked).length || 0;

  const handleToggleItem = async (itemId: string) => {
    if (!activeList) return;
    const nextItems = activeList.items.map((item) =>
      item.id === itemId ? { ...item, checked: !item.checked } : item
    );
    await saveShoppingList({ ...activeList, items: nextItems });
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeList || !newItemName.trim()) return;
    const cat =
      newItemCategory === 'auto' ? categorizeIngredient(newItemName) : newItemCategory;
    const nextItem: ShoppingItem = {
      id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: newItemName.trim(),
      amount: newItemAmount.trim() || '1 un',
      category: cat,
      checked: false,
    };
    await saveShoppingList({
      ...activeList,
      items: [nextItem, ...activeList.items],
    });
    setNewItemName('');
    setNewItemAmount('1 un');
  };

  const handleDeleteItem = async (itemId: string) => {
    if (!activeList) return;
    await saveShoppingList({
      ...activeList,
      items: activeList.items.filter((i) => i.id !== itemId),
    });
  };

  const handleClearChecked = async () => {
    if (!activeList) return;
    await saveShoppingList({
      ...activeList,
      items: activeList.items.filter((i) => !i.checked),
    });
  };

  const handleStartEdit = (item: ShoppingItem) => {
    setEditingItemId(item.id);
    setEditName(item.name);
    setEditAmount(item.amount);
  };

  const handleSaveEdit = async (itemId: string) => {
    if (!activeList || !editName.trim()) return;
    const nextItems = activeList.items.map((item) =>
      item.id === itemId
        ? { ...item, name: editName.trim(), amount: editAmount.trim() || 'q.b.' }
        : item
    );
    await saveShoppingList({ ...activeList, items: nextItems });
    setEditingItemId(null);
  };

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newListName.trim();
    if (!title) return;
    const now = new Date().toISOString();
    const created: ShoppingListDoc = {
      id: `list_${Date.now()}`,
      userId: profile.uid,
      name: title,
      items: [],
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    await saveShoppingList(created);
    setSelectedListId(created.id);
    setNewListName('');
  };

  const handleToggleArchive = async (list: ShoppingListDoc) => {
    await saveShoppingList({ ...list, isArchived: !list.isArchived });
  };

  const handleReuseList = async (source: ShoppingListDoc) => {
    const now = new Date().toISOString();
    const cloned: ShoppingListDoc = {
      id: `list_${Date.now()}`,
      userId: profile.uid,
      name: `${source.name} (Reutilizada)`,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
      items: source.items.map((item, idx) => ({
        ...item,
        id: `reused_${Date.now()}_${idx}`,
        checked: false,
      })),
    };
    await saveShoppingList(cloned);
    setSelectedListId(cloned.id);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Smart Shopping List
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Produtos organizados por categoria, gerados a partir das tuas receitas, plano semanal ou
            adicionados manualmente.
          </p>
        </div>

        {activeList && (
          <div className="text-xs font-mono tabular-nums text-zinc-300 bg-[#111215] border border-white/10 px-3.5 py-2 rounded-lg self-start">
            Comprados: <span className="text-[#A3E635] font-semibold">{checkedCount}</span> /{' '}
            {totalCount}
          </div>
        )}
      </div>

      {/* Lists Switcher + New List Creator */}
      <div className="bg-[#111215] border border-white/10 rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {shoppingLists.map((list) => {
            const isSelected = activeList?.id === list.id;
            return (
              <button
                key={list.id}
                type="button"
                onClick={() => setSelectedListId(list.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#A3E635] border-[#A3E635] text-black font-semibold'
                    : 'bg-zinc-950 border-white/10 text-zinc-300 hover:border-white/25'
                }`}
              >
                {list.name} {list.isArchived ? '(Arquivada)' : ''} ({list.items.length})
              </button>
            );
          })}
        </div>

        <form onSubmit={handleCreateList} className="flex flex-wrap gap-2 items-center">
          <input
            type="text"
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            placeholder="Nome de nova lista (ex: Compras fim de semana)..."
            className="flex-1 min-w-[200px] px-3 py-2 text-xs bg-zinc-950 border border-white/10 rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#A3E635]"
          />
          <button
            type="submit"
            disabled={!newListName.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5 text-[#A3E635]" aria-hidden="true" />
            Criar lista
          </button>
        </form>
      </div>

      {activeList && (
        <>
          {/* Add Item Form + Actions */}
          <div className="bg-[#111215] border border-white/10 rounded-2xl p-5 space-y-4">
            <form onSubmit={handleAddItem} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                placeholder="Adicionar produto manualmente (ex: Espinafres frescos)..."
                className="sm:col-span-5 px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#A3E635]"
              />
              <input
                type="text"
                value={newItemAmount}
                onChange={(e) => setNewItemAmount(e.target.value)}
                placeholder="Quantidade (ex: 200 g)"
                className="sm:col-span-3 px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#A3E635]"
              />
              <select
                value={newItemCategory}
                onChange={(e) => setNewItemCategory(e.target.value as 'auto' | ShoppingCategory)}
                aria-label="Categoria do produto"
                className="sm:col-span-2 px-3 py-2.5 text-xs bg-zinc-950 border border-white/10 rounded-lg text-zinc-200 focus:outline-none focus:border-[#A3E635]"
              >
                <option value="auto">Auto-categoria</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!newItemName.trim()}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Adicionar
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleReuseList(activeList)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-950 border border-white/10 text-zinc-200 rounded-lg hover:bg-zinc-900 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#A3E635]" aria-hidden="true" />
                  Reutilizar lista (desmarcar tudo em nova)
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleArchive(activeList)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-950 border border-white/10 text-zinc-300 rounded-lg hover:bg-zinc-900 cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                  {activeList.isArchived ? 'Reativar lista' : 'Arquivar lista'}
                </button>
              </div>

              <div className="flex items-center gap-2">
                {checkedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleClearChecked}
                    className="px-3 py-1.5 text-zinc-300 hover:text-white bg-zinc-950 border border-white/10 rounded-lg cursor-pointer"
                  >
                    Limpar comprados ({checkedCount})
                  </button>
                )}
                {shoppingLists.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteShoppingList(activeList.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-red-300 bg-red-950/30 border border-red-500/25 rounded-lg hover:bg-red-950/60 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Eliminar lista
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Categorized Items */}
          {totalCount === 0 ? (
            <div className="bg-[#111215] border border-white/10 rounded-2xl p-10 text-center space-y-2">
              <ShoppingCart className="w-8 h-8 text-zinc-500 mx-auto" aria-hidden="true" />
              <p className="text-sm text-zinc-400">
                Esta lista está vazia. Adiciona produtos acima ou envia ingredientes a partir das
                Receitas e do Planeador Semanal.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {CATEGORIES.map((category) => {
                const items = groupedItems[category];
                if (items.length === 0) return null;

                return (
                  <div
                    key={category}
                    className="bg-[#111215] border border-white/10 rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                      <h3 className="font-display text-sm font-semibold text-white">{category}</h3>
                      <span className="text-xs font-mono text-zinc-400">
                        {items.filter((i) => i.checked).length}/{items.length}
                      </span>
                    </div>

                    <ul className="space-y-2">
                      {items.map((item) => {
                        const isEditing = editingItemId === item.id;
                        return (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-zinc-950 border border-white/5"
                          >
                            {isEditing ? (
                              <div className="flex-1 flex items-center gap-2">
                                <input
                                  type="text"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  className="flex-1 px-2 py-1 text-xs bg-[#111215] border border-white/15 rounded text-white"
                                />
                                <input
                                  type="text"
                                  value={editAmount}
                                  onChange={(e) => setEditAmount(e.target.value)}
                                  className="w-20 px-2 py-1 text-xs bg-[#111215] border border-white/15 rounded text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveEdit(item.id)}
                                  aria-label="Guardar item"
                                  className="p-1.5 text-[#A3E635] hover:bg-zinc-900 rounded cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleToggleItem(item.id)}
                                  className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                                >
                                  <span
                                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                      item.checked
                                        ? 'bg-[#A3E635] border-[#A3E635] text-black'
                                        : 'border-white/25 bg-zinc-900'
                                    }`}
                                  >
                                    {item.checked && <Check className="w-3 h-3" strokeWidth={3} />}
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span
                                      className={`block text-sm truncate ${
                                        item.checked
                                          ? 'line-through text-zinc-500'
                                          : 'text-zinc-100'
                                      }`}
                                    >
                                      {item.name}
                                    </span>
                                    <span className="block text-[11px] font-mono text-zinc-400">
                                      {item.amount}
                                      {item.sourceRecipe ? ` · ${item.sourceRecipe}` : ''}
                                    </span>
                                  </span>
                                </button>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleStartEdit(item)}
                                    aria-label={`Editar ${item.name}`}
                                    className="p-1.5 text-zinc-400 hover:text-white rounded hover:bg-zinc-900 cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteItem(item.id)}
                                    aria-label={`Remover ${item.name}`}
                                    className="p-1.5 text-zinc-400 hover:text-red-400 rounded hover:bg-zinc-900 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              </>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
