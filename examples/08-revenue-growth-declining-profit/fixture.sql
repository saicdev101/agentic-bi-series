-- Synthetic sales of two products across two comparable periods.
CREATE TABLE product_period_sales (
    period TEXT NOT NULL CHECK (period IN ('prior', 'current')),
    product TEXT NOT NULL,
    units INTEGER NOT NULL CHECK (units >= 0),
    net_unit_price_usd INTEGER NOT NULL,
    unit_cost_usd INTEGER NOT NULL,
    PRIMARY KEY (period, product)
);

INSERT INTO product_period_sales VALUES
    ('prior',   'Insulated tumbler', 100, 30, 15),
    ('prior',   'Basic mug',         100, 15, 10),
    ('current', 'Insulated tumbler',  80, 28, 16),
    ('current', 'Basic mug',         200, 14, 10);
