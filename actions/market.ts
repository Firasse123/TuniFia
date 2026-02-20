"use server";

import { db } from "@/lib/prisma";

export type StockPerformance = {
  symbol: string;
  name: string | null;
  close: number | null;
  change: number | null;
  changePct: number | null;
};

const numberFrom = (value: unknown): number | null => {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (typeof value === "object" && "toNumber" in (value as object)) {
    try {
      return (value as { toNumber: () => number }).toNumber();
    } catch (error) {
      return null;
    }
  }
  return null;
};

const formatVolume = (value: number) => {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toString();
};

const mapPerformance = (row: {
  stock: { symbol: string; name: string | null };
  close: unknown;
  change: unknown;
  changePct: number | null;
}): StockPerformance => ({
  symbol: row.stock.symbol,
  name: row.stock.name,
  close: numberFrom(row.close),
  change: numberFrom(row.change),
  changePct: row.changePct ?? null,
});

export async function getLatestTradingDate(): Promise<Date | null> {
  const latest = await db.stockPrice.findFirst({
    orderBy: { date: "desc" },
    select: { date: true },
  });
  return latest?.date ?? null;
}

export async function getStocksByPerformance(
  date?: Date | string,
  limit = 5
): Promise<{ date: Date | null; topGainers: StockPerformance[]; topLosers: StockPerformance[] }> {
  const resolvedDate =
    date instanceof Date
      ? date
      : typeof date === "string"
        ? new Date(date)
        : await getLatestTradingDate();

  if (!resolvedDate) {
    return { date: null, topGainers: [], topLosers: [] };
  }

  const [topGainers, topLosers] = await Promise.all([
    db.stockPrice.findMany({
      where: { date: resolvedDate, changePct: { gt: 0 } },
      include: { stock: { select: { symbol: true, name: true } } },
      orderBy: { changePct: "desc" },
      take: limit,
    }),
    db.stockPrice.findMany({
      where: { date: resolvedDate, changePct: { lt: 0 } },
      include: { stock: { select: { symbol: true, name: true } } },
      orderBy: { changePct: "asc" },
      take: limit,
    }),
  ]);

  return {
    date: resolvedDate,
    topGainers: topGainers.map(mapPerformance),
    topLosers: topLosers.map(mapPerformance),
  };
}

export async function getMarketOverview(): Promise<{
  index: {
    name: string;
    value: number | null;
    change: number | null;
    changePct: number | null;
    date: Date | null;
    time: string | null;
  } | null;
  stats: {
    totalVolume: string;
    advancers: number;
    decliners: number;
    unchanged: number;
    sentiment: string;
    sentimentEmoji: string;
  };
  topGainers: StockPerformance[];
  topLosers: StockPerformance[];
}> {
  const latestDate = await getLatestTradingDate();

  if (!latestDate) {
    return {
      index: null,
      stats: {
        totalVolume: "0",
        advancers: 0,
        decliners: 0,
        unchanged: 0,
        sentiment: "Neutre",
        sentimentEmoji: "😐",
      },
      topGainers: [],
      topLosers: [],
    };
  }

  const [index, prices, movers] = await Promise.all([
    db.marketIndex.findFirst({
      where: { name: "TUNINDEX", date: latestDate },
      select: {
        name: true,
        value: true,
        change: true,
        changePct: true,
        date: true,
        time: true,
      },
    }),
    db.stockPrice.findMany({
      where: { date: latestDate },
      select: { changePct: true, volume: true },
    }),
    getStocksByPerformance(latestDate, 5),
  ]);

  let totalVolume = 0;
  let advancers = 0;
  let decliners = 0;
  let unchanged = 0;
  let totalChangePct = 0;
  let changePctCount = 0;

  for (const price of prices) {
    totalVolume += price.volume ?? 0;
    if (price.changePct === null || price.changePct === undefined) continue;
    changePctCount += 1;
    totalChangePct += price.changePct;
    if (price.changePct > 0) advancers += 1;
    else if (price.changePct < 0) decliners += 1;
    else unchanged += 1;
  }

  const avgChangePct = changePctCount ? totalChangePct / changePctCount : 0;
  const sentimentEmoji = avgChangePct > 0.5 ? "😊" : avgChangePct < -0.5 ? "😟" : "😐";
  const sentiment = avgChangePct > 0.5 ? "Positif" : avgChangePct < -0.5 ? "Negatif" : "Neutre";

  return {
    index: index
      ? {
          name: index.name,
          value: numberFrom(index.value),
          change: numberFrom(index.change),
          changePct: index.changePct ?? null,
          date: index.date,
          time: index.time ?? null,
        }
      : null,
    stats: {
      totalVolume: formatVolume(totalVolume),
      advancers,
      decliners,
      unchanged,
      sentiment,
      sentimentEmoji,
    },
    topGainers: movers.topGainers,
    topLosers: movers.topLosers,
  };
}
