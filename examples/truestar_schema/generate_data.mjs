/**
 * Deterministic synthetic data generator and Golden SQL verifier for Truestar Commerce.
 *
 * Usage:
 *   node examples/truestar_schema/generate_data.mjs
 *
 * Zero external dependencies (uses Node.js built-in node:fs, node:path, node:sqlite).
 *
 * Outputs (written to examples/truestar_schema/data/):
 *   - One CSV per table (dim_date, dim_customers, dim_products, fact_orders,
 *     fact_order_items, fact_returns, fact_subscriptions, fact_monthly_plan)
 *   - truestar.db (SQLite database loaded with schema.sql + all generated rows)
 *   - validation_summary.json (ground-truth output for every Golden SQL test in question_bank.csv)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const BASE_DIR = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(BASE_DIR, "data");
const SCHEMA_PATH = path.join(BASE_DIR, "schema.sql");
const QUESTION_BANK_PATH = path.join(BASE_DIR, "question_bank.csv");

// Deterministic PRNG (Mulberry32)
function createRng(seed) {
  let state = seed >>> 0;
  return {
    random() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    randint(min, max) {
      return min + Math.floor(this.random() * (max - min + 1));
    },
    uniform(min, max) {
      return min + this.random() * (max - min);
    },
    choice(arr) {
      return arr[Math.floor(this.random() * arr.length)];
    },
    weightedChoice(items, weights) {
      const total = weights.reduce((a, b) => a + b, 0);
      let r = this.random() * total;
      for (let i = 0; i < items.length; i++) {
        r -= weights[i];
        if (r <= 0) return items[i];
      }
      return items[items.length - 1];
    },
    sample(arr, k) {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy.slice(0, k);
    },
  };
}

function escapeCsvCell(value) {
  const str = value === null || value === undefined ? "" : String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function writeCsv(filePath, headers, rows) {
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCsvCell(row[h])).join(","));
  }
  fs.writeFileSync(filePath, lines.join("\n") + "\n", "utf8");
}

function parseCsv(text) {
  const rows = [];
  let cur = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      cur.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      if (field.length > 0 || cur.length > 0) {
        cur.push(field);
        rows.push(cur);
        cur = [];
        field = "";
      }
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || cur.length > 0) {
    cur.push(field);
    rows.push(cur);
  }

  const [header, ...body] = rows;
  return body.map((r) => {
    const obj = {};
    header.forEach((h, idx) => {
      obj[h] = r[idx] ?? "";
    });
    return obj;
  });
}

function addDays(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function buildDimDate() {
  const rows = [];
  let cur = new Date("2025-01-01T00:00:00Z");
  const end = new Date("2026-12-31T00:00:00Z");
  while (cur <= end) {
    const iso = cur.toISOString().slice(0, 10);
    const year = cur.getUTCFullYear();
    const month = cur.getUTCMonth() + 1;
    const q = Math.floor((month - 1) / 3) + 1;
    const dow = cur.getUTCDay();
    rows.push({
      date_key: iso,
      fiscal_year: year,
      fiscal_quarter: `FY${year}-Q${q}`,
      calendar_month: iso.slice(0, 7),
      is_weekend: dow === 0 || dow === 6 ? 1 : 0,
    });
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return rows;
}

function buildDimProducts() {
  const catalog = [
    ["PROD-001", "Truestar Edge Terminal Pro", "Hardware", 240.0, 520.0],
    ["PROD-002", "Truestar Edge Terminal Lite", "Hardware", 130.0, 290.0],
    ["PROD-003", "Truestar Smart Kiosk Hub", "Hardware", 410.0, 890.0],
    ["PROD-004", "Truestar Handheld Scanner X2", "Hardware", 115.0, 260.0],
    ["PROD-005", "Truestar Countertop Display", "Hardware", 175.0, 380.0],
    ["PROD-006", "Truestar Dock & Charger Kit", "Accessories", 22.0, 65.0],
    ["PROD-007", "Truestar Thermal Receipt Pack", "Accessories", 9.0, 28.0],
    ["PROD-008", "Truestar Protective Rugged Case", "Accessories", 14.0, 45.0],
    ["PROD-009", "Truestar USB-C Hub Adapter", "Accessories", 18.0, 52.0],
    ["PROD-010", "Truestar Counter Stand Mount", "Accessories", 26.0, 79.0],
    ["PROD-011", "Truestar Extended Battery Pack", "Accessories", 28.0, 85.0],
    ["PROD-012", "Truestar Analytics Add-On License", "Software", 15.0, 199.0],
    ["PROD-013", "Truestar Multi-Store Sync Pack", "Software", 20.0, 299.0],
    ["PROD-014", "Truestar Inventory Forecast Module", "Software", 25.0, 349.0],
    ["PROD-015", "Truestar Automated Returns Connector", "Software", 12.0, 149.0],
    ["PROD-016", "Truestar Loyalty Engine Add-On", "Software", 18.0, 249.0],
    ["PROD-017", "Truestar API Integration Pack", "Software", 22.0, 399.0],
    ["PROD-018", "Truestar Priority Support Bundle", "Software", 10.0, 179.0],
  ];
  return catalog.map(([product_id, product_name, category, cost, listPrice]) => ({
    product_id,
    product_name,
    category,
    unit_cost_usd: cost.toFixed(2),
    _listPrice: listPrice,
  }));
}

function buildDimCustomers(rng) {
  const prefixes = [
    "Summit", "Harbor", "Cedar", "Bayside", "Redwood", "Beacon", "Cascade",
    "Granite", "Linden", "Silverline", "Oakridge", "Crestview", "Clearwater",
    "Pinecrest", "Maple", "Horizon", "Riverbend", "Vanguard", "Bluebird", "Ironwood",
  ];
  const suffixes = [
    "Retail Group", "Goods Co", "Supply", "Markets", "Outfitters", "Commerce",
    "Trading", "Direct", "Essentials", "Collective", "Merchants", "Stores",
  ];
  const regionCountries = {
    NA: ["US", "CA"],
    EMEA: ["GB", "DE", "FR"],
    APAC: ["AU", "SG", "JP"],
  };
  const segments = ["Consumer", "SMB", "Mid-Market", "Enterprise"];
  const segWeights = [0.35, 0.32, 0.2, 0.13];
  const regions = ["NA", "EMEA", "APAC"];
  const regWeights = [0.52, 0.28, 0.2];
  const churnReasons = ["Price Sensitivity", "Feature Gap", "Consolidated Vendors", "Seasonal Pause"];

  const rows = [];
  for (let idx = 1; idx <= 120; idx++) {
    const seg = rng.weightedChoice(segments, segWeights);
    const reg = rng.weightedChoice(regions, regWeights);
    const country = rng.choice(regionCountries[reg]);
    const signup = addDays("2023-06-01", rng.randint(0, 650));

    const roll = rng.random();
    let status = "Active";
    let churnDate = "";
    let churnReason = "";
    if (roll >= 0.8 && roll < 0.91) {
      status = "At-Risk";
    } else if (roll >= 0.91) {
      status = "Churned";
      churnDate = addDays("2025-06-01", rng.randint(0, 540));
      churnReason = rng.choice(churnReasons);
    }

    const name = `${prefixes[(idx - 1) % prefixes.length]} ${suffixes[Math.floor((idx - 1) / prefixes.length) % suffixes.length]} #${String(idx).padStart(3, "0")}`;
    rows.push({
      customer_id: `CUST-${String(idx).padStart(4, "0")}`,
      customer_name: name,
      customer_segment: seg,
      region: reg,
      country_code: country,
      signup_date: signup,
      account_status: status,
      churn_date: churnDate,
      churn_reason: churnReason,
    });
  }
  return rows;
}

function main() {
  const rng = createRng(20260101);
  fs.mkdirSync(DATA_DIR, { recursive: true });

  const dimDate = buildDimDate();
  const dimProductsFull = buildDimProducts();
  const dimProducts = dimProductsFull.map(({ _listPrice, ...rest }) => rest);
  const priceByPid = Object.fromEntries(dimProductsFull.map((p) => [p.product_id, p._listPrice]));
  const costByPid = Object.fromEntries(dimProductsFull.map((p) => [p.product_id, Number(p.unit_cost_usd)]));
  const catByPid = Object.fromEntries(dimProductsFull.map((p) => [p.product_id, p.category]));
  const dimCustomers = buildDimCustomers(rng);

  const currencyByCountry = {
    US: "USD", CA: "CAD", GB: "GBP", DE: "EUR",
    FR: "EUR", AU: "AUD", SG: "SGD", JP: "JPY",
  };
  const channelsBySeg = {
    Consumer: [["web", "mobile"], [0.55, 0.45]],
    SMB: [["web", "mobile", "partner"], [0.6, 0.2, 0.2]],
    "Mid-Market": [["web", "direct", "partner"], [0.35, 0.4, 0.25]],
    Enterprise: [["direct", "partner", "web"], [0.6, 0.3, 0.1]],
  };

  const returnRateByCat = { Hardware: 0.115, Accessories: 0.055, Software: 0.015 };
  const returnReasonsByCat = {
    Hardware: [["Defective", "Transit Damage", "Wrong Spec", "Changed Mind"], [0.42, 0.26, 0.2, 0.12]],
    Accessories: [["Wrong Spec", "Changed Mind", "Transit Damage", "Defective"], [0.35, 0.35, 0.18, 0.12]],
    Software: [["Wrong Spec", "Changed Mind", "Defective", "Transit Damage"], [0.55, 0.4, 0.05, 0.0]],
  };

  const factOrders = [];
  const factOrderItems = [];
  const factReturns = [];

  const monthlyRegionNet = new Map();
  const monthlyRegionGp = new Map();

  let orderSeq = 1;
  let itemSeq = 1;
  let returnSeq = 1;

  const dates2025 = dimDate.filter((d) => d.fiscal_year === 2025).map((d) => d.date_key);
  const dates2026 = dimDate.filter((d) => d.fiscal_year === 2026).map((d) => d.date_key);

  for (const [datePool, nOrders] of [[dates2025, 1450], [dates2026, 1750]]) {
    for (let i = 0; i < nOrders; i++) {
      const cust = rng.choice(dimCustomers);
      const orderDate = rng.choice(datePool);
      const orderMonth = orderDate.slice(0, 7);
      const seg = cust.customer_segment;
      const reg = cust.region;

      const stRoll = rng.random();
      const orderStatus = stRoll < 0.86 ? "completed" : stRoll < 0.95 ? "canceled" : "pending";
      const [chItems, chWeights] = channelsBySeg[seg];
      const salesChannel = rng.weightedChoice(chItems, chWeights);
      const currency = currencyByCountry[cust.country_code];
      const shipping = Number(
        (seg === "Mid-Market" || seg === "Enterprise" ? rng.uniform(12, 48) : rng.uniform(5, 19)).toFixed(2)
      );

      const oid = `ORD-${String(orderSeq++).padStart(6, "0")}`;
      factOrders.push({
        order_id: oid,
        customer_id: cust.customer_id,
        order_date: orderDate,
        order_status: orderStatus,
        sales_channel: salesChannel,
        currency_code: currency,
        shipping_usd: shipping.toFixed(2),
      });

      const nItems = rng.weightedChoice([1, 2, 3, 4], [0.25, 0.4, 0.25, 0.1]);
      const chosenProducts = rng.sample(dimProducts, nItems);

      for (const prod of chosenProducts) {
        const pid = prod.product_id;
        const cat = catByPid[pid];
        const qtyMax = seg === "Enterprise" ? 6 : seg === "Mid-Market" ? 4 : 2;
        const qty = rng.randint(1, qtyMax);
        const gross = Number((priceByPid[pid] * qty).toFixed(2));
        const discPct = seg === "Enterprise" || seg === "Mid-Market" ? rng.uniform(0.05, 0.15) : rng.uniform(0.0, 0.08);
        const discount = Number((gross * discPct).toFixed(2));
        const cogs = Number((costByPid[pid] * qty).toFixed(2));

        const iid = `ITEM-${String(itemSeq++).padStart(7, "0")}`;
        factOrderItems.push({
          order_item_id: iid,
          order_id: oid,
          product_id: pid,
          quantity: qty,
          gross_amount_usd: gross.toFixed(2),
          discount_usd: discount.toFixed(2),
          cogs_usd: cogs.toFixed(2),
        });

        let approvedRefund = 0;
        if (orderStatus === "completed" && rng.random() < returnRateByCat[cat]) {
          const retStatus = rng.weightedChoice(["approved", "rejected", "pending"], [0.76, 0.14, 0.1]);
          const [rItems, rWeights] = returnReasonsByCat[cat];
          const retReason = rng.weightedChoice(rItems, rWeights);
          const netBilled = gross - discount;
          const refundAmt = Number((netBilled * rng.choice([0.5, 1.0])).toFixed(2));
          let retDate = addDays(orderDate, rng.randint(3, 28));
          if (retDate > "2026-12-31") retDate = "2026-12-31";

          factReturns.push({
            return_id: `RET-${String(returnSeq++).padStart(6, "0")}`,
            order_item_id: iid,
            return_date: retDate,
            return_status: retStatus,
            return_reason: retReason,
            refund_usd: refundAmt.toFixed(2),
          });
          if (retStatus === "approved") approvedRefund = refundAmt;
        }

        if (orderStatus === "completed") {
          const netRev = gross - discount - approvedRefund;
          const gp = netRev - cogs;
          const key = `${orderMonth}|${reg}`;
          monthlyRegionNet.set(key, (monthlyRegionNet.get(key) ?? 0) + netRev);
          monthlyRegionGp.set(key, (monthlyRegionGp.get(key) ?? 0) + gp);
        }
      }
    }
  }

  // Monthly subscription snapshots
  const factSubscriptions = [];
  const monthlyRegionMrr = new Map();
  const months = [...new Set(dimDate.map((d) => d.calendar_month))].sort();
  const tierMrr = { Starter: 99, Growth: 399, Scale: 1499 };

  const subCustomers = dimCustomers.filter((c) => c.customer_segment !== "Consumer").slice(0, 72);
  subCustomers.forEach((cust, idx) => {
    const seg = cust.customer_segment;
    const tier =
      seg === "Enterprise"
        ? rng.weightedChoice(["Scale", "Growth"], [0.75, 0.25])
        : seg === "Mid-Market"
          ? rng.weightedChoice(["Growth", "Scale", "Starter"], [0.6, 0.25, 0.15])
          : rng.weightedChoice(["Starter", "Growth"], [0.7, 0.3]);

    const subId = `SUB-${String(idx + 1).padStart(4, "0")}`;
    const startIdx = rng.randint(0, 6);
    const churnMonth = cust.churn_date ? cust.churn_date.slice(0, 7) : null;

    months.forEach((ym, mIdx) => {
      if (mIdx < startIdx) return;
      let subStatus = "active";
      let mrr = tierMrr[tier] * (ym.startsWith("2026") ? 1.05 : 1.0);
      if (mIdx === startIdx && rng.random() < 0.25) {
        subStatus = "trial";
        mrr = 0;
      } else if (churnMonth && ym >= churnMonth) {
        subStatus = "churned";
        mrr = 0;
      }

      factSubscriptions.push({
        subscription_id: subId,
        customer_id: cust.customer_id,
        snapshot_month: ym,
        plan_tier: tier,
        mrr_usd: mrr.toFixed(2),
        subscription_status: subStatus,
      });

      if (subStatus === "active") {
        const key = `${ym}|${cust.region}`;
        monthlyRegionMrr.set(key, (monthlyRegionMrr.get(key) ?? 0) + mrr);
      }
    });
  });

  // Annual Operating Plan
  const planFactor = { NA: 0.98, EMEA: 1.04, APAC: 0.93 };
  const factMonthlyPlan = [];
  let planSeq = 1;
  for (const ym of months) {
    for (const reg of ["NA", "EMEA", "APAC"]) {
      const key = `${ym}|${reg}`;
      const actNet = monthlyRegionNet.get(key) ?? 25000;
      const actGp = monthlyRegionGp.get(key) ?? 12000;
      const actMrr = monthlyRegionMrr.get(key) ?? 5000;
      const f = planFactor[reg];
      factMonthlyPlan.push({
        plan_id: `PLAN-${String(planSeq++).padStart(4, "0")}`,
        calendar_month: ym,
        region: reg,
        plan_retail_net_revenue_usd: (actNet * f).toFixed(2),
        plan_mrr_usd: (actMrr * f).toFixed(2),
        plan_gross_profit_usd: (actGp * f).toFixed(2),
      });
    }
  }

  const tables = [
    ["dim_date", dimDate],
    ["dim_customers", dimCustomers],
    ["dim_products", dimProducts],
    ["fact_orders", factOrders],
    ["fact_order_items", factOrderItems],
    ["fact_returns", factReturns],
    ["fact_subscriptions", factSubscriptions],
    ["fact_monthly_plan", factMonthlyPlan],
  ];

  for (const [name, rows] of tables) {
    writeCsv(path.join(DATA_DIR, `${name}.csv`), Object.keys(rows[0]), rows);
  }

  // Load into SQLite and verify all Golden SQL queries
  const dbPath = path.join(DATA_DIR, "truestar.db");
  if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  const db = new DatabaseSync(dbPath);
  db.exec(fs.readFileSync(SCHEMA_PATH, "utf8"));

  db.exec("BEGIN");
  for (const [name, rows] of tables) {
    const cols = Object.keys(rows[0]);
    const stmt = db.prepare(
      `INSERT INTO ${name} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`
    );
    for (const row of rows) {
      stmt.run(...cols.map((c) => (row[c] === "" ? null : row[c])));
    }
  }
  db.exec("COMMIT");

  const questions = parseCsv(fs.readFileSync(QUESTION_BANK_PATH, "utf8"));
  const validationResults = {};
  for (const q of questions) {
    const sql = (q.gold_sql || "").trim();
    if (!sql) {
      validationResults[q.id] = { category: q.category, expected: q.answer_type };
      continue;
    }
    const fetched = db.prepare(sql).all();
    if (fetched.length === 0) {
      throw new Error(`Golden SQL ${q.id} returned zero rows!`);
    }
    validationResults[q.id] = {
      persona: q.persona,
      question: q.question,
      row_count: fetched.length,
      sample_rows: fetched.slice(0, 5),
    };
  }
  db.close();

  const summary = {
    row_counts: Object.fromEntries(tables.map(([n, r]) => [n, r.length])),
    golden_sql_verified: Object.keys(validationResults).filter((k) => k.startsWith("Q")).length,
    results: validationResults,
  };
  fs.writeFileSync(
    path.join(DATA_DIR, "validation_summary.json"),
    JSON.stringify(summary, null, 2) + "\n",
    "utf8"
  );

  console.log("Truestar Commerce synthetic data generated and verified successfully.");
  console.log("Row counts:", JSON.stringify(summary.row_counts));
  console.log(`Verified ${summary.golden_sql_verified} Golden SQL queries against truestar.db.`);
}

main();
