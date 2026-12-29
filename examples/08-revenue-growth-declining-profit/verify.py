"""Verify the illustrative price, volume, mix and cost bridge."""

import sqlite3
from pathlib import Path


def run_bridge():
    folder = Path(__file__).resolve().parent
    with sqlite3.connect(":memory:") as db:
        db.row_factory = sqlite3.Row
        db.executescript((folder / "fixture.sql").read_text(encoding="utf-8"))
        query = (folder / "profit_bridge.sql").read_text(encoding="utf-8")
        return dict(db.execute(query).fetchone())


def main():
    result = run_bridge()
    assert tuple(result.values()) == (4500, 5040, 2000, 800, -600, -360, -80, 1760)
    effects = ("volume_effect", "mix_effect", "price_effect", "cost_effect")
    assert result["prior_profit"] + sum(result[key] for key in effects) == result["current_profit"]
    for key, value in result.items():
        print(f"{key}: {value:,.2f}")


if __name__ == "__main__":
    main()
