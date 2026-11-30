import express, { type Express, type Request, type Response } from 'express';
import { initializeApp as initializeAdminApp, getApps as getAdminApps } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import firebaseConfig from '../firebase-applet-config.json';
import {
  AIUsageError,
  AIUsageService,
  aiUsageService,
  fitaiBrainService,
  foodVisionService,
  formatGeminiError,
  menuIntelligenceService,
  MODEL_TEXT,
  MODEL_TRANSCRIBE,
  MODEL_TTS,
  MODEL_VISION,
  recipeService,
  reportService,
  ValidationError,
  type AIFeatureKey,
} from './engine';

// Initialize Firebase Admin only for verifying ID tokens (needs no IAM)
if (!getAdminApps().length && firebaseConfig.projectId) {
  initializeAdminApp({
    projectId: firebaseConfig.projectId,
  });
}

export interface FitAIAppDeps {
  usageService?: AIUsageService;
  verifyToken?: (token: string) => Promise<{ uid: string; emailVerified?: boolean } | null>;
}

async function defaultVerifyToken(
  token: string
): Promise<{ uid: string; emailVerified?: boolean } | null> {
  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    return {
      uid: decoded.uid,
      emailVerified: Boolean(decoded.email_verified),
    };
  } catch {
    return null;
  }
}

