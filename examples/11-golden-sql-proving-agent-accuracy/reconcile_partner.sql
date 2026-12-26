WITH per_order AS (
    SELECT o.order_id, o.shipping_usd, COUNT(*) AS line_count
    FROM fact_orders AS o
    JOIN fact_order_items AS i ON i.order_id = o.order_id
    WHERE o.sales_channel = 'partner'
      AND o.order_status = 'completed'
      AND o.order_date >= '2026-01-01'
      AND o.order_date < '2027-01-01'
    GROUP BY o.order_id, o.shipping_usd
)
SELECT line_count, COUNT(*) AS orders,
       ROUND(SUM(shipping_usd * (line_count - 1)), 2) AS extra_usd
FROM per_order
GROUP BY line_count
ORDER BY line_count;
