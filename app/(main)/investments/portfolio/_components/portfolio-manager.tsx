"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createPortfolio, deletePortfolio, updatePortfolio } from "@/actions/portfolio";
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

const emptyForm = {
  name: "",
  baseCurrency: "",
  riskProfile: "",
  description: "",
};

type Portfolio = {
  id: string;
  name: string;
  baseCurrency: string;
  riskProfile?: string | null;
  description?: string | null;
  holdings: Array<unknown>;
};

type PortfolioManagerProps = {
  portfolios: Portfolio[];
};

export default function PortfolioManager({ portfolios }: PortfolioManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [mode, setMode] = useState<"create" | "edit">("create");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formState, setFormState] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);

  const selectedPortfolio = useMemo(
    () => portfolios.find((portfolio) => portfolio.id === selectedId) || null,
    [portfolios, selectedId]
  );

  const startEdit = (portfolio: Portfolio) => {
    setMode("edit");
    setSelectedId(portfolio.id);
    setFormState({
      name: portfolio.name,
      baseCurrency: portfolio.baseCurrency,
      riskProfile: portfolio.riskProfile || "",
      description: portfolio.description || "",
    });
    setError(null);
  };

  const resetForm = () => {
    setMode("create");
    setSelectedId(null);
    setFormState(emptyForm);
    setError(null);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const name = formState.name.trim();
    const baseCurrency = formState.baseCurrency.trim();
    const riskProfile = formState.riskProfile.trim();
    const description = formState.description.trim();

    if (!name || !baseCurrency) {
      setError("Name and base currency are required.");
      return;
    }

    startTransition(async () => {
      if (mode === "create") {
        await createPortfolio({
          name,
          baseCurrency,
          riskProfile: riskProfile || undefined,
          description: description || undefined,
        });
      } else if (selectedId) {
        await updatePortfolio({
          portfolioId: selectedId,
          name,
          baseCurrency,
          riskProfile: riskProfile || undefined,
          description: description || undefined,
        });
      }

      resetForm();
      router.refresh();
    });
  };

  const handleDelete = (portfolioId: string) => {
    if (!window.confirm("Delete this portfolio? This cannot be undone.")) return;

    startTransition(async () => {
      await deletePortfolio(portfolioId);

      if (selectedId === portfolioId) {
        resetForm();
      }

      router.refresh();
    });
  };

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        {portfolios.length === 0 ? (
          <Card className="border bg-background/60">
            <CardHeader>
              <CardTitle>No portfolios yet</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Create your first portfolio to start tracking positions.
            </CardContent>
          </Card>
        ) : (
          portfolios.map((portfolio) => (
            <Card key={portfolio.id} className="border bg-background/60">
              <CardHeader className="space-y-2">
                <div className="space-y-1">
                  <CardTitle className="text-lg font-semibold">
                    {portfolio.name}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Base currency: {portfolio.baseCurrency}
                    {portfolio.riskProfile ? ` • ${portfolio.riskProfile}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => startEdit(portfolio)}
                    disabled={isPending}
                  >
                    Edit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() => handleDelete(portfolio.id)}
                    disabled={isPending}
                  >
                    Delete
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                {portfolio.description && <p>{portfolio.description}</p>}
                <p>Holdings: {portfolio.holdings.length}</p>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Card className="border bg-background/60">
        <CardHeader>
          <CardTitle>{mode === "edit" ? "Edit portfolio" : "Create portfolio"}</CardTitle>
        </CardHeader>
        <CardContent>
          {mode === "edit" && selectedPortfolio ? (
            <p className="text-xs text-muted-foreground mb-3">
              Editing {selectedPortfolio.name}
            </p>
          ) : null}
          <form onSubmit={handleSubmit} className="space-y-3">
            <Input
              name="name"
              placeholder="Portfolio name"
              value={formState.name}
              onChange={(event) =>
                setFormState((prev) => ({ ...prev, name: event.target.value }))
              }
              required
            />
            <Input
              name="baseCurrency"
              placeholder="Base currency (e.g., TND)"
              value={formState.baseCurrency}
              onChange={(event) =>
                setFormState((prev) => ({ ...prev, baseCurrency: event.target.value }))
              }
              required
            />
            <Select
              value={formState.riskProfile}
              onValueChange={(value) =>
                setFormState((prev) => ({ ...prev, riskProfile: value }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Risk profile" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="conservative">Conservative</SelectItem>
                <SelectItem value="balanced">Balanced</SelectItem>
                <SelectItem value="aggressive">Aggressive</SelectItem>
              </SelectContent>
            </Select>
            <Input
              name="description"
              placeholder="Description (optional)"
              value={formState.description}
              onChange={(event) =>
                setFormState((prev) => ({ ...prev, description: event.target.value }))
              }
            />
            {error ? <p className="text-xs text-destructive">{error}</p> : null}
            <div className="flex flex-col gap-2">
              <Button type="submit" className="w-full" disabled={isPending}>
                {mode === "edit" ? "Update Portfolio" : "Create Portfolio"}
              </Button>
              {mode === "edit" ? (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={resetForm}
                  disabled={isPending}
                >
                  Cancel Edit
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
