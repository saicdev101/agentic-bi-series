-- Truestar Commerce: Shared Synthetic Analytics Schema
-- Dialect: ANSI SQL (SQLite / DuckDB / Snowflake / Databricks compatible)
-- Purpose: Public-safe, realistic omnichannel retail + subscription schema
--          for Engineering Agentic BI articles, semantic specs, and Golden SQL evals.
-- Horizon: 2025-01-01 to 2026-12-31 (24 months)

CREATE TABLE dim_date (
    date_key        DATE PRIMARY KEY,
    fiscal_year     INTEGER NOT NULL,
    fiscal_quarter  VARCHAR(10) NOT NULL,   -- e.g., 'FY2026-Q1'
    calendar_month  VARCHAR(7) NOT NULL,    -- e.g., '2026-01'
    is_weekend      INTEGER NOT NULL        -- 0 = weekday, 1 = weekend
);

CREATE TABLE dim_customers (
    customer_id      VARCHAR(32) PRIMARY KEY,
    customer_name    VARCHAR(120) NOT NULL,
    customer_segment VARCHAR(20) NOT NULL,  -- 'Consumer', 'SMB', 'Mid-Market', 'Enterprise'
    region           VARCHAR(10) NOT NULL,  -- 'NA', 'EMEA', 'APAC'
    country_code     VARCHAR(2) NOT NULL,
    signup_date      DATE NOT NULL,
    account_status   VARCHAR(20) NOT NULL,  -- 'Active', 'At-Risk', 'Churned'
    churn_date       DATE,
    churn_reason     VARCHAR(60)
);

CREATE TABLE dim_products (
    product_id      VARCHAR(32) PRIMARY KEY,
    product_name    VARCHAR(120) NOT NULL,
    category        VARCHAR(40) NOT NULL,   -- 'Hardware', 'Accessories', 'Software'
    unit_cost_usd   DECIMAL(12,2) NOT NULL
);

CREATE TABLE fact_orders (
    order_id        VARCHAR(32) PRIMARY KEY,
    customer_id     VARCHAR(32) NOT NULL REFERENCES dim_customers(customer_id),
    order_date      DATE NOT NULL REFERENCES dim_date(date_key),
    order_status    VARCHAR(20) NOT NULL,   -- 'completed', 'canceled', 'pending'
    sales_channel   VARCHAR(20) NOT NULL,   -- 'web', 'mobile', 'partner', 'direct'
    currency_code   VARCHAR(3) NOT NULL,
    shipping_usd    DECIMAL(12,2) NOT NULL DEFAULT 0.00
);

CREATE TABLE fact_order_items (
    order_item_id    VARCHAR(32) PRIMARY KEY,
    order_id         VARCHAR(32) NOT NULL REFERENCES fact_orders(order_id),
    product_id       VARCHAR(32) NOT NULL REFERENCES dim_products(product_id),
    quantity         INTEGER NOT NULL,
    gross_amount_usd DECIMAL(12,2) NOT NULL,
    discount_usd     DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    cogs_usd         DECIMAL(12,2) NOT NULL DEFAULT 0.00
);

CREATE TABLE fact_returns (
    return_id       VARCHAR(32) PRIMARY KEY,
    order_item_id   VARCHAR(32) NOT NULL REFERENCES fact_order_items(order_item_id),
    return_date     DATE NOT NULL REFERENCES dim_date(date_key),
    return_status   VARCHAR(20) NOT NULL,   -- 'approved', 'rejected', 'pending'
    return_reason   VARCHAR(40) NOT NULL,   -- 'Defective', 'Wrong Spec', 'Changed Mind', 'Transit Damage'
    refund_usd      DECIMAL(12,2) NOT NULL
);

CREATE TABLE fact_subscriptions (
    subscription_id     VARCHAR(32) NOT NULL,
    customer_id         VARCHAR(32) NOT NULL REFERENCES dim_customers(customer_id),
    snapshot_month      VARCHAR(7) NOT NULL,    -- 'YYYY-MM'
    plan_tier           VARCHAR(20) NOT NULL,   -- 'Starter', 'Growth', 'Scale'
    mrr_usd             DECIMAL(12,2) NOT NULL,
    subscription_status VARCHAR(20) NOT NULL,   -- 'active', 'churned', 'trial'
    PRIMARY KEY (subscription_id, snapshot_month)
);

CREATE TABLE fact_monthly_plan (
    plan_id                     VARCHAR(32) PRIMARY KEY,
    calendar_month              VARCHAR(7) NOT NULL,  -- 'YYYY-MM'
    region                      VARCHAR(10) NOT NULL, -- 'NA', 'EMEA', 'APAC'
    plan_retail_net_revenue_usd DECIMAL(12,2) NOT NULL,
    plan_mrr_usd                DECIMAL(12,2) NOT NULL,
    plan_gross_profit_usd       DECIMAL(12,2) NOT NULL
);
