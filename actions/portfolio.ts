"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/prisma";

async function recalcPortfolioAllocations(tx: typeof db, portfolioId: string) {
  const holdings = await tx.portfolioHolding.findMany({
    where: { portfolioId },
    select: { id: true, marketValue: true },
  });

  const totalValue = holdings.reduce(
    (sum, holding) => sum + holding.marketValue.toNumber(),
    0
  );

  for (const holding of holdings) {
    const allocation = totalValue > 0 ? (holding.marketValue.toNumber() / totalValue) * 100 : 0;
    await tx.portfolioHolding.update({
      where: { id: holding.id },
      data: { allocationPct: allocation },
    });
  }
}

export async function createPortfolio({
  name,
  baseCurrency,
  riskProfile,
  description,
}: {
  name: string;
  baseCurrency: string;
  riskProfile?: string;
  description?: string;
}) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
  });
  if (!user) throw new Error("User not found");

  return db.portfolio.create({
    data: {
      userId: user.id,
      name,
      baseCurrency,
      riskProfile,
      description,
    },
  });
}

export async function updatePortfolio({
  portfolioId,
  name,
  baseCurrency,
  riskProfile,
  description,
}: {
  portfolioId: string;
  name: string;
  baseCurrency: string;
  riskProfile?: string;
  description?: string;
}) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
  });
  if (!user) throw new Error("User not found");

  const portfolio = await db.portfolio.findFirst({
    where: { id: portfolioId, userId: user.id },
  });
  if (!portfolio) throw new Error("Portfolio not found");

  const updated = await db.portfolio.update({
    where: { id: portfolioId },
    data: {
      name,
      baseCurrency,
      riskProfile: riskProfile || null,
      description: description || null,
    },
  });

  revalidatePath("/investments/portfolio");
  return updated;
}

export async function deletePortfolio(portfolioId: string) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
  });
  if (!user) throw new Error("User not found");

  const portfolio = await db.portfolio.findFirst({
    where: { id: portfolioId, userId: user.id },
  });
  if (!portfolio) throw new Error("Portfolio not found");

  await db.portfolio.delete({
    where: { id: portfolioId },
  });

  revalidatePath("/investments/portfolio");
  return { success: true };
}

export async function getUserPortfolios() {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
  });
  if (!user) throw new Error("User not found");

  const portfolios = await db.portfolio.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { holdings: true },
  });

  return portfolios.map((portfolio) => ({
    ...portfolio,
    holdings: portfolio.holdings.map((holding) => ({
      ...holding,
      quantity: holding.quantity.toNumber(),
      avgPrice: holding.avgPrice.toNumber(),
      currentPrice: holding.currentPrice.toNumber(),
      marketValue: holding.marketValue.toNumber(),
      costBasis: holding.costBasis.toNumber(),
      unrealizedPnL: holding.unrealizedPnL.toNumber(),
      unrealizedPnLPct: holding.unrealizedPnLPct,
      allocationPct: holding.allocationPct,
    })),
  }));
}

export async function addPortfolioHolding({
  portfolioId,
  assetType,
  symbol,
  name,
  exchange,
  currency,
  quantity,
  avgPrice,
  currentPrice,
  marketValue,
  costBasis,
  unrealizedPnL,
  unrealizedPnLPct,
  allocationPct,
}: {
  portfolioId: string;
  assetType: "STOCK" | "FUND" | "ETF" | "BOND" | "CRYPTO" | "CASH" | "OTHER";
  symbol: string;
  name: string;
  exchange?: string;
  currency: string;
  quantity: number;
  avgPrice: number;
  currentPrice: number;
  marketValue?: number;
  costBasis?: number;
  unrealizedPnL?: number;
  unrealizedPnLPct?: number;
  allocationPct?: number;
}) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
  });
  if (!user) throw new Error("User not found");

  const portfolio = await db.portfolio.findFirst({
    where: { id: portfolioId, userId: user.id },
  });
  if (!portfolio) throw new Error("Portfolio not found");

  const computedMarketValue = marketValue ?? quantity * currentPrice;
  const computedCostBasis = costBasis ?? quantity * avgPrice;
  const computedUnrealizedPnL = unrealizedPnL ?? computedMarketValue - computedCostBasis;
  const computedUnrealizedPnLPct =
    unrealizedPnLPct ?? (computedCostBasis ? (computedUnrealizedPnL / computedCostBasis) * 100 : 0);

  return db.$transaction(async (tx) => {
    const created = await tx.portfolioHolding.create({
      data: {
        portfolioId,
        assetType,
        symbol,
        name,
        exchange,
        currency,
        quantity,
        avgPrice,
        currentPrice,
        marketValue: computedMarketValue,
        costBasis: computedCostBasis,
        unrealizedPnL: computedUnrealizedPnL,
        unrealizedPnLPct: computedUnrealizedPnLPct,
        allocationPct: allocationPct ?? 0,
      },
    });

    await recalcPortfolioAllocations(tx, portfolioId);

    return created;
  });
}

export async function updatePortfolioHolding({
  holdingId,
  assetType,
  symbol,
  name,
  exchange,
  currency,
  quantity,
  avgPrice,
  currentPrice,
  marketValue,
  costBasis,
  unrealizedPnL,
  unrealizedPnLPct,
  allocationPct,
}: {
  holdingId: string;
  assetType: "STOCK" | "FUND" | "ETF" | "BOND" | "CRYPTO" | "CASH" | "OTHER";
  symbol: string;
  name: string;
  exchange?: string;
  currency: string;
  quantity: number;
  avgPrice: number;
  currentPrice: number;
  marketValue?: number;
  costBasis?: number;
  unrealizedPnL?: number;
  unrealizedPnLPct?: number;
  allocationPct?: number;
}) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
  });
  if (!user) throw new Error("User not found");

  const holding = await db.portfolioHolding.findFirst({
    where: { id: holdingId, portfolio: { userId: user.id } },
  });
  if (!holding) throw new Error("Holding not found");

  const computedMarketValue = marketValue ?? quantity * currentPrice;
  const computedCostBasis = costBasis ?? quantity * avgPrice;
  const computedUnrealizedPnL = unrealizedPnL ?? computedMarketValue - computedCostBasis;
  const computedUnrealizedPnLPct =
    unrealizedPnLPct ?? (computedCostBasis ? (computedUnrealizedPnL / computedCostBasis) * 100 : 0);

  return db.$transaction(async (tx) => {
    const updated = await tx.portfolioHolding.update({
      where: { id: holdingId },
      data: {
        assetType,
        symbol,
        name,
        exchange,
        currency,
        quantity,
        avgPrice,
        currentPrice,
        marketValue: computedMarketValue,
        costBasis: computedCostBasis,
        unrealizedPnL: computedUnrealizedPnL,
        unrealizedPnLPct: computedUnrealizedPnLPct,
        allocationPct: allocationPct ?? 0,
      },
    });

    await recalcPortfolioAllocations(tx, holding.portfolioId);

    return updated;
  });
}

export async function deletePortfolioHolding(holdingId: string) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
  });
  if (!user) throw new Error("User not found");

  const holding = await db.portfolioHolding.findFirst({
    where: { id: holdingId, portfolio: { userId: user.id } },
  });
  if (!holding) throw new Error("Holding not found");

  return db.$transaction(async (tx) => {
    await tx.portfolioHolding.delete({
      where: { id: holdingId },
    });

    await recalcPortfolioAllocations(tx, holding.portfolioId);

    return { success: true };
  });
}
