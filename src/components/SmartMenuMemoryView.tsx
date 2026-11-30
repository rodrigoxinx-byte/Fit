import React, { useState } from 'react';
import {
  BrainCircuit,
  CalendarRange,
  Check,
  ChefHat,
  FlaskConical,
  Save,
  Search,
  ShoppingCart,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import { generateSmartMenu, searchMealMemoryAI } from '../services/api';
import type {
  CustomMenuDoc,
  MealMemoryResponse,
  MealPlanDay,
  MealRecord,
  SmartRecipe,
} from '../types/fitai';
import { searchMealMemoryLocal } from '../utils/fitaiAdvanced';
import { ConfirmActionModal } from './ConfirmActionModal';

type MenusTab = 'creator' | 'memory';

export function SmartMenuMemoryView() {
  const {
    profile,
    meals,
    customMenus,
    saveCustomMenu,
    deleteCustomMenu,
    addIngredientsToActiveShoppingList,
    openCookingMode,
    openMealInSimulator,
    firebaseUser,
  } = useFitAI();

  const [tab, setTab] = useState<MenusTab>('creator');

  // Smart Menu Creator
  const [theme, setTheme] = useState('Marmitas de Trabalho Equilibradas');
  const [daysCount, setDaysCount] = useState(3);
  const [menuLoading, setMenuLoading] = useState(false);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [draftMenu, setDraftMenu] = useState<{
    title: string;
    summary: string;
    days: MealPlanDay[];
  } | null>(null);
  const [confirmSaveMenuOpen, setConfirmSaveMenuOpen] = useState(false);
  const [deleteMenuTarget, setDeleteMenuTarget] = useState<CustomMenuDoc | null>(null);
  const [savingMenu, setSavingMenu] = useState(false);
  const [menuToast, setMenuToast] = useState<string | null>(null);

  // AI Meal Memory
  const [memoryQuery, setMemoryQuery] = useState('');
  const [memoryLoading, setMemoryLoading] = useState(false);
  const [memoryError, setMemoryError] = useState<string | null>(null);
  const [memoryAI, setMemoryAI] = useState<MealMemoryResponse | null>(null);

  const localMatches = searchMealMemoryLocal(meals, memoryQuery);
  const aiMatchedRecords: MealRecord[] = memoryAI
    ? memoryAI.matchedMealIds
        .map((id) => meals.find((m) => m.id === id))
        .filter((m): m is MealRecord => Boolean(m))
    : [];

  const handleGenerateMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    setMenuLoading(true);
    setMenuError(null);
    setMenuToast(null);
    try {
      const res = await generateSmartMenu({
        theme,
        daysCount,
        allergies: profile.allergies,
        dietaryPreferences: profile.dietaryPreferences,
        dailyCalorieTarget: profile.dailyCalorieTarget,
      });
      setDraftMenu(res);
    } catch (err: unknown) {
      setMenuError(
        err instanceof Error ? err.message : 'Não foi possível criar o menu inteligente.'
      );
    } finally {
      setMenuLoading(false);
    }
  };

  const handleConfirmSaveMenu = async () => {
    if (!draftMenu) return;
    setSavingMenu(true);
    try {
      const now = new Date().toISOString();
      await saveCustomMenu({
        id: `menu_${Date.now()}`,
        userId: firebaseUser?.uid || 'guest-demo',
        title: draftMenu.title,
        theme,
        daysCount: draftMenu.days.length,
        summary: draftMenu.summary,
        days: draftMenu.days,
        createdAt: now,
        updatedAt: now,
      });
      setConfirmSaveMenuOpen(false);
      setMenuToast('Menu guardado na tua biblioteca de menus.');
    } finally {
      setSavingMenu(false);
    }
  };

  const handleExportMenuShopping = async (days: MealPlanDay[], sourceTitle: string) => {
    const allIngs = days.flatMap((d) => d.slots.flatMap((s) => s.ingredients));
    if (allIngs.length === 0) return;
    await addIngredientsToActiveShoppingList(allIngs, sourceTitle);
    setMenuToast(`Ingredientes de "${sourceTitle}" adicionados à Lista de Compras.`);
  };

  const handleSearchMemoryAI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memoryQuery.trim() || meals.length === 0) return;
    setMemoryLoading(true);
    setMemoryError(null);
    try {
      const res = await searchMealMemoryAI({
        query: memoryQuery.trim(),
        mealsIndex: meals.slice(0, 40).map((m) => ({
          id: m.id,
          mealName: m.mealName,
          mealCategory: m.mealCategory,
          analyzedAt: m.analyzedAt,
          totalCalories: m.totalCalories,
          totalProteinG: m.totalProteinG,
          totalCarbsG: m.totalCarbsG,
          totalFatG: m.totalFatG,
          totalFiberG: m.totalFiberG,
          foods: m.foods.map((f) => f.name),
        })),
      });
      setMemoryAI(res);
    } catch (err: unknown) {
      setMemoryError(
        err instanceof Error ? err.message : 'Erro ao consultar o AI Meal Memory.'
      );
    } finally {
      setMemoryLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Smart Menu Creator & AI Meal Memory
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Cria menus temáticos para vários dias com exportação para compras ou pesquisa o teu
            histórico alimentar em linguagem natural.
          </p>
        </div>

        <div className="inline-flex bg-[#111215] border border-white/10 rounded-xl p-1 gap-1 self-start shrink-0">
          <button
            type="button"
            onClick={() => setTab('creator')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
              tab === 'creator' ? 'bg-[#A3E635] text-black' : 'text-zinc-300 hover:text-white'
            }`}
          >
            <CalendarRange className="w-3.5 h-3.5" />
            Smart Menu Creator
          </button>
          <button
            type="button"
            onClick={() => setTab('memory')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
              tab === 'memory' ? 'bg-[#A3E635] text-black' : 'text-zinc-300 hover:text-white'
            }`}
          >
            <BrainCircuit className="w-3.5 h-3.5" />
            AI Meal Memory ({meals.length})
          </button>
        </div>
      </div>

      {tab === 'creator' && (
        <div className="space-y-6">
          <form
            onSubmit={handleGenerateMenu}
            className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="sm:col-span-3">
                <label htmlFor="menu-theme" className="block text-xs text-zinc-400 mb-1">
                  Objetivo ou tema do menu
                </label>
                <input
                  id="menu-theme"
                  type="text"
                  required
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
                />
              </div>
              <div>
                <label htmlFor="menu-days" className="block text-xs text-zinc-400 mb-1">
                  Duração (dias)
                </label>
                <select
                  id="menu-days"
                  value={daysCount}
                  onChange={(e) => setDaysCount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
                >
                  {[2, 3, 4, 5, 7].map((d) => (
                    <option key={d} value={d}>
                      {d} dias
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {[
                  'Marmitas de Trabalho Equilibradas',
                  'Jantares Rápidos em Família',
                  'Alta Proteína & Recuperação',
                  'Menu Económico de Outono',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTheme(preset)}
                    className="px-2.5 py-1 text-xs bg-zinc-950 border border-white/10 text-zinc-300 rounded-lg hover:border-[#A3E635] cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={menuLoading}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {menuLoading ? 'A gerar menu...' : 'Criar Smart Menu'}
              </button>
            </div>

            {menuError && (
              <div className="text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg px-4 py-2">
                {menuError}
              </div>
            )}
          </form>

          {menuToast && (
            <div className="px-4 py-3 rounded-xl bg-zinc-900 border border-[#A3E635]/40 text-xs text-[#A3E635] flex items-center gap-2">
              <Check className="w-4 h-4" />
              {menuToast}
            </div>
          )}

          {draftMenu && (
            <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-white">{draftMenu.title}</h3>
                  <p className="text-xs text-zinc-400 mt-1">{draftMenu.summary}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleExportMenuShopping(draftMenu.days, draftMenu.title)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:border-[#A3E635] cursor-pointer"
                  >
                    <ShoppingCart className="w-3.5 h-3.5 text-[#A3E635]" />
                    Exportar Compras
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmSaveMenuOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Guardar Menu
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {draftMenu.days.map((day) => (
                  <div
                    key={day.dayKey}
                    className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-3"
                  >
                    <div className="font-display text-sm font-bold text-[#A3E635]">
                      {day.dayLabel}
                    </div>
                    <div className="space-y-2.5">
                      {day.slots.map((slot) => (
                        <div
                          key={slot.id}
                          className="p-2.5 rounded-lg bg-[#111215] border border-white/5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
                            <span>{slot.mealCategory}</span>
                            <span>~{slot.calories} kcal</span>
                          </div>
                          <div className="text-xs font-semibold text-white">{slot.title}</div>
                          <button
                            type="button"
                            onClick={() => {
                              const asRec: SmartRecipe = {
                                id: slot.id,
                                title: slot.title,
                                mealType: slot.mealCategory,
                                prepTimeMin: slot.prepTimeMin,
                                servings: 1,
                                description: `${day.dayLabel} · ${draftMenu.title}`,
                                ingredients: slot.ingredients,
                                steps: slot.steps,
                                nutritionEstimate: {
                                  calories: slot.calories,
                                  proteinG: slot.proteinG,
                                  carbsG: slot.carbsG,
                                  fatG: slot.fatG,
                                  fiberG: slot.fiberG,
                                },
                                allergenFreeNotes: [],
                              };
                              openCookingMode(asRec);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] text-[#A3E635] hover:underline cursor-pointer"
                          >
                            <ChefHat className="w-3 h-3" />
                            Preparar passo a passo
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {customMenus.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-display text-base font-semibold text-white">
                Menus Guardados ({customMenus.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {customMenus.map((m) => (
                  <div
                    key={m.id}
                    className="p-5 rounded-2xl bg-[#111215] border border-white/10 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-white">{m.title}</h4>
                        <div className="text-xs text-zinc-400">
                          {m.daysCount} dias · {m.theme}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remover menu ${m.title}`}
                        onClick={() => setDeleteMenuTarget(m)}
                        className="p-1 text-zinc-500 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-zinc-300">{m.summary}</p>
                    <button
                      type="button"
                      onClick={() => handleExportMenuShopping(m.days, m.title)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-zinc-900 border border-white/10 text-zinc-200 rounded-lg hover:border-[#A3E635] cursor-pointer"
                    >
                      <ShoppingCart className="w-3.5 h-3.5 text-[#A3E635]" />
                      Enviar ingredientes às Compras
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'memory' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSearchMemoryAI}
            className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4"
          >
            <label htmlFor="memory-query" className="block text-xs text-zinc-400">
              Pergunta sobre o teu histórico alimentar (ex: "Qual foi o meu almoço mais proteico?"
              ou "Quando comi salmão?")
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="memory-query"
                  type="text"
                  value={memoryQuery}
                  onChange={(e) => setMemoryQuery(e.target.value)}
                  placeholder="Ex: salmão, refeições com muita proteína, pequeno-almoço leve..."
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#A3E635]"
                />
              </div>
              <button
                type="submit"
                disabled={memoryLoading || !memoryQuery.trim() || meals.length === 0}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 cursor-pointer"
              >
                <BrainCircuit className="w-4 h-4" />
                {memoryLoading ? 'A pesquisar memória...' : 'Perguntar à Memória IA'}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                'Qual foi a minha refeição mais rica em proteína?',
                'Quando comi salmão ou peixe?',
                'Sugere refeições leves do meu histórico',
              ].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setMemoryQuery(q)}
                  className="px-2.5 py-1 text-xs bg-zinc-950 border border-white/10 text-zinc-300 rounded-lg hover:border-[#A3E635] cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
            {memoryError && (
              <div className="text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg px-4 py-2">
                {memoryError}
              </div>
            )}
          </form>

          {memoryAI && (
            <div className="bg-[#111215] border border-[#A3E635]/40 rounded-2xl p-6 space-y-3">
              <div className="text-xs font-mono uppercase text-[#A3E635]">
                Resposta AI Meal Memory
              </div>
              <p className="text-sm text-white leading-relaxed">{memoryAI.answer}</p>
              {memoryAI.highlights.length > 0 && (
                <ul className="space-y-1 text-xs text-zinc-300 pt-2 border-t border-white/10">
                  {memoryAI.highlights.map((h, i) => (
                    <li key={i}>• {h}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="space-y-3">
            <h3 className="font-display text-base font-semibold text-white">
              {memoryAI && aiMatchedRecords.length > 0
                ? `Refeições identificadas pela IA (${aiMatchedRecords.length})`
                : `Correspondências diretas no histórico (${localMatches.length})`}
            </h3>
            {(memoryAI && aiMatchedRecords.length > 0 ? aiMatchedRecords : localMatches).length ===
            0 ? (
              <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 text-xs text-zinc-400">
                Nenhuma refeição correspondente encontrada no histórico para esta pesquisa.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(memoryAI && aiMatchedRecords.length > 0 ? aiMatchedRecords : localMatches).map(
                  (m) => (
                    <div
                      key={m.id}
                      className="p-4 rounded-xl bg-[#111215] border border-white/10 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                          <span>{m.mealCategory}</span>
                          <span className="font-mono">
                            {new Date(m.analyzedAt).toLocaleDateString('pt-PT')}
                          </span>
                        </div>
                        <h4 className="font-display text-base font-bold text-white mt-0.5">
                          {m.mealName}
                        </h4>
                        <div className="font-mono text-xs text-[#A3E635] mt-1">
                          ~{m.totalCalories} kcal · P {m.totalProteinG}g · HC {m.totalCarbsG}g · G{' '}
                          {m.totalFatG}g
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openMealInSimulator(m)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-900 border border-white/10 text-zinc-200 rounded-lg hover:border-[#A3E635] cursor-pointer"
                      >
                        <FlaskConical className="w-3.5 h-3.5 text-[#A3E635]" />
                        Abrir no Meal Simulator
                      </button>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmActionModal
        open={confirmSaveMenuOpen}
        title="Guardar Smart Menu"
        description={
          draftMenu
            ? `Queres guardar "${draftMenu.title}" (${draftMenu.days.length} dias) na tua coleção de menus?`
            : ''
        }
        confirmLabel="Guardar menu"
        loading={savingMenu}
        onConfirm={handleConfirmSaveMenu}
        onCancel={() => setConfirmSaveMenuOpen(false)}
      />

      <ConfirmActionModal
        open={Boolean(deleteMenuTarget)}
        title="Apagar menu guardado"
        description={
          deleteMenuTarget
            ? `Queres eliminar "${deleteMenuTarget.title}" dos teus menus guardados?`
            : ''
        }
        confirmLabel="Apagar menu"
        tone="danger"
        onConfirm={async () => {
          if (deleteMenuTarget) {
            await deleteCustomMenu(deleteMenuTarget.id);
            setDeleteMenuTarget(null);
          }
        }}
        onCancel={() => setDeleteMenuTarget(null)}
      />
    </div>
  );
}
