import React, { useState } from 'react';
import { Send, Sparkles } from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import { analyzeEatingPatterns, askNutritionAssistant } from '../services/api';

const SUGGESTED_QUESTIONS = [
  'Que alimentos posso incluir numa refeição equilibrada?',
  'Que alimentos são fontes de proteína?',
  'Como posso melhorar a variedade da minha alimentação?',
  'Explica-me o papel dos hidratos de carbono e fibras.',
  'Que combinações de alimentos potenciam a absorção de ferro?',
];

function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const cleanLine = line.replace(/^\s*[\*\-]\s+/, '• ');
    const segments = cleanLine.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={lineIdx} className={lineIdx > 0 ? 'mt-1.5' : ''}>
        {segments.map((seg, segIdx) => {
          if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
            return (
              <strong key={segIdx} className="font-semibold text-white">
                {seg.slice(2, -2)}
              </strong>
            );
          }
          return <React.Fragment key={segIdx}>{seg}</React.Fragment>;
        })}
      </p>
    );
  });
}

export function AssistantView() {
  const { assistantMessages, appendAssistantMessage, profile, meals } = useFitAI();
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isAnalyzingPatterns, setIsAnalyzingPatterns] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isSending || isAnalyzingPatterns) return;

    setInput('');
    setError(null);
    setIsSending(true);

    try {
      await appendAssistantMessage('user', trimmed);
      const recentSummary = meals
        .slice(0, 8)
        .map((m) => `${m.mealName} (~${m.totalCalories} kcal, P ${m.totalProteinG}g)`)
        .join('; ');

      const reply = await askNutritionAssistant({
        messages: [
          ...assistantMessages.map((m) => ({ role: m.role, content: m.content })),
          { role: 'user', content: trimmed },
        ],
        userContext: {
          displayName: profile.displayName,
          allergies: profile.allergies,
          dietaryPreferences: profile.dietaryPreferences,
          wellnessGoals: profile.wellnessGoals,
          recentMealsSummary: recentSummary,
        },
      });

      await appendAssistantMessage('assistant', reply);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível contactar o AI Food Coach neste momento.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleAnalyzePatterns = async () => {
    if (isSending || isAnalyzingPatterns) return;
    setError(null);
    setIsAnalyzingPatterns(true);
    try {
      await appendAssistantMessage(
        'user',
        'Analisa os meus registos alimentares recentes, identifica padrões e dá-me recomendações educativas.'
      );
      const analysis = await analyzeEatingPatterns({
        meals,
        userContext: {
          displayName: profile.displayName,
          allergies: profile.allergies,
          dietaryPreferences: profile.dietaryPreferences,
          wellnessGoals: profile.wellnessGoals,
          dailyCalorieTarget: profile.dailyCalorieTarget,
          dailyProteinTarget: profile.dailyProteinTarget,
        },
      });
      await appendAssistantMessage('assistant', analysis);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível analisar os teus padrões alimentares neste momento.'
      );
    } finally {
      setIsAnalyzingPatterns(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendMessage(input);
  };

  const busy = isSending || isAnalyzingPatterns;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            AI Food Coach
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Explica nutrientes, sugere combinações equilibradas e analisa os padrões do teu diário
            alimentar.
          </p>
        </div>

        <button
          type="button"
          disabled={busy || meals.length === 0}
          onClick={handleAnalyzePatterns}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          {isAnalyzingPatterns ? 'A analisar padrões...' : 'Analisar padrões do meu diário'}
        </button>
      </div>

      {/* Quick Prompts */}
      <div className="space-y-2">
        <div className="text-xs font-medium text-zinc-400">Perguntas frequentes:</div>
        <div className="flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={busy}
              onClick={() => sendMessage(q)}
              className="px-3.5 py-2 text-xs font-medium text-zinc-200 bg-[#111215] border border-white/10 rounded-lg hover:border-[#A3E635]/60 hover:text-white transition-colors text-left cursor-pointer disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation Container */}
      <div className="bg-[#111215] border border-white/10 rounded-2xl flex flex-col min-h-[420px] max-h-[600px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {assistantMessages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#A3E635] text-black font-medium whitespace-pre-wrap'
                    : 'bg-zinc-900 border border-white/10 text-zinc-200'
                }`}
              >
                {msg.role === 'user' ? msg.content : renderFormattedText(msg.content)}
              </div>
            </div>
          ))}

          {busy && (
            <div className="flex justify-start">
              <div className="bg-zinc-900 border border-white/10 rounded-2xl px-4 py-3 text-xs text-zinc-400">
                {isAnalyzingPatterns
                  ? 'A analisar os registos do teu diário e identificar padrões...'
                  : 'A preparar resposta educativa...'}
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="mx-5 mb-3 px-3.5 py-2.5 text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg">
            {error}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-white/10 flex items-center gap-3"
        >
          <label htmlFor="assistant-input" className="sr-only">
            Escreve a tua pergunta nutricional
          </label>
          <input
            id="assistant-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Pergunta sobre nutrientes, combinações de alimentos ou recomendações..."
            className="flex-1 px-4 py-2.5 text-sm bg-zinc-950 border border-white/10 rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#A3E635]"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Enviar pergunta"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Enviar</span>
          </button>
        </form>
      </div>
    </div>
  );
}
