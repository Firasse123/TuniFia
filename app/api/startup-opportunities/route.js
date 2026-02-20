import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { parse } from "csv-parse/sync";

const DATA_PATH = path.resolve(
  process.cwd(),
  "smallBuisness",
  "tunisia_like_startups_sme.csv"
);

const parseNumber = (value) => {
  if (value === null || value === undefined || value === "") return 0;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? 0 : parsed;
};

export async function GET() {
  try {
    if (!fs.existsSync(DATA_PATH)) {
      return NextResponse.json(
        { error: "Dataset not found", details: DATA_PATH },
        { status: 500 }
      );
    }

    const content = fs.readFileSync(DATA_PATH, "utf-8");
    const records = parse(content, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    const items = records.map((row) => ({
      sector: row.sector,
      stage: row.stage,
      team_size: parseNumber(row.team_size),
      initial_investment_tnd: parseNumber(row.initial_investment_tnd),
      price_per_unit_tnd: parseNumber(row.price_per_unit_tnd),
      monthly_units_sold: parseNumber(row.monthly_units_sold),
      monthly_revenue_tnd: parseNumber(row.monthly_revenue_tnd),
      monthly_costs_tnd: parseNumber(row.monthly_costs_tnd),
      monthly_profit_tnd: parseNumber(row.monthly_profit_tnd),
      profit_margin_percent: parseNumber(row.profit_margin_percent),
      risk_level: row.risk_level,
    }));

    return NextResponse.json({ items });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load opportunities", details: String(error) },
      { status: 500 }
    );
  }
}
