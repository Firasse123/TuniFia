import csv
import json
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional


def parse_float(value: Optional[str]) -> float:
    if value is None:
        return 0.0
    cleaned = value.strip().replace(" ", "").replace(",", ".")
    try:
        return float(cleaned)
    except ValueError:
        return 0.0


def parse_int(value: Optional[str]) -> int:
    if value is None:
        return 0
    cleaned = value.strip().replace(" ", "")
    try:
        return int(cleaned)
    except ValueError:
        return 0


def parse_date(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    try:
        return datetime.strptime(value.strip(), "%d/%m/%Y")
    except ValueError:
        return None


class StockDataProcessor:
    def __init__(self, csv_file_path: str):
        self.csv_file_path = Path(csv_file_path)
        self.all_data: List[Dict] = []
        self.stocks_map: Dict[str, List[Dict]] = {}
        self.last_session: Optional[str] = None

    def load_data(self) -> bool:
        print(f"📂 Chargement du fichier CSV: {self.csv_file_path}")

        if not self.csv_file_path.exists():
            raise FileNotFoundError(f"Fichier introuvable: {self.csv_file_path}")

        content = self.csv_file_path.read_text(encoding="latin-1")
        first_line = content.splitlines()[0] if content else ""
        comma_count = first_line.count(",")
        semicolon_count = first_line.count(";")
        delimiter = "," if comma_count >= semicolon_count else ";"

        reader = csv.reader(content.splitlines(), delimiter=delimiter)

        headers = next(reader, [])

        def clean_header(value: str) -> str:
            cleaned = value.strip().lstrip("\ufeff")
            cleaned = cleaned.replace("ï»¿", "")
            cleaned = cleaned.replace("Ã¯Â»Â¿", "")
            return cleaned.strip()

        headers = [clean_header(header) for header in headers]
        index = {name: idx for idx, name in enumerate(headers)}

        required = [
            "SEANCE",
            "GROUPE",
            "CODE",
            "VALEUR",
            "OUVERTURE",
            "CLOTURE",
            "PLUS_BAS",
            "PLUS_HAUT",
            "QUANTITE_NEGOCIEE",
            "NB_TRANSACTION",
            "CAPITAUX",
        ]

        missing = [field for field in required if field not in index]
        if missing:
            raise KeyError(f"Missing columns: {missing}. Found headers: {headers}")

        self.all_data = []

        for row in reader:
            if not row:
                continue

            def value_at(field: str) -> str:
                idx = index.get(field)
                if idx is None or idx >= len(row):
                    return ""
                return row[idx]

            record = {
                "seance": value_at("SEANCE").strip(),
                "groupe": value_at("GROUPE").strip(),
                "code": value_at("CODE").strip(),
                "valeur": value_at("VALEUR").strip(),
                "ouverture": parse_float(value_at("OUVERTURE")),
                "cloture": parse_float(value_at("CLOTURE")),
                "plusBas": parse_float(value_at("PLUS_BAS")),
                "plusHaut": parse_float(value_at("PLUS_HAUT")),
                "quantiteNegociee": parse_float(value_at("QUANTITE_NEGOCIEE")),
                "nbTransaction": parse_int(value_at("NB_TRANSACTION")),
                "capitaux": parse_float(value_at("CAPITAUX")),
                "variation": 0.0,
                "variationPct": 0.0,
            }

            if record["ouverture"] > 0:
                record["variation"] = record["cloture"] - record["ouverture"]
                record["variationPct"] = (record["variation"] / record["ouverture"]) * 100

            if record["code"]:
                self.all_data.append(record)

        print(f"✅ {len(self.all_data)} enregistrements chargés")

        self.organize_by_stock()
        self.identify_last_session()

        return True

    def organize_by_stock(self) -> None:
        self.stocks_map = {}

        for record in self.all_data:
            code = record["code"]
            self.stocks_map.setdefault(code, []).append(record)

        for records in self.stocks_map.values():
            records.sort(key=lambda item: parse_date(item["seance"]) or datetime.min)

        print(f"📈 {len(self.stocks_map)} stocks uniques trouvés")

    def identify_last_session(self) -> None:
        dates = sorted({r["seance"] for r in self.all_data if r["seance"]})
        self.last_session = dates[-1] if dates else None
        print(f"📅 Dernière séance: {self.last_session}")

    def get_last_session_data(self) -> List[Dict]:
        if not self.last_session:
            return []
        return [r for r in self.all_data if r["seance"] == self.last_session]

    def calculate_tunindex(self, session: Optional[str] = None) -> Optional[Dict]:
        target_session = session or self.last_session
        if not target_session:
            return None

        session_data = [r for r in self.all_data if r["seance"] == target_session]
        if not session_data:
            return None

        total_capitaux = sum(r["capitaux"] for r in session_data)
        weighted_sum = sum(r["cloture"] * r["capitaux"] for r in session_data)
        tunindex = weighted_sum / total_capitaux if total_capitaux > 0 else 0

        return {
            "value": round(tunindex, 2),
            "session": target_session,
            "nbStocks": len(session_data),
        }

    def get_tunindex_variation(self) -> Optional[Dict]:
        dates = sorted({r["seance"] for r in self.all_data if r["seance"]})
        if len(dates) < 2:
            return None

        last_date = dates[-1]
        prev_date = dates[-2]

        last_tunindex = self.calculate_tunindex(last_date)
        prev_tunindex = self.calculate_tunindex(prev_date)

        if not last_tunindex or not prev_tunindex:
            return None

        variation = last_tunindex["value"] - prev_tunindex["value"]
        variation_pct = (variation / prev_tunindex["value"]) * 100 if prev_tunindex["value"] else 0

        return {
            "current": last_tunindex["value"],
            "previous": prev_tunindex["value"],
            "variation": round(variation, 2),
            "variationPct": round(variation_pct, 2),
            "session": last_date,
        }

    def get_top_gainers(self, limit: int = 10) -> List[Dict]:
        last_data = self.get_last_session_data()

        gainers = [r for r in last_data if r["variationPct"] > 0]
        gainers.sort(key=lambda item: item["variationPct"], reverse=True)

        return [
            {
                "code": r["code"],
                "valeur": r["valeur"],
                "groupe": r["groupe"],
                "ouverture": r["ouverture"],
                "cloture": r["cloture"],
                "variation": round(r["variation"], 3),
                "variationPct": round(r["variationPct"], 2),
                "volume": r["quantiteNegociee"],
                "capitaux": r["capitaux"],
            }
            for r in gainers[:limit]
        ]

    def get_top_losers(self, limit: int = 10) -> List[Dict]:
        last_data = self.get_last_session_data()

        losers = [r for r in last_data if r["variationPct"] < 0]
        losers.sort(key=lambda item: item["variationPct"])

        return [
            {
                "code": r["code"],
                "valeur": r["valeur"],
                "groupe": r["groupe"],
                "ouverture": r["ouverture"],
                "cloture": r["cloture"],
                "variation": round(r["variation"], 3),
                "variationPct": round(r["variationPct"], 2),
                "volume": r["quantiteNegociee"],
                "capitaux": r["capitaux"],
            }
            for r in losers[:limit]
        ]

    def get_market_sentiment(self) -> Dict:
        last_data = self.get_last_session_data()

        gainers = sum(1 for r in last_data if r["cloture"] > r["ouverture"])
        losers = sum(1 for r in last_data if r["cloture"] < r["ouverture"])
        unchanged = sum(1 for r in last_data if r["cloture"] == r["ouverture"])

        sentiment = "NEUTRE"
        sentiment_icon = "🟡"

        if gainers > losers * 1.2:
            sentiment = "HAUSSIER"
            sentiment_icon = "🟢"
        elif losers > gainers * 1.2:
            sentiment = "BAISSIER"
            sentiment_icon = "🔴"

        total = len(last_data) or 1
        return {
            "sentiment": sentiment,
            "sentimentIcon": sentiment_icon,
            "gainers": gainers,
            "losers": losers,
            "unchanged": unchanged,
            "total": len(last_data),
            "gainersPercent": round((gainers / total) * 100, 1),
            "losersPercent": round((losers / total) * 100, 1),
        }

    def get_market_alerts(self) -> List[Dict]:
        last_data = self.get_last_session_data()
        alerts: List[Dict] = []

        for stock in last_data:
            if stock["variationPct"] > 5:
                alerts.append({
                    "type": "FORTE_HAUSSE",
                    "severity": "high",
                    "code": stock["code"],
                    "valeur": stock["valeur"],
                    "message": f"{stock['code']} en forte hausse: +{stock['variationPct']:.2f}%",
                    "variationPct": stock["variationPct"],
                    "icon": "🚀",
                })

            if stock["variationPct"] < -5:
                alerts.append({
                    "type": "FORTE_BAISSE",
                    "severity": "high",
                    "code": stock["code"],
                    "valeur": stock["valeur"],
                    "message": f"{stock['code']} en forte baisse: {stock['variationPct']:.2f}%",
                    "variationPct": stock["variationPct"],
                    "icon": "⚠️",
                })

            stock_history = self.stocks_map.get(stock["code"], [])
            if len(stock_history) >= 20:
                last20 = stock_history[-20:]
                avg_volume = sum(r["quantiteNegociee"] for r in last20) / 20
                if avg_volume > 0 and stock["quantiteNegociee"] > avg_volume * 2:
                    alerts.append({
                        "type": "VOLUME_ANORMAL",
                        "severity": "medium",
                        "code": stock["code"],
                        "valeur": stock["valeur"],
                        "message": (
                            f"{stock['code']}: Volume anormalement élevé "
                            f"(×{stock['quantiteNegociee'] / avg_volume:.1f})"
                        ),
                        "volume": stock["quantiteNegociee"],
                        "avgVolume": round(avg_volume),
                        "icon": "📊",
                    })

            stock_history2 = self.stocks_map.get(stock["code"], [])
            if len(stock_history2) >= 30:
                last30 = stock_history2[-30:]
                max_high = max(r["plusHaut"] for r in last30)
                if stock["plusHaut"] >= max_high and stock["variationPct"] > 2:
                    alerts.append({
                        "type": "NOUVEAU_PLUS_HAUT",
                        "severity": "medium",
                        "code": stock["code"],
                        "valeur": stock["valeur"],
                        "message": f"{stock['code']} atteint un nouveau plus haut sur 30 jours",
                        "plusHaut": stock["plusHaut"],
                        "icon": "📈",
                    })

        severity_order = {"high": 3, "medium": 2, "low": 1}
        alerts.sort(key=lambda item: severity_order.get(item["severity"], 0), reverse=True)
        return alerts

    def get_market_stats(self) -> Dict:
        last_data = self.get_last_session_data()

        total_volume = sum(r["quantiteNegociee"] for r in last_data)
        total_capitaux = sum(r["capitaux"] for r in last_data)
        total_transactions = sum(r["nbTransaction"] for r in last_data)

        most_active_by_volume = max(last_data, key=lambda r: r["quantiteNegociee"], default=None)
        most_active_by_capital = max(last_data, key=lambda r: r["capitaux"], default=None)

        return {
            "totalVolume": round(total_volume),
            "totalCapitaux": round(total_capitaux),
            "totalTransactions": total_transactions,
            "activeStocks": len(last_data),
            "mostActiveByVolume": {
                "code": most_active_by_volume["code"] if most_active_by_volume else None,
                "valeur": most_active_by_volume["valeur"] if most_active_by_volume else None,
                "volume": most_active_by_volume["quantiteNegociee"] if most_active_by_volume else None,
            },
            "mostActiveByCapital": {
                "code": most_active_by_capital["code"] if most_active_by_capital else None,
                "valeur": most_active_by_capital["valeur"] if most_active_by_capital else None,
                "capitaux": most_active_by_capital["capitaux"] if most_active_by_capital else None,
            },
            "session": self.last_session,
        }

    def get_market_overview(self) -> Dict:
        tunindex_data = self.get_tunindex_variation()
        top_gainers = self.get_top_gainers(10)
        top_losers = self.get_top_losers(10)
        sentiment = self.get_market_sentiment()
        alerts = self.get_market_alerts()
        stats = self.get_market_stats()

        return {
            "success": True,
            "timestamp": datetime.utcnow().isoformat(),
            "lastSession": self.last_session,
            "tunindex": tunindex_data,
            "topGainers": top_gainers,
            "topLosers": top_losers,
            "sentiment": sentiment,
            "alerts": alerts,
            "stats": stats,
        }

    def get_all_stocks_list(self) -> List[Dict]:
        last_data = self.get_last_session_data()

        items = [
            {
                "code": r["code"],
                "valeur": r["valeur"],
                "groupe": r["groupe"],
                "cloture": r["cloture"],
                "variation": round(r["variation"], 3),
                "variationPct": round(r["variationPct"], 2),
                "volume": r["quantiteNegociee"],
                "capitaux": r["capitaux"],
            }
            for r in last_data
        ]

        items.sort(key=lambda item: item["variationPct"], reverse=True)
        return items

    def get_stock_history(self, code: str) -> Optional[List[Dict]]:
        history = self.stocks_map.get(code)
        if not history:
            return None

        return [
            {
                "seance": r["seance"],
                "ouverture": r["ouverture"],
                "cloture": r["cloture"],
                "plusBas": r["plusBas"],
                "plusHaut": r["plusHaut"],
                "volume": r["quantiteNegociee"],
                "nbTransactions": r["nbTransaction"],
                "capitaux": r["capitaux"],
                "variation": round(r["variation"], 3),
                "variationPct": round(r["variationPct"], 2),
            }
            for r in history
        ]

    def get_stock_details(self, code: str) -> Optional[Dict]:
        history = self.stocks_map.get(code)
        if not history:
            return None

        latest = history[-1]
        previous = history[-2] if len(history) > 1 else None

        return {
            "code": latest["code"],
            "valeur": latest["valeur"],
            "groupe": latest["groupe"],
            "lastSession": latest["seance"],
            "current": {
                "ouverture": latest["ouverture"],
                "cloture": latest["cloture"],
                "plusBas": latest["plusBas"],
                "plusHaut": latest["plusHaut"],
                "volume": latest["quantiteNegociee"],
                "nbTransactions": latest["nbTransaction"],
                "capitaux": latest["capitaux"],
                "variation": round(latest["variation"], 3),
                "variationPct": round(latest["variationPct"], 2),
            },
            "previous": {
                "seance": previous["seance"],
                "cloture": previous["cloture"],
            }
            if previous
            else None,
            "historyLength": len(history),
        }


def export_organized_data(source_path: Path, output_path: Path, summary_path: Path) -> None:
    processor = StockDataProcessor(str(source_path))
    if not processor.load_data():
        raise RuntimeError("Failed to load data.")

    organized = {
        "lastSession": processor.last_session,
        "stocks": processor.stocks_map,
        "overview": processor.get_market_overview(),
        "topGainers": processor.get_top_gainers(10),
        "topLosers": processor.get_top_losers(10),
        "sentiment": processor.get_market_sentiment(),
        "alerts": processor.get_market_alerts(),
        "stats": processor.get_market_stats(),
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8") as handle:
        json.dump(organized, handle, ensure_ascii=False, indent=2)

    print(f"✅ Organized data saved to {output_path}")

    summary = {
        "lastSession": processor.last_session,
        "tunindex": processor.get_tunindex_variation(),
        "topGainers": processor.get_top_gainers(10),
        "topLosers": processor.get_top_losers(10),
        "sentiment": processor.get_market_sentiment(),
        "alerts": processor.get_market_alerts(),
        "stats": processor.get_market_stats(),
    }

    summary_path.parent.mkdir(parents=True, exist_ok=True)
    with summary_path.open("w", encoding="utf-8") as handle:
        json.dump(summary, handle, ensure_ascii=False, indent=2)

    print(f"✅ Market summary saved to {summary_path}")


if __name__ == "__main__":
    root_dir = Path(__file__).resolve().parents[2]
    default_source = root_dir / "data" / "histo_cotation_2025_no_da.csv"
    default_output = root_dir / "data" / "organized_stocks.json"

    default_summary = root_dir / "data" / "market_summary.json"

    export_organized_data(default_source, default_output, default_summary)
