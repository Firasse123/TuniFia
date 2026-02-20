import pandas as pd
from pathlib import Path

source_path = Path(r"C:\Users\LOQ\AppData\Local\Temp\71ceba4d-15b4-4b50-a638-bc5bafd32b78_histo_cotation_2025.zip.b78\histo_cotation_2025.csv")
output_path = Path(__file__).resolve().parents[2] / "data" / "histo_cotation_2025_clean.csv"

if not source_path.exists():
    raise FileNotFoundError(f"Source file not found: {source_path}")

# Read with semicolon delimiter and trim extra spaces
frame = pd.read_csv(source_path, sep=";", encoding="latin-1", skipinitialspace=True)
frame.columns = frame.columns.str.strip()

if "CAPITAUX" not in frame.columns:
    raise KeyError("CAPITAUX column not found in dataset")

# Convert CAPITAUX to numeric and remove rows where value is 0
frame["CAPITAUX"] = (
    frame["CAPITAUX"].astype(str).str.replace(" ", "", regex=False).str.replace(",", ".")
)
frame["CAPITAUX"] = pd.to_numeric(frame["CAPITAUX"], errors="coerce")

cleaned = frame[frame["CAPITAUX"].fillna(0) != 0]

output_path.parent.mkdir(parents=True, exist_ok=True)
cleaned.to_csv(output_path, index=False, encoding="utf-8-sig")

print(f"Saved cleaned dataset to {output_path}")
print(f"Rows before: {len(frame)} | Rows after: {len(cleaned)}")
