import React, { useEffect, useRef, useState } from 'react';
import { Check, Mic, Save, Sparkles, Square, Trash2 } from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import { analyzeVoiceFood } from '../services/api';
import type { MealAnalysis, MealCategory, MealRecord } from '../types/fitai';
import { recalculateMealTotals, scaleFoodItem } from '../utils/nutrition';
import { ConfirmActionModal } from './ConfirmActionModal';

export function VoiceFoodView() {
  const { profile, saveMeal, firebaseUser, setActiveSection } = useFitAI();

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [transcriptInput, setTranscriptInput] = useState('');
  const [processing, setProcessing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [result, setResult] = useState<MealAnalysis | null>(null);

  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => setRecordingSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = String(reader.result || '');
        const comma = res.indexOf(',');
        resolve(comma >= 0 ? res.slice(comma + 1) : res);
      };
      reader.onerror = () => reject(new Error('Erro ao ler gravação de áudio.'));
      reader.readAsDataURL(blob);
    });

  const startRecording = async () => {
    setMicError(null);
    setApiError(null);
    setSavedToast(false);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicError(
        'O microfone não está disponível neste navegador. Podes escrever ou ditar diretamente na caixa de texto abaixo.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size < 100) return;

        setAudioPreviewUrl(URL.createObjectURL(blob));
        setProcessing(true);
        setApiError(null);
        try {
          const base64 = await blobToBase64(blob);
          const resp = await analyzeVoiceFood({
            audioBase64: base64,
            audioMimeType: mimeType,
            allergies: profile.allergies,
          });
          setTranscriptInput(resp.transcript);
          setResult(resp.analysis);
        } catch (err: unknown) {
          setApiError(
            err instanceof Error
              ? err.message
              : 'Não foi possível transcrever o áudio. Podes escrever o texto da refeição abaixo.'
          );
        } finally {
          setProcessing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      setRecordingSec(0);
      recorder.start();
      setIsRecording(true);
    } catch {
      setMicError(
        'Permissão de microfone recusada ou indisponível. Podes escrever a tua refeição na caixa de texto abaixo.'
      );
    }
  };

  const stopRecording = () => {
    setIsRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleAnalyzeTranscript = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transcriptInput.trim()) return;
    setProcessing(true);
    setApiError(null);
    setSavedToast(false);
    try {
      const resp = await analyzeVoiceFood({
        transcriptText: transcriptInput.trim(),
        allergies: profile.allergies,
      });
      setResult(resp.analysis);
    } catch (err: unknown) {
      setApiError(
        err instanceof Error ? err.message : 'Não foi possível interpretar a refeição descrita.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleSaveConfirmed = async () => {
    if (!result || result.foods.length === 0) return;
    setSaving(true);
    try {
      const record: MealRecord = {
        ...result,
        id: `meal_voice_${Date.now()}`,
        userId: firebaseUser?.uid || 'guest-demo',
        analyzedAt: new Date().toISOString(),
        isEdited: true,
      };
      await saveMeal(record);
      setConfirmSaveOpen(false);
      setSavedToast(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Voice Food AI
        </h2>
        <p className="text-sm text-zinc-400 mt-1">
          Fala naturalmente o que comeste (ex: "Almocei 150 g de frango grelhado com arroz e salada")
          para extrair alimentos, porções e estimativas nutricionais.
        </p>
      </div>

      <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col items-center text-center space-y-4">
          <button
            type="button"
            onClick={isRecording ? stopRecording : startRecording}
            disabled={processing}
            className={`w-20 h-20 rounded-full flex items-center justify-center border-2 transition-all cursor-pointer disabled:opacity-50 ${
              isRecording
                ? 'bg-red-500/20 border-red-400 text-red-300 animate-pulse'
                : 'bg-[#A3E635]/15 border-[#A3E635] text-[#A3E635] hover:bg-[#A3E635] hover:text-black'
            }`}
            aria-label={isRecording ? 'Parar gravação' : 'Gravar refeição por voz'}
          >
            {isRecording ? <Square className="w-7 h-7" /> : <Mic className="w-8 h-8" />}
          </button>

          <div className="space-y-1">
            <div className="font-mono text-sm font-semibold text-white">
              {isRecording
                ? `A gravar... ${String(Math.floor(recordingSec / 60)).padStart(2, '0')}:${String(recordingSec % 60).padStart(2, '0')} (clica para parar)`
                : processing
                ? 'A transcrever e estruturar alimentos com IA...'
                : 'Clica no microfone para gravar ou escreve abaixo'}
            </div>
            {audioPreviewUrl && !isRecording && (
              <audio controls src={audioPreviewUrl} className="mt-2 h-8 mx-auto" />
            )}
          </div>

          {micError && (
            <div className="max-w-lg text-xs text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-lg px-4 py-2.5">
              {micError}
            </div>
          )}
        </div>

        <form onSubmit={handleAnalyzeTranscript} className="space-y-3 pt-4 border-t border-white/10">
          <label htmlFor="voice-transcript" className="block text-xs font-medium text-zinc-400">
            Transcrição / descrição da refeição
          </label>
          <textarea
            id="voice-transcript"
            rows={3}
            value={transcriptInput}
            onChange={(e) => setTranscriptInput(e.target.value)}
            placeholder="Ex: Ao pequeno-almoço comi duas torradas de pão integral com abacate, dois ovos mexidos e um café sem açúcar."
            className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-xl text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#A3E635]"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() =>
                setTranscriptInput(
                  'Almocei um bife de frango grelhado com 150 g de arroz basmati e salada de tomate temperada com azeite.'
                )
              }
              className="text-xs text-zinc-400 hover:text-white underline cursor-pointer"
            >
              Usar exemplo rápido
            </button>
            <button
              type="submit"
              disabled={processing || !transcriptInput.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {processing ? 'A processar...' : 'Extrair alimentos e calorias'}
            </button>
          </div>
          {apiError && (
            <div className="text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg px-4 py-2">
              {apiError}
            </div>
          )}
        </form>
      </div>

      {savedToast && (
        <div className="px-4 py-3 rounded-xl bg-zinc-900 border border-[#A3E635]/40 text-xs text-[#A3E635] flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2">
            <Check className="w-4 h-4" />
            Refeição por voz registada no Diário Alimentar.
          </span>
          <button
            type="button"
            onClick={() => setActiveSection('diary')}
            className="underline font-semibold cursor-pointer"
          >
            Abrir Diário Alimentar
          </button>
        </div>
      )}

      {result && (
        <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex-1 min-w-[220px] space-y-2">
              <div className="text-xs text-zinc-400">Estimativa nutricional por voz (editável)</div>
              <input
                type="text"
                aria-label="Nome da refeição extraída"
                value={result.mealName}
                onChange={(e) => setResult({ ...result, mealName: e.target.value })}
                className="w-full px-3 py-2 text-base font-bold bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
              />
            </div>

            <div>
              <label htmlFor="voice-cat" className="block text-xs text-zinc-400 mb-1">
                Categoria
              </label>
              <select
                id="voice-cat"
                value={result.mealCategory}
                onChange={(e) =>
                  setResult({ ...result, mealCategory: e.target.value as MealCategory })
                }
                className="px-3 py-2 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#A3E635]"
              >
                <option value="Pequeno-almoço">Pequeno-almoço</option>
                <option value="Almoço">Almoço</option>
                <option value="Jantar">Jantar</option>
                <option value="Lanche">Lanche</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums text-xs">
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-zinc-400 font-sans">Calorias</div>
              <div className="text-lg font-bold text-white mt-0.5">~{result.totalCalories} kcal</div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-zinc-400 font-sans">Proteína</div>
              <div className="text-lg font-bold text-[#A3E635] mt-0.5">{result.totalProteinG} g</div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-zinc-400 font-sans">Hidratos</div>
              <div className="text-lg font-bold text-white mt-0.5">{result.totalCarbsG} g</div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-zinc-400 font-sans">Gordura</div>
              <div className="text-lg font-bold text-zinc-200 mt-0.5">{result.totalFatG} g</div>
            </div>
          </div>

          <div className="space-y-2.5">
            {result.foods.map((food) => (
              <div
                key={food.id}
                className="p-3 rounded-xl bg-zinc-950 border border-white/10 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-semibold text-white">{food.name}</div>
                  <div className="text-xs text-zinc-400 font-mono">
                    ~{food.calories} kcal · P {food.proteinG}g · HC {food.carbsG}g · G {food.fatG}g
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    aria-label={`Gramas de ${food.name}`}
                    value={food.grams}
                    onChange={(e) => {
                      const updated = result.foods.map((item) =>
                        item.id === food.id ? scaleFoodItem(item, Number(e.target.value)) : item
                      );
                      setResult({ ...result, foods: updated, ...recalculateMealTotals(updated) });
                    }}
                    className="w-20 px-2 py-1 text-xs font-mono bg-[#111215] border border-white/10 rounded text-white"
                  />
                  <span className="text-xs text-zinc-400">g</span>
                  <button
                    type="button"
                    aria-label={`Remover ${food.name}`}
                    onClick={() => {
                      const updated = result.foods.filter((item) => item.id !== food.id);
                      setResult({ ...result, foods: updated, ...recalculateMealTotals(updated) });
                    }}
                    className="p-1.5 text-zinc-500 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={result.foods.length === 0}
              onClick={() => setConfirmSaveOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Confirmar e guardar no Diário
            </button>
          </div>
        </div>
      )}

      <ConfirmActionModal
        open={confirmSaveOpen}
        title="Confirmar registo por voz"
        description={
          result
            ? `Queres guardar "${result.mealName}" (${result.foods.length} alimentos, ~${result.totalCalories} kcal estimadas) no teu Diário Alimentar?`
            : ''
        }
        confirmLabel="Guardar refeição"
        loading={saving}
        onConfirm={handleSaveConfirmed}
        onCancel={() => setConfirmSaveOpen(false)}
      />
    </div>
  );
}
