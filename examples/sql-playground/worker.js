const sqliteCdn = "https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.12.0/";
let database;

async function openDatabase() {
  importScripts(sqliteCdn + "sql-wasm.js");
  const SQL = await initSqlJs({ locateFile: name => sqliteCdn + name });
  const response = await fetch("../truestar_schema/data/truestar.db");
  if (!response.ok) throw new Error("Could not download the sample database.");
  database = new SQL.Database(new Uint8Array(await response.arrayBuffer()));
  database.run("PRAGMA query_only = ON");
}

function query(sql, params) {
  return database.exec(sql, {
    ":start_date": params.start_date,
    ":end_date": params.end_date,
    ...(params.channels === undefined ? {} : { ":channels": params.channels }),
  });
}

function keyedAmounts(results, test) {
  const result = results.length === 1 ? results[0] : null;
  if (!result || result.columns.length !== 2 ||
      !result.columns.includes(test.key) || !result.columns.includes(test.value)) {
    throw new Error("Expected one result with sales_channel and shipping_usd columns.");
  }
  const keyIndex = result.columns.indexOf(test.key);
  const valueIndex = result.columns.indexOf(test.value);
  const amounts = new Map();
  for (const row of result.values) {
    const key = row[keyIndex];
    const value = row[valueIndex];
    if (typeof key !== "string" || amounts.has(key) || !Number.isFinite(value)) {
      throw new Error("Expected one finite numeric amount per sales channel.");
    }
    amounts.set(key, value);
  }
  return amounts;
}

function checkedResult(sql, test) {
  const statements = [];
  for (const statement of database.iterateStatements(sql)) statements.push(statement.getSQL());
  if (statements.length !== 1) throw new Error("Compare one SQL statement at a time.");
  const statement = database.prepare(statements[0]);
  try {
    statement.bind({
      ":start_date": test.params.start_date,
      ":end_date": test.params.end_date,
    });
    const columns = statement.getColumnNames();
    const values = [];
    while (statement.step()) values.push(statement.get());
    return keyedAmounts([{ columns, values }], test);
  } finally {
    statement.free();
  }
}

self.onmessage = async ({ data }) => {
  try {
    if (data.type === "load") {
      await openDatabase();
      self.postMessage({ type: "ready" });
      return;
    }
    if (data.type === "run") {
      self.postMessage({ type: "results", results: query(data.sql, data.params) });
      return;
    }
    const expected = checkedResult(data.golden, data.test);
    const actual = checkedResult(data.sql, data.test);
    const tolerance = Number(data.test.absolute_tolerance_usd);
    const keys = [...new Set([...expected.keys(), ...actual.keys()])].sort();
    const rows = keys.map(key => {
      const before = expected.get(key);
      const after = actual.get(key);
      const delta = before === undefined || after === undefined ? null : after - before;
      const status = delta === null
        ? (before === undefined ? "Unexpected row" : "Missing row")
        : (Math.abs(delta) <= tolerance + 1e-10 ? "Pass" : "Fail");
      return [key, before ?? null, after ?? null, delta, status];
    });
    self.postMessage({ type: "comparison", rows, passed: rows.every(row => row[4] === "Pass") });
  } catch (error) {
    self.postMessage({ type: "error", message: error.message });
  }
};
