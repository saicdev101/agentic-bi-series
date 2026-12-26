WITH channel_totals AS (
    SELECT sales_channel, SUM(shipping_usd) AS shipping_usd
    FROM fact_orders
    WHERE order_status = 'completed'
      AND order_date >= :start_date
      AND order_date < :end_date
    GROUP BY sales_channel
),
selected AS (
    SELECT * FROM channel_totals
    WHERE sales_channel IN (SELECT value FROM json_each(:channels))
)
SELECT sales_channel, ROUND(shipping_usd, 2) AS shipping_usd,
       ROUND((SELECT SUM(shipping_usd) FROM channel_totals), 2) AS denominator_usd,
       ROUND(100.0 * shipping_usd /
           NULLIF((SELECT SUM(shipping_usd) FROM channel_totals), 0), 2) AS share_pct
FROM selected ORDER BY sales_channel;
