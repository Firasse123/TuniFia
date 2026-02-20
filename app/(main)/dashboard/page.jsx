import React from "react";
import { getUserAccounts, getDashboardData } from "@/actions/dashboard";
import { getCurrentBudget } from "@/actions/budget";
import { getUserPortfolios } from "@/actions/portfolio";
import { DashboardSwitcher } from "./_components/dashboard-switcher";




const DashboardPage = async () => {
    const [accounts, transactions, portfolios] = await Promise.all([
        getUserAccounts(),
        getDashboardData(),
        getUserPortfolios(),
    ]);
    const defaultAccount = accounts?.find((account) => account.isDefault);

    let budgetData = null;
    if (defaultAccount) {
        budgetData = await getCurrentBudget(defaultAccount.id);
    }

    return (
        <div className="min-h-screen bg-muted/30">
            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
                <DashboardHeader />

                <div className="mt-6 grid gap-6">
                    <DashboardSwitcher
                        accounts={accounts}
                        transactions={transactions || []}
                        budgetData={budgetData}
                        portfolios={portfolios}
                    />
                </div>
            </div>
        </div>
    );
};
export default DashboardPage;

const DashboardHeader = () => {
    return (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                    Dashboard
                </h1>
                <p className="text-sm text-muted-foreground">
                    Track your finances, accounts, and monthly insights at a glance.
                </p>
            </div>
        </div>
    );
};
