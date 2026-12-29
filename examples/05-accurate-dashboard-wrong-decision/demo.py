"""Compare three approved metrics on a synthetic channel summary."""

import sqlite3
from pathlib import Path


METRICS = {
    "net_revenue": "net_revenue_usd",
    "contribution": "net_revenue_usd - variable_cost_usd",
    "repeat_rate_90d": "1.0 * repeat_customers_90d / new_customers",
}


def rank_channels(db, metric):
    if metric not in METRICS:
        raise ValueError("Clarify the objective before choosing a metric.")
    expression = METRICS[metric]
    return db.execute(
        f"SELECT channel, {expression} AS value "
        "FROM channel_summary ORDER BY value DESC, channel"
    ).fetchall()


def main():
    fixture = Path(__file__).with_name("fixture.sql").read_text(encoding="utf-8")
    expected = {
        "net_revenue": [("Marketplace", 120000), ("Direct", 90000), ("Partner", 80000)],
        "contribution": [("Direct", 27000), ("Partner", 20000), ("Marketplace", 12000)],
        "repeat_rate_90d": [("Partner", 0.40), ("Direct", 0.32), ("Marketplace", 0.18)],
    }
    with sqlite3.connect(":memory:") as db:
        db.executescript(fixture)
        for metric, expected_rows in expected.items():
            rows = rank_channels(db, metric)
            assert rows == expected_rows
            print(f"{metric}: {rows}")
        try:
            rank_channels(db, "best_channel")
        except ValueError as error:
            print(error)
        else:
            raise AssertionError("An unspecified objective must not select a metric")


if __name__ == "__main__":
    main()
