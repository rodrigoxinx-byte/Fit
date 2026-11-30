import React, { useEffect, useRef, useState } from 'react';
import { Bell, BellRing, Check, LogIn, LogOut, Plus, ShieldCheck, Upload, X } from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import { GENERATED_IMAGES } from '../data/seedData';
import type { NotificationSettings, UserProfile } from '../types/fitai';
import { compressImageToJpeg } from '../utils/imageHelper';
import { MealImage } from './MealImage';

export function ProfileView() {
  const {
    profile,
    saveProfile,
    firebaseUser,
    signInWithGoogle,
    signOutUser,
    authError,
    meals,
    settings,
    saveSettings,
    triggerNotificationPreview,
    setActiveSection,
  } = useFitAI();

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [form, setForm] = useState<UserProfile>(profile);
  const [notifSavedOk, setNotifSavedOk] = useState(false);
  const [browserPermStatus, setBrowserPermStatus] = useState<string>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return window.Notification.permission;
    }
    return 'unsupported';
  });
  const [newPref, setNewPref] = useState('');
  const [newAllergy, setNewAllergy] = useState('');
  const [newGoal, setNewGoal] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const compressed = await compressImageToJpeg(file, 360, 0.72);
      if (compressed.dataUrl.length <= 140000) {
        setForm((prev) => ({ ...prev, photoUrl: compressed.dataUrl }));
      } else {
        setError('A imagem de perfil é demasiado pesada mesmo após compressão.');
      }
    } catch {
      setError('Não foi possível carregar a fotografia de perfil.');
    }
  };

  const addTag = (
    field: 'dietaryPreferences' | 'allergies' | 'wellnessGoals',
    value: string,
    clear: () => void
  ) => {
    const clean = value.trim();
    if (!clean) return;
    setForm((prev) => {
      if (prev[field].includes(clean)) return prev;
      return { ...prev, [field]: [...prev[field], clean] };
    });
    clear();
  };

  const removeTag = (
    field: 'dietaryPreferences' | 'allergies' | 'wellnessGoals',
    value: string
  ) => {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].filter((item) => item !== value),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedOk(false);
    setIsSaving(true);
    try {
      await saveProfile(form);
      setSavedOk(true);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível guardar as alterações do perfil.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Perfil do Utilizador
        </h2>
        <p className="text-sm text-zinc-400 mt-1">
          Gere a tua conta privada, preferências alimentares, alergias e metas de bem-estar.
        </p>
      </div>

      {/* Authentication & Privacy Card */}
      <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#A3E635]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            {firebaseUser ? 'Sessão autenticada e sincronizada na nuvem' : 'Histórico guardado automaticamente neste dispositivo'}
          </div>
          <div className="text-sm text-white font-medium">
            {firebaseUser
              ? `Ligado como ${firebaseUser.email || profile.email}`
              : 'Os teus registos ficam guardados mesmo quando sais. Entra com Google para sincronizar também entre dispositivos.'}
          </div>
          <p className="text-xs text-zinc-400">
            Histórico pessoal: {meals.length} refeições registadas · Dados acessíveis apenas pela
            tua conta.
          </p>
        </div>

        <div className="shrink-0">
          {firebaseUser ? (
            <button
              type="button"
              onClick={() => signOutUser().catch(() => {})}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-zinc-200 bg-zinc-900 border border-white/15 rounded-lg hover:bg-zinc-800 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Terminar sessão
            </button>
          ) : (
            <button
              type="button"
              onClick={() => signInWithGoogle().catch(() => {})}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              Entrar com Google
            </button>
          )}
        </div>
      </div>

      {authError && (
        <div className="px-4 py-3 text-xs text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-xl">
          {authError}
        </div>
      )}

      {/* Profile Settings Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-6"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 pb-6 border-b border-white/10">
          <div className="w-20 h-20 rounded-full overflow-hidden border border-white/15 shrink-0">
            <MealImage
              src={form.photoUrl || GENERATED_IMAGES.defaultAvatar}
              alt={form.displayName}
              className="w-full h-full"
            />
          </div>
          <div className="space-y-2">
            <div className="text-sm font-semibold text-white">Fotografia de perfil</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:bg-zinc-800 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Carregar fotografia
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleAvatarUpload(e.target.files?.[0])}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="profile-name" className="block text-xs font-medium text-zinc-400 mb-1.5">
              Nome completo
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
            />
          </div>
          <div>
            <label htmlFor="profile-age" className="block text-xs font-medium text-zinc-400 mb-1.5">
              Idade
            </label>
            <input
              id="profile-age"
              type="number"
              min={13}
              max={120}
              value={form.age ?? ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  age: e.target.value ? Number(e.target.value) : undefined,
                })
              }
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
            />
          </div>
        </div>

        {/* Preferences */}
        <div className="space-y-2.5 pt-2 border-t border-white/10">
          <label htmlFor="new-pref" className="block text-xs font-medium text-zinc-400">
            Preferências alimentares
          </label>
          <div className="flex flex-wrap gap-2">
            {form.dietaryPreferences.map((pref) => (
              <button
                key={pref}
                type="button"
                onClick={() => removeTag('dietaryPreferences', pref)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-zinc-900 border border-white/15 rounded-lg text-zinc-200 hover:border-red-400/50 cursor-pointer"
              >
                <span>{pref}</span>
                <X className="w-3 h-3 text-zinc-500" aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className="flex gap-2 max-w-md">
            <input
              id="new-pref"
              type="text"
              value={newPref}
              onChange={(e) => setNewPref(e.target.value)}
              placeholder="Ex: Vegetariana, Mediterrânica..."
              className="flex-1 px-3 py-2 text-xs bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
            />
            <button
              type="button"
              onClick={() => addTag('dietaryPreferences', newPref, () => setNewPref(''))}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:bg-zinc-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Adicionar
            </button>
          </div>
        </div>

        {/* Allergies */}
        <div className="space-y-2.5 pt-2 border-t border-white/10">
          <label htmlFor="new-allergy" className="block text-xs font-medium text-zinc-400">
            Alergias ou intolerâncias (usadas nos alertas do scanner e receitas)
          </label>
          <div className="flex flex-wrap gap-2">
            {form.allergies.map((allergy) => (
              <button
                key={allergy}
                type="button"
                onClick={() => removeTag('allergies', allergy)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-amber-950/40 border border-amber-500/30 rounded-lg text-amber-200 hover:border-red-400/50 cursor-pointer"
              >
                <span>{allergy}</span>
                <X className="w-3 h-3 text-amber-400" aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className="flex gap-2 max-w-md">
            <input
              id="new-allergy"
              type="text"
              value={newAllergy}
              onChange={(e) => setNewAllergy(e.target.value)}
              placeholder="Ex: Amendoim, Lactose, Glúten..."
              className="flex-1 px-3 py-2 text-xs bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
            />
            <button
              type="button"
              onClick={() => addTag('allergies', newAllergy, () => setNewAllergy(''))}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:bg-zinc-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Adicionar
            </button>
          </div>
        </div>

        {/* Wellness Goals */}
        <div className="space-y-2.5 pt-2 border-t border-white/10">
          <label htmlFor="new-goal" className="block text-xs font-medium text-zinc-400">
            Objetivos gerais de bem-estar
          </label>
          <div className="flex flex-wrap gap-2">
            {form.wellnessGoals.map((goal) => (
              <button
                key={goal}
                type="button"
                onClick={() => removeTag('wellnessGoals', goal)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-zinc-900 border border-white/15 rounded-lg text-zinc-200 cursor-pointer"
              >
                <span>{goal}</span>
                <X className="w-3 h-3 text-zinc-500" aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className="flex gap-2 max-w-md">
            <input
              id="new-goal"
              type="text"
              value={newGoal}
              onChange={(e) => setNewGoal(e.target.value)}
              placeholder="Ex: Mais energia, Equilíbrio proteico..."
              className="flex-1 px-3 py-2 text-xs bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
            />
            <button
              type="button"
              onClick={() => addTag('wellnessGoals', newGoal, () => setNewGoal(''))}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:bg-zinc-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Adicionar
            </button>
          </div>
        </div>

        {/* Daily Reference Targets */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-white/10">
          <div>
            <label htmlFor="target-kcal" className="block text-xs text-zinc-400 mb-1">
              Referência kcal/dia
            </label>
            <input
              id="target-kcal"
              type="number"
              min={800}
              max={10000}
              value={form.dailyCalorieTarget}
              onChange={(e) =>
                setForm({ ...form, dailyCalorieTarget: Number(e.target.value) || 2100 })
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-zinc-950 border border-white/10 rounded-lg text-white"
            />
          </div>
          <div>
            <label htmlFor="target-prot" className="block text-xs text-zinc-400 mb-1">
              Proteína (g/dia)
            </label>
            <input
              id="target-prot"
              type="number"
              min={10}
              max={600}
              value={form.dailyProteinTarget}
              onChange={(e) =>
                setForm({ ...form, dailyProteinTarget: Number(e.target.value) || 130 })
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-zinc-950 border border-white/10 rounded-lg text-white"
            />
          </div>
          <div>
            <label htmlFor="target-carbs" className="block text-xs text-zinc-400 mb-1">
              Hidratos (g/dia)
            </label>
            <input
              id="target-carbs"
              type="number"
              min={10}
              max={1000}
              value={form.dailyCarbsTarget}
              onChange={(e) =>
                setForm({ ...form, dailyCarbsTarget: Number(e.target.value) || 230 })
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-zinc-950 border border-white/10 rounded-lg text-white"
            />
          </div>
          <div>
            <label htmlFor="target-fat" className="block text-xs text-zinc-400 mb-1">
              Gordura (g/dia)
            </label>
            <input
              id="target-fat"
              type="number"
              min={10}
              max={400}
              value={form.dailyFatTarget}
              onChange={(e) =>
                setForm({ ...form, dailyFatTarget: Number(e.target.value) || 70 })
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-zinc-950 border border-white/10 rounded-lg text-white"
            />
          </div>
        </div>

        {error && (
          <div className="px-4 py-2.5 text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-3">
            {savedOk && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A3E635]">
                <Check className="w-4 h-4" aria-hidden="true" />
                Perfil atualizado com sucesso
              </span>
            )}
            <button
              type="button"
              onClick={() => setActiveSection('diary')}
              className="text-xs text-zinc-400 hover:text-white underline cursor-pointer"
            >
              Consultar Diário pessoal ({meals.length})
            </button>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {isSaving ? 'A guardar...' : 'Guardar perfil'}
          </button>
        </div>
      </form>

      {/* Smart Notifications Card */}
      <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#A3E635]">
              <Bell className="w-4 h-4" aria-hidden="true" />
              Notificações Inteligentes (Opcionais)
            </div>
            <h3 className="font-display text-lg font-semibold text-white mt-1">
              Lembretes de refeições, água e resumos
            </h3>
          </div>

          <div className="flex flex-wrap gap-2">
            {browserPermStatus !== 'granted' && browserPermStatus !== 'unsupported' && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    const perm = await window.Notification.requestPermission();
                    setBrowserPermStatus(perm);
                  } catch {
                    setBrowserPermStatus('denied');
                  }
                }}
                className="px-3 py-1.5 text-xs font-medium bg-zinc-900 border border-white/15 text-zinc-200 rounded-lg hover:bg-zinc-800 cursor-pointer"
              >
                Permitir no navegador
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                triggerNotificationPreview(
                  'Lembrete FitAI',
                  'Hora de registar a tua próxima refeição equilibrada ou copo de água!',
                  'scanner'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-950 border border-[#A3E635]/40 text-[#A3E635] rounded-lg hover:bg-zinc-900 cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
              Testar lembrete
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(
            [
              {
                key: 'mealRemindersEnabled',
                label: 'Lembretes para registar refeições',
                desc: 'Notificações nos horários configurados de pequeno-almoço, almoço e jantar.',
              },
              {
                key: 'waterRemindersEnabled',
                label: 'Lembretes de hidratação',
                desc: `Aviso periódico a cada ${settings.notifications.waterIntervalHours}h para beber água.`,
              },
              {
                key: 'weeklySummaryEnabled',
                label: 'Resumo semanal de progresso',
                desc: 'Destaque semanal com médias de macronutrientes e variedade alimentar.',
              },
              {
                key: 'recipeSuggestionsEnabled',
                label: 'Sugestões de receitas e planeamento',
                desc: 'Ideias rápidas alinhadas com as tuas preferências e alergias.',
              },
            ] as Array<{ key: keyof NotificationSettings; label: string; desc: string }>
          ).map((item) => {
            const active = Boolean(settings.notifications[item.key]);
            return (
              <button
                key={item.key}
                type="button"
                onClick={async () => {
                  const next = {
                    ...settings,
                    notifications: {
                      ...settings.notifications,
                      [item.key]: !active,
                    },
                  };
                  await saveSettings(next);
                  setNotifSavedOk(true);
                  window.setTimeout(() => setNotifSavedOk(false), 2000);
                }}
                className={`p-4 rounded-xl border text-left flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#A3E635]/10 border-[#A3E635]/40'
                    : 'bg-zinc-950 border-white/10 hover:border-white/25'
                }`}
              >
                <div>
                  <div className="text-sm font-medium text-white">{item.label}</div>
                  <div className="text-xs text-zinc-400 mt-0.5">{item.desc}</div>
                </div>
                <span
                  className={`px-2 py-0.5 text-[11px] font-mono rounded ${
                    active ? 'bg-[#A3E635] text-black font-semibold' : 'bg-zinc-900 text-zinc-400'
                  }`}
                >
                  {active ? 'ON' : 'OFF'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Meal Times & Water Interval */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-white/10">
          <div>
            <label htmlFor="notif-bfast" className="block text-xs text-zinc-400 mb-1">
              Pequeno-almoço
            </label>
            <input
              id="notif-bfast"
              type="time"
              value={settings.notifications.breakfastTime}
              onChange={(e) =>
                saveSettings({
                  ...settings,
                  notifications: { ...settings.notifications, breakfastTime: e.target.value },
                })
              }
              className="w-full px-3 py-1.5 text-xs font-mono bg-zinc-950 border border-white/10 rounded-lg text-white"
            />
          </div>
          <div>
            <label htmlFor="notif-lunch" className="block text-xs text-zinc-400 mb-1">
              Almoço
            </label>
            <input
              id="notif-lunch"
              type="time"
              value={settings.notifications.lunchTime}
              onChange={(e) =>
                saveSettings({
                  ...settings,
                  notifications: { ...settings.notifications, lunchTime: e.target.value },
                })
              }
              className="w-full px-3 py-1.5 text-xs font-mono bg-zinc-950 border border-white/10 rounded-lg text-white"
            />
          </div>
          <div>
            <label htmlFor="notif-dinner" className="block text-xs text-zinc-400 mb-1">
              Jantar
            </label>
            <input
              id="notif-dinner"
              type="time"
              value={settings.notifications.dinnerTime}
              onChange={(e) =>
                saveSettings({
                  ...settings,
                  notifications: { ...settings.notifications, dinnerTime: e.target.value },
                })
              }
              className="w-full px-3 py-1.5 text-xs font-mono bg-zinc-950 border border-white/10 rounded-lg text-white"
            />
          </div>
          <div>
            <label htmlFor="notif-water-int" className="block text-xs text-zinc-400 mb-1">
              Água (horas)
            </label>
            <select
              id="notif-water-int"
              value={settings.notifications.waterIntervalHours}
              onChange={(e) =>
                saveSettings({
                  ...settings,
                  notifications: {
                    ...settings.notifications,
                    waterIntervalHours: Number(e.target.value) || 2,
                  },
                })
              }
              className="w-full px-3 py-1.5 text-xs font-mono bg-zinc-950 border border-white/10 rounded-lg text-white"
            >
              {[1, 2, 3, 4, 6].map((h) => (
                <option key={h} value={h}>
                  A cada {h}h
                </option>
              ))}
            </select>
          </div>
        </div>

        {notifSavedOk && (
          <div className="text-xs text-[#A3E635] inline-flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            Preferências de notificação guardadas.
          </div>
        )}
      </div>
    </div>
  );
}