export function createFitAIApp(deps?: FitAIAppDeps): Express {
  const app = express();
  // Cloud Run (or any reverse proxy) appends the real client IP to X-Forwarded-For.
  // Trust only the configured number of hops so req.ip cannot be spoofed by the client.
  const trustProxyHops = Number(process.env.FITAI_TRUST_PROXY_HOPS ?? '1');
  app.set('trust proxy', Number.isInteger(trustProxyHops) && trustProxyHops >= 0 ? trustProxyHops : 1);
  app.use(express.json({ limit: '15mb' }));

  const usage = deps?.usageService ?? aiUsageService;
  const verifyToken = deps?.verifyToken ?? defaultVerifyToken;

  async function resolveCallerId(req: Request): Promise<{
    callerId: string;
    uid: string | null;
    isAuthenticated: boolean;
  }> {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      if (token) {
        const verified = await verifyToken(token);
        if (verified?.uid) {
          return {
            callerId: verified.uid,
            uid: verified.uid,
            isAuthenticated: true,
          };
        }
      }
    }
    // req.ip honours the trusted proxy setting above; the raw header is client-controlled.
    const rawIp = req.ip || 'anonymous';
    return {
      callerId: `guest_${rawIp.replace(/[^a-zA-Z0-9_.-]/g, '_')}`,
      uid: null,
      isAuthenticated: false,
    };
  }

  function sendEngineError(res: Response, error: unknown, fallback: string) {
    if (error instanceof AIUsageError) {
      return res.status(error.status).json({ error: error.message, code: error.code });
    }
    if (error instanceof ValidationError) {
      return res.status(error.status).json({ error: error.message, code: 'VALIDATION_ERROR' });
    }
    return res.status(500).json({
      error: formatGeminiError(error, fallback),
      code: 'ENGINE_ERROR',
    });
  }

  async function runWithUsageGuard<T>(
    req: Request,
    feature: AIFeatureKey,
    model: string,
    payloadForDedup: unknown,
    handler: () => Promise<T>
  ): Promise<{ result: T; usage: ReturnType<AIUsageService['recordSuccess']> }> {
    const { callerId } = await resolveCallerId(req);
    const guard = usage.beginRequest({
      userId: callerId,
      feature,
      payloadForDedup,
    });
    try {
      const result = await handler();
      const snapshot = usage.recordSuccess({
        userId: callerId,
        feature,
        model,
        fingerprint: guard.fingerprint,
      });
      return { result, usage: snapshot };
    } catch (err) {
      guard.release();
      throw err;
    }
  }

  // Health & Engine status
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'FitAI',
      engine: 'FITAI AI ENGINE',
      modules: [
        'FoodVisionService',
        'NutritionService',
        'FitAIBrainService',
        'RecipeService',
        'MenuIntelligenceService',
        'ReportService',
        'AIUsageService',
      ],
    });
  });

  app.get('/api/ai-engine/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      engine: 'FITAI AI ENGINE v2.0',
      models: {
        vision: MODEL_VISION,
        text: MODEL_TEXT,
        transcribe: MODEL_TRANSCRIBE,
        tts: MODEL_TTS,
      },
      services: {
        FoodVisionService: 'active',
        NutritionService: 'active',
        FitAIBrainService: 'active',
        RecipeService: 'active',
        MenuIntelligenceService: 'active',
        ReportService: 'active',
        AIUsageService: 'active',
      },
    });
  });

  // Usage summary endpoint (ETAPA 5)
  app.get('/api/usage/summary', async (req: Request, res: Response) => {
    try {
      const { callerId } = await resolveCallerId(req);
      return res.json(usage.getUserSummary(callerId));
    } catch (error) {
      return sendEngineError(res, error, 'Erro ao consultar consumo de IA.');
    }
  });

  // 1. AI Food Scanner 2.0 & Unified Food Intelligence Pipeline (ETAPA 3)
  const handleAnalyzeMeal = async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, note, userAllergies, dietaryPreferences, storagePath, imageUrl } =
        req.body ?? {};
      const dedupPayload = {
        head: typeof imageBase64 === 'string' ? imageBase64.slice(0, 160) : '',
        len: typeof imageBase64 === 'string' ? imageBase64.length : 0,
        mimeType,
        note: typeof note === 'string' ? note : '',
      };

      const { result, usage: usageSnapshot } = await runWithUsageGuard(
        req,
        'food_vision',
        MODEL_VISION,
        dedupPayload,
        () =>
          foodVisionService.analyzeMealPhoto({
            imageBase64,
            mimeType,
            note,
            userAllergies,
            dietaryPreferences,
            storagePath: typeof storagePath === 'string' ? storagePath.slice(0, 300) : undefined,
            imageUrl: typeof imageUrl === 'string' ? imageUrl.slice(0, 500) : undefined,
          })
      );

      return res.json({ ...result, usage: usageSnapshot });
    } catch (error) {
      console.error('Error in /api/analyze-meal:', error);
      return sendEngineError(res, error, 'Não foi possível analisar a fotografia neste momento.');
    }
  };

  app.post('/api/analyze-meal', handleAnalyzeMeal);
  app.post('/api/food-intelligence/analyze', handleAnalyzeMeal);

  // 2. FitAI Brain — AI Food Coach Q&A
  app.post('/api/assistant', async (req: Request, res: Response) => {
    try {
      const { messages, userContext } = req.body ?? {};
      const { result: reply, usage: usageSnapshot } = await runWithUsageGuard(
        req,
        'fitai_brain',
        MODEL_TEXT,
        { messages: Array.isArray(messages) ? messages.slice(-2) : [] },
        () => fitaiBrainService.chat({ messages, userContext })
      );
      return res.json({ reply, usage: usageSnapshot });
    } catch (error) {
      console.error('Error in /api/assistant:', error);
      return sendEngineError(res, error, 'Erro ao comunicar com o FitAI Brain.');
    }
  });

  // 3. FitAI Brain — Pattern Analysis
  app.post('/api/coach/analyze-patterns', async (req: Request, res: Response) => {
    try {
      const { mealsSummary, userContext } = req.body ?? {};
      const { result: analysis, usage: usageSnapshot } = await runWithUsageGuard(
        req,
        'fitai_brain',
        MODEL_TEXT,
        { count: Array.isArray(mealsSummary) ? mealsSummary.length : 0 },
        () => fitaiBrainService.analyzeEatingPatterns({ mealsSummary, userContext })
      );
      return res.json({ analysis, usage: usageSnapshot });
    } catch (error) {
      console.error('Error in /api/coach/analyze-patterns:', error);
      return sendEngineError(res, error, 'Erro ao analisar padrões alimentares.');
    }
  });

  // 4. RecipeService — Smart Recipe Suggestions
  app.post('/api/recipes/suggest', async (req: Request, res: Response) => {
    try {
      const { query, mealType, maxPrepTimeMin, allergies, dietaryPreferences, wellnessGoals } =
        req.body ?? {};
      const { result: recipes, usage: usageSnapshot } = await runWithUsageGuard(
        req,
        'recipes',
        MODEL_TEXT,
        { query, mealType, maxPrepTimeMin },
        () =>
          recipeService.suggestRecipes({
            query,
            mealType,
            maxPrepTimeMin,
            allergies,
            dietaryPreferences,
            wellnessGoals,
          })
      );
      return res.json({ recipes, usage: usageSnapshot });
    } catch (error) {
      console.error('Error in /api/recipes/suggest:', error);
      return sendEngineError(res, error, 'Erro ao gerar receitas inteligentes.');
    }
  });

  // 5. MenuIntelligenceService — Weekly Meal Planner
  app.post('/api/meal-plan', async (req: Request, res: Response) => {
    try {
      const { focus, allergies, dietaryPreferences, dailyCalorieTarget, dailyProteinTarget } =
        req.body ?? {};
      const { result: plan, usage: usageSnapshot } = await runWithUsageGuard(
        req,
        'menu_intelligence',
        MODEL_TEXT,
        { focus, dailyCalorieTarget, dailyProteinTarget },
        () =>
          menuIntelligenceService.generateWeeklyPlan({
            focus,
            allergies,
            dietaryPreferences,
            dailyCalorieTarget,
            dailyProteinTarget,
          })
      );
      return res.json({ ...plan, usage: usageSnapshot });
    } catch (error) {
      console.error('Error in /api/meal-plan:', error);
      return sendEngineError(res, error, 'Erro ao gerar o plano semanal de refeições.');
    }
  });

  // 6. RecipeService — Food Compare (with verified PortFIR/USDA DB grounding)
  app.post('/api/food-compare', async (req: Request, res: Response) => {
    try {
      const { foodA, foodB } = req.body ?? {};
      const { result, usage: usageSnapshot } = await runWithUsageGuard(
        req,
        'recipes',
        MODEL_TEXT,
        { foodA, foodB },
        () => recipeService.compareFoods({ foodA, foodB })
      );
      return res.json({ ...result, usage: usageSnapshot });
    } catch (error) {
      console.error('Error in /api/food-compare:', error);
      return sendEngineError(res, error, 'Erro ao comparar os alimentos.');
    }
  });

  // 7. RecipeService — Barcode Product Lookup (Open Food Facts v2)
  app.get('/api/barcode/:code', async (req: Request, res: Response) => {
    try {
      const product = await recipeService.lookupBarcode(req.params.code);
      return res.json({ product });
    } catch (error) {
      if (error instanceof ValidationError) {
        return res.status(error.status).json({ error: error.message });
      }
      console.error('Error in /api/barcode:', error);
      return res.status(500).json({
        error: 'Erro ao consultar o código de barras. Verifica a ligação e tenta novamente.',
      });
    }
  });

  // 8. FoodVisionService — Fridge Intelligence
  app.post('/api/fridge-analyze', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, allergies, dietaryPreferences } = req.body ?? {};
      const { result, usage: usageSnapshot } = await runWithUsageGuard(
        req,
        'fridge_intelligence',
        MODEL_VISION,
        {
          head: typeof imageBase64 === 'string' ? imageBase64.slice(0, 160) : '',
          len: typeof imageBase64 === 'string' ? imageBase64.length : 0,
        },
        () =>
          foodVisionService.analyzeFridgePhoto({
            imageBase64,
            mimeType,
            allergies,
            dietaryPreferences,
          })
      );
      return res.json({ ...result, usage: usageSnapshot });
    } catch (error) {
      console.error('Error in /api/fridge-analyze:', error);
      return sendEngineError(res, error, 'Erro ao analisar o conteúdo do frigorífico.');
    }
  });

  // 9. MenuIntelligenceService — Restaurant AI
  app.post('/api/restaurant-menu', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, menuText, allergies, dietaryPreferences, wellnessGoals } =
        req.body ?? {};
      const { result, usage: usageSnapshot } = await runWithUsageGuard(
        req,
        'menu_intelligence',
        MODEL_VISION,
        {
          textLen: typeof menuText === 'string' ? menuText.length : 0,
          imgLen: typeof imageBase64 === 'string' ? imageBase64.length : 0,
        },
        () =>
          menuIntelligenceService.analyzeRestaurantMenu({
            imageBase64,
            mimeType,
            menuText,
            allergies,
            dietaryPreferences,
            wellnessGoals,
          })
      );
      return res.json({ ...result, usage: usageSnapshot });
    } catch (error) {
      console.error('Error in /api/restaurant-menu:', error);
      return sendEngineError(res, error, 'Erro ao analisar a ementa do restaurante.');
    }
  });

  // 10. FitAIBrainService — Voice Food AI
  app.post('/api/voice-food', async (req: Request, res: Response) => {
    try {
      const { audioBase64, audioMimeType, transcriptText, allergies } = req.body ?? {};
      const { result, usage: usageSnapshot } = await runWithUsageGuard(
        req,
        'voice_food',
        MODEL_TRANSCRIBE,
        {
          transcriptText: typeof transcriptText === 'string' ? transcriptText : '',
          audioLen: typeof audioBase64 === 'string' ? audioBase64.length : 0,
        },
        () =>
          fitaiBrainService.parseVoiceFood({
            audioBase64,
            audioMimeType,
            transcriptText,
            allergies,
          })
      );
      return res.json({ ...result, usage: usageSnapshot });
    } catch (error) {
      console.error('Error in /api/voice-food:', error);
      return sendEngineError(res, error, 'Erro ao processar registo alimentar por voz.');
    }
  });

  // 11. FitAIBrainService — Smart Food Swap
  app.post('/api/food-swap', async (req: Request, res: Response) => {
    try {
      const { foodName, goalFocus, allergies } = req.body ?? {};
      const { result, usage: usageSnapshot } = await runWithUsageGuard(
        req,
        'food_swap',
        MODEL_TEXT,
        { foodName, goalFocus },
        () => fitaiBrainService.suggestFoodSwaps({ foodName, goalFocus, allergies })
      );
      return res.json({ ...result, usage: usageSnapshot });
    } catch (error) {
      console.error('Error in /api/food-swap:', error);
      return sendEngineError(res, error, 'Erro ao procurar substituições inteligentes.');
    }
  });

  // 12. FitAIBrainService — Smart Food Creator / AI Food Lab
  app.post('/api/food-lab', async (req: Request, res: Response) => {
    try {
      const { dishName, transformationGoal, allergies } = req.body ?? {};
      const { result, usage: usageSnapshot } = await runWithUsageGuard(
        req,
        'food_lab',
        MODEL_TEXT,
        { dishName, transformationGoal },
        () => fitaiBrainService.runFoodLab({ dishName, transformationGoal, allergies })
      );
      return res.json({ ...result, usage: usageSnapshot });
    } catch (error) {
      console.error('Error in /api/food-lab:', error);
      return sendEngineError(res, error, 'Erro ao criar alternativa no AI Food Lab.');
    }
  });

  // 13. FoodVisionService — Food X-Ray / Ingredient Detective
  const handleFoodXRay = async (req: Request, res: Response) => {
    try {
      const { dishDescription, imageBase64, mimeType } = req.body ?? {};
      const { result, usage: usageSnapshot } = await runWithUsageGuard(
        req,
        'food_xray',
        MODEL_VISION,
        {
          dishDescription: typeof dishDescription === 'string' ? dishDescription.slice(0, 200) : '',
          imgLen: typeof imageBase64 === 'string' ? imageBase64.length : 0,
        },
        () => foodVisionService.investigateFoodXRay({ dishDescription, imageBase64, mimeType })
      );
      return res.json({ ...result, usage: usageSnapshot });
    } catch (error) {
      console.error('Error in /api/ingredient-detective:', error);
      return sendEngineError(res, error, 'Erro ao analisar ingredientes prováveis.');
    }
  };
  app.post('/api/ingredient-detective', handleFoodXRay);
  app.post('/api/food-xray', handleFoodXRay);

  // 14. FitAIBrainService — Taste AI
  app.post('/api/taste-recommend', async (req: Request, res: Response) => {
    try {
      const { preferences, allergies, favoriteTitles, recentMealNames, cravingMood } =
        req.body ?? {};
      const { result, usage: usageSnapshot } = await runWithUsageGuard(
        req,
        'fitai_brain',
        MODEL_TEXT,
        { cravingMood, prefs: Array.isArray(preferences) ? preferences : [] },
        () =>
          fitaiBrainService.recommendByTaste({
            preferences,
            allergies,
            favoriteTitles,
            recentMealNames,
            cravingMood,
          })
      );
      return res.json({ ...result, usage: usageSnapshot });
    } catch (error) {
      console.error('Error in /api/taste-recommend:', error);
      return sendEngineError(res, error, 'Erro ao gerar recomendações Taste AI.');
    }
  });

  // 15. ReportService — Weekly AI Report & Nutrition Insights
  app.post('/api/weekly-report', async (req: Request, res: Response) => {
    try {
      const { metrics, targets, mealsSample } = req.body ?? {};
      const { result, usage: usageSnapshot } = await runWithUsageGuard(
        req,
        'nutrition_reports',
        MODEL_TEXT,
        { metrics },
        () => reportService.generateWeeklyReport({ metrics, targets, mealsSample })
      );
      return res.json({ ...result, usage: usageSnapshot });
    } catch (error) {
      console.error('Error in /api/weekly-report:', error);
      return sendEngineError(res, error, 'Erro ao gerar relatório semanal.');
    }
  });

  // 16. MenuIntelligenceService — Smart Menu Creator
  app.post('/api/smart-menu', async (req: Request, res: Response) => {
    try {
      const { theme, daysCount, allergies, dietaryPreferences, dailyCalorieTarget } =
        req.body ?? {};
      const { result, usage: usageSnapshot } = await runWithUsageGuard(
        req,
        'menu_intelligence',
        MODEL_TEXT,
        { theme, daysCount, dailyCalorieTarget },
        () =>
          menuIntelligenceService.generateSmartMenu({
            theme,
            daysCount,
            allergies,
            dietaryPreferences,
            dailyCalorieTarget,
          })
      );
      return res.json({ ...result, usage: usageSnapshot });
    } catch (error) {
      console.error('Error in /api/smart-menu:', error);
      return sendEngineError(res, error, 'Erro ao criar menu inteligente.');
    }
  });

  // 17. FitAIBrainService — AI Meal Memory
  app.post('/api/meal-memory', async (req: Request, res: Response) => {
    try {
      const { query: userQuery, mealsIndex } = req.body ?? {};
      const { result, usage: usageSnapshot } = await runWithUsageGuard(
        req,
        'fitai_brain',
        MODEL_TEXT,
        { userQuery, count: Array.isArray(mealsIndex) ? mealsIndex.length : 0 },
        () => fitaiBrainService.searchMealMemory({ query: userQuery, mealsIndex })
      );
      return res.json({ ...result, usage: usageSnapshot });
    } catch (error) {
      console.error('Error in /api/meal-memory:', error);
      return sendEngineError(res, error, 'Erro ao pesquisar no histórico alimentar.');
    }
  });

  // 18. FitAIBrainService — Cooking Step TTS
  app.post('/api/tts-step', async (req: Request, res: Response) => {
    try {
      const { text } = req.body ?? {};
      const { result, usage: usageSnapshot } = await runWithUsageGuard(
        req,
        'tts',
        MODEL_TTS,
        { text },
        () => fitaiBrainService.synthesizeCookingStep(text)
      );
      return res.json({ ...result, usage: usageSnapshot });
    } catch (error) {
      console.error('Error in /api/tts-step:', error);
      return sendEngineError(res, error, 'Erro ao gerar voz do passo de preparação.');
    }
  });

  return app;
}
