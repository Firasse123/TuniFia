"use client";

import Link from "next/link";
import { useState } from "react";
import CreateAccountDrawer from "@/components/create-account-drawer";
import { BudgetProgress } from "./budget-progress";
import { DashboardOverview } from "./transaction-overview";
import AccountCard from "./account-card";
import { PortfolioDashboard } from "./portfolio-dashboard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, PenBox } from "lucide-react";

export function DashboardSwitcher({
  accounts,
  transactions,
  budgetData,
  portfolios,
}) {
  const [view, setView] = useState("accounts");
  const [openAddHolding, setOpenAddHolding] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={view === "accounts" ? "default" : "outline"}
            onClick={() => setView("accounts")}
          >
            Accounts
          </Button>
          <Button
            type="button"
            variant={view === "portfolio" ? "default" : "outline"}
            onClick={() => setView("portfolio")}
          >
            Portfolio
          </Button>
          <Link href="/loans">
            <Button type="button" variant="outline">
              Loans
            </Button>
          </Link>
          <Link href="/checks">
            <Button type="button" variant="outline">
              Checks
            </Button>
          </Link>
          <Link href="/bills">
            <Button type="button" variant="outline">
              Bills
            </Button>
          </Link>
        </div>

        {view === "accounts" ? (
          <CreateAccountDrawer>
            <Card className="cursor-pointer border-dashed bg-background/60 transition-all hover:shadow-md hover:border-foreground/30">
              <CardContent className="flex items-center gap-3 px-4 py-3 text-muted-foreground">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                  <Plus className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">Add New Account</p>
                  <p className="text-xs text-muted-foreground">Connect a bank or wallet</p>
                </div>
              </CardContent>
            </Card>
          </CreateAccountDrawer>
        ) : (
          <button
            type="button"
            className="w-full text-left"
            onClick={() => {
              setView("portfolio");
              setOpenAddHolding(true);
            }}
          >
            <Card className="cursor-pointer border-dashed bg-background/60 transition-all hover:shadow-md hover:border-foreground/30">
              <CardContent className="flex items-center gap-3 px-4 py-3 text-muted-foreground">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                  <Plus className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">Add Investment</p>
                  <p className="text-xs text-muted-foreground">Log a new holding</p>
                </div>
              </CardContent>
            </Card>
          </button>
        )}
      </div>

      {view === "accounts" ? (
          <div className="space-y-6">
          <div className="rounded-xl border bg-background/60 p-1 shadow-sm">
            <BudgetProgress
              initialBudget={budgetData?.budget}
              currentExpenses={budgetData?.currentExpenses || 0}
            />
          </div>

          <div className="rounded-xl border bg-background/60 p-1 shadow-sm">
            <DashboardOverview accounts={accounts} transactions={transactions || []} />
          </div>

          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Accounts</h2>
                <p className="text-sm text-muted-foreground">
                  Manage balances across your connected accounts.
                </p>
              </div>
              <Link href="/transaction/create">
                <Button className="flex items-center gap-2">
                  <PenBox className="h-4 w-4" />
                  Add Transaction
                </Button>
              </Link>
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {accounts.length > 0 &&
                accounts.map((account) => (
                  <AccountCard key={account.id} account={account} />
                ))}
            </div>
          </div>
        </div>
      ) : (
        <PortfolioDashboard
          portfolios={portfolios}
          openAddHolding={openAddHolding}
          onAddHoldingOpenChange={setOpenAddHolding}
        />
      )}
    </div>
  );
}
