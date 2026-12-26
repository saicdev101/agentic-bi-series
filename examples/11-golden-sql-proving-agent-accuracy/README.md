# Evaluate shipping answers with Golden SQL

[Try the Golden SQL check in your browser](https://saicdev101.github.io/agentic-bi-series/examples/sql-playground/#golden). Select a candidate and a period, then choose **Compare with Golden SQL**. Select **Partner reconciliation by line count** and choose **Run SQL** to reproduce the article’s breakdown.

Clone the repository or download and extract its ZIP from GitHub. Open a terminal in the repository root. You’ll need Python 3.10 or later. The demo uses the [synthetic Truestar Commerce SQLite database](../truestar_schema/data/truestar.db) and compares two candidate queries with the [reviewed shipping query from the first article](../10-text-to-sql-vs-semantic-to-sql/shipping_by_channel.sql).

If your checkout has no `examples/truestar_schema/data/truestar.db`, generate it with `node examples/truestar_schema/generate_data.mjs` using Node.js 22.5 or later. See the [dataset setup](../truestar_schema/README.md).

```bash
python examples/11-golden-sql-proving-agent-accuracy/evaluate.py --candidate equivalent
python examples/11-golden-sql-proving-agent-accuracy/evaluate.py --candidate regressed
```

The equivalent query changes the filter order and returns channels in reverse order. It passes both cases and exits with `0`. The regressed query joins line items and inflates all four channel amounts in 2026. It passes the empty 2024 period, fails the populated period, and exits with `1`.

`cases.json` lists the question, bound dates, output key, value column, and maximum allowed absolute difference in dollars. The runner opens the same database read-only for both queries. It requires unique channel keys and numeric values, compares rows by channel, and reports missing or unexpected rows and amounts outside tolerance. This example evaluates captured SQL. It uses a fixed choice of local queries and never calls a model.

To reproduce the $5,239.29 difference by line count, open `examples/truestar_schema/data/truestar.db` in a SQLite client and run [reconcile_partner.sql](reconcile_partner.sql). With the SQLite command-line tool, run this from the repository root.

```bash
sqlite3 -readonly -header -column examples/truestar_schema/data/truestar.db ".read examples/11-golden-sql-proving-agent-accuracy/reconcile_partner.sql"
```
