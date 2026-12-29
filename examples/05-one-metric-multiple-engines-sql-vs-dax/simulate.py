"""Simulate report filter scope in Python using synthetic SQLite rows."""
from collections import defaultdict
from decimal import Decimal
from pathlib import Path
import sqlite3


def share(totals, subject, selection=None):
    scope = set(totals) if selection is None else selection
    denominator = sum(totals.get(channel, 0) for channel in scope)
    if subject not in scope or subject not in totals or not denominator:
        return None
    return round(100 * totals[subject] / denominator, 2)


uri = (Path(__file__).resolve().parents[1] / "truestar_schema/data/truestar.db").as_uri()
with sqlite3.connect(uri + "?mode=ro", uri=True) as db:
    rows = db.execute("""
        SELECT sales_channel, shipping_usd FROM fact_orders
        WHERE order_status = 'completed' AND order_date >= ? AND order_date < ?
    """, ("2026-01-01", "2027-01-01")).fetchall()

totals = defaultdict(Decimal)
for channel, fee in rows:
    totals[channel] += Decimal(str(fee))
assert share(totals, "partner") == Decimal("17.68")
assert share(totals, "partner", {"partner", "direct"}) == Decimal("49.56")
assert share(totals, "partner", {"partner"}) == Decimal("100")
assert share(totals, "partner", {"direct"}) is None
assert share(totals, "partner", set()) is None
assert share({}, "partner") is None
print("PASS report simulation: 17.68%, 49.56%, 100%, hidden row and empty selections")
