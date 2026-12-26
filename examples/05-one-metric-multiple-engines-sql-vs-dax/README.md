# Reconcile SQL and DAX shipping shares

All data comes from the synthetic Truestar Commerce fixture.

[Open the browser example](https://saicdev101.github.io/agentic-bi-series/examples/sql-playground/#parity).

Run from the repository root with Node.js 22.13 or newer.

```bash
node examples/05-one-metric-multiple-engines-sql-vs-dax/verify.mjs
```

Both queries accept start_date, end_date (exclusive), and channels as a JSON array. The default browser selection is ["partner","direct"]. All-channel SQL removes the channel selection only from the denominator. Selected-channel SQL uses the selection for both numerator and denominator.

For 2026, Partner shipping is $4,236.41. All-channel shipping is $23,962.26. Partner plus Direct shipping is $8,547.30. Partner shares are 17.68% and 49.56%, respectively.

## Power BI reproduction

1. Import examples/truestar_schema/data/fact_orders.csv as fact_orders.
2. Set order_date to Date and shipping_usd to Fixed decimal number.
3. Create the three measures from measures.dax separately. Format the share measures as percentages with two decimal places.
4. Use this single table for the example. Add a page filter for order_date in 2026 and a matrix with sales_channel as rows.
5. Add a slicer using the same fact_orders[sales_channel] column. Select partner and direct.
6. The Partner matrix row should show 17.68% for All Channels and 49.56% for Selected Channels.
7. Clear the slicer. Both Partner measures should show 17.68%. With only Partner selected, Selected Channels should show 100%.
8. Filter to 2024. An undefined share should be blank.

The SQLite examples are executable locally and in the browser. DAX measures require verification in Power BI before treating this as a tested cross-engine comparison. ALLSELECTED is used here for a matrix with an external slicer on the same channel column. Different model relationships and nested iterators need their own checks.

[REMOVEFILTERS documentation](https://learn.microsoft.com/en-us/dax/removefilters-function-dax) · [ALLSELECTED documentation](https://learn.microsoft.com/en-us/dax/allselected-function-dax)
