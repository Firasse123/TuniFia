import json
from pathlib import Path

root_dir = Path(__file__).resolve().parents[2]
summary_path = root_dir / "data" / "market_summary.json"
organized_path = root_dir / "data" / "organized_stocks.json"
output_path = root_dir / "data" / "market_summary_grouped.json"

if not summary_path.exists():
    raise FileNotFoundError(f"Input file not found: {summary_path}")

if not organized_path.exists():
    raise FileNotFoundError(f"Input file not found: {organized_path}")

with summary_path.open("r", encoding="utf-8") as handle:
    summary = json.load(handle)

with organized_path.open("r", encoding="utf-8") as handle:
    organized = json.load(handle)

stocks_map = organized.get("stocks", {})

grouped = {}

def add_entry(entry, section):
    name = (entry.get("valeur") or "").strip()
    code = (entry.get("code") or "").strip()
    if not name or not code:
        return

    bucket = grouped.setdefault(name, {"code": code, "gainers": [], "losers": [], "transactions": []})
    bucket[section].append(entry)
    bucket["transactions"] = stocks_map.get(code, [])

for entry in summary.get("topGainers", []):
    add_entry(entry, "gainers")

for entry in summary.get("topLosers", []):
    add_entry(entry, "losers")

output = {
    "lastSession": summary.get("lastSession"),
    "groupedByName": grouped,
}

output_path.parent.mkdir(parents=True, exist_ok=True)
with output_path.open("w", encoding="utf-8") as handle:
    json.dump(output, handle, ensure_ascii=False, indent=2)

print(f"Saved grouped summary to {output_path}")
