import crypto from 'crypto';
import type { AIFeatureKey, PlanTier, UsageLogSnapshot, UsageSummaryResponse } from './types';

export interface PlanQuotaConfig {
  dailyRequests: number;
  monthlyRequests: number;
  dailyVisionScans: number;
  burstPerMinute: number;
}

export interface AIUsageConfig {
  free: PlanQuotaConfig;
  premium: PlanQuotaConfig;
  duplicateWindowMs: number;
}

const DEFAULT_CONFIG: AIUsageConfig = {
  free: {
    dailyRequests: Math.max(5, Number(process.env.FITAI_FREE_DAILY_LIMIT) || 35),
    monthlyRequests: Math.max(20, Number(process.env.FITAI_FREE_MONTHLY_LIMIT) || 400),
    dailyVisionScans: Math.max(3, Number(process.env.FITAI_FREE_VISION_LIMIT) || 15),
    burstPerMinute: Math.max(5, Number(process.env.FITAI_FREE_BURST_PER_MIN) || 18),
  },
  premium: {
    dailyRequests: Math.max(20, Number(process.env.FITAI_PREMIUM_DAILY_LIMIT) || 300),
    monthlyRequests: Math.max(100, Number(process.env.FITAI_PREMIUM_MONTHLY_LIMIT) || 5000),
    dailyVisionScans: Math.max(10, Number(process.env.FITAI_PREMIUM_VISION_LIMIT) || 120),
    burstPerMinute: Math.max(10, Number(process.env.FITAI_PREMIUM_BURST_PER_MIN) || 45),
  },
  duplicateWindowMs: Math.max(0, Number(process.env.FITAI_DUPLICATE_WINDOW_MS) || 3500),
};

const FEATURE_BASE_COST_USD: Record<AIFeatureKey, { tokens: number; usd: number }> = {
  food_vision: { tokens: 1650, usd: 0.0014 },
  food_xray: { tokens: 1200, usd: 0.0009 },
  fitai_brain: { tokens: 950, usd: 0.0007 },
  recipes: { tokens: 1400, usd: 0.001 },
  menu_intelligence: { tokens: 2200, usd: 0.0016 },
  fridge_intelligence: { tokens: 1700, usd: 0.0014 },
  nutrition_reports: { tokens: 1300, usd: 0.0009 },
  voice_food: { tokens: 1450, usd: 0.0012 },
  food_swap: { tokens: 850, usd: 0.0006 },
  food_lab: { tokens: 1350, usd: 0.001 },
  tts: { tokens: 600, usd: 0.0008 },
};

const USD_TO_EUR = 0.92;

interface UserBucket {
  plan: PlanTier;
  dailyCounts: Map<string, number>;
  monthlyCounts: Map<string, number>;
  dailyVisionCounts: Map<string, number>;
  dailyTokens: Map<string, number>;
  monthlyTokens: Map<string, number>;
  dailyCostEur: Map<string, number>;
  monthlyCostEur: Map<string, number>;
  byFeature: Map<string, number>;
  burstTimestamps: number[];
  recentFingerprints: Map<string, number>;
  inFlightFingerprints: Set<string>;
}

export class AIUsageError extends Error {
  status: number;
  code: 'QUOTA_EXCEEDED' | 'RATE_LIMITED' | 'DUPLICATE_REQUEST';

  constructor(
    message: string,
    status: number,
    code: 'QUOTA_EXCEEDED' | 'RATE_LIMITED' | 'DUPLICATE_REQUEST'
  ) {
    super(message);
    this.name = 'AIUsageError';
    this.status = status;
    this.code = code;
  }
}

export class AIUsageService {
  private readonly config: AIUsageConfig;
  private readonly users = new Map<string, UserBucket>();

  constructor(customConfig?: Partial<AIUsageConfig>) {
    this.config = {
      free: { ...DEFAULT_CONFIG.free, ...(customConfig?.free || {}) },
      premium: { ...DEFAULT_CONFIG.premium, ...(customConfig?.premium || {}) },
      duplicateWindowMs:
        customConfig?.duplicateWindowMs ?? DEFAULT_CONFIG.duplicateWindowMs,
    };
  }

