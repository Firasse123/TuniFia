"use client";

import { useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import useFetch from "@/hooks/use-fetch";
import {
  addPortfolioHolding,
  updatePortfolioHolding,
  deletePortfolioHolding,
} from "@/actions/portfolio";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
  DrawerClose,
} from "@/components/ui/drawer";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from "recharts";

const COLORS = ["#0ea5e9", "#22c55e", "#f97316", "#ef4444", "#8b5cf6", "#14b8a6"];
const ASSET_TYPES = ["STOCK", "FUND", "ETF", "BOND", "CRYPTO", "CASH", "OTHER"];

export function PortfolioOverview({ portfolios, openAddHolding, onAddHoldingOpenChange }) {
  const router = useRouter();
  const [selectedPortfolioId, setSelectedPortfolioId] = useState(
    portfolios[0]?.id || ""
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingHolding, setEditingHolding] = useState(null);
  const [form, setForm] = useState({
    assetType: "STOCK",
    symbol: "",
    name: "",
    exchange: "",
    currency: "TND",
    quantity: "",
    avgPrice: "",
    currentPrice: "",
  });

  const resetForm = () => {
    setForm({
      assetType: "STOCK",
      symbol: "",
      name: "",
      exchange: "",
      currency: "TND",
      quantity: "",
      avgPrice: "",
      currentPrice: "",
    });
  };

  useEffect(() => {
    if (openAddHolding) {
      setEditingHolding(null);
      resetForm();
      setDrawerOpen(true);
    }
  }, [openAddHolding]);

  useEffect(() => {
    if (!drawerOpen && openAddHolding && onAddHoldingOpenChange) {
      onAddHoldingOpenChange(false);
    }
  }, [drawerOpen, openAddHolding, onAddHoldingOpenChange]);

  const selectedPortfolio = useMemo(
    () => portfolios.find((portfolio) => portfolio.id === selectedPortfolioId),
    [portfolios, selectedPortfolioId]
  );

  const holdings = selectedPortfolio?.holdings || [];
  const recentHoldings = [...holdings]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  const chartData = useMemo(() => {
    const grouped = holdings.reduce((acc, holding) => {
      const key = holding.assetType || "OTHER";
      acc[key] = (acc[key] || 0) + Number(holding.marketValue || 0);
      return acc;
    }, {});

    return Object.entries(grouped).map(([name, value]) => ({ name, value }));
  }, [holdings]);

  const { fn: addHoldingFn, data: addResult, error: addError } = useFetch(addPortfolioHolding);
  const { fn: updateHoldingFn, data: updateResult, error: updateError } = useFetch(updatePortfolioHolding);
  const { fn: deleteHoldingFn, data: deleteResult, error: deleteError } = useFetch(deletePortfolioHolding);

  useEffect(() => {
    if (addResult) {
      toast.success("Holding added successfully");
      setDrawerOpen(false);
      setEditingHolding(null);
      router.refresh();
    }
  }, [addResult, router]);

  useEffect(() => {
    if (updateResult) {
      toast.success("Holding updated successfully");
      setDrawerOpen(false);
      setEditingHolding(null);
      router.refresh();
    }
  }, [updateResult, router]);

  useEffect(() => {
    if (deleteResult) {
      toast.success("Holding deleted successfully");
      router.refresh();
    }
  }, [deleteResult, router]);

  useEffect(() => {
    const error = addError || updateError || deleteError;
    if (error) {
      toast.error(error.message || "Holding action failed");
    }
  }, [addError, updateError, deleteError]);

  useEffect(() => {
    if (selectedPortfolioId) {
      return;
    }
    if (portfolios.length > 0) {
      setSelectedPortfolioId(portfolios[0].id);
    }
  }, [portfolios, selectedPortfolioId]);

  const handleChange = (key) => (event) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
  };

  const openAddDrawer = () => {
    setEditingHolding(null);
    resetForm();
    setDrawerOpen(true);
  };

  const openEditDrawer = (holding) => {
    setEditingHolding(holding);
    setForm({
      assetType: holding.assetType || "OTHER",
      symbol: holding.symbol || "",
      name: holding.name || "",
      exchange: holding.exchange || "",
      currency: holding.currency || "TND",
      quantity: String(holding.quantity ?? ""),
      avgPrice: String(holding.avgPrice ?? ""),
      currentPrice: String(holding.currentPrice ?? ""),
    });
    setDrawerOpen(true);
  };

  const handleSubmitHolding = async () => {
    if (!selectedPortfolioId) {
      toast.error("Select a portfolio first");
      return;
    }

    const payload = {
      portfolioId: selectedPortfolioId,
      assetType: form.assetType,
      symbol: form.symbol.trim(),
      name: form.name.trim(),
      exchange: form.exchange.trim() || undefined,
      currency: form.currency.trim(),
      quantity: Number(form.quantity),
      avgPrice: Number(form.avgPrice),
      currentPrice: Number(form.currentPrice),
    };

    if (!payload.symbol || !payload.name) {
      toast.error("Symbol and name are required");
      return;
    }

    if ([payload.quantity, payload.avgPrice, payload.currentPrice].some((value) => Number.isNaN(value))) {
      toast.error("Enter valid numeric values");
      return;
    }

    if (editingHolding) {
      await updateHoldingFn({
        holdingId: editingHolding.id,
        ...payload,
      });
      return;
    }

    await addHoldingFn(payload);
  };

  const handleDeleteHolding = async (holdingId) => {
    const confirmed = window.confirm("Delete this holding? This action cannot be undone.");
    if (!confirmed) return;
    await deleteHoldingFn(holdingId);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Portfolio Overview</h2>
          <p className="text-sm text-muted-foreground">
            Recent investments and allocation by asset category.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={selectedPortfolioId} onValueChange={setSelectedPortfolioId}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Select portfolio" />
            </SelectTrigger>
            <SelectContent>
              {portfolios.map((portfolio) => (
                <SelectItem key={portfolio.id} value={portfolio.id}>
                  {portfolio.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
            <DrawerTrigger asChild>
              <Button onClick={openAddDrawer}>Add Holdings</Button>
            </DrawerTrigger>
            <DrawerContent>
              <DrawerHeader>
                <DrawerTitle>{editingHolding ? "Edit investment" : "Add investment"}</DrawerTitle>
              </DrawerHeader>
              <div className="space-y-3 px-4 pb-4">
                <Select value={form.assetType} onValueChange={(value) => setForm((prev) => ({ ...prev, assetType: value }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Asset type" />
                  </SelectTrigger>
                  <SelectContent>
                    {ASSET_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input placeholder="Symbol" value={form.symbol} onChange={handleChange("symbol")} />
                <Input placeholder="Name" value={form.name} onChange={handleChange("name")} />
                <Input placeholder="Exchange (optional)" value={form.exchange} onChange={handleChange("exchange")} />
                <Input placeholder="Currency" value={form.currency} onChange={handleChange("currency")} />
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <Input placeholder="Quantity" value={form.quantity} onChange={handleChange("quantity")} />
                  <Input placeholder="Avg price" value={form.avgPrice} onChange={handleChange("avgPrice")} />
                  <Input placeholder="Current price" value={form.currentPrice} onChange={handleChange("currentPrice")} />
                </div>
                <div className="flex gap-3">
                  <DrawerClose asChild>
                    <Button variant="outline" className="flex-1">Cancel</Button>
                  </DrawerClose>
                  <Button className="flex-1" onClick={handleSubmitHolding}>
                    {editingHolding ? "Update holding" : "Save holding"}
                  </Button>
                </div>
              </div>
            </DrawerContent>
          </Drawer>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <Card className="border bg-background/60">
          <CardHeader>
            <CardTitle>Recent investments</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {recentHoldings.length === 0 ? (
              <p className="text-muted-foreground">No holdings yet.</p>
            ) : (
              recentHoldings.map((holding) => (
                <div key={holding.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white/70 px-3 py-2">
                  <div>
                    <p className="font-medium text-foreground">{holding.symbol}</p>
                    <p className="text-xs text-muted-foreground">{holding.name}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="text-right">
                      <p className="font-semibold text-foreground">
                        {Number(holding.marketValue).toLocaleString("fr-TN")} {holding.currency}
                      </p>
                      <p className="text-xs text-muted-foreground">{holding.assetType}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openEditDrawer(holding)}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => handleDeleteHolding(holding.id)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border bg-background/60">
          <CardHeader>
            <CardTitle>Allocation by category</CardTitle>
          </CardHeader>
          <CardContent className="h-[280px]">
            {chartData.length === 0 ? (
              <p className="text-sm text-muted-foreground">No holdings yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={chartData} dataKey="value" nameKey="name" outerRadius={90}>
                    {chartData.map((_, index) => (
                      <Cell key={index} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name) => [Number(value).toFixed(2), name]}
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "var(--radius)",
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
