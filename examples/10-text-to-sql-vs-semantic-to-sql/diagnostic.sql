SELECT
    o.order_id,
    i.order_item_id,
    o.shipping_usd AS fee_on_joined_row,
    ROUND(SUM(o.shipping_usd) OVER (PARTITION BY o.order_id), 2) AS joined_total_usd
FROM fact_orders AS o
JOIN fact_order_items AS i
    ON i.order_id = o.order_id
WHERE o.order_id = 'ORD-001461'
    AND o.order_status = 'completed'
    AND o.order_date >= :start_date
    AND o.order_date < :end_date
ORDER BY i.order_item_id;
