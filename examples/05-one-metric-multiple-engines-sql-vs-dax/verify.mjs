import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const db = new DatabaseSync(new URL("../truestar_schema/data/truestar.db", import.meta.url), { readOnly: true });
const run = (file, channels, start = "2026-01-01", end = "2027-01-01") =>
    db.prepare(readFileSync(new URL(file, import.meta.url), "utf8")).all({
        start_date: start, end_date: end, channels: JSON.stringify(channels),
    });
try {
    const selected = ["partner", "direct"];
    const partner = rows => rows.find(row => row.sales_channel === "partner");
    assert.equal(partner(run("all_channels.sql", selected)).denominator_usd, 23962.26);
    assert.equal(partner(run("selected_channels.sql", selected)).denominator_usd, 8547.30);
    assert.equal(partner(run("all_channels.sql", selected)).shipping_usd, 4236.41);
    assert.equal(partner(run("all_channels.sql", selected)).share_pct, 17.68);
    assert.equal(partner(run("selected_channels.sql", selected)).share_pct, 49.56);
    assert.equal(partner(run("selected_channels.sql", ["partner"])).share_pct, 100);
    const all = ["web", "mobile", "direct", "partner"];
    assert.deepEqual(run("all_channels.sql", all), run("selected_channels.sql", all));
    assert.equal(partner(run("all_channels.sql", ["direct"])), undefined);
    assert.deepEqual(run("selected_channels.sql", []), []);
    assert.deepEqual(run("all_channels.sql", selected, "2024-01-01", "2025-01-01"), []);
    for (const file of ["all_channels.sql", "selected_channels.sql"]) {
        const rows = run(file, selected, "2025-01-01", "2026-01-01");
        assert.ok(rows.length > 0);
        assert.notEqual(partner(rows).shipping_usd, 4236.41);
    }
    console.log("PASS SQL totals, denominator policies, channel selections, empty period, and changed dates.");
    console.log("For the independent Python report simulation, see README.md.");
} finally { db.close(); }
