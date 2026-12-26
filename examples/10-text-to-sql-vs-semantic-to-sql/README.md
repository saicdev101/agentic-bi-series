# Compare two ways to query shipping fees

[Run both queries in your browser](https://saicdev101.github.io/agentic-bi-series/examples/sql-playground/#shipping). The playground loads the synthetic SQLite database and binds the 2026 dates for you.

Run from the repository root with Python 3.10 or later. The script uses the existing synthetic Truestar Commerce SQLite database and opens it in read-only mode.

```bash
python examples/10-text-to-sql-vs-semantic-to-sql/compare.py
```

`naive.sql` is an illustrative raw-table query that joins order lines before summing an order-level fee. `shipping_by_channel.sql` is the maintained implementation for the `shipping_revenue` metric grouped by `sales_channel`. The script fixes the period to calendar year 2026 and prints USD totals by channel.

| Query | 2026 completed shipping fees |
| --- | ---: |
| Raw SQL with item join | $51,366.50 |
| Governed order-grain calculation | $23,962.26 |

`compare.py` models the handoff after intent resolution. It accepts one metric and dimension combination and resolves it to a SQL template. A production semantic layer may generate SQL from metadata. This example uses a single maintained template to make the metric boundary visible.

To inspect the three joined rows for synthetic order `ORD-001461`, run this from the repository root. Each row carries the same $17.40 order fee. The diagnostic reports a joined total of $52.20.

```bash
python -c "import sqlite3; from pathlib import Path; db = sqlite3.connect('file:examples/truestar_schema/data/truestar.db?mode=ro', uri=True); sql = Path('examples/10-text-to-sql-vs-semantic-to-sql/diagnostic.sql').read_text(encoding='utf-8'); print(*db.execute(sql, {'start_date': '2026-01-01', 'end_date': '2027-01-01'}), sep=chr(10))"
```
