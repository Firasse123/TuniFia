import { NextRequest, NextResponse } from "next/server";
import { buildTunisiaTradingData, MarketDataError } from "@/lib/tunisia-trading";

export async function POST(req: NextRequest) {
    try {
        const { ticker, date, analysts, depth } = await req.json();

        if (!ticker) {
            return NextResponse.json({ error: "Ticker is required" }, { status: 400 });
        }

        // Default to today if no date provided, formatted as YYYY-MM-DD
        const dateStr = date || new Date().toISOString().split('T')[0];

        // Validate date format YYYY-MM-DD
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!dateRegex.test(dateStr)) {
            return NextResponse.json({ error: "Date must be in YYYY-MM-DD format" }, { status: 400 });
        }

        console.log(`[API] Analyzing ${ticker} for ${dateStr} with analysts: ${analysts || "all"} and depth: ${depth || "shallow"}...`);

        const data = buildTunisiaTradingData({
            ticker,
            date: dateStr,
            analysts,
            depth,
        });

        return NextResponse.json(data);
    } catch (e) {
        if (e instanceof MarketDataError) {
            return NextResponse.json(
                { error: e.message, details: e.details, suggestions: e.suggestions },
                { status: e.status }
            );
        }

        console.error("[API] Internal Error:", e);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
