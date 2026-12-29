"""Compare a saved BI view with a simulated request for the same measure."""

import sqlite3

OPEN_BACKORDERS = """
SELECT warehouse, COUNT(*) AS open_orders
FROM orders
WHERE status = 'backordered'
GROUP BY warehouse
ORDER BY warehouse
"""


def run_report(db, metric):
    if metric != "open_backorders":
        raise ValueError(f"Unsupported metric: {metric}")
    return db.execute(OPEN_BACKORDERS).fetchall()


def main():
    with sqlite3.connect(":memory:") as db:
        db.execute("CREATE TABLE orders (id INTEGER, warehouse TEXT, status TEXT)")
        db.executemany(
            "INSERT INTO orders VALUES (?, ?, ?)",
            [
                (1, "East", "backordered"),
                (2, "East", "backordered"),
                (3, "East", "shipped"),
                (4, "West", "backordered"),
                (5, "West", "shipped"),
            ],
        )
        report = run_report(db, "open_backorders")
        # This fixed payload stands in for a request proposed by a model.
        tool_request = {"metric": "open_backorders"}
        assistant = run_report(db, tool_request["metric"])

        assert report == assistant == [("East", 2), ("West", 1)]
        print(f"Report: {report}")
        print(f"Simulated assistant: {assistant}")

        try:
            run_report(db, "expedite_orders")
        except ValueError:
            print("Unsupported request rejected: expedite_orders")
        else:
            raise AssertionError("Expected the request to be rejected")


if __name__ == "__main__":
    main()
