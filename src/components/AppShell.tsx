import React, { useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Barcode,
  Bell,
  BookOpen,
  CalendarDays,
  CalendarRange,
  Camera,
  ChefHat,
  Crown,
  Droplets,
  FileBarChart2,
  FlaskConical,
  Heart,
  LayoutDashboard,
  LogIn,
  Menu,
  MessageSquare,
  Mic,
  Refrigerator,
  ShoppingCart,
  Trophy,
  User,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import type { AppSection } from '../types/fitai';
import { MealImage } from './MealImage';
import { GENERATED_IMAGES } from '../data/seedData';

interface NavEntry {
  id: AppSection;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_GROUPS: Array<{ title: string; items: NavEntry[] }> = [
  {
    title: 'Principal',
    items: [
      { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Início', icon: LayoutDashboard },
      { id: 'scanner', label: 'AI Scanner 2.0', mobileLabel: 'Scanner', icon: Camera },
      { id: 'voice', label: 'Voice Food AI', mobileLabel: 'Voz', icon: Mic },
      { id: 'diary', label: 'Diário & Timeline', mobileLabel: 'Diário', icon: BookOpen },
      { id: 'water', label: 'Water Tracker', mobileLabel: 'Água', icon: Droplets },
    ],
  },
  {
    title: 'Laboratório & IA',
    items: [
      { id: 'lab', label: 'Food Lab & Simulator', mobileLabel: 'Food Lab', icon: FlaskConical },
      { id: 'fridge', label: 'Fridge & Expiry AI', mobileLabel: 'Frigorífico', icon: Refrigerator },
      { id: 'restaurant', label: 'Restaurant AI', mobileLabel: 'Restaurante', icon: UtensilsCrossed },
      { id: 'assistant', label: 'AI Food Coach', mobileLabel: 'Coach', icon: MessageSquare },
      { id: 'insights', label: 'Relatórios & Taste AI', mobileLabel: 'Insights', icon: FileBarChart2 },
    ],
  },
  {
    title: 'Planeamento & Comunidade',
    items: [
      { id: 'planner', label: 'Meal Planner', mobileLabel: 'Plano', icon: CalendarDays },
      { id: 'menus', label: 'Smart Menu & Memory', mobileLabel: 'Menus', icon: CalendarRange },
      { id: 'recipes', label: 'Receitas & Cooking', mobileLabel: 'Receitas', icon: ChefHat },
      { id: 'shopping', label: 'Lista de Compras', mobileLabel: 'Compras', icon: ShoppingCart },
      { id: 'community', label: 'Recipe Community', mobileLabel: 'Comunidade', icon: Users },
    ],
  },
  {
    title: 'Ferramentas & Conta',
    items: [
      { id: 'challenges', label: 'Desafios & Conquistas', mobileLabel: 'Desafios', icon: Trophy },
      { id: 'barcode', label: 'Código de Barras', mobileLabel: 'Produtos', icon: Barcode },
      { id: 'compare', label: 'Comparar Alimentos', mobileLabel: 'Comparar', icon: ArrowLeftRight },
      { id: 'favorites', label: 'Favoritos', mobileLabel: 'Favoritos', icon: Heart },
      { id: 'statistics', label: 'Estatísticas', mobileLabel: 'Stats', icon: BarChart3 },
      { id: 'premium', label: 'FitAI Premium', mobileLabel: 'Premium', icon: Crown },
      { id: 'profile', label: 'Perfil & Alertas', mobileLabel: 'Perfil', icon: User },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

const SECTION_TITLES: Record<AppSection, string> = {
  landing: 'FitAI',
  dashboard: 'Dashboard',
  scanner: 'AI Food Scanner 2.0',
  diary: 'Diário Alimentar & Timeline',
  history: 'Diário Alimentar & Timeline',
  planner: 'AI Meal Planner Semanal',
  assistant: 'AI Food Coach',
  recipes: 'Gerador de Receitas IA',
  shopping: 'Smart Shopping List',
  barcode: 'Scanner de Código de Barras',
  water: 'Water Tracker · Hidratação',
  compare: 'Comparação de Alimentos',
  favorites: 'Favoritos & Coleções',
  statistics: 'Estatísticas e Progresso',
  premium: 'FitAI Premium',
  profile: 'Perfil & Notificações',
  fridge: 'Fridge AI & Food Expiry AI',
  restaurant: 'Restaurant AI',
  lab: 'Food Lab, Simulator & Swaps',
  voice: 'Voice Food AI',
  challenges: 'Food Challenges & Conquistas',
  community: 'Recipe Community',
  insights: 'Weekly AI Report, Detective & Taste AI',
  menus: 'Smart Menu Creator & AI Meal Memory',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    activeSection,
    setActiveSection,
    profile,
    firebaseUser,
    signInWithGoogle,
    notificationsFeed,
    markAllNotificationsRead,
    dataNotice,
  } = useFitAI();

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState(false);

  const unreadCount = notificationsFeed.filter((n) => !n.read).length;

  const navigateTo = (section: AppSection) => {
    setActiveSection(section);
    setIsMobileMoreOpen(false);
    setIsNotifOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F6] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-white/10 bg-[#0C0D10]">
        <div className="h-16 px-5 border-b border-white/10 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => navigateTo('landing')}
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap cursor-pointer"
          >
            Fit<span className="text-[#A3E635]">AI</span>
          </button>
        </div>

        <div className="p-4 shrink-0">
          <button
            type="button"
            onClick={() => navigateTo('scanner')}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
            Analisar Refeição
          </button>
        </div>

        <nav aria-label="Navegação principal" className="flex-1 px-3 py-1 space-y-4 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                {group.title}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  activeSection === item.id ||
                  (item.id === 'diary' && activeSection === 'history');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-zinc-800/90 text-white'
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#A3E635]' : 'text-zinc-500'}`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3 shrink-0">
          <button
            type="button"
            onClick={() => navigateTo('profile')}
            className="w-full flex items-center gap-3 text-left p-1.5 rounded-lg hover:bg-zinc-900 transition-colors cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full overflow-hidden border border-white/15 shrink-0">
              <MealImage
                src={profile.photoUrl || GENERATED_IMAGES.defaultAvatar}
                alt={profile.displayName}
                className="w-full h-full"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-white truncate">{profile.displayName}</div>
              <div className="text-xs text-zinc-400 truncate">
                {firebaseUser ? 'Sincronizado na nuvem' : 'Guardado neste dispositivo'}
              </div>
            </div>
          </button>

          {!firebaseUser && (
            <button
              type="button"
              onClick={() => signInWithGoogle().catch(() => {})}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-zinc-200 bg-zinc-900 border border-white/10 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-[#A3E635]" aria-hidden="true" />
              Iniciar sessão Google
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen pb-20 lg:pb-0">
        {/* Top contextual bar */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-8 border-b border-white/10 bg-[#09090B]/90 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigateTo('landing')}
              className="lg:hidden font-display text-lg font-bold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              Fit<span className="text-[#A3E635]">AI</span>
            </button>
            <span className="lg:hidden text-zinc-600" aria-hidden="true">
              /
            </span>
            <h1 className="font-display text-sm sm:text-base font-semibold text-white truncate">
              {SECTION_TITLES[activeSection]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            {/* Notification Bell Center */}
            <button
              type="button"
              aria-label="Centro de notificações"
              onClick={() => setIsNotifOpen((prev) => !prev)}
              className="relative p-2 rounded-lg border border-white/10 bg-zinc-900 text-zinc-300 hover:text-white cursor-pointer"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#A3E635] text-black text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {isNotifOpen && (
              <div className="absolute right-0 top-12 w-80 max-w-[90vw] bg-[#111215] border border-white/15 rounded-xl shadow-2xl p-4 space-y-3 z-50">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Notificações FitAI</span>
                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] text-[#A3E635] hover:underline cursor-pointer"
                      >
                        Marcar lidas
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsNotifOpen(false)}
                      aria-label="Fechar notificações"
                      className="text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {notificationsFeed.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        if (n.targetSection) navigateTo(n.targetSection);
                        else setIsNotifOpen(false);
                      }}
                      className={`w-full text-left p-2.5 rounded-lg border text-xs space-y-0.5 cursor-pointer ${
                        n.read
                          ? 'bg-zinc-950 border-white/5 text-zinc-400'
                          : 'bg-zinc-900 border-[#A3E635]/30 text-zinc-200'
                      }`}
                    >
                      <div className="font-semibold text-white">{n.title}</div>
                      <div className="text-zinc-400">{n.body}</div>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => navigateTo('profile')}
                  className="w-full py-1.5 text-[11px] text-center text-zinc-300 bg-zinc-950 border border-white/10 rounded-lg hover:text-white cursor-pointer"
                >
                  Gerir preferências de lembretes
                </button>
              </div>
            )}

            <button
              type="button"
              aria-label="Perfil"
              onClick={() => navigateTo('profile')}
              className={`lg:hidden p-2 rounded-lg border border-white/10 cursor-pointer ${
                activeSection === 'profile' ? 'text-[#A3E635] bg-zinc-800' : 'text-zinc-300 bg-zinc-900'
              }`}
            >
              <User className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigateTo('landing')}
              className="hidden sm:inline-flex text-xs font-medium text-zinc-400 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Página inicial
            </button>
          </div>
        </header>

        {dataNotice && (
          <div className="mx-4 sm:mx-8 mt-4 px-4 py-2.5 text-xs text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-lg">
            {dataNotice}
          </div>
        )}

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>

      {/* Mobile "Mais" Drawer with All Sections */}
      {isMobileMoreOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end">
          <div className="w-full bg-[#111215] border-t border-white/15 rounded-t-2xl p-5 max-h-[82vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between">
              <span className="font-display text-base font-semibold text-white">
                Todas as ferramentas FitAI
              </span>
              <button
                type="button"
                onClick={() => setIsMobileMoreOpen(false)}
                aria-label="Fechar menu"
                className="p-2 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {ALL_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  activeSection === item.id ||
                  (item.id === 'diary' && activeSection === 'history');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`flex items-center gap-2.5 p-3 rounded-xl border text-left text-xs font-medium cursor-pointer ${
                      isActive
                        ? 'bg-[#A3E635]/15 border-[#A3E635] text-white'
                        : 'bg-zinc-950 border-white/10 text-zinc-300'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#A3E635]' : 'text-zinc-400'}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegação móvel"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/10 bg-[#0C0D10]/95 backdrop-blur-md px-1 py-1.5 grid grid-cols-5 gap-1"
      >
        {(
          [
            { id: 'dashboard', label: 'Início', icon: LayoutDashboard },
            { id: 'scanner', label: 'Scanner', icon: Camera },
            { id: 'diary', label: 'Diário', icon: BookOpen },
            { id: 'planner', label: 'Plano', icon: CalendarDays },
          ] as Array<{ id: AppSection; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((item) => {
          const Icon = item.icon;
          const isActive =
            activeSection === item.id || (item.id === 'diary' && activeSection === 'history');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo(item.id)}
              className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-lg min-h-[44px] transition-colors cursor-pointer ${
                isActive ? 'text-[#A3E635]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" aria-hidden="true" />
              <span className="text-[10px] font-medium whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setIsMobileMoreOpen(true)}
          className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-lg min-h-[44px] transition-colors cursor-pointer ${
            isMobileMoreOpen ? 'text-[#A3E635]' : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Menu className="w-4 h-4 mb-0.5" aria-hidden="true" />
          <span className="text-[10px] font-medium whitespace-nowrap">Mais</span>
        </button>
      </nav>
    </div>
  );
}