  private getBucket(userId: string): UserBucket {
    let bucket = this.users.get(userId);
    if (!bucket) {
      bucket = {
        plan: 'free',
        dailyCounts: new Map(),
        monthlyCounts: new Map(),
        dailyVisionCounts: new Map(),
        dailyTokens: new Map(),
        monthlyTokens: new Map(),
        dailyCostEur: new Map(),
        monthlyCostEur: new Map(),
        byFeature: new Map(),
        burstTimestamps: [],
        recentFingerprints: new Map(),
        inFlightFingerprints: new Set(),
      };
      this.users.set(userId, bucket);
    }
    return bucket;
  }

  public setUserPlan(userId: string, plan: PlanTier): void {
    const bucket = this.getBucket(userId);
    bucket.plan = plan;
  }

  public getUserPlan(userId: string): PlanTier {
    return this.getBucket(userId).plan;
  }

  public getLimits(plan: PlanTier): PlanQuotaConfig {
    return plan === 'premium' ? this.config.premium : this.config.free;
  }

  public computeFingerprint(userId: string, feature: AIFeatureKey, payload: unknown): string {
    const raw = JSON.stringify({ userId, feature, payload });
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  public beginRequest(params: {
    userId: string;
    feature: AIFeatureKey;
    payloadForDedup?: unknown;
    nowMs?: number;
  }): { release: () => void; fingerprint: string } {
    const nowMs = params.nowMs ?? Date.now();
    const bucket = this.getBucket(params.userId);
    const limits = this.getLimits(bucket.plan);

    const dateKey = new Date(nowMs).toISOString().slice(0, 10);
    const monthKey = dateKey.slice(0, 7);

    // 1. Burst rate limit (sliding 60s window)
    bucket.burstTimestamps = bucket.burstTimestamps.filter((ts) => nowMs - ts < 60_000);
    if (bucket.burstTimestamps.length >= limits.burstPerMinute) {
      throw new AIUsageError(
        'Demasiados pedidos num curto espaço de tempo. Aguarda alguns segundos antes de tentar novamente.',
        429,
        'RATE_LIMITED'
      );
    }

    // 2. Daily & monthly quota limits
    const currentDaily = bucket.dailyCounts.get(dateKey) || 0;
    if (currentDaily >= limits.dailyRequests) {
      throw new AIUsageError(
        `Atingiste o limite diário de ${limits.dailyRequests} pedidos de IA do plano ${
          bucket.plan === 'premium' ? 'Premium' : 'Gratuito'
        }.`,
        429,
        'QUOTA_EXCEEDED'
      );
    }

    const currentMonthly = bucket.monthlyCounts.get(monthKey) || 0;
    if (currentMonthly >= limits.monthlyRequests) {
      throw new AIUsageError(
        `Atingiste o limite mensal de ${limits.monthlyRequests} pedidos de IA do plano ${
          bucket.plan === 'premium' ? 'Premium' : 'Gratuito'
        }.`,
        429,
        'QUOTA_EXCEEDED'
      );
    }

    const isVision =
      params.feature === 'food_vision' ||
      params.feature === 'fridge_intelligence' ||
      params.feature === 'food_xray';
    if (isVision) {
      const visionToday = bucket.dailyVisionCounts.get(dateKey) || 0;
      if (visionToday >= limits.dailyVisionScans) {
        throw new AIUsageError(
          `Atingiste o limite diário de ${limits.dailyVisionScans} análises visuais para o plano ${
            bucket.plan === 'premium' ? 'Premium' : 'Gratuito'
          }.`,
          429,
          'QUOTA_EXCEEDED'
        );
      }
    }

    // 3. Duplicate-request & double-click protection
    const fingerprint = this.computeFingerprint(
      params.userId,
      params.feature,
      params.payloadForDedup ?? ''
    );

    if (bucket.inFlightFingerprints.has(fingerprint)) {
      throw new AIUsageError(
        'Já existe uma análise idêntica em curso. Aguarda pela conclusão.',
        409,
        'DUPLICATE_REQUEST'
      );
    }

    if (this.config.duplicateWindowMs > 0) {
      for (const [key, ts] of bucket.recentFingerprints.entries()) {
        if (nowMs - ts > this.config.duplicateWindowMs) {
          bucket.recentFingerprints.delete(key);
        }
      }
      const lastSeen = bucket.recentFingerprints.get(fingerprint);
      if (lastSeen && nowMs - lastSeen < this.config.duplicateWindowMs) {
        throw new AIUsageError(
          'Pedido duplicado detetado num intervalo muito curto. Aguarda alguns segundos.',
          409,
          'DUPLICATE_REQUEST'
        );
      }
    }

    bucket.burstTimestamps.push(nowMs);
    bucket.inFlightFingerprints.add(fingerprint);

    return {
      fingerprint,
      release: () => {
        bucket.inFlightFingerprints.delete(fingerprint);
      },
    };
  }

  public recordSuccess(params: {
    userId: string;
    feature: AIFeatureKey;
    model: string;
    fingerprint?: string;
    estimatedTokensOverride?: number;
    nowMs?: number;
  }): UsageLogSnapshot {
    const nowMs = params.nowMs ?? Date.now();
    const bucket = this.getBucket(params.userId);
    const limits = this.getLimits(bucket.plan);

    const dateKey = new Date(nowMs).toISOString().slice(0, 10);
    const monthKey = dateKey.slice(0, 7);

    const costProfile = FEATURE_BASE_COST_USD[params.feature];
    const tokens = Math.max(100, Math.round(params.estimatedTokensOverride ?? costProfile.tokens));
    const costUsd = Math.round(costProfile.usd * 10000) / 10000;
    const costEur = Math.round(costUsd * USD_TO_EUR * 10000) / 10000;

    const nextDaily = (bucket.dailyCounts.get(dateKey) || 0) + 1;
    bucket.dailyCounts.set(dateKey, nextDaily);
    bucket.monthlyCounts.set(monthKey, (bucket.monthlyCounts.get(monthKey) || 0) + 1);

    const isVision =
      params.feature === 'food_vision' ||
      params.feature === 'fridge_intelligence' ||
      params.feature === 'food_xray';
    if (isVision) {
      bucket.dailyVisionCounts.set(dateKey, (bucket.dailyVisionCounts.get(dateKey) || 0) + 1);
    }

    bucket.dailyTokens.set(dateKey, (bucket.dailyTokens.get(dateKey) || 0) + tokens);
    bucket.monthlyTokens.set(monthKey, (bucket.monthlyTokens.get(monthKey) || 0) + tokens);

    bucket.dailyCostEur.set(
      dateKey,
      Math.round(((bucket.dailyCostEur.get(dateKey) || 0) + costEur) * 10000) / 10000
    );
    bucket.monthlyCostEur.set(
      monthKey,
      Math.round(((bucket.monthlyCostEur.get(monthKey) || 0) + costEur) * 10000) / 10000
    );

    bucket.byFeature.set(params.feature, (bucket.byFeature.get(params.feature) || 0) + 1);

    if (params.fingerprint) {
      bucket.recentFingerprints.set(params.fingerprint, nowMs);
      bucket.inFlightFingerprints.delete(params.fingerprint);
    }

    return {
      userId: params.userId,
      plan: bucket.plan,
      feature: params.feature,
      model: params.model,
      dateKey,
      requestCountToday: nextDaily,
      dailyLimit: limits.dailyRequests,
      remainingToday: Math.max(0, limits.dailyRequests - nextDaily),
      estimatedTokens: tokens,
      estimatedCostUsd: costUsd,
      estimatedCostEur: costEur,
    };
  }

  public getUserSummary(userId: string, nowMs = Date.now()): UsageSummaryResponse {
    const bucket = this.getBucket(userId);
    const limits = this.getLimits(bucket.plan);
    const dateKey = new Date(nowMs).toISOString().slice(0, 10);
    const monthKey = dateKey.slice(0, 7);

    return {
      userId,
      plan: bucket.plan,
      dateKey,
      monthKey,
      limits: {
        dailyRequests: limits.dailyRequests,
        monthlyRequests: limits.monthlyRequests,
        dailyVisionScans: limits.dailyVisionScans,
      },
      usage: {
        dailyRequests: bucket.dailyCounts.get(dateKey) || 0,
        monthlyRequests: bucket.monthlyCounts.get(monthKey) || 0,
        dailyVisionScans: bucket.dailyVisionCounts.get(dateKey) || 0,
        estimatedTokensToday: bucket.dailyTokens.get(dateKey) || 0,
        estimatedTokensMonth: bucket.monthlyTokens.get(monthKey) || 0,
        estimatedCostEurToday: bucket.dailyCostEur.get(dateKey) || 0,
        estimatedCostEurMonth: bucket.monthlyCostEur.get(monthKey) || 0,
      },
      byFeature: Object.fromEntries(bucket.byFeature.entries()),
    };
  }
}

export const aiUsageService = new AIUsageService();
