import { useState } from 'react';
import { ArrowRight, Camera, Check, Sparkles, SlidersHorizontal, ShieldCheck } from 'lucide-react';
import { useFitAI } from '../context/FitAIContext';
import { GENERATED_IMAGES } from '../data/seedData';
import { MealImage } from './MealImage';

const DEMO_FOODS = [
  { name: 'Abacate fresco', grams: '65 g', kcal: 104, protein: '1.3 g', x: '22%', y: '34%' },
  { name: 'Salmão grelhado', grams: '140 g', kcal: 290, protein: '29.4 g', x: '60%', y: '26%' },
  { name: 'Quinoa tricolor', grams: '130 g', kcal: 156, protein: '5.7 g', x: '77%', y: '58%' },
  { name: 'Edamame e tomate', grams: '90 g', kcal: 65, protein: '5.1 g', x: '45%', y: '78%' },
];

export function LandingPage() {
  const { setActiveSection, firebaseUser, signInWithGoogle } = useFitAI();
  const [demoMode, setDemoMode] = useState<'scan' | 'macros'>('scan');

  const scrollToFeatures = () => {
    const el = document.getElementById('funcionalidades');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F6]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#09090B]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveSection('landing')}
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Fit<span className="text-[#A3E635]">AI</span>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-400">
            <button
              type="button"
              onClick={() => setActiveSection('scanner')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Scanner
            </button>
            <a
              href="#funcionalidades"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Funcionalidades
            </a>
            <button
              type="button"
              onClick={() => setActiveSection('recipes')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Receitas
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('dashboard')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dashboard
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveSection('scanner')}
              className="px-4 py-2 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Analisar Refeição
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-7">
              <div className="text-xs font-medium text-[#A3E635] tracking-wide">
                Nutrição Visual · Análise por Fotografia · Estimativas Transparentes
              </div>

              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.06]"
                style={{ fontSize: 'clamp(2.35rem, 4.2vw, 3.75rem)', textWrap: 'balance' }}
              >
                Entende o que está no teu prato.
              </h1>

              <p className="text-base sm:text-lg text-zinc-400 leading-relaxed max-w-xl">
                Tira uma fotografia. A inteligência artificial identifica os alimentos e ajuda-te a
                compreender a composição nutricional da tua refeição.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveSection('scanner')}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  Analisar a minha refeição
                </button>

                <button
                  type="button"
                  onClick={scrollToFeatures}
                  className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-medium text-white bg-zinc-900 border border-white/15 rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Explorar funcionalidades
                  <ArrowRight className="w-4 h-4 text-zinc-400" aria-hidden="true" />
                </button>
              </div>

              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-400">
                <span>Identificação por alimento</span>
                <span aria-hidden="true">·</span>
                <span>Edição de porções</span>
                <span aria-hidden="true">·</span>
                <span>Alerta de alergénios</span>
              </div>
            </div>

            {/* Interactive Meal Scan Visual Demonstration */}
            <div className="lg:col-span-6 flex flex-col bg-[#111215] border border-white/10 rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-4">
                <span className="text-xs font-medium text-zinc-300 truncate">
                  Demonstração · Taça de Salmão e Quinoa
                </span>
                <div className="flex items-center gap-1 p-1 bg-zinc-900 rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => setDemoMode('scan')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      demoMode === 'scan'
                        ? 'bg-[#A3E635] text-black'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Deteção IA
                  </button>
                  <button
                    type="button"
                    onClick={() => setDemoMode('macros')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      demoMode === 'macros'
                        ? 'bg-[#A3E635] text-black'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Macros
                  </button>
                </div>
              </div>

              <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-950">
                <MealImage
                  src={GENERATED_IMAGES.heroSalmonBowl}
                  alt="Taça equilibrada de salmão grelhado com quinoa, abacate e edamame analisada pela FitAI"
                  className="w-full h-full"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent pointer-events-none" />

                {demoMode === 'scan' && (
                  <>
                    {/* Subtle optical scan line */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 top-1/2 h-px bg-gradient-to-r from-transparent via-[#A3E635]/80 to-transparent"
                    />
                    {DEMO_FOODS.map((item) => (
                      <div
                        key={item.name}
                        style={{ left: item.x, top: item.y }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 hidden sm:block bg-[#09090B]/90 backdrop-blur-sm border border-[#A3E635]/50 rounded-lg px-2.5 py-1.5 shadow-lg"
                      >
                        <div className="text-[11px] font-semibold text-white whitespace-nowrap">
                          {item.name}
                        </div>
                        <div className="font-mono text-[10px] text-[#A3E635] tabular-nums whitespace-nowrap">
                          {item.grams} · {item.kcal} kcal
                        </div>
                      </div>
                    ))}
                  </>
                )}

                {demoMode === 'macros' && (
                  <div className="absolute inset-0 bg-[#09090B]/80 backdrop-blur-sm p-6 flex flex-col justify-center">
                    <div className="text-xs font-medium text-[#A3E635] mb-3">
                      Estimativa nutricional do prato
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      <div className="bg-zinc-900/90 border border-white/10 rounded-xl p-3.5">
                        <div className="text-xs text-zinc-400">Calorias</div>
                        <div className="font-mono text-xl font-semibold text-white tabular-nums mt-1">
                          ~615 kcal
                        </div>
                      </div>
                      <div className="bg-zinc-900/90 border border-white/10 rounded-xl p-3.5">
                        <div className="text-xs text-zinc-400">Proteína</div>
                        <div className="font-mono text-xl font-semibold text-[#A3E635] tabular-nums mt-1">
                          41.5 g
                        </div>
                      </div>
                      <div className="bg-zinc-900/90 border border-white/10 rounded-xl p-3.5">
                        <div className="text-xs text-zinc-400">Hidratos</div>
                        <div className="font-mono text-xl font-semibold text-white tabular-nums mt-1">
                          46.2 g
                        </div>
                      </div>
                      <div className="bg-zinc-900/90 border border-white/10 rounded-xl p-3.5">
                        <div className="text-xs text-zinc-400">Gordura</div>
                        <div className="font-mono text-xl font-semibold text-zinc-200 tabular-nums mt-1">
                          28.8 g
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-zinc-400 mt-4 leading-relaxed">
                      Alergénios detetados: Peixe, Soja, Sésamo · Fibra estimada: 10.4 g · Valores
                      aproximados editáveis após análise.
                    </p>
                  </div>
                )}
              </div>

              <div className="p-5 flex flex-wrap items-center justify-between gap-4 bg-[#111215]">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-white">
                    4 alimentos identificados · Estimativa ~615 kcal
                  </div>
                  <div className="text-xs text-zinc-400">
                    41.5 g proteína · 46.2 g hidratos · 28.8 g gordura · 10.4 g fibra
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSection('scanner')}
                  className="px-4 py-2 text-xs font-semibold bg-zinc-900 border border-white/15 text-white rounded-lg hover:border-[#A3E635]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Testar com a minha foto
                </button>
              </div>
            </div>
          </div>

          {/* 4-column metric strip below hero */}
          <div className="mt-12 pt-8 border-t border-white/10 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums">Visão IA</div>
              <div className="text-sm text-zinc-400 mt-1">
                Deteção de alimentos, porções e ingredientes prováveis
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-[#A3E635] tabular-nums">
                Estimativas
              </div>
              <div className="text-sm text-zinc-400 mt-1">
                Transparência total com ajuste manual de gramas e itens
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums">
                4 Macros + Fibra
              </div>
              <div className="text-sm text-zinc-400 mt-1">
                Decomposição visual, micronutrientes e alergénios
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums">
                Privado
              </div>
              <div className="text-sm text-zinc-400 mt-1">
                Histórico alimentar protegido e associado ao teu perfil
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Section */}
        <section id="funcionalidades" className="max-w-7xl mx-auto px-6 py-16 border-t border-white/10">
          <div className="max-w-2xl mb-12 space-y-3">
            <h2
              className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Ferramentas pensadas para compreender a alimentação sem complicações
            </h2>
            <p className="text-zinc-400 text-base leading-relaxed">
              Da fotografia do prato às estatísticas mensais, cada funcionalidade ajuda a criar
              consciência nutricional sem dietas extremas.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Marquee capability col-span-2 */}
            <div className="lg:col-span-2 bg-[#111215] border border-white/10 rounded-2xl p-7 flex flex-col justify-between gap-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="space-y-4">
                  <div className="text-xs font-medium text-[#A3E635]">01. AI Food Scanner</div>
                  <h3 className="font-display text-2xl font-semibold text-white">
                    Câmara direta, galeria ou upload instantâneo
                  </h3>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    Carrega uma imagem ou fotografa diretamente no telemóvel. A IA identifica cada
                    componente do prato, ingredientes prováveis, calorias, macros, fibras e
                    possíveis alergénios.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveSection('scanner')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#A3E635] hover:underline cursor-pointer"
                  >
                    Abrir scanner agora
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-white/10">
                  <MealImage
                    src={GENERATED_IMAGES.chickenPlate}
                    alt="Prato de frango grelhado com batata-doce e bimi"
                    className="w-full h-full"
                  />
                </div>
              </div>
            </div>

            {/* Capability 02 */}
            <div className="bg-[#111215] border border-white/10 rounded-2xl p-7 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <SlidersHorizontal className="w-6 h-6 text-[#A3E635]" aria-hidden="true" />
                <div className="text-xs font-medium text-zinc-400">02. Controlo do Utilizador</div>
                <h3 className="font-display text-xl font-semibold text-white">
                  Corrige alimentos e porções ao grama
                </h3>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Os valores são sempre apresentados como estimativas. Podes ajustar quantidades,
                  renomear alimentos ou adicionar ingredientes antes de guardar.
                </p>
              </div>
              <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs font-mono text-zinc-300 tabular-nums">
                <span>140 g → 180 g</span>
                <span className="text-[#A3E635]">Recálculo imediato</span>
              </div>
            </div>

            {/* Capability 03 */}
            <div className="bg-[#111215] border border-white/10 rounded-2xl p-7 space-y-4">
              <Sparkles className="w-6 h-6 text-[#A3E635]" aria-hidden="true" />
              <div className="text-xs font-medium text-zinc-400">03. Assistente Educativo</div>
              <h3 className="font-display text-xl font-semibold text-white">
                Respostas equilibradas e práticas
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Tira dúvidas sobre fontes de proteína, organização semanal ou combinações de
                refeições, adaptado às tuas preferências e alergias.
              </p>
              <button
                type="button"
                onClick={() => setActiveSection('assistant')}
                className="inline-flex items-center gap-2 text-sm font-medium text-white hover:text-[#A3E635] transition-colors cursor-pointer"
              >
                Conversar com o assistente
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Capability 04 col-span-2 */}
            <div className="lg:col-span-2 bg-[#111215] border border-white/10 rounded-2xl p-7 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-white/10">
                <MealImage
                  src={GENERATED_IMAGES.tofuBowl}
                  alt="Receita inteligente de tofu crocante com arroz integral e brócolos"
                  className="w-full h-full"
                />
              </div>
              <div className="space-y-4">
                <div className="text-xs font-medium text-[#A3E635]">04. Receitas & Estatísticas</div>
                <h3 className="font-display text-2xl font-semibold text-white">
                  Receitas inteligentes com substituições e evolução semanal
                </h3>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Gera sugestões de receitas com ingredientes alternativos e acompanha a tua
                  consistência através de gráficos semanais e mensais.
                </p>
                <div className="flex flex-wrap gap-4 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveSection('recipes')}
                    className="text-sm font-semibold text-[#A3E635] hover:underline cursor-pointer"
                  >
                    Ver receitas
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('statistics')}
                    className="text-sm font-medium text-zinc-300 hover:text-white cursor-pointer"
                  >
                    Abrir estatísticas
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Account & Privacy CTA Banner */}
        <section className="max-w-7xl mx-auto px-6 py-16 border-t border-white/10">
          <div className="bg-[#111215] border border-white/10 rounded-2xl p-8 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#A3E635]">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                Dados privados por utilizador
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Pronto para analisar a tua próxima refeição?
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Experimenta o scanner de imediato ou inicia sessão para guardar o teu histórico
                alimentar, alergias e estatísticas pessoais de forma segura.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setActiveSection('scanner')}
                className="px-5 py-3 text-sm font-semibold bg-[#A3E635] text-black rounded-lg hover:bg-[#bef264] transition-colors whitespace-nowrap cursor-pointer"
              >
                Analisar a minha refeição
              </button>
              {!firebaseUser && (
                <button
                  type="button"
                  onClick={() => signInWithGoogle().catch(() => {})}
                  className="px-5 py-3 text-sm font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Iniciar sessão
                </button>
              )}
              {firebaseUser && (
                <button
                  type="button"
                  onClick={() => setActiveSection('dashboard')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium bg-zinc-900 border border-white/15 text-white rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Check className="w-4 h-4 text-[#A3E635]" aria-hidden="true" />
                  Ir para o Dashboard
                </button>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 py-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-white text-sm">
              Fit<span className="text-[#A3E635]">AI</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>Nutrição inteligente assistida por visão computacional</span>
          </div>
          <p>
            Nota informativa: as análises nutricionais são estimativas aproximadas e não substituem
            acompanhamento médico ou nutricional profissional.
          </p>
        </div>
      </footer>
    </div>
  );
}
