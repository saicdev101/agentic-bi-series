SELECT
    o.sales_channel,
    ROUND(SUM(o.shipping_usd), 2) AS shipping_usd
FROM fact_orders AS o
JOIN fact_order_items AS i
    ON i.order_id = o.order_id
WHERE o.order_status = 'completed'
    AND o.order_date >= :start_date
    AND o.order_date < :end_date
GROUP BY o.sales_channel
ORDER BY o.sales_channel;
