SELECT
    sales_channel,
    ROUND(SUM(shipping_usd), 2) AS shipping_usd
FROM fact_orders
WHERE order_date < :end_date
    AND order_date >= :start_date
    AND order_status = 'completed'
GROUP BY sales_channel
ORDER BY sales_channel DESC;
