import Link from "next/link";
import path from "path";
import { promises as fs } from "fs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingDown, TrendingUp } from "lucide-react";

const formatPercent = (value: number) => `${value.toFixed(2)}%`;
const formatPrice = (value: number) => value.toFixed(3);

const loadMarketSummary = async () => {
  const filePath = path.join(process.cwd(), "data", "market_summary.json");
  const content = await fs.readFile(filePath, "utf-8");
  return JSON.parse(content);
};

export default async function MarketPage() {
  const summary = await loadMarketSummary();
  const topGainers = summary.topGainers || [];
  const topLosers = summary.topLosers || [];

  return (
    <div className="container mx-auto space-y-8 px-4 py-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-foreground">Marche BVMT</h1>
        <p className="text-sm text-muted-foreground">
          Top haussiers et baissiers de la derniere seance.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="border-emerald-100 bg-emerald-50/30">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-emerald-700">Top haussiers</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {topGainers.length === 0 ? (
              <p className="text-sm text-slate-500">Aucune donnee disponible.</p>
            ) : (
              topGainers.map((stock: any, index: number) => (
                <Link
                  key={stock.code}
                  href={`/market/${encodeURIComponent(stock.code)}`}
                  className="block"
                >
                  <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow">
                    <div className="flex items-center gap-3">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-xs font-semibold text-emerald-700">
                        {index + 1}
                      </span>
                      <div>
                        <div className="font-semibold text-slate-900">{stock.code}</div>
                        <div className="text-xs text-slate-500">{stock.valeur}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center justify-end gap-1 text-lg font-semibold text-emerald-700">
                        <TrendingUp className="h-4 w-4" />
                        {formatPercent(stock.variationPct)}
                      </div>
                      <div className="text-xs text-slate-500">
                        {formatPrice(stock.cloture)}
                      </div>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-rose-100 bg-rose-50/30">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-rose-700">Top baissiers</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {topLosers.length === 0 ? (
              <p className="text-sm text-slate-500">Aucune donnee disponible.</p>
            ) : (
              topLosers.map((stock: any, index: number) => (
                <Link
                  key={stock.code}
                  href={`/market/${encodeURIComponent(stock.code)}`}
                  className="block"
                >
                  <div className="flex items-center justify-between rounded-lg bg-rose-50 px-3 py-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow">
                    <div className="flex items-center gap-3">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-rose-100 text-xs font-semibold text-rose-700">
                        {index + 1}
                      </span>
                      <div>
                        <div className="font-semibold text-slate-900">{stock.code}</div>
                        <div className="text-xs text-slate-500">{stock.valeur}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center justify-end gap-1 text-lg font-semibold text-rose-700">
                        <TrendingDown className="h-4 w-4" />
                        {formatPercent(stock.variationPct)}
                      </div>
                      <div className="text-xs text-slate-500">
                        {formatPrice(stock.cloture)}
                      </div>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}