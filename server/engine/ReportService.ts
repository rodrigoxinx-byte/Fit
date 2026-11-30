import { ThinkingLevel, Type } from '@google/genai';
import { getAiClient, MODEL_TEXT, withGeminiRetry } from './geminiClient';
import { ValidationError } from './FoodVisionService';

export class ReportService {
  public async generateWeeklyReport(params: {
    metrics: unknown;
    targets?: unknown;
    mealsSample?: unknown;
  }) {
    if (!params.metrics || typeof params.metrics !== 'object') {
      throw new ValidationError('Métricas semanais em falta.', 400);
    }

    const ai = getAiClient();
    const prompt = `Gera o Relatório Semanal FitAI e análise do Nutrition Insights em português europeu (PT-PT) usando APENAS os dados reais fornecidos abaixo (nunca inventes números diferentes):
Métricas dos últimos 7 dias: ${JSON.stringify(params.metrics).slice(0, 800)}
Metas diárias do utilizador: ${JSON.stringify(params.targets || {}).slice(0, 400)}
Amostra de refeições reais registadas: ${JSON.stringify(
      Array.isArray(params.mealsSample) ? params.mealsSample.slice(0, 15) : []
    ).slice(0, 2200)}

Devolve:
- "summary": resumo executivo equilibrado e construtivo (referindo que são estimativas baseadas nos registos do diário)
- "wins": 3 conquistas positivas concretas observadas nos dados
- "focusAreas": 3 oportunidades práticas de melhoria para a próxima semana
- "patterns": 3 descobertas do Nutrition Detective (correlações entre horários, proteína, fibra, hidratação ou variedade).`;

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'És o Nutrition Insights & Weekly Analyst da FitAI. Baseias todas as observações estritamente nos registos reais fornecidos, em português europeu (PT-PT).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              wins: { type: Type.ARRAY, items: { type: Type.STRING } },
              focusAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
              patterns: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['summary', 'wins', 'focusAreas', 'patterns'],
          },
        },
      })
    );

    if (!response.text) {
      throw new Error('Não foi possível gerar o relatório semanal.');
    }
    return JSON.parse(response.text);
  }
}

export const reportService = new ReportService();
