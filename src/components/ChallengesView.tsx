import React, { useState } from 'react';
import { Award, CheckCircle2, Flag, Lock, Trophy } from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import {
  evaluateAchievements,
  evaluateChallenges,
  type EvaluatedChallenge,
} from '../utils/fitaiAdvanced';
import { ConfirmActionModal } from './ConfirmActionModal';

type ChallengesTab = 'challenges' | 'achievements';

export function ChallengesView() {
  const {
    meals,
    waterLogs,
    pantryItems,
    favorites,
    challenges,
    joinChallenge,
    completeChallenge,
  } = useFitAI();

  const [tab, setTab] = useState<ChallengesTab>('challenges');
  const [confirmAction, setConfirmAction] = useState<{
    kind: 'join' | 'complete';
    challenge: EvaluatedChallenge;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const evaluatedChallenges = evaluateChallenges(meals, waterLogs, pantryItems, challenges);
  const achievements = evaluateAchievements(meals, waterLogs, favorites, pantryItems, challenges);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  const handleConfirm = async () => {
    if (!confirmAction) return;
    setSaving(true);
    try {
      if (confirmAction.kind === 'join') {
        await joinChallenge(confirmAction.challenge.key, confirmAction.challenge.title);
      } else {
        await completeChallenge(confirmAction.challenge.key, confirmAction.challenge.title);
      }
      setConfirmAction(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Desafios & Conquistas FitAI
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Progresso sincronizado em tempo real com os teus registos de refeições, hidratação e
            controlo da despensa.
          </p>
        </div>

        <div className="inline-flex bg-[#111215] border border-white/10 rounded-xl p-1 gap-1 self-start">
          <button
            type="button"
            onClick={() => setTab('challenges')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
              tab === 'challenges' ? 'bg-[#A3E635] text-black' : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            Food Challenges ({evaluatedChallenges.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('achievements')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
              tab === 'achievements' ? 'bg-[#A3E635] text-black' : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            Conquistas ({unlockedCount}/{achievements.length})
          </button>
        </div>
      </div>

      {tab === 'challenges' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {evaluatedChallenges.map((ch) => {
            const isCompleted = ch.joinedRecord?.status === 'completed';
            const isJoined = Boolean(ch.joinedRecord);

            return (
              <div
                key={ch.key}
                className="bg-[#111215] border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                        {ch.category}
                      </div>
                      <h3 className="font-display text-lg font-bold text-white mt-0.5">
                        {ch.title}
                      </h3>
                    </div>
                    {isCompleted ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#A3E635]">
                        <CheckCircle2 className="w-4 h-4" />
                        Concluído
                      </span>
                    ) : isJoined ? (
                      <span className="text-xs font-mono text-zinc-300">Ativo</span>
                    ) : null}
                  </div>

                  <p className="text-xs text-zinc-400 leading-relaxed">{ch.description}</p>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-zinc-300">
                        {ch.current} / {ch.target} {ch.unit}
                      </span>
                      <span className="text-[#A3E635] font-semibold">{ch.pct}%</span>
                    </div>
                    <div className="h-2 w-full bg-zinc-950 rounded-full overflow-hidden border border-white/5">
                      <div
                        className="h-full bg-[#A3E635] transition-all duration-300"
                        style={{ width: `${ch.pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  {isCompleted ? (
                    <div className="text-xs text-zinc-400">
                      Desafio concluído e registado no teu histórico de conquistas.
                    </div>
                  ) : !isJoined ? (
                    <button
                      type="button"
                      onClick={() => setConfirmAction({ kind: 'join', challenge: ch })}
                      className="w-full px-4 py-2 text-xs font-semibold bg-zinc-900 border border-white/15 text-white rounded-lg hover:border-[#A3E635] cursor-pointer"
                    >
                      Aceitar desafio
                    </button>
                  ) : ch.isGoalMet ? (
                    <button
                      type="button"
                      onClick={() => setConfirmAction({ kind: 'complete', challenge: ch })}
                      className="w-full px-4 py-2 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
                    >
                      Reclamar conclusão do desafio
                    </button>
                  ) : (
                    <div className="text-xs text-zinc-400">
                      Em curso — continua a registar no Diário, Água ou Despensa para completar.
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'achievements' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {achievements.map((badge) => (
            <div
              key={badge.key}
              className={`p-5 rounded-2xl border space-y-3 transition-colors ${
                badge.unlocked
                  ? 'bg-[#111215] border-[#A3E635]/40'
                  : 'bg-[#111215]/60 border-white/10 opacity-80'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                    badge.unlocked
                      ? 'bg-[#A3E635]/15 border-[#A3E635]/40 text-[#A3E635]'
                      : 'bg-zinc-950 border-white/10 text-zinc-500'
                  }`}
                >
                  {badge.unlocked ? <Award className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
                </div>
                <span
                  className={`text-[11px] font-mono ${
                    badge.unlocked ? 'text-[#A3E635]' : 'text-zinc-500'
                  }`}
                >
                  {badge.progressLabel}
                </span>
              </div>

              <div>
                <h3 className="font-display text-base font-bold text-white">{badge.title}</h3>
                <p className="text-xs text-zinc-400 mt-1 leading-relaxed">{badge.description}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(confirmAction)}
        title={
          confirmAction?.kind === 'join'
            ? 'Aceitar desafio FitAI'
            : 'Confirmar conclusão do desafio'
        }
        description={
          confirmAction
            ? confirmAction.kind === 'join'
              ? `Queres ativar o desafio "${confirmAction.challenge.title}" no teu perfil?`
              : `Atingiste a meta de "${confirmAction.challenge.title}". Queres registar a conclusão oficial?`
            : ''
        }
        confirmLabel={confirmAction?.kind === 'join' ? 'Ativar desafio' : 'Concluir desafio'}
        loading={saving}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
