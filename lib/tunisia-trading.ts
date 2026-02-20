import fs from "fs";
import path from "path";
import {
  Action,
  AnalystSignal,
  FinalDecision,
  Researcher,
  RiskAssessment,
  RiskLevel,
  Sentiment,
  TraderProposal,
  TradingData,
} from "./ai-trading-data";

interface StockSession {
  seance: string;
  groupe: string;
  code: string;
  valeur: string;
  ouverture: number;
  cloture: number;
  plusBas: number;
  plusHaut: number;
  quantiteNegociee: number;
  nbTransaction: number;
  capitaux: number;
  variation: number;
  variationPct: number;
}

interface OrganizedStocks {
  lastSession: string;
  stocks: Record<string, StockSession[]>;
}

interface MarketMover {
  code: string;
  valeur: string;
  variationPct: number;
  volume?: number;
  cloture?: number;
  groupe?: string;
}

interface MarketSummary {
  lastSession: string;
  tunindex: {
    current: number;
    previous: number;
    variation: number;
    variationPct: number;
    session: string;
  };
  topGainers?: MarketMover[];
  topLosers?: MarketMover[];
  mostActiveByVolume?: Record<string, MarketMover>;
  mostActiveByCapital?: Record<string, MarketMover>;
}

export class MarketDataError extends Error {
  status: number;
  details?: string;
  suggestions?: string[];

  constructor(message: string, status = 400, details?: string, suggestions?: string[]) {
    super(message);
    this.status = status;
    this.details = details;
    this.suggestions = suggestions;
  }
}

const DATA_DIR = path.join(process.cwd(), "data");
const ORGANIZED_PATH = path.join(DATA_DIR, "organized_stocks.json");
const SUMMARY_PATH = path.join(DATA_DIR, "market_summary.json");

let cachedStocks: OrganizedStocks | null = null;
let cachedSummary: MarketSummary | null = null;
let cachedNameToCode: Map<string, string> | null = null;

function loadData(): { stocks: OrganizedStocks; summary: MarketSummary } {
  if (!cachedStocks) {
    if (!fs.existsSync(ORGANIZED_PATH)) {
      throw new MarketDataError("Market data file not found", 500, ORGANIZED_PATH);
    }

    const rawStocks = fs.readFileSync(ORGANIZED_PATH, "utf8");
    cachedStocks = JSON.parse(rawStocks) as OrganizedStocks;
  }

  if (!cachedSummary) {
    if (!fs.existsSync(SUMMARY_PATH)) {
      throw new MarketDataError("Market summary file not found", 500, SUMMARY_PATH);
    }

    const rawSummary = fs.readFileSync(SUMMARY_PATH, "utf8");
    cachedSummary = JSON.parse(rawSummary) as MarketSummary;
  }

  if (!cachedNameToCode) {
    cachedNameToCode = new Map<string, string>();
    Object.entries(cachedStocks.stocks).forEach(([code, sessions]) => {
      const lastSession = sessions[sessions.length - 1];
      if (lastSession?.valeur) {
        cachedNameToCode?.set(normalizeName(lastSession.valeur), code);
      }
    });
  }

  return { stocks: cachedStocks, summary: cachedSummary };
}

function normalizeCode(value: string): string {
  return value.trim().toUpperCase();
}

function normalizeName(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, " ");
}

