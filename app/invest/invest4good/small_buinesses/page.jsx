"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const MIN_INVESTMENT = 100;

export default function SmallBusinessesPage() {
  const [opportunities, setOpportunities] = useState([]);
  const [selectedSector, setSelectedSector] = useState("all");
  const [selected, setSelected] = useState(null);
  const [amount, setAmount] = useState(1000);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [prediction, setPrediction] = useState(null);
  const [investAmount, setInvestAmount] = useState("");

  const loadOpportunities = async () => {
    try {
      const response = await fetch("/api/startup-opportunities");
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to load opportunities");
      }
      setOpportunities(data.items || []);
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load opportunities");
    }
  };

  useMemo(() => {
    if (opportunities.length === 0) {
      loadOpportunities();
    }
  }, [opportunities.length]);

  const sectors = useMemo(() => {
    const values = new Set(opportunities.map((item) => item.sector));
    return ["all", ...Array.from(values).sort()];
  }, [opportunities]);

  const filtered = useMemo(() => {
    if (selectedSector === "all") return opportunities;
    return opportunities.filter((item) => item.sector === selectedSector);
  }, [opportunities, selectedSector]);

  const handleOpen = (item) => {
    setSelected(item);
    setIsDialogOpen(true);
    setError("");
    setPrediction(null);
    setInvestAmount("");
    setAmount(Number(item.initial_investment_tnd) || 1000);
  };

  const handleClose = (open) => {
    setIsDialogOpen(open);
    if (!open) {
      setError("");
      setPrediction(null);
      setInvestAmount("");
    }
  };

  const handlePredict = async () => {
    const numericAmount = Number(amount);

    if (!numericAmount || Number.isNaN(numericAmount)) {
      setError("Enter a valid investment amount.");
      return;
    }

    if (numericAmount < MIN_INVESTMENT) {
      setError(`Minimum investment is ${MIN_INVESTMENT} TND.`);
      return;
    }

    if (!selected) {
      setError("Select an opportunity first.");
      return;
    }

    setError("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/startup-predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...selected,
          initial_investment_tnd: numericAmount,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Prediction failed");
      }

      setPrediction(data);
    } catch (fetchError) {
      setError(fetchError.message || "Prediction failed.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[radial-gradient(circle_at_top,_rgba(15,23,42,0.08),_transparent_55%)]">
      <div className="container mx-auto px-6 pb-16 pt-24">
        <div className="flex items-center justify-between">
          <Link
            href="/invest/invest4good"
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-slate-600 transition hover:-translate-y-0.5 hover:bg-white"
          >
            Back to Invest4Good
          </Link>
        </div>

        <div className="mx-auto mt-8 max-w-3xl text-center animate-in fade-in slide-in-from-bottom-4 duration-700">
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-slate-500">
            Small Businesses
          </p>
          <h1 className="mt-4 text-4xl font-semibold text-slate-900 sm:text-5xl">
            Explore SME opportunities
          </h1>
          <p className="mt-4 text-base text-slate-600 sm:text-lg">
            Filter by sector and predict expected revenue and margin.
          </p>
        </div>

        <div className="mt-8 flex items-center justify-center">
          <Link href="/invest/invest4good/small_buinesses/add-project">
            <Button type="button" className="h-11">
              Sign in as entrepreneur
            </Button>
          </Link>
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Select value={selectedSector} onValueChange={setSelectedSector}>
            <SelectTrigger className="w-[220px] bg-white">
              <SelectValue placeholder="Select sector" />
            </SelectTrigger>
            <SelectContent>
              {sectors.map((sector) => (
                <SelectItem key={sector} value={sector}>
                  {sector === "all" ? "All sectors" : sector}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {error && <p className="text-sm text-red-500">{error}</p>}
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item, index) => (
            <Card key={`${item.sector}-${index}`} className="border bg-white/80 shadow-sm">
              <CardHeader className="space-y-2">
                <CardTitle className="text-lg font-semibold text-slate-900">
                  {item.sector}
                </CardTitle>
                <p className="text-xs text-slate-500">
                  Stage: {item.stage}  Team: {item.team_size}  Risk: {item.risk_level}
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Initial Investment</p>
                    <p className="font-semibold text-slate-900">
                      {Number(item.initial_investment_tnd).toLocaleString("fr-TN")} TND
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Monthly Units</p>
                    <p className="font-semibold text-slate-900">
                      {Number(item.monthly_units_sold).toLocaleString("fr-TN")}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Costs</p>
                    <p className="font-semibold text-slate-900">
                      {Number(item.monthly_costs_tnd).toLocaleString("fr-TN")} TND
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Profit (est.)</p>
                    <p className="font-semibold text-slate-900">
                      {Number(item.monthly_profit_tnd).toLocaleString("fr-TN")} TND
                    </p>
                  </div>
                </div>
                <Button type="button" className="w-full" onClick={() => handleOpen(item)}>
                  Predict Opportunity
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={handleClose}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-slate-900">
              {selected?.sector || "Opportunity"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Enter your investment amount to predict monthly revenue and profit margin.
            </p>
            <Input
              type="number"
              min={MIN_INVESTMENT}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="h-12 text-lg"
              placeholder="Enter amount"
            />

            <Button type="button" onClick={handlePredict} disabled={isLoading} className="w-full">
              {isLoading ? "Predicting..." : "Get Prediction"}
            </Button>

            {prediction && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-500">
                  Prediction Result
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-500">Predicted Revenue</p>
                    <p className="text-2xl font-semibold text-slate-900">
                      {Number(prediction.predicted_revenue_tnd).toFixed(2)} TND
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Profit Margin</p>
                    <p className="text-2xl font-semibold text-slate-900">
                      {Number(prediction.predicted_profit_margin_percent).toFixed(2)}%
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <p className="text-sm text-slate-600">Do you want to invest?</p>
                  <Input
                    type="number"
                    min={MIN_INVESTMENT}
                    value={investAmount}
                    onChange={(event) => setInvestAmount(event.target.value)}
                    className="h-11"
                    placeholder="Investment amount"
                  />
                  <Button type="button" className="w-full">
                    Confirm Investment
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
