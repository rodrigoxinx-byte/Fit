import { Check, Crown, Download, FileJson, ShieldCheck } from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';

const FREE_FEATURES = [
  'AI Food Scanner 2.0 com estimativas visuais por alimento',
  'Diário alimentar, metas diárias e Water Tracker',
  'Scanner de códigos de barras (Open Food Facts)',
  'AI Food Coach e Gerador de Receitas',
  'Lista de Compras inteligente e Favoritos',
];

const PREMIUM_FEATURES = [
  'Planeamento semanal automatizado ilimitado com exportação direta',
  'Análise aprofundada de padrões alimentares pelo AI Food Coach',
  'Relatórios alargados de evolução e variedade alimentar',
  'Exportação completa do histórico alimentar (CSV e JSON)',
  'Acesso prioritário a futuras integrações e coleções avançadas',
];

export function PremiumView() {
  const { meals, waterLogs, profile, settings, saveSettings } = useFitAI();

  const downloadBlob = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profileSummary: {
        displayName: profile.displayName,
        dailyCalorieTarget: profile.dailyCalorieTarget,
        dailyProteinTarget: profile.dailyProteinTarget,
      },
      meals,
      waterLogs,
    };
    downloadBlob(JSON.stringify(payload, null, 2), 'fitai-diario.json', 'application/json');
  };

  const handleExportCsv = () => {
    const header = [
      'Data',
      'Categoria',
      'Refeicao',
      'Calorias_kcal',
      'Proteina_g',
      'Hidratos_g',
      'Gordura_g',
      'Fibra_g',
    ].join(',');
    const rows = meals.map((m) =>
      [
        m.analyzedAt,
        `"${m.mealCategory}"`,
        `"${m.mealName.replace(/"/g, '""')}"`,
        m.totalCalories,
        m.totalProteinG,
        m.totalCarbsG,
        m.totalFatG,
        m.totalFiberG,
      ].join(',')
    );
    downloadBlob([header, ...rows].join('\n'), 'fitai-diario.csv', 'text/csv;charset=utf-8;');
  };

  const handleToggleWaitlist = async () => {
    await saveSettings({ ...settings, premiumWaitlist: !settings.premiumWaitlist });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            FitAI Premium
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Espaço preparado para futura subscrição avançada. Todas as funcionalidades atuais da tua
            conta continuam 100% funcionais.
          </p>
        </div>
      </div>

      {/* Transparent Payment Readiness Notice */}
      <div className="px-5 py-4 bg-[#111215] border border-[#A3E635]/40 rounded-2xl flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#A3E635] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <div className="text-sm font-semibold text-white">
            Integração de pagamentos em preparação — nenhuma cobrança real será efetuada
          </div>
          <p className="text-xs text-zinc-400">
            Esta área apresenta a arquitetura de planos FitAI Premium e permite exportar o teu diário
            e manifestar interesse para acesso antecipado sem introduzir dados bancários.
          </p>
        </div>
      </div>

      {/* Plan Comparison Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-5">
          <div>
            <div className="text-xs font-medium text-zinc-400">Plano atual</div>
            <h3 className="font-display text-xl font-bold text-white mt-1">FitAI Essencial</h3>
            <div className="font-mono text-2xl font-bold text-white mt-2">
              0 € <span className="text-xs font-normal text-zinc-500">/ mês</span>
            </div>
          </div>

          <ul className="space-y-2.5 text-sm text-zinc-300">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-[#111215] border border-[#A3E635]/50 rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A3E635]">
                  <Crown className="w-4 h-4" aria-hidden="true" />
                  Em preparação
                </div>
                <h3 className="font-display text-xl font-bold text-white mt-1">FitAI Premium</h3>
                <div className="font-mono text-2xl font-bold text-white mt-2">
                  Em breve{' '}
                  <span className="text-xs font-normal text-zinc-400">
                    (sem cobrança ativa)
                  </span>
                </div>
              </div>
            </div>

            <ul className="space-y-2.5 text-sm text-zinc-200">
              {PREMIUM_FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={handleToggleWaitlist}
            className={`w-full py-2.5 px-4 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              settings.premiumWaitlist
                ? 'bg-[#A3E635]/15 border border-[#A3E635] text-[#A3E635]'
                : 'bg-[#A3E635] text-black hover:bg-[#bef264]'
            }`}
          >
            {settings.premiumWaitlist
              ? 'Registado na lista prioritária (sem cobrança)'
              : 'Manifestar interesse (acesso antecipado)'}
          </button>
        </div>
      </div>

      {/* Real History Export Tools */}
      <div className="bg-[#111215] border border-white/10 rounded-2xl p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-white">
            Exportação de dados e relatórios ({meals.length} refeições · {waterLogs.length} registos de água)
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Descarrega os teus registos reais em formato CSV ou JSON para consulta externa ou arquivo
            pessoal.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-zinc-950 border border-white/15 text-white rounded-lg hover:border-[#A3E635] cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#A3E635]" aria-hidden="true" />
            Exportar Diário (CSV)
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-zinc-950 border border-white/15 text-white rounded-lg hover:border-[#A3E635] cursor-pointer"
          >
            <FileJson className="w-4 h-4 text-[#A3E635]" aria-hidden="true" />
            Exportar Dados Completos (JSON)
          </button>
        </div>
      </div>
    </div>
  );
}
