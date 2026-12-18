/* Standalone module integration test: rewrite -> report -> diagnostic page.
 * Run: node tests/g1-acq-standalone.test.cjs
 */
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");

function makeStore(initial) {
  const data = Object.assign({}, initial || {});
  return {
    data,
    store: {
      read(key) {
        return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
      },
      write(value, key) {
        data[key] = value;
        return true;
      }
    }
  };
}

function runScript(file, store, request, response) {
  const code = fs.readFileSync(path.join(ROOT, file), "utf8");
  let doneArg = null;
  const sandbox = {
    $persistentStore: store,
    $request: request,
    $response: response,
    $done(arg) { doneArg = arg; },
    console: { log() {}, error() {} },
    Date, JSON, Math, Number, String, Object, Array, RegExp, Error, isFinite,
    decodeURIComponent, encodeURIComponent
  };
  vm.runInNewContext(code, sandbox, { filename: file });
  return doneArg;
}

// 1. Rewrite script with a mock one.google.com plan response.
const ctx = makeStore({});
const sourceBody = JSON.stringify({
  plans: [
    { id: "g1.ios.30tb.ai.pro.m", price: 100 },
    { id: "g1.ios.20tb.m.v2", price: 50 },
    { id: "g1.ios.2tb.ai.m", price: 10 }
  ]
});
const rewriteDone = runScript(
  "g1-acq-rewrite.js",
  ctx.store,
  { url: "https://one.google.com/ai?x=1", method: "GET", headers: { "User-Agent": "GoogleOne/1.0" } },
  { status: 200, headers: { "Content-Type": "application/json" }, body: sourceBody }
);
assert.ok(rewriteDone && rewriteDone.body, "rewrite should return a body");
assert.ok(rewriteDone.body.includes("com.google.one.30tb.m"), "30TB source should map to Google One 30TB");
assert.ok(rewriteDone.body.includes("g1.ios.20tb.m"), "20TB source should map to legacy 20TB");
assert.ok(ctx.data["g1.pro.annual.test.v1"], "test record should be written");
assert.ok(ctx.data["g1.debug.logs.v1"], "debug log should be written");

// 2. GoogleMobile UA auto-switch.
const mobile = makeStore({});
const mobileDone = runScript(
  "g1-acq-rewrite.js",
  mobile.store,
  { url: "https://one.google.com/ai?x=1", method: "GET", headers: { "User-Agent": "GSA/123" } },
  { status: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: "g1.ios.30tb.ai.pro.m" }) }
);
assert.ok(mobileDone.body.includes("com.google.GoogleMobile.30tb.m"), "GoogleMobile UA should map to GoogleMobile 30TB");

// 3. Management page served by the vendored report script.
const reportDone = runScript(
  "g1-acq-report.js",
  ctx.store,
  { url: "https://one.google.com/g1-sku-report", method: "GET", headers: {} },
  null
);
assert.strictEqual(reportDone.response.status, 200);
assert.ok(reportDone.response.body.includes("com.google.one.30tb.m"));

// 4. Diagnostic page reads the same store and explains the dead Ultra target.
const diagDone = runScript(
  "g1-acq-diag.js",
  ctx.store,
  { url: "http://192.0.2.123/g1diag?format=json", method: "GET", headers: {} },
  null
);
const report = JSON.parse(diagDone.response.body).report;
assert.strictEqual(report.chain.g1acq, true);
assert.strictEqual(report.chain.rewrite, true);
assert.ok(report.diagnosis.title.includes("已失效 SKU"));
assert.strictEqual(report.latest.targetStatus.status, "dead");

// 5. Module contains all scripts and the MITM/rule needed for standalone use.
const moduleText = fs.readFileSync(path.join(ROOT, "g1-acq-diag.sgmodule"), "utf8");
assert.ok(moduleText.includes("g1-acq-rewrite.js"));
assert.ok(moduleText.includes("g1-acq-report.js"));
assert.ok(moduleText.includes("g1-acq-diag.js"));
assert.ok(moduleText.includes("AND,((PROTOCOL,UDP),(DEST-PORT,443)),REJECT-NO-DROP"));
assert.ok(moduleText.includes("hostname = %APPEND% one.google.com, one.google.com:8443"));

console.log("standalone module tests passed");
