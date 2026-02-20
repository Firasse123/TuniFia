import pandas as pd
from pathlib import Path

root_dir = Path(__file__).resolve().parents[2]
input_path = root_dir / "data" / "histo_cotation_2025_clean.csv"
output_path = root_dir / "data" / "histo_cotation_2025_no_da.csv"

if not input_path.exists():
    raise FileNotFoundError(f"Input file not found: {input_path}")

frame = pd.read_csv(input_path, sep=None, engine="python", encoding="latin-1", skipinitialspace=True)
frame.columns = frame.columns.str.strip()

name_column = "VALEUR"
if name_column not in frame.columns:
    raise KeyError(f"{name_column} column not found in dataset")

no_da = ~frame[name_column].astype(str).str.contains("DA", case=False, na=False)
no_digits = ~frame[name_column].astype(str).str.contains(r"\d", na=False)
filtered = frame[no_da & no_digits]

output_path.parent.mkdir(parents=True, exist_ok=True)
filtered.to_csv(output_path, index=False, encoding="utf-8-sig")

print(f"Saved filtered dataset to {output_path}")
print(f"Rows before: {len(frame)} | Rows after: {len(filtered)}")
