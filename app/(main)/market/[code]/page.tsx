import path from "path";
import { promises as fs } from "fs";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import StockChart from "./stock-chart";

export const dynamic = "force-dynamic";
export const dynamicParams = true;

const parseDate = (value: string) => {
  const [day, month, year] = value.split("/").map((part) => Number(part));
  if (!day || !month || !year) return null;
  return new Date(Date.UTC(year, month - 1, day));
};

const formatDate = (value: string) => {
  const parsed = parseDate(value);
  if (!parsed) return value;
  return new Intl.DateTimeFormat("fr-TN", { dateStyle: "medium" }).format(parsed);
};

const formatPercent = (value: number) => `${value.toFixed(2)}%`;
const formatPrice = (value: number) => value.toFixed(3);

const loadOrganizedData = async () => {
  const filePath = path.join(process.cwd(), "data", "organized_stocks.json");
  const content = await fs.readFile(filePath, "utf-8");
  return JSON.parse(content);
};

export default async function StockPage({ params }: { params: { code: string } }) {
  const organized = await loadOrganizedData();
  const rawCode = Array.isArray(params.code) ? params.code.join("/") : params.code || "";
  const requestedCode = decodeURIComponent(rawCode).trim();
  const normalizedCode = requestedCode.toUpperCase();
  let records = organized.stocks?.[requestedCode] || [];

  if (!records.length && organized.stocks) {
    const matchKey = Object.keys(organized.stocks).find((key) => {
      const cleaned = key.trim().toUpperCase();
      return cleaned === normalizedCode;
    });

    if (matchKey) {
      records = organized.stocks[matchKey];
    }
  }

  if (!records.length && organized.stocks) {
    const fallbackKey = Object.keys(organized.stocks).find((key) => {
      const entries = organized.stocks[key] || [];
      return entries.some(
        (entry: any) => (entry.code || "").trim().toUpperCase() === normalizedCode
      );
    });

    if (fallbackKey) {
      records = organized.stocks[fallbackKey];
    }
  }

  if (!records.length) {
    const available = organized.stocks ? Object.keys(organized.stocks).slice(0, 30) : [];
    const debug = {
      params,
      requestedCode,
      rawCode,
    };
    return (
      <div className="container mx-auto space-y-6 px-4 py-10">
        <div className="rounded-xl border bg-background/60 p-6 shadow-sm">
          <h1 className="text-xl font-semibold">Stock introuvable</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Code demande: {requestedCode}
          </p>
          <pre className="mt-4 overflow-auto rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
            {JSON.stringify(debug, null, 2)}
          </pre>
          <p className="mt-2 text-sm text-muted-foreground">
            Codes disponibles (extrait):
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
            {available.map((code) => (
              <span key={code} className="rounded-full border px-2 py-1">
                {code}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const sorted = [...records].sort((a: any, b: any) => {
    const left = parseDate(a.seance)?.getTime() ?? 0;
    const right = parseDate(b.seance)?.getTime() ?? 0;
    return left - right;
  });

  const latest = sorted[sorted.length - 1];
  const previous = sorted.length > 1 ? sorted[sorted.length - 2] : null;
  const change = previous ? latest.cloture - previous.cloture : 0;
  const changePct = previous && previous.cloture ? (change / previous.cloture) * 100 : 0;

  const chartData = sorted.slice(-30).map((entry: any) => ({
    date: entry.seance,
    close: entry.cloture,
  }));

  return (
    <div className="container mx-auto space-y-8 px-4 py-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-foreground">{latest.valeur}</h1>
        <p className="text-sm text-muted-foreground">{latest.code}</p>
      </div>

      <Card className="border-0 bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-lg">
        <CardHeader className="space-y-2">
          <CardTitle className="text-2xl font-semibold">Cours actuel</CardTitle>
          <div className="text-4xl font-bold">{formatPrice(latest.cloture)}</div>
          <div className="flex flex-wrap items-center gap-3 text-sm font-medium">
            <span
              className={`rounded-full px-2 py-1 text-xs ${
                changePct >= 0 ? "bg-emerald-500/20" : "bg-rose-500/20"
              }`}
            >
              {formatPercent(changePct)}
            </span>
            <span className="text-white/80">{formatDate(latest.seance)}</span>
          </div>
        </CardHeader>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Ouverture</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {formatPrice(latest.ouverture)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Plus Haut</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {formatPrice(latest.plusHaut)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Plus Bas</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {formatPrice(latest.plusBas)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Volume</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {Math.round(latest.quantiteNegociee).toLocaleString("fr-TN")}
          </CardContent>
        </Card>
      </div>

      <Card className="border bg-background/60 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Evolution recente</CardTitle>
        </CardHeader>
        <CardContent className="h-[320px]">
          <StockChart data={chartData} />
        </CardContent>
      </Card>
    </div>
  );
}