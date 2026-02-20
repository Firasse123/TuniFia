import fs from "fs";
import path from "path";
import { parse } from "csv-parse/sync";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const parseBoolean = (value) => {
  if (typeof value === "boolean") return value;
  if (value === null || value === undefined) return false;
  const normalized = value.toString().trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "yes";
};

const parseNumber = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const cleaned = value.toString().replace(/\s/g, "").replace(",", ".");
  const parsed = parseFloat(cleaned);
  return Number.isNaN(parsed) ? null : parsed;
};

const DATASET_PATH = path.join(process.cwd(), "data", "bvmt_stocks_reference.csv");

async function main() {
  try {
    if (!fs.existsSync(DATASET_PATH)) {
      throw new Error(`Dataset not found at ${DATASET_PATH}`);
    }

    const content = fs.readFileSync(DATASET_PATH, "utf8");
    const records = parse(content, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    let upserted = 0;
    const symbols = [];
    for (const record of records) {
      const symbol = record.symbol?.trim();
      const name = record.name?.trim();
      if (!symbol || !name) continue;

      symbols.push(symbol);

      await prisma.stock.upsert({
        where: { symbol },
        update: {
          name,
          nameFr: record.nameFr?.trim() || null,
          nameAr: record.nameAr?.trim() || null,
          sector: record.sector?.trim() || null,
          marketCap: parseNumber(record.marketCap),
          isActive: parseBoolean(record.isActive),
        },
        create: {
          symbol,
          name,
          nameFr: record.nameFr?.trim() || null,
          nameAr: record.nameAr?.trim() || null,
          sector: record.sector?.trim() || null,
          marketCap: parseNumber(record.marketCap),
          isActive: parseBoolean(record.isActive),
        },
      });

      upserted += 1;
    }

    console.log(`Stocks upserted: ${upserted}`);

    if (symbols.length > 0) {
      const cleanupResult = await prisma.stock.deleteMany({
        where: {
          symbol: { notIn: symbols },
        },
      });
      console.log(`Stocks removed: ${cleanupResult.count}`);
    }
  } catch (error) {
    console.error("Stock import failed:", error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main();
