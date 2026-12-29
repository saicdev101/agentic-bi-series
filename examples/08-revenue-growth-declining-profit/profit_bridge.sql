WITH paired AS (
    SELECT
        p.units AS prior_units,
        c.units AS current_units,
        p.net_unit_price_usd AS prior_price,
        c.net_unit_price_usd AS current_price,
        p.unit_cost_usd AS prior_cost,
        c.unit_cost_usd AS current_cost
    FROM product_period_sales AS p
    JOIN product_period_sales AS c
        ON p.product = c.product AND c.period = 'current'
    WHERE p.period = 'prior'
),
totals AS (
    SELECT
        SUM(prior_units) AS prior_units,
        SUM(current_units) AS current_units,
        SUM(prior_units * prior_price) AS prior_revenue,
        SUM(current_units * current_price) AS current_revenue,
        SUM(prior_units * (prior_price - prior_cost)) AS prior_profit,
        SUM(current_units * (current_price - current_cost)) AS current_profit
    FROM paired
)
SELECT
    t.prior_revenue,
    t.current_revenue,
    t.prior_profit,
    (t.current_units - t.prior_units) * (1.0 * t.prior_profit / t.prior_units) AS volume_effect,
    SUM(
        (p.current_units - 1.0 * t.current_units * p.prior_units / t.prior_units)
        * (p.prior_price - p.prior_cost)
    ) AS mix_effect,
    SUM(p.current_units * (p.current_price - p.prior_price)) AS price_effect,
    SUM(p.current_units * (p.prior_cost - p.current_cost)) AS cost_effect,
    t.current_profit
FROM totals AS t
CROSS JOIN paired AS p
GROUP BY t.prior_units, t.current_units, t.prior_revenue, t.current_revenue,
         t.prior_profit, t.current_profit;
