"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const STAGES = ["Idea", "Early", "Growth", "Scale"];
const RISK_LEVELS = ["Low", "Medium", "High"];

export default function AddProjectPage() {
  const [form, setForm] = useState({
    sector: "",
    stage: "",
    team_size: "",
    initial_investment_tnd: "",
    price_per_unit_tnd: "",
    monthly_units_sold: "",
    monthly_costs_tnd: "",
    risk_level: "",
  });

  const handleChange = (key) => (event) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
  };

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[radial-gradient(circle_at_top,_rgba(15,23,42,0.08),_transparent_55%)]">
      <div className="container mx-auto px-6 pb-16 pt-24">
        <div className="flex items-center justify-between">
          <Link
            href="/invest/invest4good/small_buinesses"
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-slate-600 transition hover:-translate-y-0.5 hover:bg-white"
          >
            Back to Opportunities
          </Link>
        </div>

        <div className="mx-auto mt-8 max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-slate-500">
            Entrepreneur Access
          </p>
          <h1 className="mt-4 text-4xl font-semibold text-slate-900 sm:text-5xl">
            Add your project
          </h1>
          <p className="mt-4 text-base text-slate-600 sm:text-lg">
            Provide the key metrics so investors can evaluate your opportunity.
          </p>
        </div>

        <Card className="mx-auto mt-10 max-w-3xl border bg-white/80 shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl font-semibold text-slate-900">
              Project Details
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs text-slate-500">Sector</p>
              <Input value={form.sector} onChange={handleChange("sector")} placeholder="e.g. Tech" />
            </div>
            <div className="space-y-2">
              <p className="text-xs text-slate-500">Stage</p>
              <Select value={form.stage} onValueChange={(value) => setForm((prev) => ({ ...prev, stage: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select stage" />
                </SelectTrigger>
                <SelectContent>
                  {STAGES.map((stage) => (
                    <SelectItem key={stage} value={stage}>
                      {stage}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <p className="text-xs text-slate-500">Team size</p>
              <Input value={form.team_size} onChange={handleChange("team_size")} placeholder="e.g. 5" />
            </div>
            <div className="space-y-2">
              <p className="text-xs text-slate-500">Initial investment (TND)</p>
              <Input
                value={form.initial_investment_tnd}
                onChange={handleChange("initial_investment_tnd")}
                placeholder="e.g. 50000"
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs text-slate-500">Price per unit (TND)</p>
              <Input
                value={form.price_per_unit_tnd}
                onChange={handleChange("price_per_unit_tnd")}
                placeholder="e.g. 25"
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs text-slate-500">Monthly units sold</p>
              <Input
                value={form.monthly_units_sold}
                onChange={handleChange("monthly_units_sold")}
                placeholder="e.g. 1200"
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs text-slate-500">Monthly costs (TND)</p>
              <Input
                value={form.monthly_costs_tnd}
                onChange={handleChange("monthly_costs_tnd")}
                placeholder="e.g. 32000"
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs text-slate-500">Risk level</p>
              <Select value={form.risk_level} onValueChange={(value) => setForm((prev) => ({ ...prev, risk_level: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select risk" />
                </SelectTrigger>
                <SelectContent>
                  {RISK_LEVELS.map((risk) => (
                    <SelectItem key={risk} value={risk}>
                      {risk}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="md:col-span-2">
              <Button type="button" className="w-full">
                Submit project
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
