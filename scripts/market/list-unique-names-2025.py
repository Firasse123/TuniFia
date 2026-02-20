import pandas as pd
from pathlib import Path

root_dir = Path(__file__).resolve().parents[2]
input_path = root_dir / "data" / "histo_cotation_2025_no_da.csv"
output_path = root_dir / "data" / "histo_cotation_2025_unique_names.txt"

if not input_path.exists():
    raise FileNotFoundError(f"Input file not found: {input_path}")

frame = pd.read_csv(input_path, sep=None, engine="python", encoding="latin-1", skipinitialspace=True)
frame.columns = frame.columns.str.strip()

name_column = "VALEUR"
if name_column not in frame.columns:
    raise KeyError(f"{name_column} column not found in dataset")

names = (
    frame[name_column]
    .astype(str)
    .str.strip()
    .dropna()
    .unique()
)

output_path.parent.mkdir(parents=True, exist_ok=True)
with output_path.open("w", encoding="utf-8") as handle:
    for name in sorted(names):
        handle.write(f"{name}\n")

print(f"Saved {len(names)} unique names to {output_path}")
