"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PortfolioOverview } from "./portfolio-overview";

export function PortfolioDashboard({ portfolios, openAddHolding, onAddHoldingOpenChange }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Portfolios</h2>
          <p className="text-sm text-muted-foreground">
            Track multi-asset positions across your portfolios.
          </p>
        </div>
        <Link href="/investments/portfolio">
          <Button variant="outline">Manage portfolios</Button>
        </Link>
      </div>

      {portfolios.length === 0 ? (
        <Card className="border bg-background/60">
          <CardHeader>
            <CardTitle>No portfolios yet</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Create a portfolio to start tracking positions.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {portfolios.map((portfolio) => (
              <Card key={portfolio.id} className="border bg-background/60">
                <CardHeader className="space-y-1">
                  <CardTitle className="text-base font-semibold">
                    {portfolio.name}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Base: {portfolio.baseCurrency}
                    {portfolio.riskProfile ? ` • ${portfolio.riskProfile}` : ""}
                  </p>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-muted-foreground">
                  {portfolio.description && <p>{portfolio.description}</p>}
                  <p>Holdings: {portfolio.holdings.length}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <PortfolioOverview
            portfolios={portfolios}
            openAddHolding={openAddHolding}
            onAddHoldingOpenChange={onAddHoldingOpenChange}
          />
        </div>
      )}
    </div>
  );
}
