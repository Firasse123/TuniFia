import Link from "next/link";
import { getUserPortfolios } from "@/actions/portfolio";
import { Button } from "@/components/ui/button";
import PortfolioManager from "./_components/portfolio-manager";

export default async function PortfolioPage() {
  const portfolios = await getUserPortfolios();

  return (
    <div className="min-h-screen bg-muted/30">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Portfolio Management
            </h1>
            <p className="text-sm text-muted-foreground">
              Track multi-asset portfolios and positions in one place.
            </p>
          </div>
          <Link href="/investments/ai-trading">
            <Button variant="outline">Back to AI Trading</Button>
          </Link>
        </div>

        <PortfolioManager portfolios={portfolios} />
      </div>
    </div>
  );
}
