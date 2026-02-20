import fs from "fs";
import path from "path";
import { parse } from "csv-parse/sync";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const parseNumber = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const cleaned = value.toString().replace(/\s/g, "").replace(",", ".");
  const parsed = parseFloat(cleaned);
  return Number.isNaN(parsed) ? null : parsed;
};

const parseInteger = (value) => {
  if (value === null || value === undefined || value === "") return 0;
  const cleaned = value.toString().replace(/\s/g, "");
  const parsed = parseInt(cleaned, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
};

const parseDate = (value) => {
  if (!value) return null;
  const [day, month, year] = value.split("/").map((part) => parseInt(part, 10));
  if (!day || !month || !year) return null;
  return new Date(Date.UTC(year, month - 1, day));
};

const chunkArray = (items, size) => {
  const chunks = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
};

const DATASET_PATH = path.join(process.cwd(), "data", "histo_cotation_2024.csv");

async function main() {
  try {
    if (!fs.existsSync(DATASET_PATH)) {
      throw new Error(`Dataset not found at ${DATASET_PATH}`);
    }

    const content = fs.readFileSync(DATASET_PATH, "utf8");
    const records = parse(content, {
      delimiter: ";",
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    const stockMap = new Map();
    const rowsBySymbol = new Map();
    const dailyMap = new Map();

    for (const record of records) {
      const symbol = record.CODE?.trim();
      const name = record.VALEUR?.trim();
      if (!symbol || !name) continue;

      const date = parseDate(record.SEANCE);
      if (!date) continue;

      const open = parseNumber(record.OUVERTURE);
      const close = parseNumber(record.CLOTURE);
      const low = parseNumber(record.PLUS_BAS);
      const high = parseNumber(record.PLUS_HAUT);
      const volume = parseInteger(record.QUANTITE_NEGOCIEE);
      const marketCap = parseNumber(record.CAPITAUX);

      stockMap.set(symbol, {
        symbol,
        name,
        sector: record.GROUPE?.trim() || null,
        marketCap,
      });

      if (!rowsBySymbol.has(symbol)) {
        rowsBySymbol.set(symbol, []);
      }
      rowsBySymbol.get(symbol).push({
        date,
        open,
        high,
        low,
        close,
        volume,
      });

      if (close !== null) {
        const dateKey = date.toISOString().slice(0, 10);
        if (!dailyMap.has(dateKey)) {
          dailyMap.set(dateKey, {
            date,
            totalClose: 0,
            count: 0,
            totalVolume: 0,
          });
        }
        const entry = dailyMap.get(dateKey);
        entry.totalClose += close;
        entry.count += 1;
        entry.totalVolume += volume;
      }
    }

    const stockIdMap = new Map();
    for (const stock of stockMap.values()) {
      const upserted = await prisma.stock.upsert({
        where: { symbol: stock.symbol },
        update: {
          name: stock.name,
          sector: stock.sector,
          marketCap: stock.marketCap,
          isActive: true,
        },
        create: {
          symbol: stock.symbol,
          name: stock.name,
          sector: stock.sector,
          marketCap: stock.marketCap,
          isActive: true,
        },
      });
      stockIdMap.set(stock.symbol, upserted.id);
    }

    let totalPrices = 0;
    for (const [symbol, rows] of rowsBySymbol.entries()) {
      const stockId = stockIdMap.get(symbol);
      if (!stockId) continue;

      rows.sort((a, b) => a.date - b.date);
      let previousClose = null;

      const priceData = rows.map((row) => {
        const change =
          previousClose === null || row.close === null
            ? null
            : row.close - previousClose;
        const changePct =
          previousClose && row.close !== null
            ? (change / previousClose) * 100
            : null;
        previousClose = row.close !== null ? row.close : previousClose;

        return {
          stockId,
          date: row.date,
          open: row.open ?? 0,
          high: row.high ?? 0,
          low: row.low ?? 0,
          close: row.close ?? 0,
          volume: row.volume ?? 0,
          change,
          changePct,
        };
      });

      for (const chunk of chunkArray(priceData, 1000)) {
        await prisma.stockPrice.createMany({
          data: chunk,
          skipDuplicates: true,
        });
        totalPrices += chunk.length;
      }
    }

    const dailyEntries = Array.from(dailyMap.values()).sort(
      (a, b) => a.date - b.date
    );

    let previousIndex = null;
    let indexCount = 0;
    for (const entry of dailyEntries) {
      if (!entry.count) continue;
      const value = entry.totalClose / entry.count;
      const change = previousIndex === null ? null : value - previousIndex;
      const changePct = previousIndex ? (change / previousIndex) * 100 : null;

      await prisma.marketIndex.upsert({
        where: {
          name_date: {
            name: "TUNINDEX",
            date: entry.date,
          },
        },
        update: {
          value,
          change,
          changePct,
          time: "16:00",
        },
        create: {
          name: "TUNINDEX",
          value,
          change,
          changePct,
          date: entry.date,
          time: "16:00",
        },
      });

      previousIndex = value;
      indexCount += 1;
    }

    console.log(`Stocks upserted: ${stockMap.size}`);
    console.log(`Prices imported: ${totalPrices}`);
    console.log(`TUNINDEX entries: ${indexCount}`);
  } catch (error) {
    console.error("Import failed:", error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main();
