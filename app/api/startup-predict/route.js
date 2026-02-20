import { NextResponse } from "next/server";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";

const MIN_INVESTMENT = 100;

const PYTHON_PATH =
  process.env.STARTUP_PREDICTOR_PYTHON ||
  process.env.ENERGY_PREDICTOR_PYTHON ||
  "python";

const MODEL_REVENUE = path.resolve(
  process.cwd(),
  "smallBuisness",
  "models",
  "revenue_model.pkl"
);

const MODEL_MARGIN = path.resolve(
  process.cwd(),
  "smallBuisness",
  "models",
  "profit_margin_model.pkl"
);

const SCRIPT_PATH = path.resolve(process.cwd(), "smallBuisness", "predict.py");

export async function POST(req) {
  try {
    const payload = await req.json();

    const investment = Number(payload.initial_investment_tnd);
    if (!investment || Number.isNaN(investment)) {
      return NextResponse.json(
        { error: "Investment amount is required" },
        { status: 400 }
      );
    }

    if (investment < MIN_INVESTMENT) {
      return NextResponse.json(
        { error: `Minimum investment is ${MIN_INVESTMENT} TND` },
        { status: 400 }
      );
    }

    if (!fs.existsSync(PYTHON_PATH)) {
      return NextResponse.json(
        { error: "Python executable not found", details: PYTHON_PATH },
        { status: 500 }
      );
    }

    if (!fs.existsSync(MODEL_REVENUE) || !fs.existsSync(MODEL_MARGIN)) {
      return NextResponse.json(
        { error: "Model file not found", details: { MODEL_REVENUE, MODEL_MARGIN } },
        { status: 500 }
      );
    }

    if (!fs.existsSync(SCRIPT_PATH)) {
      return NextResponse.json(
        { error: "Prediction script not found", details: SCRIPT_PATH },
        { status: 500 }
      );
    }

    const args = [
      SCRIPT_PATH,
      "--revenue_model",
      MODEL_REVENUE,
      "--margin_model",
      MODEL_MARGIN,
      "--payload",
      JSON.stringify(payload),
    ];

    return await new Promise((resolve) => {
      const pythonProcess = spawn(PYTHON_PATH, args);

      let stdoutData = "";
      let stderrData = "";

      pythonProcess.stdout.on("data", (data) => {
        stdoutData += data.toString();
      });

      pythonProcess.stderr.on("data", (data) => {
        stderrData += data.toString();
      });

      pythonProcess.on("error", (error) => {
        resolve(
          NextResponse.json(
            { error: "Failed to start prediction", details: String(error) },
            { status: 500 }
          )
        );
      });

      pythonProcess.on("close", (code) => {
        if (code !== 0) {
          resolve(
            NextResponse.json(
              { error: "Prediction failed", details: stderrData.trim() },
              { status: 500 }
            )
          );
          return;
        }

        const jsonStartMarker = "__JSON_START__";
        const jsonEndMarker = "__JSON_END__";
        const jsonStartIndex = stdoutData.indexOf(jsonStartMarker);
        const jsonEndIndex = stdoutData.indexOf(jsonEndMarker);

        if (jsonStartIndex === -1 || jsonEndIndex === -1) {
          resolve(
            NextResponse.json(
              { error: "Invalid prediction output", details: stdoutData },
              { status: 500 }
            )
          );
          return;
        }

        const jsonString = stdoutData
          .substring(jsonStartIndex + jsonStartMarker.length, jsonEndIndex)
          .trim();

        try {
          const jsonData = JSON.parse(jsonString);
          resolve(NextResponse.json(jsonData));
        } catch (error) {
          resolve(
            NextResponse.json(
              { error: "Failed to parse prediction", details: String(error) },
              { status: 500 }
            )
          );
        }
      });
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Internal Server Error", details: String(error) },
      { status: 500 }
    );
  }
}
