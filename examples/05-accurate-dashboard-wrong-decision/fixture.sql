-- Synthetic Q1 USD totals and mature first-purchase cohorts.
CREATE TABLE channel_summary (
    channel TEXT PRIMARY KEY,
    net_revenue_usd INTEGER NOT NULL,
    variable_cost_usd INTEGER NOT NULL,
    new_customers INTEGER NOT NULL CHECK (new_customers > 0),
    repeat_customers_90d INTEGER NOT NULL
        CHECK (repeat_customers_90d BETWEEN 0 AND new_customers)
);

INSERT INTO channel_summary VALUES
    ('Marketplace', 120000, 108000, 1000, 180),
    ('Direct',        90000,  63000,  500, 160),
    ('Partner',       80000,  60000,  300, 120);
