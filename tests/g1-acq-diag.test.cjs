/* Node test harness for g1-acq-diag.js (no dependencies).
 * Run: node tests/g1-acq-diag.test.cjs
 */
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const code = fs.readFileSync(path.join(__dirname, "..", "g1-acq-diag.js"), "utf8");
const PAGE = "http://192.0.2.123/g1diag";

function run(storeData, request, httpClient) {
  const data = Object.assign({}, storeData || {});
  const store = {
    read(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    write(value, key) {
      data[key] = value;
      return true;
    }
  };
  let doneArg = null;
  const sandbox = {
    $persistentStore: store,
    $request: request,
    $httpClient: httpClient || undefined,
    $done(arg) { doneArg = arg; },
    console: { log() {}, error() {} },
    Date, JSON, Math, Number, String, Object, Array, RegExp, Error, isFinite,
    decodeURIComponent, encodeURIComponent
  };
  vm.runInNewContext(code, sandbox, { filename: "g1-acq-diag.js" });
  return { doneArg, data };
}

function json(storeData, url, method, body) {
  const result = run(storeData, { url, method: method || "GET", body: body || "" });
  assert.strictEqual(result.doneArg.response.status, 200);
  return JSON.parse(result.doneArg.response.body);
}

function log(overrides) {
  return Object.assign({
    at: "2026-12-18T06:00:00.000Z",
    method: "GET",
    status: 200,
    url: "/ai?x=1",
    rpcids: "",
    country: "TR",
    currency: "TRY",
    contentType: "application/json",
    bodyLen: 5000,
    isTargetEndpoint: true,
    foundSkus: ["g1.ios.30tb.ai.pro.m (x1)"],
    rewritten: ["g1.ios.30tb.ai.pro.m -> com.google.one.30tb.m (x1)"],
    hitCount: 1,
    activeRulesCount: 3,
    snippet: "g1.ios.30tb.ai.pro.m ... com.google.one.30tb.m"
  }, overrides || {});
}

// 1. HTML shell
let result = run({}, { url: PAGE, method: "GET" });
assert.strictEqual(result.doneArg.response.status, 200);
assert.ok(result.doneArg.response.body.includes("G1 ACQ Plus 诊断"));
assert.ok(result.doneArg.response.body.includes("INITIAL_REPORT="));
assert.strictEqual((result.doneArg.response.body.match(/<\/script>/g) || []).length, 1);
// embedded client script must parse
const embedded = result.doneArg.response.body.match(/<script>([\s\S]*)<\/script>/)[1];
assert.doesNotThrow(() => new Function(embedded));

// 2. Empty store -> no g1-acq logs
let report = json({}, PAGE + "?format=json").report;
assert.strictEqual(report.diagnosis.level, "error");
assert.ok(report.diagnosis.title.includes("还没有捕获"));
assert.strictEqual(report.chain.g1acq, false);

// 2b. HTTPS:8443 fallback endpoint
report = json({}, "https://one.google.com:8443/g1diag?format=json").report;
assert.ok(report.diagnosis.title.includes("还没有捕获"));

// 2c. Tiny ping endpoint
result = run({}, { url: PAGE + "?ping=1", method: "GET" });
assert.strictEqual(result.doneArg.response.status, 200);
assert.strictEqual(result.doneArg.response.body, "G1 DIAG OK");

// 3. Rewrite hit with dead Ultra target
report = json({ "g1.debug.logs.v1": JSON.stringify([log()]) }, PAGE + "?format=json").report;
assert.strictEqual(report.diagnosis.level, "error");
assert.ok(report.diagnosis.title.includes("已失效 SKU"));
assert.strictEqual(report.latest.target, "com.google.one.30tb.m");
assert.strictEqual(report.latest.targetStatus.status, "dead");
assert.strictEqual(report.chain.rewrite, true);

// 4. Source SKU present but no rewrite
report = json({
  "g1.debug.logs.v1": JSON.stringify([log({ foundSkus: ["g1.ios.2tb.ai.m (x1)"], rewritten: [], hitCount: 0 })])
}, PAGE + "?format=json").report;
assert.strictEqual(report.diagnosis.level, "error");
assert.ok(report.diagnosis.title.includes("未命中启用映射"));

// 5. Target endpoint but no SKU
report = json({
  "g1.debug.logs.v1": JSON.stringify([log({ foundSkus: [], rewritten: [], hitCount: 0, bodyLen: 10, contentType: "text/html" })])
}, PAGE + "?format=json").report;
assert.ok(report.diagnosis.title.includes("没有可识别的 SKU"));

// 6. No target endpoint
report = json({
  "g1.debug.logs.v1": JSON.stringify([log({ url: "/foo", isTargetEndpoint: false, foundSkus: [], rewritten: [], hitCount: 0 })])
}, PAGE + "?format=json").report;
assert.ok(report.diagnosis.title.includes("没有方案页端点"));

// 7. Manual save: not_completed
let saved = json({ "g1.debug.logs.v1": JSON.stringify([log()]) }, PAGE + "?format=json", "POST",
  "action=save&target=com.google.one.30tb.m&result=not_completed&price=TRY%202949.99&note=test");
assert.strictEqual(saved.ok, true);
assert.strictEqual(saved.report.manual.result, "not_completed");
assert.strictEqual(saved.report.manual.target, "com.google.one.30tb.m");
assert.ok(saved.report.diagnosis.title.includes("App Store 拒绝"));

// 8. Manual save: full_price
saved = json({ "g1.debug.logs.v1": JSON.stringify([log()]) }, PAGE + "?format=json", "POST",
  "action=save&result=full_price&price=US%2419.99%2Fmo");
assert.ok(saved.report.diagnosis.title.includes("原价"));

// 8b. full_price + Unable to Complete Purchase note should be treated as purchase failure
saved = json({ "g1.debug.logs.v1": JSON.stringify([log()]) }, PAGE + "?format=json", "POST",
  "action=save&target=g1.ios.20tb.m&result=full_price&price=8999.99&note=Unable%20to%20Complete%20Purchase%0ATry%20again%20later");
assert.ok(saved.report.diagnosis.title.includes("无法完成购买"));
assert.ok(saved.report.diagnosis.reasons.some((line) => line.includes("8999.99")));

// 8c. explicit unable result
saved = json({ "g1.debug.logs.v1": JSON.stringify([log()]) }, PAGE + "?format=json", "POST",
  "action=save&target=com.google.one.30tb.m&result=unable&price=8999.99&note=Unable%20to%20Complete%20Purchase");
assert.ok(saved.report.diagnosis.title.includes("App Store 拒绝"));

// 9. Manual clear
saved = json({ "g1.debug.logs.v1": JSON.stringify([log()]) }, PAGE + "?format=json", "POST", "action=clear");
assert.strictEqual(saved.report.manual, null);

// 10. TXT export
result = run({ "g1.debug.logs.v1": JSON.stringify([log()]) }, { url: PAGE + "?format=txt", method: "GET" });
assert.strictEqual(result.doneArg.response.status, 200);
assert.ok(result.doneArg.response.body.includes("G1 ACQ Plus 诊断报告"));

// 11. GoogleMobile target classification (Pro/2TB target is not dead)
report = json({
  "g1.debug.logs.v1": JSON.stringify([log({ rewritten: ["g1.ios.2tb.ai.m -> g1.2tb.ai.12months_ip_90p (x1)"] })])
}, PAGE + "?format=json").report;
assert.strictEqual(report.latest.targetStatus.status, "promo_off");

// 12. Sync config save (token must not be echoed in report)
const posts = [];
const httpClient = { post(opts, cb) { posts.push(opts); cb(null, { status: 201 }, "{}"); } };
let syncRun = run({ "g1.debug.logs.v1": JSON.stringify([log()]) }, {
  url: PAGE + "?format=json",
  method: "POST",
  body: "action=sync-config&enabled=1&owner=ykwylyyyn&repo=g1-acq-logs&issue=1&device=iphone&intervalMin=5&token=github_pat_test"
}, httpClient);
let syncJson = JSON.parse(syncRun.doneArg.response.body);
assert.strictEqual(syncJson.ok, true);
assert.strictEqual(syncJson.report.sync.tokenSet, true);
assert.ok(!JSON.stringify(syncJson.report).includes("github_pat_test"), "token must not leak in report");
assert.strictEqual(posts.length, 0);

// 13. Manual sync-now posts a g1-diag comment
syncRun = run(syncRun.data, { url: PAGE + "?format=json", method: "POST", body: "action=sync-now" }, httpClient);
syncJson = JSON.parse(syncRun.doneArg.response.body);
assert.strictEqual(syncJson.ok, true);
assert.strictEqual(posts.length, 1);
assert.ok(posts[0].url.endsWith("/repos/ykwylyyyn/g1-acq-logs/issues/1/comments"));
assert.ok(posts[0].body.includes("<!-- g1-diag -->"));
assert.ok(posts[0].body.includes("schemaVersion"));
assert.ok(syncJson.report.sync.lastResult.startsWith("ok 201"));

// 14. Cron run uploads when snapshot changed
const syncRecord = JSON.parse(syncRun.data["g1.acq.diag.sync.v1"]);
syncRecord.lastHash = "";
const cronStore = Object.assign({}, syncRun.data, {
  "g1.acq.diag.sync.v1": JSON.stringify(syncRecord),
  "g1.debug.logs.v1": JSON.stringify([log({ at: "2026-12-18T07:00:00.000Z" })])
});
const cronRun = run(cronStore, null, httpClient);
assert.ok(cronRun.doneArg, "cron should call $done");
assert.strictEqual(posts.length, 2);

// 15. Slot candidate test: write mappings, backup, next, restore
let slotRun = run({ "g1.debug.logs.v1": JSON.stringify([log()]) }, {
  url: PAGE + "?format=json",
  method: "POST",
  body: "action=slot-test&candidates=com.google.one.30tb.m%0Ag1.ios.20tb.m&slots=g1.ios.30tb.ai.pro.m%0Ag1.ios.20tb.m.v2&offset=0"
});
let slotJson = JSON.parse(slotRun.doneArg.response.body);
assert.strictEqual(slotJson.ok, true);
assert.strictEqual(slotJson.report.slotTest.pairs.length, 2);
assert.strictEqual(slotJson.report.slotTest.pairs[0].from, "g1.ios.30tb.ai.pro.m");
assert.strictEqual(slotJson.report.slotTest.pairs[0].to, "com.google.one.30tb.m");
assert.strictEqual(slotJson.report.mappingConfig.status, "custom");
assert.strictEqual(slotJson.report.mappingConfig.rules.length, 2);
assert.ok(slotRun.data["g1.acq.diag.mapping.backup.v1"], "backup should be written");

// 16. Next round with no remaining candidates should error
let nextRun = run(slotRun.data, { url: PAGE + "?format=json", method: "POST", body: "action=slot-next" });
let nextJson = JSON.parse(nextRun.doneArg.response.body);
assert.strictEqual(nextJson.ok, false);
assert.ok(nextJson.error.includes("全部测试完"));

// 17. Restore previous mapping
let restoreRun = run(slotRun.data, { url: PAGE + "?format=json", method: "POST", body: "action=slot-restore" });
let restoreJson = JSON.parse(restoreRun.doneArg.response.body);
assert.strictEqual(restoreJson.ok, true);
assert.strictEqual(restoreJson.report.mappingConfig.status, "default");
assert.strictEqual(restoreJson.report.slotTest.pairs.length, 0);
assert.ok(!restoreRun.data["g1.acq.diag.mapping.backup.v1"]);

console.log("g1-acq-diag tests passed");
