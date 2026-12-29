# Reconcile SQL and DAX shipping shares

All data comes from the synthetic Truestar Commerce fixture.

[Open the browser example](https://sm-devhub.github.io/agentic-bi-series/examples/sql-playground/#parity).

Run from the repository root with Node.js 22.13 or newer.

```bash
node examples/05-one-metric-multiple-engines-sql-vs-dax/verify.mjs
```

Both queries accept start_date, end_date (exclusive), and channels as a JSON array. The default browser selection is ["partner","direct"]. All-channel SQL removes the channel selection only from the denominator. Selected-channel SQL uses the selection for both numerator and denominator.

For 2026, Partner shipping is $4,236.41. All-channel shipping is $23,962.26. Partner plus Direct shipping is $8,547.30. Partner shares are 17.68% and 49.56%, respectively.

## Simulate report filtering locally

Run `python -B examples/05-one-metric-multiple-engines-sql-vs-dax/simulate.py` from the repository root with Python 3. The script reads the synthetic orders and independently applies the two denominator rules. It verifies 17.68% for all channels, 49.56% for Partner and Direct, and 100% for Partner alone. It also checks hidden and empty selections. The retained DAX file is an illustrative reference. The exercise uses no Power BI or DAX runtime.
