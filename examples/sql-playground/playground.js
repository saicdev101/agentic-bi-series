const shipping = "../10-text-to-sql-vs-semantic-to-sql/";
const evaluation = "../11-golden-sql-proving-agent-accuracy/";
const parity = "../05-one-metric-multiple-engines-sql-vs-dax/";
const queries = {
  allshare: ["Share across all channels", parity + "all_channels.sql"],
  selectedshare: ["Share within selected channels", parity + "selected_channels.sql"],
  raw: ["Raw SQL with item join", shipping + "naive.sql"],
  golden: ["Reviewed order-grain SQL", shipping + "shipping_by_channel.sql"],
  equivalent: ["Equivalent query", evaluation + "equivalent.sql"],
  regressed: ["Regressed query", shipping + "naive.sql"],
  reconcile: ["Partner reconciliation by line count", evaluation + "reconcile_partner.sql"],
};
const lessons = {
  shipping: ["raw", "golden"],
  parity: ["allshare", "selectedshare"],
  golden: ["regressed", "equivalent", "golden", "reconcile"],
};
const preset = document.querySelector("#preset");
const period = document.querySelector("#period");
const editor = document.querySelector("#sql");
const run = document.querySelector("#run");
const compare = document.querySelector("#compare");
const status = document.querySelector("#status");
const output = document.querySelector("#results");
const channels = document.querySelector("#channels");
let worker, timeout, cases, sources;
let ready = false;
let busy = false;

function updateControls() {
  preset.disabled = !ready || busy;
  period.disabled = !ready || busy || preset.value === "reconcile";
  editor.disabled = !ready || busy;
  run.disabled = !ready || busy;
  compare.disabled = run.disabled || preset.value === "reconcile" || location.hash === "#parity";
  channels.disabled = !ready || busy;
}

function message(text, className = "") {
  status.textContent = text;
  status.className = className;
}

function resetResults() {
  output.replaceChildren();
  if (ready && !busy) message("Select Run SQL to see the results.");
}

function applyPreset() {
  editor.value = sources[preset.value];
  if (preset.value === "reconcile") period.selectedIndex = 0;
  updateControls();
  resetResults();
}

function applyLesson() {
  if (!sources) return;
  const lesson = Object.hasOwn(lessons, location.hash.slice(1)) ? location.hash.slice(1) : "shipping";
  document.querySelector("#channel-controls").hidden = lesson !== "parity";
  for (const link of document.querySelectorAll("nav a")) {
    if (link.hash === "#" + lesson) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  preset.replaceChildren(...lessons[lesson].map(key => new Option(queries[key][0], key)));
  applyPreset();
}

function renderTable(columns, rows, captionText) {
  const table = document.createElement("table");
  table.createCaption().textContent = captionText;
  const header = table.createTHead().insertRow();
  const body = table.createTBody();
  const moneyColumns = new Set(["shipping_usd", "extra_usd", "denominator_usd", "share_pct", "Reviewed USD", "Query USD", "Difference USD"]);
  const numericColumns = columns.map((column, index) =>
    moneyColumns.has(column) || rows.some(row => typeof row[index] === "number"));
  columns.forEach((column, index) => {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = column;
    if (numericColumns[index]) cell.className = "numeric";
    header.append(cell);
  });
  for (const row of rows) {
    const record = body.insertRow();
    row.forEach((value, index) => {
      const cell = record.insertCell();
      cell.textContent = value === null ? "—" :
        (typeof value === "number" && moneyColumns.has(columns[index]) ? value.toFixed(2) : String(value));
      if (numericColumns[index]) cell.className = "numeric";
    });
  }
  output.append(table);
}

function startWorker(restarting = false) {
  worker = new Worker("worker.js?v=3");
  const finish = () => {
    clearTimeout(timeout);
    busy = false;
    updateControls();
  };
  worker.onerror = () => {
    ready = false;
    finish();
    message("The browser could not start SQLite. Reload to try again.", "fail");
  };
  worker.onmessage = ({ data }) => {
    if (data.type === "ready") ready = true;
    finish();
    if (data.type === "ready") {
      message(restarting ? "Query stopped after 5 seconds. Edit the SQL and try again." : "Select Run SQL to see the results.", restarting ? "fail" : "");
    } else if (data.type === "error") {
      message(data.message, "fail");
    } else if (data.type === "comparison") {
      const label = data.passed ? "PASS" : "FAIL";
      message(`${label} · ${data.rows.length} channels compared with a $0.01 tolerance.`, data.passed ? "pass" : "fail");
      if (data.rows.length) renderTable(["Sales channel", "Reviewed USD", "Query USD", "Difference USD", "Status"], data.rows, "Golden SQL comparison");
    } else {
      const count = data.results.reduce((total, result) => total + result.values.length, 0);
      message(count ? `${count} rows returned.` : "No rows returned.");
      data.results.forEach((result, index) => renderTable(result.columns, result.values, `Result ${index + 1}`));
    }
  };
  worker.postMessage({ type: "load" });
}

function execute(type) {
  if (!ready || busy) return;
  const sql = editor.value.trim();
  if (!sql) {
    message("Enter SQL to run.", "fail");
    return;
  }
  busy = true;
  updateControls();
  output.replaceChildren();
  message("Running query…");
  const test = cases[Number(period.value)];
  const params = { ...test.params, channels: JSON.stringify([...channels.selectedOptions].map(option => option.value)) };
  worker.postMessage({ type, sql, params, golden: sources.golden, test });
  timeout = setTimeout(() => {
    worker.terminate();
    ready = false;
    updateControls();
    message("Restarting SQLite…");
    startWorker(true);
  }, 5000);
}

async function fetchFile(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error("Could not load the example files.");
  return response;
}

async function initialize() {
  try {
    const entries = await Promise.all(Object.entries(queries).map(async ([key, [, path]]) =>
      [key, await (await fetchFile(path)).text()]));
    cases = await (await fetchFile(evaluation + "cases.json")).json();
    sources = Object.fromEntries(entries);
    period.replaceChildren(...cases.map((test, index) => new Option(test.params.start_date.slice(0, 4), index)));
    applyLesson();
    startWorker();
  } catch (error) {
    message(error.message, "fail");
  }
}

window.addEventListener("hashchange", applyLesson);
preset.addEventListener("change", applyPreset);
period.addEventListener("change", resetResults);
channels.addEventListener("change", resetResults);
run.addEventListener("click", () => execute("run"));
compare.addEventListener("click", () => execute("compare"));
initialize();
