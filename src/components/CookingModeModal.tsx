import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import { synthesizeCookingStepAudio } from '../services/api';
import { parseStepDurationMinutes } from '../utils/fitaiAdvanced';

export function CookingModeModal() {
  const { cookingRecipe, openCookingMode } = useFitAI();
  const [stepIdx, setStepIdx] = useState(0);
  const [servingsScale, setServingsScale] = useState(1);
  const [checkedIngs, setCheckedIngs] = useState<Record<number, boolean>>({});
  const [timerSeconds, setTimerSeconds] = useState<number>(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!cookingRecipe) return;
    setStepIdx(0);
    setServingsScale(1);
    setCheckedIngs({});
    setAudioError(null);
    const firstMin = parseStepDurationMinutes(cookingRecipe.steps[0] || '');
    setTimerSeconds(firstMin ? firstMin * 60 : 0);
    setTimerRunning(false);
  }, [cookingRecipe]);

  useEffect(() => {
    if (!cookingRecipe) return;
    const min = parseStepDurationMinutes(cookingRecipe.steps[stepIdx] || '');
    setTimerSeconds(min ? min * 60 : 0);
    setTimerRunning(false);
  }, [stepIdx, cookingRecipe]);

  useEffect(() => {
    if (!timerRunning || timerSeconds <= 0) {
      if (timerSeconds === 0 && timerRunning) setTimerRunning(false);
      return;
    }
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerSeconds]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!cookingRecipe) return null;

  const totalSteps = Math.max(1, cookingRecipe.steps.length);
  const currentStepText =
    cookingRecipe.steps[stepIdx] || 'Segue a lista de ingredientes para finalizar a preparação.';

  const formatClock = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleSpeakStep = async () => {
    setAudioError(null);
    setIsSpeaking(true);
    try {
      const textToRead = `Passo ${stepIdx + 1} de ${totalSteps}. ${currentStepText}`;
      const res = await synthesizeCookingStepAudio(textToRead);
      const audio = new Audio(`data:${res.mimeType};base64,${res.audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => setIsSpeaking(false);
      audio.onerror = () => setIsSpeaking(false);
      await audio.play();
    } catch {
      // Graceful browser SpeechSynthesis fallback if Gemini TTS unavailable
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(currentStepText);
          utter.lang = 'pt-PT';
          utter.onend = () => setIsSpeaking(false);
          window.speechSynthesis.speak(utter);
          return;
        } catch {
          // ignore
        }
      }
      setIsSpeaking(false);
      setAudioError('Não foi possível reproduzir o áudio deste passo.');
    }
  };

  const estKcal = Math.round((cookingRecipe.nutritionEstimate?.calories || 0) * servingsScale);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI Cooking Mode"
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-4xl bg-[#0C0D10] border border-white/15 rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Top bar */}
        <div className="px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#111215]">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#A3E635]">
              AI Cooking Mode · Preparação Guiada
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white mt-0.5">
              {cookingRecipe.title}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 bg-zinc-950 border border-white/10 rounded-lg p-1 text-xs">
              {[1, 2, 3, 4].map((scale) => (
                <button
                  key={scale}
                  type="button"
                  onClick={() => setServingsScale(scale)}
                  className={`px-2.5 py-1 rounded-md font-mono cursor-pointer ${
                    servingsScale === scale
                      ? 'bg-[#A3E635] text-black font-semibold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {scale}x
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => openCookingMode(null)}
              aria-label="Fechar AI Cooking Mode"
              className="p-2 rounded-lg bg-zinc-900 border border-white/10 text-zinc-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/10">
          {/* Left: Checkable Ingredients */}
          <div className="lg:col-span-4 p-5 space-y-4 bg-[#09090B]">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Ingredientes ({servingsScale}x)
              </h3>
              <span className="font-mono text-xs text-zinc-400">~{estKcal} kcal total</span>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {cookingRecipe.ingredients.map((ing, idx) => {
                const checked = Boolean(checkedIngs[idx]);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCheckedIngs((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                    className={`w-full text-left p-2.5 rounded-xl border flex items-start gap-2.5 transition-colors cursor-pointer ${
                      checked
                        ? 'bg-zinc-950/60 border-white/5 text-zinc-500 line-through'
                        : 'bg-[#111215] border-white/10 text-zinc-200 hover:border-white/25'
                    }`}
                  >
                    <span
                      className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                        checked
                          ? 'bg-[#A3E635] border-[#A3E635] text-black'
                          : 'border-white/20'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3" />}
                    </span>
                    <div className="min-w-0 text-xs">
                      <div className="font-medium text-white">{ing.name}</div>
                      <div className="text-zinc-400 font-mono mt-0.5">
                        {ing.amount} {servingsScale > 1 ? `(×${servingsScale})` : ''}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Active Step, Timer & Audio */}
          <div className="lg:col-span-8 p-6 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              {/* Progress bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
                  <span>
                    PASSO {String(stepIdx + 1).padStart(2, '0')} /{' '}
                    {String(totalSteps).padStart(2, '0')}
                  </span>
                  <span>{Math.round(((stepIdx + 1) / totalSteps) * 100)}%</span>
                </div>
                <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#A3E635] transition-all duration-300"
                    style={{ width: `${((stepIdx + 1) / totalSteps) * 100}%` }}
                  />
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-[#111215] border border-white/10 space-y-4">
                <p className="font-display text-xl sm:text-2xl font-semibold text-white leading-snug">
                  {currentStepText}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleSpeakStep}
                    disabled={isSpeaking}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:border-[#A3E635] cursor-pointer disabled:opacity-60"
                  >
                    <Volume2 className="w-4 h-4 text-[#A3E635]" aria-hidden="true" />
                    {isSpeaking ? 'A ler passo...' : 'Ouvir passo por voz'}
                  </button>
                  {audioError && <span className="text-xs text-amber-300">{audioError}</span>}
                </div>
              </div>

              {/* Built-in Step Timer */}
              <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-[#A3E635]" aria-hidden="true" />
                  <div>
                    <div className="text-xs text-zinc-400">Temporizador do passo</div>
                    <div className="font-mono text-2xl font-bold text-white tabular-nums">
                      {formatClock(timerSeconds)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {[1, 3, 5, 10].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        setTimerSeconds(mins * 60);
                        setTimerRunning(false);
                      }}
                      className="px-2.5 py-1.5 text-xs font-mono bg-[#111215] border border-white/10 rounded-lg text-zinc-300 hover:border-[#A3E635] cursor-pointer"
                    >
                      {mins}m
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={timerSeconds <= 0}
                    onClick={() => setTimerRunning((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-40 cursor-pointer"
                  >
                    {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {timerRunning ? 'Pausar' : 'Iniciar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const m = parseStepDurationMinutes(currentStepText);
                      setTimerSeconds(m ? m * 60 : 0);
                      setTimerRunning(false);
                    }}
                    aria-label="Reiniciar temporizador"
                    className="p-2 text-zinc-400 hover:text-white bg-[#111215] border border-white/10 rounded-lg cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Step Navigation */}
            <div className="flex items-center justify-between pt-4 border-t border-white/10">
              <button
                type="button"
                disabled={stepIdx === 0}
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-zinc-900 border border-white/10 text-white rounded-lg hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Passo anterior
              </button>

              {stepIdx < totalSteps - 1 ? (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => Math.min(totalSteps - 1, i + 1))}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
                >
                  Próximo passo
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openCookingMode(null)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Concluir preparação
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
