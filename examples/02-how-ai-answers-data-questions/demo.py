"""Trace a simulated model request through a scoped SQLite query."""

from datetime import date, timedelta
import json
import sqlite3


ORDER_COUNT = """
SELECT COUNT(*)
FROM orders
WHERE warehouse = ?
  AND received_at >= ?
  AND received_at < ?
"""


def execute_request(db, request, allowed_warehouse):
    if request.get("tool") != "count_orders":
        raise ValueError("Unsupported tool")
    if set(request) != {"tool", "day"}:
        raise ValueError("Expected only a tool name and reporting day")

    day = date.fromisoformat(request["day"])
    start = day.isoformat() + "T00:00:00Z"
    end = (day + timedelta(days=1)).isoformat() + "T00:00:00Z"
    count, = db.execute(ORDER_COUNT, (allowed_warehouse, start, end)).fetchone()
    return {"warehouse": allowed_warehouse, "day": day.isoformat(), "count": count}


def main():
    with sqlite3.connect(":memory:") as db:
        db.execute("CREATE TABLE orders (id INTEGER, warehouse TEXT, received_at TEXT)")
        db.executemany(
            "INSERT INTO orders VALUES (?, ?, ?)",
            [
                (1, "East", "2026-01-11T00:00:00Z"),
                (2, "East", "2026-01-11T23:59:59Z"),
                (3, "West", "2026-01-11T09:00:00Z"),
                (4, "East", "2026-01-12T00:00:00Z"),
            ],
        )

        # Simulated model output for "How many orders did we receive yesterday?"
        # The application supplied 2026-01-12 as today and UTC as the time zone.
        request = {"tool": "count_orders", "day": "2026-01-11"}
        print("Proposed request:", json.dumps(request))
        result = execute_request(db, request, allowed_warehouse="East")
        assert result == {"warehouse": "East", "day": "2026-01-11", "count": 2}
        print("Query result:", json.dumps(result))
        print(f"{result['warehouse']} received {result['count']} orders on {result['day']} UTC.")

        try:
            execute_request(db, {**request, "warehouse": "West"}, allowed_warehouse="East")
        except ValueError as error:
            print("Out-of-scope request rejected:", error)
        else:
            raise AssertionError("The request must not override the access scope")


if __name__ == "__main__":
    main()