function parseSessionDate(value: string): Date | null {
  const parts = value.split("/");
  if (parts.length !== 3) return null;
  const [day, month, year] = parts.map((part) => Number(part));
  if (!day || !month || !year) return null;
  return new Date(year, month - 1, day);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function mean(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const avg = mean(values);
  const variance = mean(values.map((value) => (value - avg) ** 2));
  return Math.sqrt(variance);
}

function pickRecent<T>(values: T[], count: number): T[] {
  if (values.length <= count) return values;
  return values.slice(values.length - count);
}

function getVolumeScore(latestVolume: number, averageVolume: number): number {
  if (averageVolume <= 0) return 0.5;
  const ratio = latestVolume / averageVolume;
  if (ratio >= 1.6) return 1;
  if (ratio <= 0.7) return 0.2;
  return 0.6;
}

function toRiskLevel(score: number): RiskLevel {
  if (score <= 4) return "Low";
  if (score <= 7) return "Medium";
  return "High";
}

function toSentiment(score: number, positive: boolean): Sentiment {
  if (score >= 0.6) return positive ? "Bullish" : "Bearish";
  if (score <= 0.3) return positive ? "Bearish" : "Bullish";
  return "Neutral";
}

function actionFromMomentum(changePct: number, momentum: number): Action {
  if (changePct >= 2 && momentum >= 0.3) return "BUY";
  if (changePct <= -2 && momentum <= -0.3) return "SELL";
  return "HOLD";
}

function resolveTicker(input: string, stocks: OrganizedStocks): { code: string; sessions: StockSession[] } {
  const normalized = normalizeCode(input);
  if (stocks.stocks[normalized]) {
    return { code: normalized, sessions: stocks.stocks[normalized] };
  }

  const byName = cachedNameToCode?.get(normalizeName(input));
  if (byName && stocks.stocks[byName]) {
    return { code: byName, sessions: stocks.stocks[byName] };
  }

  const suggestions = Object.keys(stocks.stocks).slice(0, 8);
  throw new MarketDataError(
    "Unknown Tunisian ticker",
    404,
    `No data found for '${input}'. Use a BVMT code like ${suggestions.join(", ")}.`,
    suggestions
  );
}

function filterSessionsByDate(sessions: StockSession[], dateStr?: string): StockSession[] {
  if (!dateStr) return sessions;
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return sessions;

  return sessions.filter((session) => {
    const sessionDate = parseSessionDate(session.seance);
    return sessionDate ? sessionDate <= target : true;
  });
}

export function buildTunisiaTradingData(params: {
  ticker: string;
  date?: string;
  analysts?: string[];
  depth?: "shallow" | "deep";
}): TradingData {
  const { stocks, summary } = loadData();
  const resolved = resolveTicker(params.ticker, stocks);
  const filteredSessions = filterSessionsByDate(resolved.sessions, params.date);

  if (!filteredSessions.length) {
    throw new MarketDataError("No sessions available for selected date", 404);
  }

  const recentSessions = pickRecent(filteredSessions, 20);
  const lastSession = recentSessions[recentSessions.length - 1];
  const firstSession = recentSessions[0];

  const changePct = ((lastSession.cloture - firstSession.cloture) / firstSession.cloture) * 100;
  const variationWindow = pickRecent(recentSessions.map((item) => item.variationPct), 10);
  const momentumWindow = pickRecent(recentSessions.map((item) => item.variationPct), 5);
  const momentum = mean(momentumWindow);
  const volatility = stdDev(variationWindow);

  const averageVolume = mean(pickRecent(recentSessions.map((item) => item.quantiteNegociee), 10));
  const volumeScore = getVolumeScore(lastSession.quantiteNegociee, averageVolume);

  const action = actionFromMomentum(changePct, momentum);
  const confidenceBase = clamp(60 + Math.abs(changePct) * 2 + volumeScore * 15, 60, 95);

  const riskScore = clamp(Math.round(2 + volatility * 2.8), 2, 10);
  const riskLevel = toRiskLevel(riskScore);

  const enabledAnalysts = {
    fundamental: !params.analysts || params.analysts.includes("fundamentals"),
    technical: !params.analysts || params.analysts.includes("market"),
    news: !params.analysts || params.analysts.includes("news"),
    sentiment: !params.analysts || params.analysts.includes("social"),
  };

  const marketTrendPct = summary.tunindex?.variationPct ?? 0;
  const marketSentiment: Sentiment = marketTrendPct > 0.6 ? "Bullish" : marketTrendPct < -0.6 ? "Bearish" : "Neutral";
  const isTopGainer = summary.topGainers?.some((item) => item.code === resolved.code) ?? false;
  const isTopLoser = summary.topLosers?.some((item) => item.code === resolved.code) ?? false;

  const technicalSignal = momentum > 0.35 ? "Bullish" : momentum < -0.35 ? "Bearish" : "Neutral";
  const sentimentSignal = toSentiment(volumeScore, changePct >= 0);

  const fundamental: AnalystSignal = enabledAnalysts.fundamental
    ? {
      id: "fundamental",
      name: "Noura Macro",
      role: "Fundamental Analyst",
      signal: marketSentiment,
      confidence: clamp(55 + Math.abs(marketTrendPct) * 6, 55, 90),
      reasoning: `Tunindex moved ${marketTrendPct.toFixed(2)}% last session, setting the macro tone for BVMT equities.`,
      details: [
        `Market session: ${summary.lastSession}`,
        `Index level: ${summary.tunindex?.current ?? "n/a"}`,
        `Recent change: ${changePct.toFixed(2)}% over ${recentSessions.length} sessions`,
      ],
      fullReport: params.depth === "deep"
        ? `### Market Backdrop\nTunindex at ${summary.tunindex?.current ?? "n/a"} with a ${marketTrendPct.toFixed(2)}% move.\n\n### Equity Context\n${lastSession.valeur} (${resolved.code}) moved ${changePct.toFixed(2)}% in the last ${recentSessions.length} sessions with volume trend score ${volumeScore.toFixed(2)}.`
        : undefined,
    }
    : {
      id: "fundamental",
      name: "Noura Macro",
      role: "Fundamental Analyst",
      signal: "Neutral",
      confidence: 50,
      reasoning: "Fundamental analyst not requested for this run.",
      details: ["Skipped"],
    };

  const technical: AnalystSignal = enabledAnalysts.technical
    ? {
      id: "technical",
      name: "Youssef Charts",
      role: "Technical Analyst",
      signal: technicalSignal,
      confidence: clamp(55 + Math.abs(momentum) * 20 + volumeScore * 10, 55, 92),
      reasoning: `5-session momentum at ${momentum.toFixed(2)}% with ${volatility.toFixed(2)} volatility points signals ${technicalSignal.toLowerCase()} pressure.`,
      details: [
        `Close: ${lastSession.cloture.toFixed(2)}`,
        `High/Low: ${lastSession.plusHaut.toFixed(2)} / ${lastSession.plusBas.toFixed(2)}`,
        `Avg volume (10): ${averageVolume.toFixed(0)}`,
      ],
      fullReport: params.depth === "deep"
        ? `### Price Action\nLast close ${lastSession.cloture.toFixed(2)} vs open ${lastSession.ouverture.toFixed(2)}.\n\n### Trend\nMomentum ${momentum.toFixed(2)}% with volatility ${volatility.toFixed(2)}.`
        : undefined,
    }
    : {
      id: "technical",
      name: "Youssef Charts",
      role: "Technical Analyst",
      signal: "Neutral",
      confidence: 50,
      reasoning: "Technical analyst not requested for this run.",
      details: ["Skipped"],
    };

  const newsSignal: Sentiment = isTopGainer ? "Bullish" : isTopLoser ? "Bearish" : "Neutral";

  const news: AnalystSignal = enabledAnalysts.news
    ? {
      id: "news",
      name: "Salma Pulse",
      role: "News Analyst",
      signal: newsSignal,
      confidence: isTopGainer || isTopLoser ? 78 : 55,
      reasoning: isTopGainer
        ? "Stock appears in latest top gainers list, indicating positive flow."
        : isTopLoser
          ? "Stock appears in latest top losers list, signaling negative flow."
          : "No major ranking shifts detected for the latest session.",
      details: [
        `Top gainers list: ${summary.topGainers?.length ?? 0} entries`,
        `Top losers list: ${summary.topLosers?.length ?? 0} entries`,
        `Session: ${summary.lastSession}`,
      ],
      fullReport: params.depth === "deep"
        ? `### Market Movers\n${lastSession.valeur} is ${isTopGainer ? "" : "not "}in the top gainers list and ${isTopLoser ? "" : "not "}in the top losers list.`
        : undefined,
    }
    : {
      id: "news",
      name: "Salma Pulse",
      role: "News Analyst",
      signal: "Neutral",
      confidence: 50,
      reasoning: "News analyst not requested for this run.",
      details: ["Skipped"],
    };

  const sentiment: AnalystSignal = enabledAnalysts.sentiment
    ? {
      id: "sentiment",
      name: "Karim Flow",
      role: "Sentiment Analyst",
      signal: sentimentSignal,
      confidence: clamp(55 + volumeScore * 25 + Math.abs(changePct) * 1.5, 55, 95),
      reasoning: `Volume score ${volumeScore.toFixed(2)} with ${changePct.toFixed(2)}% price change suggests ${sentimentSignal.toLowerCase()} positioning.`,
      details: [
        `Last volume: ${lastSession.quantiteNegociee.toFixed(0)}`,
        `Avg volume (10): ${averageVolume.toFixed(0)}`,
        `Transactions: ${lastSession.nbTransaction}`,
      ],
      fullReport: params.depth === "deep"
        ? `### Flow Summary\nVolume ${lastSession.quantiteNegociee.toFixed(0)} against ${averageVolume.toFixed(0)} average. Change ${changePct.toFixed(2)}%.`
        : undefined,
    }
    : {
      id: "sentiment",
      name: "Karim Flow",
      role: "Sentiment Analyst",
      signal: "Neutral",
      confidence: 50,
      reasoning: "Sentiment analyst not requested for this run.",
      details: ["Skipped"],
    };

  const researchBull: Researcher = {
    id: "research-bull",
    name: "Imen Growth",
    role: "Bullish Researcher",
    stance: "Bullish",
    thesis: `${lastSession.valeur} shows improving momentum (${momentum.toFixed(2)}%) with a ${changePct.toFixed(2)}% lift over recent sessions, suggesting accumulation.`,
    keyPoints: [
      `Price closed at ${lastSession.cloture.toFixed(2)} on ${lastSession.seance}.`,
      `Volume score at ${volumeScore.toFixed(2)} indicates interest.`,
      `Market tone is ${marketSentiment.toLowerCase()} on Tunindex.`,
    ],
    fullReport: params.depth === "deep"
      ? `### Bull Thesis\nMomentum and volume show improving demand, with Tunindex ${marketTrendPct.toFixed(2)}% supporting the backdrop.`
      : undefined,
  };

  const researchBear: Researcher = {
    id: "research-bear",
    name: "Adel Risk",
    role: "Bearish Researcher",
    stance: "Bearish",
    thesis: `Volatility (${volatility.toFixed(2)}) and recent drawdowns could pressure ${lastSession.valeur} if liquidity fades.`,
    keyPoints: [
      `Risk score at ${riskScore}/10.`,
      `Variation swings over last 10 sessions: ${volatility.toFixed(2)}.`,
      `Top movers list status: ${isTopGainer ? "gainer" : isTopLoser ? "loser" : "neutral"}.`,
    ],
    fullReport: params.depth === "deep"
      ? `### Bear Thesis\nVolatility remains elevated and a reversal could occur if volume falls below average.`
      : undefined,
  };

  const researchManager: Researcher = {
    id: "research-manager",
    name: "Lead Synthesis",
    role: "Research Manager",
    stance: action === "BUY" ? "Bullish" : action === "SELL" ? "Bearish" : "Neutral",
    thesis: `Given a ${changePct.toFixed(2)}% move and ${riskLevel.toLowerCase()} risk profile, the committee leans ${action === "BUY" ? "constructive" : action === "SELL" ? "defensive" : "cautious"}.`,
    keyPoints: [
      `Action signal: ${action}`,
      `Confidence base: ${Math.round(confidenceBase)}%`,
      `Risk level: ${riskLevel}`,
    ],
    fullReport: params.depth === "deep"
      ? `### Synthesis\nThe action ${action} balances momentum ${momentum.toFixed(2)}% with volatility ${volatility.toFixed(2)}.`
      : undefined,
  };

  const trader: TraderProposal = {
    id: "trader",
    name: "Exec Trader",
    role: "Head Trader",
    action,
    confidence: Math.round(confidenceBase),
    quantity: Math.max(100, Math.round(10000 / lastSession.cloture)),
    entryPrice: Number(lastSession.cloture.toFixed(2)),
    timeframe: "2-4 Weeks",
    reasoning: `Action based on ${recentSessions.length}-session trend and liquidity signals.`,
  };

  const risk: { conservative: RiskAssessment; neutral: RiskAssessment; aggressive: RiskAssessment; manager: RiskAssessment } = {
    conservative: {
      id: "risk-conservative",
      name: "Safe Guard",
      role: "Conservative Risk",
      approved: riskScore <= 6 && action !== "SELL",
      notes: "Conservative view favors lower volatility and positive momentum.",
      riskScore,
    },
    neutral: {
      id: "risk-neutral",
      name: "Balanced View",
      role: "Neutral Risk",
      approved: riskScore <= 7,
      notes: "Neutral view accepts moderate volatility with clear trend.",
      riskScore,
    },
    aggressive: {
      id: "risk-aggressive",
      name: "Growth Seeker",
      role: "Aggressive Risk",
      approved: true,
      notes: "Aggressive view prioritizes momentum over volatility.",
      riskScore: clamp(riskScore - 1, 1, 10),
    },
    manager: {
      id: "risk-manager",
      name: "Risk Chief",
      role: "Risk Manager",
      approved: riskScore <= 7,
      notes: `Risk score ${riskScore}/10 with ${riskLevel.toLowerCase()} exposure.`,
      riskScore,
    },
  };

  const decision: FinalDecision = {
    approved: risk.manager.approved,
    action,
    riskLevel,
    confidence: Math.round(confidenceBase),
    summary: `${lastSession.valeur} (${resolved.code}) shows a ${changePct.toFixed(2)}% move with ${riskLevel.toLowerCase()} risk; the committee sets ${action}.`,
    executedAt: new Date().toISOString(),
  };

  return {
    ticker: resolved.code,
    timestamp: new Date().toISOString(),
    price: Number(lastSession.cloture.toFixed(2)),
    analysts: {
      fundamental,
      technical,
      news,
      sentiment,
    },
    research: {
      bull: researchBull,
      bear: researchBear,
      manager: researchManager,
    },
    trader,
    risk,
    decision,
  };
}
