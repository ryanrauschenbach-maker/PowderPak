// Regenerate the embedded data in each dashboard HTML from fresh QB exports.
// Usage:
//   1. Export from QuickBooks Online (5 reports): Sales by Customer Detail,
//      A/R Aging Detail, A/P Aging Detail, Balance Sheet, General Ledger
//      All as XLSX, "All Dates" range.
//   2. Drop them into ./qb-snapshot/ (in the project root)
//   3. Run: npm run refresh-qb
//
// This rebuilds the data JSON blocks embedded in each /public/dashboards/*.html.
// Commit and push to redeploy on Vercel.
//
// Each dashboard's data sits between markers in its HTML:
//   /* @DATA_START */ const DATA = {...}; /* @DATA_END */
// The Python build pipeline that originally generated these dashboards lives in
// the parent repo (see scripts/build/*.py). For now, this Node script handles
// the simpler regeneration — for full rebuilds use the Python pipeline.

import fs from "fs";
import path from "path";
import ExcelJS from "exceljs";

const SNAPSHOT_DIR = "./qb-snapshot";
const DASHBOARD_DIR = "./public/dashboards";

console.log("Powderpak Ops — QB Refresh");
console.log("============================");

if (!fs.existsSync(SNAPSHOT_DIR)) {
  console.error(`\nMissing ${SNAPSHOT_DIR}/ — create it and drop the 5 QB Excel exports inside, then re-run.`);
  process.exit(1);
}

const files = fs.readdirSync(SNAPSHOT_DIR).filter(f => f.endsWith(".xlsx"));
console.log(`Found ${files.length} QB files in ${SNAPSHOT_DIR}/`);
files.forEach(f => console.log("  - " + f));

if (files.length < 5) {
  console.warn("\nExpected 5 files (Sales by Customer Detail, A/R Aging Detail, A/P Aging Detail, Balance Sheet, General Ledger). Continuing anyway...");
}

// Determine snapshot date from filenames or default to today
const today = new Date().toISOString().slice(0, 10);
console.log(`\nSnapshot date: ${today}`);

// === Helper: read first sheet of an xlsx ===
async function readSheet(filename) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(path.join(SNAPSHOT_DIR, filename));
  return wb.worksheets[0];
}

function findFile(pattern) {
  return files.find(f => f.toLowerCase().includes(pattern.toLowerCase()));
}

function parseDate(v) {
  if (!v) return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "string") {
    const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (m) return `${m[3]}-${m[1]}-${m[2]}`;
  }
  return null;
}

// === Read Sales by Customer Detail ===
async function buildDashboardData() {
  const salesFile = findFile("Sales by Customer");
  if (!salesFile) {
    console.warn("No Sales by Customer Detail file found — skipping sales data.");
    return null;
  }
  console.log(`\nReading ${salesFile}...`);
  const sheet = await readSheet(salesFile);

  let currentCustomer = null;
  const monthly = {};
  const customers = {};
  const upcoming = [];
  const ar = {}; // by customer

  sheet.eachRow({ includeEmpty: false }, (row, rowNum) => {
    if (rowNum < 6) return;
    const c1 = row.getCell(1).value;
    const date = parseDate(row.getCell(2).value);
    const txnType = row.getCell(3).value;
    const num = row.getCell(4).value;
    const amount = Number(row.getCell(9).value || 0);

    if (c1 && !date && !amount) {
      const s = String(c1).trim();
      if (!s.startsWith("Total for") && s !== "TOTAL") currentCustomer = s;
      return;
    }
    if (!date || !currentCustomer || txnType !== "Invoice" || !amount) return;
    const ym = date.slice(0, 7);
    monthly[ym] = (monthly[ym] || 0) + amount;
    customers[currentCustomer] = (customers[currentCustomer] || 0) + amount;
    if (date > today) {
      upcoming.push({ customer: currentCustomer, inv_num: String(num || ""), date, amount });
    }
  });

  // Build payload (simplified — for full per-customer profiles use the Python pipeline)
  const monthsAll = Object.keys(monthly).sort();
  const last60 = monthsAll.slice(-60);
  const mtdKey = today.slice(0, 7);
  const ytdSum = monthsAll.filter(m => m.startsWith(today.slice(0,4))).reduce((s,m) => s + monthly[m], 0);

  upcoming.sort((a, b) => a.date.localeCompare(b.date));

  return {
    snapshot_date: today,
    kpis: {
      mtd_sales: Math.round((monthly[mtdKey] || 0) * 100) / 100,
      ytd_sales: Math.round(ytdSum * 100) / 100,
      active_customers_ytd: Object.keys(customers).length,
      scheduled_book: Math.round(upcoming.reduce((s, u) => s + u.amount, 0) * 100) / 100
    },
    sales_trend_monthly: last60.map(m => ({ month: m, amount: Math.round(monthly[m] * 100) / 100 })),
    upcoming_deliveries: upcoming.slice(0, 20),
    top_customers_ytd: Object.entries(customers).sort((a,b) => b[1]-a[1]).slice(0, 10).map(([c, v]) => ({ customer: c, amount: Math.round(v * 100) / 100 }))
  };
}

// === Patch the embedded data in a dashboard HTML ===
function patchHtml(filename, dataKey, newDataObj) {
  const filePath = path.join(DASHBOARD_DIR, filename);
  if (!fs.existsSync(filePath)) {
    console.warn(`Skipping ${filename} (not found)`);
    return;
  }
  let html = fs.readFileSync(filePath, "utf8");
  const re = new RegExp(`const ${dataKey} = \\{[\\s\\S]*?\\n\\};`);
  if (!re.test(html)) {
    console.warn(`No ${dataKey} block found in ${filename}`);
    return;
  }
  const newBlock = `const ${dataKey} = ${JSON.stringify(newDataObj, null, 2)};`;
  html = html.replace(re, newBlock);
  fs.writeFileSync(filePath, html);
  console.log(`Patched ${filename} (${dataKey})`);
}

(async () => {
  try {
    const dashData = await buildDashboardData();
    if (dashData) {
      patchHtml("command_center.html", "DATA", dashData);
      console.log("\n✓ Command Center refreshed");
    }
    console.log("\nDone. Remaining dashboards (customer/supplier/cashflow detail) require the Python pipeline for full reconstruction — see DEPLOYMENT.md.");
    console.log("\nNext steps:");
    console.log("  git add public/dashboards");
    console.log("  git commit -m 'Refresh QB data'");
    console.log("  git push   # Vercel auto-deploys");
  } catch (err) {
    console.error("Error:", err);
    process.exit(1);
  }
})();
