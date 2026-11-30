import React, { useMemo, useState } from 'react';
import { Bell, Check, Droplets, Plus, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFitAI } from '../context/FitAIContext';
import { aggregateWaterByDay } from '../utils/fitaiAnalytics';
import { toLocalDateKey } from '../utils/nutrition';

const QUICK_AMOUNTS = [200, 250, 500, 750];

export function WaterTrackerView() {
  const {
    waterLogs,
    addWaterLog,
    deleteWaterLog,
    settings,
    saveSettings,
    triggerNotificationPreview,
  } = useFitAI();

  const [customMl, setCustomMl] = useState('330');
  const [note, setNote] = useState('');
  const [goalDraft, setGoalDraft] = useState(String(settings.dailyWaterTargetMl));
  const [goalSaved, setGoalSaved] = useState(false);

  const todayKey = toLocalDateKey(new Date().toISOString());
  const todayLogs = useMemo(
    () => waterLogs.filter((l) => (l.dateKey || toLocalDateKey(l.loggedAt)) === todayKey),
    [waterLogs, todayKey]
  );

  const todayTotalMl = todayLogs.reduce((acc, l) => acc + (Number(l.amountMl) || 0), 0);
  const targetMl = Math.max(500, settings.dailyWaterTargetMl || 2000);
  const progressPct = Math.min(100, Math.round((todayTotalMl / targetMl) * 100));
  const remainingMl = Math.max(0, targetMl - todayTotalMl);

  const weeklySeries = useMemo(() => aggregateWaterByDay(waterLogs, new Date(), 7), [waterLogs]);

  const handleAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customMl);
    if (!Number.isFinite(val) || val < 10) return;
    await addWaterLog(val, note);
    setNote('');
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.min(6000, Math.max(500, Math.round(Number(goalDraft) || 2000)));
    await saveSettings({ ...settings, dailyWaterTargetMl: parsed });
    setGoalDraft(String(parsed));
    setGoalSaved(true);
    window.setTimeout(() => setGoalSaved(false), 2500);
  };

  const handleToggleWaterReminders = async () => {
    const nextEnabled = !settings.notifications.waterRemindersEnabled;
    await saveSettings({
      ...settings,
      notifications: {
        ...settings.notifications,
        waterRemindersEnabled: nextEnabled,
      },
    });
    if (nextEnabled) {
      triggerNotificationPreview(
        'Lembrete de hidratação ativo',
        `Iremos lembrar-te a cada ${settings.notifications.waterIntervalHours}h para beberes água.`,
        'water'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Water Tracker · Hidratação
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Regista a água consumida ao longo do dia, ajusta a tua meta diária e acompanha o teu
            histórico semanal.
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleWaterReminders}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border cursor-pointer self-start ${
            settings.notifications.waterRemindersEnabled
              ? 'bg-[#A3E635]/15 border-[#A3E635]/50 text-[#A3E635]'
              : 'bg-[#111215] border-white/15 text-zinc-300 hover:text-white'
          }`}
        >
          <Bell className="w-3.5 h-3.5" aria-hidden="true" />
          {settings.notifications.waterRemindersEnabled
            ? `Lembretes ativos (${settings.notifications.waterIntervalHours}h)`
            : 'Ativar lembretes opcionais'}
        </button>
      </div>

      {/* Progress & Quick Actions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#A3E635]">
              <Droplets className="w-4 h-4" aria-hidden="true" />
              Hidratação de hoje
            </div>
            <span className="font-mono text-xs text-zinc-400 tabular-nums">{progressPct}%</span>
          </div>

          <div className="font-mono text-3xl font-bold text-white tabular-nums">
            {todayTotalMl} ml{' '}
            <span className="text-base font-normal text-zinc-500">/ {targetMl} ml</span>
          </div>

          <div className="h-2.5 bg-zinc-900 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#A3E635] transition-[width] duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <p className="text-xs text-zinc-400">
            {remainingMl === 0
              ? 'Meta diária de hidratação atingida!'
              : `Faltam ${remainingMl} ml para atingires a tua meta diária.`}
          </p>

          {/* Quick Add Buttons */}
          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="text-xs font-medium text-zinc-300">Adição rápida:</div>
            <div className="grid grid-cols-4 gap-2">
              {QUICK_AMOUNTS.map((ml) => (
                <button
                  key={ml}
                  type="button"
                  onClick={() => addWaterLog(ml)}
                  className="py-2 px-2 text-xs font-mono font-semibold bg-zinc-950 border border-white/15 text-white rounded-lg hover:border-[#A3E635] hover:text-[#A3E635] transition-colors cursor-pointer"
                >
                  +{ml} ml
                </button>
              ))}
            </div>
          </div>

          {/* Custom Amount Form */}
          <form onSubmit={handleAddCustom} className="space-y-2 pt-2 border-t border-white/10">
            <label htmlFor="custom-water-ml" className="block text-xs font-medium text-zinc-300">
              Quantidade personalizada (ml)
            </label>
            <div className="flex gap-2">
              <input
                id="custom-water-ml"
                type="number"
                min={10}
                max={3000}
                step={10}
                value={customMl}
                onChange={(e) => setCustomMl(e.target.value)}
                className="w-28 px-3 py-2 text-sm font-mono bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
              />
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Nota (ex: Pós-treino)"
                className="flex-1 px-3 py-2 text-xs bg-zinc-950 border border-white/10 rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#A3E635]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Registar
              </button>
            </div>
          </form>

          {/* Daily Water Goal Editor */}
          <form onSubmit={handleSaveGoal} className="flex items-center gap-2 pt-2 border-t border-white/10">
            <label htmlFor="water-goal-ml" className="text-xs text-zinc-400 shrink-0">
              Meta diária (ml):
            </label>
            <input
              id="water-goal-ml"
              type="number"
              min={500}
              max={6000}
              step={100}
              value={goalDraft}
              onChange={(e) => setGoalDraft(e.target.value)}
              className="w-24 px-2.5 py-1.5 text-xs font-mono bg-zinc-950 border border-white/10 rounded-lg text-white"
            />
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-medium bg-zinc-900 border border-white/15 text-zinc-200 rounded-lg hover:bg-zinc-800 cursor-pointer"
            >
              {goalSaved ? (
                <span className="inline-flex items-center gap-1 text-[#A3E635]">
                  <Check className="w-3 h-3" /> Guardada
                </span>
              ) : (
                'Atualizar meta'
              )}
            </button>
          </form>
        </div>

        {/* Weekly Chart */}
        <div className="lg:col-span-7 bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Evolução semanal de hidratação (7 dias)
            </h3>
            <p className="text-xs text-zinc-400">
              Total diário em mililitros · Linha tracejada: meta de {targetMl} ml
            </p>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklySeries} margin={{ top: 10, right: 8, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="label" stroke="#71717A" fontSize={12} tickLine={false} />
                <YAxis stroke="#71717A" fontSize={12} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#18181B',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#fff',
                  }}
                  formatter={(val: unknown) => [`${val} ml`, 'Água']}
                />
                <ReferenceLine
                  y={targetMl}
                  stroke="#A3E635"
                  strokeDasharray="4 4"
                  strokeOpacity={0.6}
                />
                <Bar
                  dataKey="totalMl"
                  fill="#A3E635"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Today's Water Log History */}
      <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-3">
        <h3 className="font-display text-base font-semibold text-white">
          Registos de hoje ({todayLogs.length})
        </h3>
        {todayLogs.length === 0 ? (
          <p className="text-xs text-zinc-500">
            Ainda não registaste consumo de água hoje. Usa os botões rápidos acima para começar.
          </p>
        ) : (
          <div className="divide-y divide-white/10">
            {todayLogs.map((log) => (
              <div key={log.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-3">
                  <Droplets className="w-4 h-4 text-[#A3E635]" aria-hidden="true" />
                  <span className="font-mono font-semibold text-white tabular-nums">
                    +{log.amountMl} ml
                  </span>
                  {log.note && <span className="text-xs text-zinc-400">· {log.note}</span>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono text-zinc-500">
                    {new Date(log.loggedAt).toLocaleTimeString('pt-PT', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteWaterLog(log.id)}
                    aria-label="Eliminar registo de água"
                    className="p-1.5 text-zinc-400 hover:text-red-400 rounded hover:bg-zinc-900 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
