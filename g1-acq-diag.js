/* G1 ACQ Plus diagnostic page for Shadowrocket.
 *
 * Served at http://192.0.2.123/g1diag (plain HTTP, no MITM needed for this page).
 * Reads the same Shadowrocket persistent-store keys as g1-acq-plus:
 *   g1.sku.mappings.v1, g1.pro.annual.test.v1, g1.sku.scan.v1, g1.debug.logs.v1
 * and adds a local manual-verification record at g1.acq.diag.manual.v1.
 *
 * The page shows the full rewrite chain, explains the most likely failure
 * point, polls its own JSON endpoint in real time, and records what the
 * App Store payment sheet actually displayed. StoreKit itself does not go
 * through one.google.com, so the final purchase result cannot be read by
 * Shadowrocket and must be confirmed by the user.
 */
"use strict";

(function () {
  var VERSION = "v1.0.0";
  var ROOT_PATH = "/g1diag";
  var MAPPING_KEY = "g1.sku.mappings.v1";
  var TEST_KEY = "g1.pro.annual.test.v1";
  var SCAN_KEY = "g1.sku.scan.v1";
  var DEBUG_KEY = "g1.debug.logs.v1";
  var MANUAL_KEY = "g1.acq.diag.manual.v1";
  var SYNC_KEY = "g1.acq.diag.sync.v1";
  var SLOT_KEY = "g1.acq.diag.slottest.v1";
  var BACKUP_KEY = "g1.acq.diag.mapping.backup.v1";
  var MAX_LOGS = 25;
  var MAX_SKUS = 300;

  var isCron = typeof $request === "undefined" || !$request || !$request.url;
  var method = (typeof $request === "object" && $request && $request.method) ? String($request.method).toUpperCase() : "GET";
  var store = (typeof $persistentStore !== "undefined") ? $persistentStore : null;
  var storageAvailable = !!(store && typeof store.read === "function" && typeof store.write === "function");

  if (isCron) {
    runCronSync();
    return;
  }

  var url = typeof $request === "object" && $request ? String($request.url || "") : "";
  if (!/^(?:http:\/\/192\.0\.2\.123(?::80)?|https:\/\/one\.google\.com:8443)\/g1diag\/?(?:\?.*)?$/.test(url)) {
    $done({});
    return;
  }

  function query(name) {
    var at = url.indexOf("?");
    if (at < 0) return null;
    var pieces = url.slice(at + 1).split("#")[0].split("&");
    for (var i = 0; i < pieces.length; i++) {
      var pos = pieces[i].indexOf("=");
      try {
        var key = decodeURIComponent((pos < 0 ? pieces[i] : pieces[i].slice(0, pos)).replace(/\+/g, " "));
        if (key === name) {
          return decodeURIComponent((pos < 0 ? "" : pieces[i].slice(pos + 1)).replace(/\+/g, " "));
        }
      } catch (error) {
        return null;
      }
    }
    return null;
  }

  function parseForm(value) {
    var out = Object.create(null);
    if (typeof value !== "string" || !value) return out;
    var pieces = value.split("&");
    for (var i = 0; i < pieces.length; i++) {
      var pos = pieces[i].indexOf("=");
      try {
        var key = decodeURIComponent((pos < 0 ? pieces[i] : pieces[i].slice(0, pos)).replace(/\+/g, " "));
        var val = decodeURIComponent((pos < 0 ? "" : pieces[i].slice(pos + 1)).replace(/\+/g, " "));
        if (!Object.prototype.hasOwnProperty.call(out, key)) out[key] = val;
      } catch (error) {
        return null;
      }
    }
    return out;
  }

  function readJSON(key) {
    if (!storageAvailable) return null;
    try {
      var raw = store.read(key);
      if (raw === null || typeof raw === "undefined" || raw === "") return null;
      return JSON.parse(raw);
    } catch (error) {
      return null;
    }
  }

  function writeJSON(key, value) {
    if (!storageAvailable) return false;
    try {
      return !!store.write(JSON.stringify(value), key);
    } catch (error) {
      return false;
    }
  }

  function iso(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return "";
    var time = Date.parse(value);
    if (!isFinite(time)) return "";
    return new Date(time).toISOString();
  }

  function str(value, max) {
    return typeof value === "string" ? value.slice(0, max || 200) : "";
  }

  function num(value, max) {
    var number = Number(value);
    if (!isFinite(number) || number < 0) return 0;
    return Math.min(Math.floor(number), max || 9007199254740991);
  }

  function sku(value) {
    return typeof value === "string" && /^(?:g1\.|com\.google\.(?:one|gemini|GoogleMobile)\.)[A-Za-z0-9._-]{1,160}$/.test(value) ? value : "";
  }

  function skuPrefix(value) {
    return typeof value === "string" && /^(?:g1\.|com\.google\.(?:one|gemini|GoogleMobile)\.)[A-Za-z0-9._-]{1,159}\.$/.test(value) ? value : "";
  }

  function arr(value, limit) {
    return Array.isArray(value) ? value.slice(0, limit || 30) : [];
  }

  function unique(values) {
    var seen = Object.create(null);
    var out = [];
    values.forEach(function (value) {
      if (typeof value === "string" && value && !seen[value]) {
        seen[value] = true;
        out.push(value);
      }
    });
    return out;
  }

  function getLogs() {
    var raw = readJSON(DEBUG_KEY);
    if (!Array.isArray(raw)) return [];
    var logs = [];
    raw.slice(-MAX_LOGS).forEach(function (item) {
      if (!item || typeof item !== "object") return;
      var at = iso(item.at);
      if (!at) return;
      logs.push({
        at: at,
        method: str(item.method, 8) || "GET",
        status: num(item.status, 999) || 200,
        url: str(item.url, 260),
        rpcids: str(item.rpcids, 160),
        country: str(item.country, 8),
        currency: str(item.currency, 8),
        contentType: str(item.contentType, 80),
        bodyLen: typeof item.bodyLen === "number" && isFinite(item.bodyLen) ? Math.floor(item.bodyLen) : -1,
        isTargetEndpoint: item.isTargetEndpoint === true,
        foundSkus: unique(arr(item.foundSkus, 30).map(function (v) { return str(v, 200); })),
        rewritten: arr(item.rewritten, 30).map(function (v) { return str(v, 300); }),
        hitCount: num(item.hitCount, 1000000),
        activeRulesCount: num(item.activeRulesCount, 1000),
        snippet: str(item.snippet, 500)
      });
    });
    return logs;
  }

  function getManual() {
    var raw = readJSON(MANUAL_KEY);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    var result = str(raw.result, 32);
    var allowed = ["price_ok", "full_price", "not_completed", "unable", "no_sheet", "no_change", "other"];
    if (allowed.indexOf(result) === -1) return null;
    return {
      schemaVersion: 1,
      updatedAt: iso(raw.updatedAt) || "",
      result: result,
      target: sku(raw.target) || str(raw.target, 180),
      price: str(raw.price, 80),
      note: str(raw.note, 240),
      mappingRevision: str(raw.mappingRevision, 64),
      logAt: iso(raw.logAt) || "",
      country: str(raw.country, 8),
      currency: str(raw.currency, 8),
      url: str(raw.url, 260)
    };
  }

  function sanitizeDevice(value) {
    var device = str(value, 40).replace(/[^A-Za-z0-9._-]/g, "_");
    return device || "iphone";
  }

  function getSyncRaw() {
    var raw = readJSON(SYNC_KEY);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) raw = {};
    return {
      enabled: raw.enabled === true,
      owner: str(raw.owner, 60) || "ykwylyyyn",
      repo: str(raw.repo, 60) || "g1-acq-logs",
      issue: num(raw.issue, 1000000) || 1,
      device: sanitizeDevice(raw.device),
      token: str(raw.token, 300),
      intervalMin: Math.max(1, Math.min(60, num(raw.intervalMin, 60) || 5)),
      lastSyncAt: iso(raw.lastSyncAt) || "",
      lastHash: str(raw.lastHash, 64),
      lastResult: str(raw.lastResult, 200)
    };
  }

  function getSync() {
    var sync = getSyncRaw();
    return {
      enabled: sync.enabled,
      owner: sync.owner,
      repo: sync.repo,
      issue: sync.issue,
      device: sync.device,
      intervalMin: sync.intervalMin,
      tokenSet: !!sync.token,
      lastSyncAt: sync.lastSyncAt,
      lastResult: sync.lastResult
    };
  }

  function saveSync(sync) {
    return writeJSON(SYNC_KEY, sync);
  }

  function randomHex(length) {
    var value = "";
    for (var i = 0; i < length; i++) value += Math.floor(Math.random() * 16).toString(16);
    return value;
  }

  function hashString(value) {
    var hash = 2166136261;
    for (var i = 0; i < value.length; i++) {
      hash ^= value.charCodeAt(i);
      hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
    }
    return (hash >>> 0).toString(16);
  }

  function buildSyncSnapshot(report, sync) {
    var logs = report.debugLogs.slice(-10).map(function (log) {
      return {
        at: log.at,
        method: log.method,
        status: log.status,
        url: log.url,
        rpcids: log.rpcids,
        country: log.country,
        currency: log.currency,
        contentType: log.contentType,
        bodyLen: log.bodyLen,
        isTargetEndpoint: log.isTargetEndpoint,
        foundSkus: log.foundSkus,
        rewritten: log.rewritten,
        hitCount: log.hitCount,
        activeRulesCount: log.activeRulesCount,
        snippet: str(log.snippet, 300)
      };
    });
    return {
      schemaVersion: 1,
      device: sync.device,
      at: report.now,
      diagVersion: report.diagVersion,
      mapping: {
        status: report.mappingConfig.status,
        revision: report.mappingConfig.revision,
        updatedAt: report.mappingConfig.updatedAt,
        mode: report.mappingConfig.mode,
        rules: report.mappingConfig.rules,
        enabledRules: report.mappingConfig.enabledRules,
        error: report.mappingConfig.error,
        slotTest: report.slotTest
      },
      test: report.test,
      manual: report.manual,
      logs: logs,
      chain: report.chain,
      diagnosis: {
        level: report.diagnosis.level,
        title: report.diagnosis.title,
        reasons: report.diagnosis.reasons,
        nextSteps: report.diagnosis.nextSteps,
        latestTarget: report.diagnosis.latestTarget,
        targetStatus: report.diagnosis.targetStatus
      }
    };
  }

  function postSync(sync, snapshot, callback) {
    if (typeof $httpClient === "undefined" || typeof $httpClient.post !== "function") {
      callback({ ok: false, error: "$httpClient 不可用" });
      return;
    }
    var api = "https://api.github.com/repos/" + sync.owner + "/" + sync.repo + "/issues/" + sync.issue + "/comments";
    var body = JSON.stringify({
      body: "<!-- g1-diag -->\n```json\n" + JSON.stringify(snapshot) + "\n```"
    });
    var headers = {
      "Authorization": "Bearer " + sync.token,
      "Accept": "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "g1-acq-diag"
    };
    try {
      $httpClient.post({ url: api, headers: headers, body: body }, function (error, response, data) {
        var status = response && (response.status || response.statusCode) ? (response.status || response.statusCode) : 0;
        if (!error && status >= 200 && status < 300) {
          callback({ ok: true, status: status });
        } else {
          var detail = error ? (error.error || error.message || String(error)) : ("HTTP " + status + " " + str(data, 120));
          callback({ ok: false, error: detail });
        }
      });
    } catch (error) {
      callback({ ok: false, error: String(error && error.message ? error.message : error) });
    }
  }

  function syncNow(report, force, callback) {
    var sync = getSyncRaw();
    if (!sync.token) {
      callback({ ok: false, error: "未填写 GitHub Token" });
      return;
    }
    if (!sync.enabled && !force) {
      callback({ ok: false, error: "自动同步未启用" });
      return;
    }
    var snapshot = buildSyncSnapshot(report, sync);
    var hash = hashString(JSON.stringify(snapshot));
    if (!force && hash === sync.lastHash) {
      callback({ ok: true, skipped: true, hash: hash });
      return;
    }
    postSync(sync, snapshot, function (result) {
      if (result.ok) {
        sync.lastSyncAt = new Date().toISOString();
        sync.lastHash = hash;
        sync.lastResult = "ok " + (result.status || 200);
      } else {
        sync.lastHash = "";
        sync.lastResult = "error: " + str(result.error, 160);
      }
      saveSync(sync);
      callback({ ok: result.ok, skipped: false, hash: hash, error: result.error });
    });
  }

  function runCronSync() {
    var sync = getSyncRaw();
    if (!sync.enabled || !sync.token || !storageAvailable) {
      $done({});
      return;
    }
    var report = buildReport();
    syncNow(report, false, function () {
      $done({});
    });
  }

  function handleSyncConfig(fields) {
    if (!fields) return { ok: false, error: "表单编码异常。" };
    var existing = getSyncRaw();
    var enabled = fields.enabled === "1" || fields.enabled === "true" || fields.enabled === "on";
    var owner = str(fields.owner, 60).trim();
    var repo = str(fields.repo, 60).trim();
    var device = sanitizeDevice(fields.device);
    var intervalMin = num(fields.intervalMin, 60);
    if (intervalMin < 1) intervalMin = 5;
    var token = str(fields.token, 300).trim();
    if (!token) token = existing.token;
    if (fields.clearToken === "1") token = "";
    if (!/^[A-Za-z0-9_.-]{1,60}$/.test(owner) || !/^[A-Za-z0-9_.-]{1,60}$/.test(repo)) {
      return { ok: false, error: "owner/repo 格式不正确。" };
    }
    if (enabled && !token) return { ok: false, error: "启用自动同步前需要填写 GitHub Token。" };
    var issue = num(fields.issue, 1000000) || existing.issue || 1;
    var next = {
      enabled: enabled,
      owner: owner,
      repo: repo,
      issue: issue,
      device: device,
      token: token,
      intervalMin: intervalMin,
      lastSyncAt: existing.lastSyncAt,
      lastHash: "",
      lastResult: existing.lastResult
    };
    if (!writeJSON(SYNC_KEY, next)) return { ok: false, error: "保存失败。" };
    return { ok: true };
  }

  function isPurchaseErrorNote(value) {
    return /Unable to Complete Purchase|Try again later|contact the developer|购买交易未完成|无法完成购买/i.test(str(value, 300));
  }

  function parseSkuList(value, max, label) {
    var parts = str(value, 8000).split(/[\s,;]+/);
    var items = [];
    var seen = Object.create(null);
    for (var i = 0; i < parts.length; i++) {
      var item = parts[i].replace(/^\s+|\s+$/g, "");
      if (!item) continue;
      if (!sku(item)) return { ok: false, error: label + " 格式不正确：" + item.slice(0, 80) };
      if (!seen[item]) {
        seen[item] = true;
        items.push(item);
      }
    }
    if (items.length > max) return { ok: false, error: label + " 最多 " + max + " 个。" };
    return { ok: true, items: items };
  }

  function getSlotTest() {
    var raw = readJSON(SLOT_KEY);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) raw = {};
    var pairs = [];
    arr(raw.pairs, 20).forEach(function (pair) {
      if (!pair || typeof pair !== "object") return;
      var from = sku(pair.from);
      var to = sku(pair.to);
      if (from && to) pairs.push({ from: from, to: to, status: classify(to) });
    });
    return {
      candidates: arr(raw.candidates, 100).map(sku).filter(function (v) { return !!v; }),
      slots: arr(raw.slots, 10).map(sku).filter(function (v) { return !!v; }),
      offset: num(raw.offset, 1000000),
      consumed: num(raw.consumed, 1000000),
      assignedCount: num(raw.assignedCount, 1000000),
      round: num(raw.round, 1000000),
      updatedAt: iso(raw.updatedAt) || "",
      pairs: pairs,
      backupAvailable: !!readJSON(BACKUP_KEY)
    };
  }

  function runSlotTest(candidates, slots, offset) {
    if (!candidates.length) return { ok: false, error: "请填写候选 SKU（每行一个）。" };
    if (!slots.length) return { ok: false, error: "请填写源槽位 SKU（每行一个）。" };
    if (offset < 0) offset = 0;
    if (offset >= candidates.length) return { ok: false, error: "候选已全部测试完。" };
    var pairs = [];
    var rules = [];
    var consumed = Math.min(slots.length, candidates.length - offset);
    for (var i = 0; i < consumed; i++) {
      var from = slots[i];
      var to = candidates[offset + i];
      if (from === to) continue;
      pairs.push({ from: from, to: to });
      rules.push({ id: "rule-" + randomHex(16), match: "exact", from: from, to: to, enabled: true });
    }
    if (!pairs.length) return { ok: false, error: "没有可测试的映射（候选与源相同或候选不足）。" };
    var backup = readJSON(BACKUP_KEY);
    if (!backup) {
      var rawMapping = storageAvailable ? store.read(MAPPING_KEY) : null;
      backup = {
        schemaVersion: 1,
        had: typeof rawMapping === "string" && rawMapping !== "",
        raw: typeof rawMapping === "string" ? rawMapping : "",
        savedAt: new Date().toISOString()
      };
      if (!writeJSON(BACKUP_KEY, backup)) return { ok: false, error: "备份当前映射失败。" };
    }
    var mapping = {
      schemaVersion: 1,
      revision: randomHex(48),
      updatedAt: new Date().toISOString(),
      customized: true,
      rules: rules
    };
    if (!writeJSON(MAPPING_KEY, mapping)) return { ok: false, error: "写入映射失败。" };
    var previous = getSlotTest();
    var state = {
      schemaVersion: 1,
      candidates: candidates,
      slots: slots,
      offset: offset,
      consumed: consumed,
      assignedCount: pairs.length,
      round: (previous.round || 0) + 1,
      updatedAt: new Date().toISOString(),
      pairs: pairs
    };
    if (!writeJSON(SLOT_KEY, state)) return { ok: false, error: "写入测试状态失败。" };
    return { ok: true };
  }

  function handleSlotTest(fields) {
    if (!fields) return { ok: false, error: "表单编码异常。" };
    if (fields.action === "slot-next") {
      var current = getSlotTest();
      var nextOffset = current.offset + (current.consumed || current.assignedCount);
      return runSlotTest(current.candidates, current.slots, nextOffset);
    }
    var candidates = parseSkuList(fields.candidates, 100, "候选 SKU");
    if (!candidates.ok) return candidates;
    var slots = parseSkuList(fields.slots, 10, "源槽位 SKU");
    if (!slots.ok) return slots;
    var offset = num(fields.offset, 1000000);
    return runSlotTest(candidates.items, slots.items, offset);
  }

  function handleSlotRestore() {
    var backup = readJSON(BACKUP_KEY);
    if (!backup || typeof backup !== "object") return { ok: false, error: "没有可恢复的映射备份。" };
    try {
      if (backup.had && typeof backup.raw === "string" && backup.raw) {
        store.write(backup.raw, MAPPING_KEY);
      } else {
        store.write("", MAPPING_KEY);
      }
      store.write("", BACKUP_KEY);
      store.write("", SLOT_KEY);
    } catch (error) {
      return { ok: false, error: "恢复映射失败。" };
    }
    return { ok: true };
  }

  function defaults() {
    return [
      { id: "default-30tb", match: "exact", from: "g1.ios.30tb.ai.pro.m", to: "com.google.one.30tb.m", enabled: true },
      { id: "default-30tb-legacy", match: "exact", from: "g1.ios.30tb.m", to: "com.google.one.30tb.m", enabled: true },
      { id: "default-20tb", match: "exact", from: "g1.ios.20tb.m.v2", to: "g1.ios.20tb.m", enabled: true }
    ];
  }

  function normalizeRules(value) {
    var rules = [];
    arr(value, 60).forEach(function (rule) {
      if (!rule || typeof rule !== "object") return;
      var match = rule.match === "prefix" ? "prefix" : rule.match === "exact" ? "exact" : "";
      var from = match === "prefix" ? skuPrefix(rule.from) : sku(rule.from);
      var to = sku(rule.to);
      if (!match || !from || !to || from === to) return;
      rules.push({
        id: str(rule.id, 60),
        match: match,
        from: from,
        to: to,
        enabled: rule.enabled === true
      });
    });
    return rules;
  }

  function getMapping() {
    var raw = readJSON(MAPPING_KEY);
    if (raw === null || typeof raw === "undefined" || raw === "") {
      var defs = defaults();
      return {
        status: "default",
        revision: "defaults-v9.7-tr30tb",
        updatedAt: "",
        customized: false,
        mode: "discount75",
        rules: defs,
        enabledRules: defs.filter(function (rule) { return rule.enabled; }),
        target: "",
        error: ""
      };
    }
    if (!raw || typeof raw !== "object" || Array.isArray(raw) || raw.schemaVersion !== 1) {
      return {
        status: "invalid", revision: "", updatedAt: "", customized: false, mode: "",
        rules: [], enabledRules: [], target: "", error: "映射配置格式异常；g1-acq 当前会暂停改写。"
      };
    }
    var rules = normalizeRules(raw.rules);
    var customized = raw.customized === true;
    var valid = /^[a-f0-9]{48}$/.test(String(raw.revision || "")) && iso(raw.updatedAt) && typeof raw.customized === "boolean";
    if (!valid || (customized && rules.length !== arr(raw.rules, 60).length) ||
        (!customized && rules.length !== 0)) {
      return {
        status: "invalid", revision: str(raw.revision, 64), updatedAt: iso(raw.updatedAt) || "",
        customized: customized, mode: "", rules: [], enabledRules: [], target: "",
        error: "映射配置未通过校验；g1-acq 当前会暂停改写。"
      };
    }
    var effective = customized ? rules : defaults();
    return {
      status: customized ? "custom" : "default",
      revision: String(raw.revision),
      updatedAt: iso(raw.updatedAt) || "",
      customized: customized,
      mode: customized ? "custom" : "discount75",
      rules: effective,
      enabledRules: effective.filter(function (rule) { return rule.enabled; }),
      target: "",
      error: ""
    };
  }

  function getTest() {
    var raw = readJSON(TEST_KEY);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    var matchedFrom = [];
    arr(raw.matchedFrom, 60).forEach(function (row) {
      if (!row || typeof row !== "object") return;
      var id = sku(row.id);
      if (!id) return;
      matchedFrom.push({
        id: id,
        to: sku(row.to) || str(row.to, 180),
        count: num(row.count, 1000000),
        fallback: row.fallback === true
      });
    });
    return {
      version: str(raw.version, 40),
      mode: str(raw.mode, 32),
      updatedAt: iso(raw.updatedAt) || "",
      mappingRevision: str(raw.mappingRevision, 64),
      mappingUpdatedAt: iso(raw.mappingUpdatedAt) || "",
      mappingStatus: str(raw.mappingStatus, 32),
      sourcePrefix: str(raw.sourcePrefix, 40),
      target: sku(raw.target) || str(raw.target, 180),
      targetOrigin: str(raw.targetOrigin, 32),
      status: str(raw.status, 32),
      hitCount: num(raw.hitCount, 1000000),
      annualHitCount: num(raw.annualHitCount, 1000000),
      matchedFrom: matchedFrom
    };
  }

  function getScan() {
    var raw = readJSON(SCAN_KEY);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    var recent = [];
    arr(raw.recentResponses, 10).forEach(function (row) {
      if (!row || typeof row !== "object") return;
      var at = iso(row.at);
      if (!at) return;
      recent.push({
        at: at,
        path: str(row.path, 80),
        bodyType: str(row.bodyType, 16),
        status: str(row.status, 32),
        candidateCount: num(row.candidateCount, 1000000),
        addedCount: num(row.addedCount, 1000000),
        omittedCount: num(row.omittedCount, 1000000)
      });
    });
    var skus = [];
    arr(raw.skus, MAX_SKUS).forEach(function (row) {
      if (!row || typeof row !== "object") return;
      var id = sku(row.id);
      if (!id) return;
      skus.push({ id: id, count: num(row.count, 1000000), lastSeen: iso(row.lastSeen) || "" });
    });
    return {
      version: str(raw.version, 40),
      mode: str(raw.mode, 32),
      updatedAt: iso(raw.updatedAt) || "",
      scannedResponses: num(raw.scannedResponses, 100000000),
      matchedResponses: num(raw.matchedResponses, 100000000),
      nonTextResponses: num(raw.nonTextResponses, 100000000),
      recentResponses: recent,
      truncated: raw.truncated === true,
      skus: skus
    };
  }

  function parseRewriteLine(value) {
    var text = str(value, 300);
    var match = /^(.+?) -> (.+?) \(x(\d+)\)$/.exec(text);
    if (!match) return { from: "", to: text, count: 0 };
    return { from: sku(match[1]) || str(match[1], 180), to: sku(match[2]) || str(match[2], 180), count: num(match[3], 1000000) };
  }

  function parseRewrites(list) {
    return arr(list, 30).map(parseRewriteLine);
  }

  function classify(target) {
    var value = str(target, 180);
    if (!value) return { status: "unknown", label: "未记录目标 SKU", note: "还没有命中任何映射，或记录里没有目标 SKU。" };
    if (value === "g1.2tb.ai.12months_ip_90p") {
      return { status: "promo_off", label: "促销已停（iOS 回退原价）", note: "商品 ID 仍能弹窗，但 $1.99 首年 1 折已关闭；App Store 显示原价 US$19.99/月。" };
    }
    if (value === "com.google.gemini.2tb.ai.m.3month_ip_99p") {
      return { status: "risk", label: "部分风控/待核验", note: "2026-12-01 起部分地区/账号该促销通道被风控拦截。" };
    }
    if (value === "g1.20tb" || value === "g1.30tb") {
      return { status: "dead", label: "已下架（Android 旧 SKU）", note: "Android 端旧价线：g1.30tb 于 2026-11-22 下架，g1.20tb 于 2026-11-26 下架。" };
    }
    if (/(?:30tb|20tb|ultra)/i.test(value)) {
      return { status: "dead", label: "已失效（2026-12-06 公告）", note: "g1-acq-plus 仓库公告：所有 Ultra（20TB/30TB）开通方法已失效；Apple 下架/风控，客户端改写无法恢复。" };
    }
    if (/^g1\.10tb$/i.test(value)) {
      return { status: "needs_test", label: "Pro 10TB：需以付款框为准", note: "仓库未给出 iOS 端 10TB 档的当前存活结论。" };
    }
    if (/^(?:g1\.2tb\.|g1\.play\.2tb\.|com\.google\.gemini\.2tb\.)/i.test(value)) {
      return { status: "needs_test", label: "Pro/2TB 档：需以付款框为准", note: "仓库未给出 2026-12-06 之后 iOS 端该档的统一结论；请用 App Store 付款框确认。" };
    }
    return { status: "unknown", label: "未收录", note: "没有该 SKU 的已知状态记录；以 App Store 付款框为准。" };
  }

  var KNOWN_STATUSES = [
    { sku: "com.google.one.30tb.m", note: "2026-12-06 公告：Ultra 全部失效；此前是 Google One App 土区三折 30TB。" },
    { sku: "com.google.GoogleMobile.30tb.m", note: "2026-12-06 公告：Ultra 全部失效；此前是 Google App 彩色 G 图标 30TB。" },
    { sku: "g1.ios.20tb.m", note: "2026-12-06 公告：Ultra 全部失效；此前是土区 20TB 5x。" },
    { sku: "g1.ios.30tb.m", note: "旧版 30TB，已被封堵；不要再用。" },
    { sku: "g1.20tb.3months_ip_75p.acq", note: "已拉闸下架，点击报「购买交易未完成」。" },
    { sku: "g1.ai.ultra.3months_ip_75p.acq", note: "已拉闸下架。" },
    { sku: "g1.20tb.1month_eft.acq", note: "已拉闸下架。" },
    { sku: "g1.ai.ultra.1month_eft.acq", note: "已拉闸下架。" },
    { sku: "g1.20tb.3months_ip_90p.acq", note: "已下架。" },
    { sku: "g1.ai.ultra.3months_ip_90p.acq", note: "已下架。" },
    { sku: "g1.2tb.ai.12months_ip_90p", note: "商品可弹窗，但 1 折促销已关；iOS 显示原价 US$19.99/月。" },
    { sku: "com.google.gemini.2tb.ai.m.3month_ip_99p", note: "部分账号/地区被风控拦截。" },
    { sku: "g1.20tb", note: "Android：2026-11-26 下架（土区旧价线）。" },
    { sku: "g1.30tb", note: "Android：2026-11-22 下架。" }
  ];

  function latest(list) {
    return list.length ? list[list.length - 1] : null;
  }

  function buildChain(report) {
    var logs = report.debugLogs;
    var targetLogs = logs.filter(function (log) { return log.isTargetEndpoint; });
    var skuLogs = logs.filter(function (log) { return log.foundSkus.length > 0; });
    var rewriteLogs = logs.filter(function (log) { return log.rewritten.length > 0; });
    return {
      diag: true,
      g1acq: logs.length > 0,
      target: targetLogs.length > 0,
      sku: skuLogs.length > 0,
      rewrite: rewriteLogs.length > 0,
      store: !!(report.manual && report.manual.result),
      counts: {
        logs: logs.length,
        target: targetLogs.length,
        sku: skuLogs.length,
        rewrite: rewriteLogs.length
      }
    };
  }

  function choosePrimary(targets, test) {
    if (test && test.target && targets.indexOf(test.target) !== -1) return test.target;
    var best = "";
    var bestRank = -1;
    targets.forEach(function (target) {
      var status = classify(target).status;
      var rank = status === "dead" ? 4 : status === "promo_off" ? 3 : status === "risk" ? 2 : status === "needs_test" ? 1 : 0;
      if (rank > bestRank) { best = target; bestRank = rank; }
    });
    return best || (test && test.target ? test.target : "");
  }

  function buildLatest(report) {
    var logs = report.debugLogs;
    var latestLog = latest(logs);
    var rewriteLog = null;
    for (var i = logs.length - 1; i >= 0; i--) {
      if (logs[i].rewritten.length) { rewriteLog = logs[i]; break; }
    }
    var rewrites = rewriteLog ? parseRewrites(rewriteLog.rewritten) : [];
    var targetNames = unique(rewrites.map(function (item) { return item.to; }));
    var primary = choosePrimary(targetNames, report.test);
    return {
      at: latestLog ? latestLog.at : "",
      url: latestLog ? latestLog.url : "",
      country: latestLog ? latestLog.country : "",
      currency: latestLog ? latestLog.currency : "",
      rewriteAt: rewriteLog ? rewriteLog.at : "",
      rewriteUrl: rewriteLog ? rewriteLog.url : "",
      rewriteCountry: rewriteLog ? rewriteLog.country : "",
      rewriteCurrency: rewriteLog ? rewriteLog.currency : "",
      rewrites: rewrites.map(function (item) {
        return { from: item.from, to: item.to, count: item.count, status: classify(item.to) };
      }),
      targets: targetNames.map(function (target) {
        return { sku: target, status: classify(target) };
      }),
      target: primary,
      targetStatus: classify(primary)
    };
  }

  function formatList(items, limit) {
    var list = items.slice(0, limit || 6);
    return list.length ? list.join("；") : "无";
  }

  function diagnose(report) {
    var logs = report.debugLogs;
    var mapping = report.mappingConfig;
    var test = report.test;
    var manual = report.manual;
    var latestInfo = report.latest;
    var reasons = [];
    var next = [];
    var level = "info";
    var title = "";

    var targetLogs = logs.filter(function (log) { return log.isTargetEndpoint; });
    var skuLogs = logs.filter(function (log) { return log.foundSkus.length > 0; });
    var targetSkuLogs = targetLogs.filter(function (log) { return log.foundSkus.length > 0; });
    var rewriteLogs = logs.filter(function (log) { return log.rewritten.length > 0; });
    var latestRewriteLog = latest(rewriteLogs);
    var latestLog = latest(logs);

    if (!report.storageAvailable) {
      return {
        level: "error",
        title: "无法读取 Shadowrocket 本地记录",
        reasons: ["$persistentStore 不可用，本页读不到 g1-acq 的映射、日志或测试记录。"],
        nextSteps: ["确认 Shadowrocket 版本与脚本环境，重新打开本页。"],
        latest: latestInfo
      };
    }

    if (!logs.length) {
      return {
        level: "error",
        title: "还没有捕获到 g1-acq 的 one.google.com 响应",
        reasons: [
          "本模块的改写脚本可能未加载：确认 G1 ACQ Diag 模块已启用，脚本 URL 可访问（Raw 被拦截时脚本不会加载）。",
          "HTTPS 解密没有开启，或 Shadowrocket 根证书没有在系统「证书信任设置」中信任。",
          "全局路由不是「配置」；带 [Rule] 的模块通常只在配置模式下生效。",
          "还没有打开 Google One / Google App 的方案页，或打开后没有产生 one.google.com 请求。",
          "本页能打开只说明诊断脚本生效，不代表 g1-acq 的改写脚本生效。"
        ],
        nextSteps: [
          "确认 G1 ACQ Diag 模块已启用，全局路由设为「配置」。",
          "确认 HTTPS 解密已开启，并在系统设置 → 通用 → 关于本机 → 证书信任设置中信任 Shadowrocket 证书。",
          "彻底划掉 Google One / Google App 后重新打开，进入升级方案页。",
          "回到本页刷新，或等待实时日志出现。"
        ],
        latest: latestInfo
      };
    }

    if (!targetLogs.length) {
      var recentPaths = unique(logs.slice(-5).map(function (log) { return log.url.split("?")[0]; }));
      var noTargetReasons = [
        "最近捕获的路径：" + formatList(recentPaths, 5) + "。",
        "g1-acq 只改写 /ai、/plans、/subscribe、/upsell、/about/plans；其他路径不会改写。",
        "可能还没有进入升级方案页，或 App 改用了新的端点。"
      ];
      if (skuLogs.length) {
        var lastSkuLog = latest(skuLogs);
        noTargetReasons.push("不过已在非方案页路径发现源 SKU：" + formatList(lastSkuLog ? lastSkuLog.foundSkus : [], 6) + "；这个路径不在改写范围，所以不会发生替换。");
      }
      return {
        level: "error",
        title: "已抓到 one.google.com 响应，但没有方案页端点",
        reasons: noTargetReasons,
        nextSteps: [
          "打开 Google One App → 升级方案页，或点击本页「打开 Google One 方案页」。",
          "回到本页等待实时日志出现，确认是否捕获到 /ai 或 /plans。",
          "如果确认已在方案页却仍只有非方案页路径，记录路径与 SKU，反馈给维护者检查 isTargetEndpoint。"
        ],
        latest: latestInfo
      };
    }

    if (!skuLogs.length) {
      var lastTarget = latest(targetLogs);
      return {
        level: "error",
        title: "方案页响应里没有可识别的 SKU",
        reasons: [
          "最近一次方案页响应：HTTP " + lastTarget.status + "，正文长度 " + lastTarget.bodyLen + " B，Content-Type " + (lastTarget.contentType || "未知") + "。",
          "正文不是可读文本、为空，或服务端没有下发商品编号时，脚本无法提取 SKU。",
          "未登录、账号没有资格、页面被缓存、服务端改成 RPC/加密响应，都会出现这种情况。"
        ],
        nextSteps: [
          "彻底划掉 App，确认 Google 账号已登录，再进入方案页。",
          "在 Safari 打开 /ai 方案页，观察调试日志里的正文切片和 foundSkus。",
          "若 bodyLen 为 -1 或 Content-Type 非文本，检查脚本 requires-body 与 Shadowrocket 版本。"
        ],
        latest: latestInfo
      };
    }

    if (!rewriteLogs.length) {
      var lastSkuLog = latest(skuLogs);
      var lastTargetSkuLog = latest(targetSkuLogs);
      if (!targetSkuLogs.length) {
        return {
          level: "error",
          title: "发现源 SKU，但都不在改写端点",
          reasons: [
            "最近带 SKU 的路径：" + (lastSkuLog ? lastSkuLog.url.split("?")[0] : "未知") + "，发现的源 SKU：" + formatList(lastSkuLog ? lastSkuLog.foundSkus : [], 6) + "。",
            "g1-acq 只改写 /ai、/plans、/subscribe、/upsell、/about/plans；这个路径不在改写范围。",
            "可能是 App 改了方案页端点，或当前页面只是普通 one.google.com 页面。"
          ],
          nextSteps: [
            "进入真正的升级方案页，或打开本页的 /ai 方案页链接。",
            "如果方案页确实走新端点，需要给 g1-acq 的 isTargetEndpoint 增加该路径后才能改写。"
          ],
          latest: latestInfo
        };
      }
      var enabledRules = mapping.enabledRules.map(function (rule) { return rule.from + " -> " + rule.to; });
      return {
        level: "error",
        title: "方案页里有源 SKU，但未命中启用映射",
        reasons: [
          "最近一次方案页响应发现的源 SKU：" + formatList(lastTargetSkuLog ? lastTargetSkuLog.foundSkus : [], 8) + "。",
          "当前启用规则 " + mapping.enabledRules.length + " 条：" + formatList(enabledRules, 6) + "。",
          "源 SKU 不在任何启用规则的 from 中，或规则被停用，或映射配置读取异常。"
        ],
        nextSteps: [
          "打开内置管理页 https://one.google.com/g1-sku-report，确认规则已启用并保存。",
          "按最新源 SKU 添加 exact/prefix 映射，或恢复默认模板，然后重新打开方案页。",
          "如果 mappingConfig.status 不是 default/custom，先恢复默认映射。"
        ],
        latest: latestInfo
      };
    }

    var latestRewrite = parseRewrites(latestRewriteLog.rewritten);
    var latestTargets = unique(latestRewrite.map(function (item) { return item.to; }));
    var latestTarget = (latestInfo && latestInfo.target) ? latestInfo.target : (latestTargets[0] || (test && test.target ? test.target : ""));
    var targetClass = classify(latestTarget);
    var targetClasses = latestTargets.map(function (target) {
      return { sku: target, status: classify(target) };
    });
    var hasDead = targetClasses.some(function (item) { return item.status.status === "dead"; });
    var hasPromoOff = targetClasses.some(function (item) { return item.status.status === "promo_off"; });
    var hasRisk = targetClasses.some(function (item) { return item.status.status === "risk"; });
    var latestRewriteAt = latestRewriteLog ? latestRewriteLog.at : "";
    var manualAt = manual && manual.updatedAt ? manual.updatedAt : "";

    if (hasDead) {
      level = "error";
      title = "改写已命中，但命中目标中包含已失效 SKU";
    } else if (hasPromoOff) {
      level = "warn";
      title = "改写已命中，但命中目标中包含已停促销";
    } else if (hasRisk) {
      level = "warn";
      title = "改写已命中，但命中目标中包含风控通道";
    } else {
      level = "warn";
      title = "改写已命中，等待 App Store 付款框确认";
    }

    reasons.push("最新改写：" + latestRewrite.map(function (item) { return item.from + " -> " + item.to + " (x" + item.count + ")"; }).join("；") + "，时间 " + latestRewriteAt + "。");
    if (targetClasses.length) {
      reasons.push("本次命中目标：" + targetClasses.map(function (item) { return item.sku + "（" + item.status.label + "）"; }).join("；") + "。");
    }
    reasons.push("主目标 " + (latestTarget || "未记录") + " 状态：" + targetClass.label + " — " + targetClass.note);
    reasons.push("Apple App Store 是否接受该商品/价格，由 Apple/Google 服务端决定；Shadowrocket 只能改客户端响应，不能创造商品或恢复促销。");
    if (latestRewriteLog && (latestRewriteLog.country || latestRewriteLog.currency)) {
      reasons.push("最近一次改写响应的账号地区/币种：" + (latestRewriteLog.country || "?") + " / " + (latestRewriteLog.currency || "?") + "；土耳其价需要土区 Apple ID。");
    }
    if (test && mapping.revision && test.mappingRevision && test.mappingRevision !== mapping.revision) {
      reasons.push("最近一次测试记录使用的映射版本与当前配置不一致；当前配置可能还没有在方案页生效，请重新打开方案页。");
    }
    if (test && mapping.updatedAt && test.mappingUpdatedAt && test.mappingUpdatedAt !== mapping.updatedAt) {
      reasons.push("最近一次测试记录的配置保存时间与当前配置不一致；请重新打开方案页后再看日志。");
    }
    if (latestLog && /jserror/i.test(latestLog.url)) {
      reasons.push("最近捕获到 jserror（页面/购买报错上报），请查看下方日志里的正文切片。");
    }
    var jsErrors = logs.filter(function (log) { return /jserror/i.test(log.url); });
    if (jsErrors.length) {
      var lastJsError = jsErrors[jsErrors.length - 1];
      reasons.push("捕获到 jserror 报错上报（" + lastJsError.at + "）：" + (lastJsError.snippet || "无正文").slice(0, 220));
      if (/购买交易未完成|Purchase|StoreKit|BILLING|not found|product/i.test(lastJsError.snippet || "")) {
        reasons.push("jserror 正文包含购买/商品错误关键词；这通常对应 App Store 拒绝目标 SKU 或商品不可用。");
      }
    }

    if (manual && manual.result) {
      var manualTarget = manual.target || latestTarget;
      var manualTargetClass = classify(manualTarget);
      if (manual.target && latestTargets.length && latestTargets.indexOf(manual.target) === -1) {
        reasons.push("上次人工确认针对的是 " + manual.target + "，当前命中目标为 " + latestTargets.join("、") + "；请重新确认。");
      } else {
        if (manual.result === "price_ok") {
          if (manualTargetClass.status === "dead") {
            reasons.push("本机人工记录（" + manualTarget + "）：App Store 付款框显示目标价；但仓库公告已标记该 Ultra SKU 失效，请核对 Google One 是否真正到账、续费金额，并谨慎确认。");
            next.push("不要因为弹窗显示目标价就认定长期有效；核对 Google One 订阅状态与续费金额。");
          } else if (hasDead || hasRisk || hasPromoOff) {
            reasons.push("本机人工记录（" + manualTarget + "）：App Store 付款框显示目标价；但本次命中还包含失效/风控/停促销目标，请确认你点的是哪一个方案。");
          } else {
            level = "ok";
            title = "改写链路与 App Store 付款框均通过";
            reasons.push("本机人工记录（" + manualTarget + "）：App Store 付款框显示目标价（" + (manual.price || "未填价格") + "）。仍需核对 Google One 实际到账与续费金额。");
          }
        } else if (manual.result === "full_price") {
          if (isPurchaseErrorNote(manual.note)) {
            level = "error";
            title = "改写已命中，但 App Store 无法完成购买";
            reasons.push("本机人工记录：付款框显示 " + (manual.price || "未填价格") + "，随后报「" + str(manual.note, 180) + "」。商品能显示价格但 Apple 拒绝完成交易，通常是目标 SKU 已下架/当前店面不可购、账号风控或付款方式问题。");
            next.push("不要重复点击；确认 Apple ID 地区/付款方式，并等待新的存活 SKU。");
          } else {
            level = "warn";
            title = "改写已命中，但付款框显示原价/非预期价";
            reasons.push("本机人工记录：付款框显示原价或非预期价（" + (manual.price || "未填价格") + "）。商品存在，但优惠属性未对当前账号/地区生效，通常是促销结束或资格不符。");
            next.push("不要按原价确认；换用其他目标或等待促销恢复。");
          }
        } else if (manual.result === "not_completed" || manual.result === "unable") {
          level = "error";
          title = "改写已命中，但 App Store 拒绝目标 SKU";
          reasons.push("本机人工记录：点击后报「" + (str(manual.note, 180) || "购买交易未完成，请尝试重新选择方案") + "」（" + (manual.price || "未填价格") + "）。目标商品在当前 Apple Store 店面不可购、已下架，或账号被风控。");
          next.push("不要重复点击；记录目标 SKU 与时间，等待维护者提供新的存活 SKU。");
        } else if (manual.result === "no_sheet") {
          level = "warn";
          title = "改写已命中，但没有拉起 App Store 付款框";
          reasons.push("本机人工记录：点击后没有弹出付款框。可能是 App 缓存、目标 SKU 没有商品，或页面没有触发购买。");
          next.push("彻底划掉 App 后重试；确认点击的是被改写的方案按钮；仍无弹窗则记录目标 SKU 反馈。");
        } else if (manual.result === "no_change") {
          level = "warn";
          title = "改写已命中，但页面没有变化";
          reasons.push("本机人工记录：页面没有变化或找不到对应方案。可能是改写未真正进入 App、App 缓存，或当前页面没有该方案。");
          next.push("重新打开方案页；确认 App 使用的是 Google One / Google App，而不是网页缓存。");
        } else {
          if (isPurchaseErrorNote(manual.note)) {
            level = "error";
            title = "改写已命中，但 App Store 无法完成购买";
            reasons.push("本机人工记录（其他）：" + (manual.note || "无备注") + "。");
            next.push("不要重复点击；确认 Apple ID 地区/付款方式，并等待新的存活 SKU。");
          } else {
            level = "warn";
            title = "改写已命中，人工记录为其他";
            reasons.push("本机人工记录（其他）：" + (manual.note || "无备注") + "。");
          }
        }
        if (/8999\.99|8,999\.99/.test(manual.price || "")) {
          if (/20tb/i.test(manualTarget)) {
            reasons.push("人工记录的目标是 20TB，但 8999.99 更像 30TB 原价（₺8,999.99）；可能选错了目标，或点击的是 30TB 方案。");
          } else if (/30tb/i.test(manualTarget)) {
            reasons.push("8999.99 是 30TB 原价（₺8,999.99），不是旧价 ₺2,949.99；说明旧价线未生效或已失效。");
          }
        }
      }
    } else {
      next.push("完成第②步：打开 Google One / Google App 方案页，点击目标方案，观察 App Store 付款框，然后在本页记录结果。");
      reasons.push("实时日志只能证明改写是否命中；不能证明 App Store 会接受该 SKU，必须用付款框确认。");
    }

    if (hasDead) {
      next.push("g1-acq-plus 上游 2026-12-06 公告已标记 Ultra 全部失效；不要继续重复下单，等待新的存活 SKU。");
    } else if (hasPromoOff) {
      next.push("命中目标含已停促销；不要按原价确认。");
    }
    if (mapping.status === "invalid" || mapping.status === "unavailable") {
      reasons.push("当前映射配置状态为 " + mapping.status + "：" + (mapping.error || "g1-acq 会暂停改写") + "。");
      next.push("在内置管理页点击「恢复默认映射」，再重新打开方案页。");
    }

    return {
      level: level,
      title: title,
      reasons: reasons,
      nextSteps: next,
      latest: latestInfo,
      latestTarget: latestTarget,
      targetStatus: targetClass,
      manualAt: manualAt
    };
  }

  function buildReport() {
    var mapping = getMapping();
    var test = getTest();
    var scan = getScan();
    var manual = getManual();
    var report = {
      schemaVersion: 1,
      diagVersion: VERSION,
      now: new Date().toISOString(),
      pageUrl: (typeof url === "string" && url) ? url.split("?")[0] : "cron",
      storageAvailable: storageAvailable,
      mappingConfig: mapping,
      test: test,
      scan: scan,
      manual: manual,
      sync: getSync(),
      slotTest: getSlotTest(),
      debugLogs: getLogs()
    };
    report.chain = buildChain(report);
    report.latest = buildLatest(report);
    report.diagnosis = diagnose(report);
    return report;
  }

  function handleManual(fields) {
    if (!fields) return { ok: false, error: "表单编码异常。" };
    var action = fields.action || "save";
    if (action === "clear") {
      if (!storageAvailable) return { ok: false, error: "本地存储不可用。" };
      try { store.write("{}", MANUAL_KEY); } catch (error) { return { ok: false, error: "清空失败。" }; }
      return { ok: true };
    }
    var result = str(fields.result, 32);
    var allowed = ["price_ok", "full_price", "not_completed", "unable", "no_sheet", "no_change", "other"];
    if (allowed.indexOf(result) === -1) return { ok: false, error: "请选择 App Store 付款框的实际结果。" };
    if (!storageAvailable) return { ok: false, error: "本地存储不可用。" };
    var report = buildReport();
    var latestTargets = report.latest && report.latest.rewrites ? unique(report.latest.rewrites.map(function (item) { return item.to; })) : [];
    var chosenTarget = sku(fields.target);
    if (!chosenTarget || (latestTargets.length && latestTargets.indexOf(chosenTarget) === -1)) {
      chosenTarget = report.latest && report.latest.target ? report.latest.target : "";
    }
    var latestRewriteAt = report.latest && report.latest.rewriteAt ? report.latest.rewriteAt : "";
    var record = {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      result: result,
      target: chosenTarget,
      price: str(fields.price, 80),
      note: str(fields.note, 240),
      mappingRevision: report.mappingConfig.revision,
      logAt: latestRewriteAt,
      country: report.latest ? report.latest.rewriteCountry : "",
      currency: report.latest ? report.latest.rewriteCurrency : "",
      url: report.latest ? report.latest.rewriteUrl : ""
    };
    if (!writeJSON(MANUAL_KEY, record)) return { ok: false, error: "保存失败，请重试。" };
    return { ok: true, record: record };
  }

  function escapeHtml(value) {
    return String(value === null || typeof value === "undefined" ? "" : value).replace(/[&<>"']/g, function (character) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character];
    });
  }

  function statusClass(status) {
    if (status === "dead" || status === "error") return "bad";
    if (status === "promo_off" || status === "risk" || status === "warn" || status === "needs_test") return "warn";
    if (status === "ok") return "good";
    return "info";
  }

  function clientApp(initial) {
    var state = initial;
    var sessionStart = new Date().toISOString();
    var probeStart = null;
    var probeSeen = false;
    var pollBusy = false;
    var lastPollAt = "";
    var pollError = "";
    var manualMessage = "";
    var manualError = "";
    var syncMessage = "";
    var syncError = "";
    var syncFormInitialized = false;
    var slotMessage = "";
    var slotError = "";
    var slotFormInitialized = false;

    function $(id) { return document.getElementById(id); }
    function esc(value) {
      return String(value === null || typeof value === "undefined" ? "" : value).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    }
    function fmt(value) {
      if (!value) return "—";
      var d = new Date(value);
      if (isNaN(d.getTime())) return String(value);
      return d.toLocaleString();
    }
    function badge(text, kind) { return '<span class="badge ' + (kind || "info") + '">' + esc(text) + '</span>'; }
    function list(items, empty) {
      if (!items || !items.length) return '<p class="muted">' + esc(empty || "无") + '</p>';
      return '<ul>' + items.map(function (item) { return '<li>' + esc(item) + '</li>'; }).join("") + '</ul>';
    }
    function chainRow(ok, label, detail) {
      return '<div class="chain-row"><span class="dot ' + (ok ? "ok" : "no") + '">' + (ok ? "✓" : "✗") + '</span><div><strong>' + esc(label) + '</strong><br><span class="muted">' + esc(detail || "") + '</span></div></div>';
    }
    function targetBadge(status) {
      var cls = status && status.status === "dead" ? "bad" : status && (status.status === "promo_off" || status.status === "risk" || status.status === "needs_test") ? "warn" : status && status.status === "ok" ? "good" : "info";
      return '<span class="badge ' + cls + '">' + esc(status ? status.label : "未知") + '</span>';
    }

    function renderSummary(r) {
      var d = r.diagnosis || {};
      var cls = d.level === "error" ? "bad" : d.level === "warn" ? "warn" : d.level === "ok" ? "good" : "info";
      var html = '<div class="summary ' + cls + '"><div class="summary-title">' + badge(d.level === "error" ? "失败" : d.level === "warn" ? "待确认" : d.level === "ok" ? "通过" : "信息", cls) + ' <strong>' + esc(d.title || "等待数据") + '</strong></div>';
      html += '<h3>原因</h3>' + list(d.reasons, "暂无");
      html += '<h3>下一步</h3>' + list(d.nextSteps, "暂无");
      html += '</div>';
      $("summary").innerHTML = html;
    }

    function renderChain(r) {
      var c = r.chain || {};
      var html = "";
      html += chainRow(c.diag, "诊断页已加载", "本页由 Shadowrocket 脚本返回，说明诊断模块本身生效。");
      html += chainRow(c.g1acq, "g1-acq 抓包脚本已运行", "捕获 one.google.com 响应 " + ((c.counts && c.counts.logs) || 0) + " 条（最近 25 条）。");
      html += chainRow(c.target, "命中方案页端点", "isTargetEndpoint 响应 " + ((c.counts && c.counts.target) || 0) + " 条（/ai、/plans、/subscribe 等）。");
      html += chainRow(c.sku, "响应里发现源 SKU", "带 SKU 的响应 " + ((c.counts && c.counts.sku) || 0) + " 条。");
      html += chainRow(c.rewrite, "映射改写已命中", "发生替换的响应 " + ((c.counts && c.counts.rewrite) || 0) + " 条。");
      html += chainRow(c.store, "已记录 App Store 付款框结果", c.store ? "人工确认已保存。" : "还需第②步人工确认。");
      $("chain").innerHTML = html;
    }

    function renderLatest(r) {
      var l = r.latest || {};
      var html = "";
      html += '<p><strong>主目标 SKU：</strong><code>' + esc(l.target || "未命中") + '</code> ' + targetBadge(l.targetStatus) + '</p>';
      if ($("manualTarget")) $("manualTarget").textContent = l.target || "未命中";
      if (l.rewrites && l.rewrites.length) {
        html += '<div class="rewrites">' + l.rewrites.map(function (item) {
          return '<div><code>' + esc(item.from) + '</code> → <code>' + esc(item.to) + '</code> ' + targetBadge(item.status) + ' <span class="muted">(x' + esc(item.count) + ')</span></div>';
        }).join("") + '</div>';
      } else {
        html += '<p class="muted">还没有命中任何映射。</p>';
      }
      var select = $("manualTargetSelect");
      if (select) {
        var previous = select.value;
        var targets = l.targets || [];
        select.innerHTML = '<option value="">请选择你点击的方案</option>' + (targets.length ? targets.map(function (item) {
          return '<option value="' + esc(item.sku) + '">' + esc(item.sku) + ' — ' + esc(item.status.label) + '</option>';
        }).join("") : '');
        var keep = targets.some(function (item) { return item.sku === previous; });
        select.value = keep ? previous : "";
      }
      html += '<p class="muted">最近改写时间：' + esc(fmt(l.rewriteAt)) + ' · 最近日志时间：' + esc(fmt(l.at)) + ' · 地区/币种：' + esc(l.rewriteCountry || "?") + ' / ' + esc(l.rewriteCurrency || "?") + '</p>';
      if (r.manual && r.manual.result) {
        html += '<p><strong>最近人工记录：</strong>' + esc(fmt(r.manual.updatedAt)) + ' · ' + esc(r.manual.result) + ' · 目标 ' + esc(r.manual.target || "未记录") + (r.manual.price ? ' · 价格 ' + esc(r.manual.price) : '') + '</p>';
        if (r.manual.note) html += '<p class="muted">备注：' + esc(r.manual.note) + '</p>';
      } else {
        html += '<p class="muted">还没有人工记录 App Store 付款框结果。</p>';
      }
      $("latest").innerHTML = html;
    }

    function renderLogs(r) {
      var logs = (r.debugLogs || []).slice().reverse();
      if (!logs.length) {
        $("logs").innerHTML = '<p class="muted">暂无日志。请按上方排查清单操作后刷新。</p>';
        return;
      }
      var rows = logs.slice(0, 12).map(function (item) {
        var isNew = item.at >= sessionStart;
        var isProbe = probeStart && item.at >= probeStart;
        var found = item.foundSkus && item.foundSkus.length ? item.foundSkus.map(function (s) { return '<code>' + esc(s) + '</code>'; }).join("<br>") : '<span class="muted">无</span>';
        var rew = item.rewritten && item.rewritten.length ? item.rewritten.map(function (s) { return '<code>' + esc(s) + '</code>'; }).join("<br>") : '<span class="muted">' + (item.isTargetEndpoint ? "0 命中（规则数 " + item.activeRulesCount + "）" : "非改写路径") + '</span>';
        return '<tr' + (isNew ? ' class="new"' : '') + '><td>' + esc(fmt(item.at)) + '<br>' + (isNew ? badge("本次", "good") : "") + (isProbe ? badge("探针", "info") : "") + '</td>' +
          '<td><strong>' + esc(item.method) + '</strong> <code>' + esc(item.url) + '</code>' + (item.rpcids ? '<br><span class="muted">rpcids=' + esc(item.rpcids) + '</span>' : "") + '</td>' +
          '<td>' + found + '</td><td>' + rew + '</td>' +
          '<td><span class="muted">长度 ' + esc(item.bodyLen) + ' B (' + esc(item.contentType || "") + ')</span><br><code class="snippet">' + esc(item.snippet || "") + '</code></td></tr>';
      }).join("");
      $("logs").innerHTML = '<div class="scroll"><table><thead><tr><th>时间</th><th>请求</th><th>发现原始 SKU</th><th>实际改写</th><th>正文切片 / 长度</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    }

    function populateSyncForm(sync) {
      if (!$("syncForm") || syncFormInitialized) return;
      var form = $("syncForm");
      form.elements.enabled.checked = !!sync.enabled;
      form.elements.owner.value = sync.owner || "ykwylyyyn";
      form.elements.repo.value = sync.repo || "g1-acq-logs";
      form.elements.issue.value = sync.issue || 1;
      form.elements.device.value = sync.device || "iphone";
      form.elements.token.value = "";
      form.elements.token.placeholder = sync.tokenSet ? "已保存，留空保持当前 Token" : "github_pat_...";
      syncFormInitialized = true;
    }

    function renderSync(r) {
      var sync = r.sync || {};
      populateSyncForm(sync);
      var html = '<p><strong>状态：</strong>' + (sync.enabled ? badge("已启用", "good") : badge("未启用", "info")) +
        ' · 仓库 <code>' + esc(sync.owner || "") + '/' + esc(sync.repo || "") + '</code>' +
        ' · issue #' + esc(sync.issue || 1) + ' · 设备 <code>' + esc(sync.device || "") + '</code>' +
        ' · Token ' + (sync.tokenSet ? badge("已保存", "good") : badge("未填写", "warn")) + '</p>' +
        '<p class="muted">最近同步：' + esc(fmt(sync.lastSyncAt)) + ' · 结果：' + esc(sync.lastResult || "尚无") + '</p>' +
        (syncMessage ? '<div class="good-box">' + esc(syncMessage) + '</div>' : "") +
        (syncError ? '<div class="error">' + esc(syncError) + '</div>' : "");
      if ($("syncStatus")) $("syncStatus").innerHTML = html;
    }

    function renderSlotTest(r) {
      var st = r.slotTest || {};
      if (!$("slotForm")) return;
      if (!slotFormInitialized) {
        if ($("slotSlots") && !$("slotSlots").value) {
          $("slotSlots").value = [
            "g1.ios.30tb.ai.pro.m",
            "g1.ios.20tb.m.v2",
            "g1.ios.2tb.ai.m",
            "g1.ios.2tb.ai.a",
            "g1.ios.helium.m",
            "g1.ios.100gb.m",
            "g1.ios.2tb.m",
            "g1.ios.2tb.a"
          ].join("\n");
        }
        slotFormInitialized = true;
      }
      var pairs = st.pairs || [];
      var nextOffset = (st.offset || 0) + (st.consumed || st.assignedCount || 0);
      var canNext = (st.candidates || []).length > nextOffset;
      if ($("slotNextBtn")) $("slotNextBtn").disabled = !canNext;
      if ($("slotRestoreBtn")) $("slotRestoreBtn").disabled = !st.backupAvailable;
      var html = '<p><strong>状态：</strong>轮次 ' + esc(st.round || 0) + ' · 候选 ' + esc((st.candidates || []).length) + ' 个 · 已分配 ' + esc((st.pairs || []).length) + ' 个 · 已消耗 ' + esc(nextOffset) + ' 个 · 备份 ' + (st.backupAvailable ? badge("有", "good") : badge("无", "info")) + '</p>';
      if (pairs.length) {
        html += '<div class="scroll"><table><thead><tr><th>源槽位</th><th>候选目标</th><th>已知状态</th></tr></thead><tbody>' + pairs.map(function (pair) {
          return '<tr><td><code>' + esc(pair.from) + '</code></td><td><code>' + esc(pair.to) + '</code></td><td>' + (pair.status ? targetBadge(pair.status) : '<span class="muted">未知</span>') + '</td></tr>';
        }).join("") + '</tbody></table></div>';
      } else {
        html += '<p class="muted">还没有测试映射。填写候选 SKU 和源槽位后点「开始本轮测试」。</p>';
      }
      html += '<p class="muted">写入映射后：彻底划掉 Google One / Google App → 重新打开 → 进入方案页 → 看哪些槽位显示价格；回到本页看「最新改写」是否命中。不要确认付款。</p>';
      html += (slotMessage ? '<div class="good-box">' + esc(slotMessage) + '</div>' : "") + (slotError ? '<div class="error">' + esc(slotError) + '</div>' : "");
      if ($("slotStatus")) $("slotStatus").innerHTML = html;
    }

    function renderMeta(r) {
      var c = r.chain || {};
      $("meta").innerHTML = '<span class="muted">页面版本 ' + esc(r.diagVersion) + ' · 最近轮询 ' + esc(fmt(lastPollAt)) + ' · 日志 ' + ((c.counts && c.counts.logs) || 0) + ' 条 · 本次会话 ' + esc(fmt(sessionStart)) + '</span>' +
        (pollError ? '<div class="error">' + esc(pollError) + '</div>' : "") +
        (manualMessage ? '<div class="good-box">' + esc(manualMessage) + '</div>' : "") +
        (manualError ? '<div class="error">' + esc(manualError) + '</div>' : "");
    }

    function render(r) {
      state = r;
      if (probeStart && !probeSeen) {
        var hit = (r.debugLogs || []).some(function (item) { return item.at >= probeStart; });
        if (hit) {
          probeSeen = true;
          if ($("probeMsg")) $("probeMsg").textContent = "已捕获到探测请求产生的日志（下方标记为「探针」的记录）；请查看结论与最新日志。";
        }
      }
      renderSummary(r);
      renderChain(r);
      renderLatest(r);
      renderLogs(r);
      renderSync(r);
      renderSlotTest(r);
      renderMeta(r);
    }

    function poll() {
      if (pollBusy) return;
      pollBusy = true;
      fetch("?format=json&_=" + Date.now(), { cache: "no-store" })
        .then(function (response) { return response.json(); })
        .then(function (data) {
          if (data && data.ok && data.report) {
            lastPollAt = new Date().toISOString();
            pollError = "";
            render(data.report);
          } else {
            pollError = "实时读取失败：" + ((data && data.error) || "未知错误");
            renderMeta(state);
          }
        })
        .catch(function (error) {
          pollError = "实时读取失败：" + (error && error.message ? error.message : "网络/脚本错误");
          renderMeta(state);
        })
        .then(function () { pollBusy = false; });
    }

    $("probeBtn").addEventListener("click", function () {
      probeStart = new Date().toISOString();
      probeSeen = false;
      var button = $("probeBtn");
      button.disabled = true;
      $("probeMsg").textContent = "正在发出探测请求…";
      var probeUrl = "https://one.google.com/ai?utm_source=g1&utm_medium=ios&utm_campaign=G1_DIAG_PROBE&g1_landing_page=75&hl=zh_CN";
      fetch(probeUrl, { mode: "no-cors", cache: "no-store", credentials: "include" })
        .then(function () {
          $("probeMsg").textContent = "探测请求已发出。等待 g1-acq 日志出现（约 2-10 秒）；若没有新日志，见下方结论。";
        })
        .catch(function (error) {
          $("probeMsg").textContent = "探测请求发送失败：" + (error && error.message ? error.message : "未知错误");
        })
        .then(function () { button.disabled = false; });
      setTimeout(function () {
        if (!probeSeen) $("probeMsg").textContent = "10 秒内没有捕获到新的 one.google.com 日志：请检查 g1-acq 模块、HTTPS 解密/证书、全局路由和 App 缓存。";
      }, 10000);
    });

    $("refreshBtn").addEventListener("click", poll);

    $("manualForm").addEventListener("submit", function (event) {
      event.preventDefault();
      manualMessage = "";
      manualError = "";
      var form = $("manualForm");
      var data = new URLSearchParams();
      data.append("action", "save");
      data.append("target", form.elements.target.value);
      data.append("result", form.elements.result.value);
      data.append("price", form.elements.price.value);
      data.append("note", form.elements.note.value);
      fetch("?format=json", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: data.toString()
      })
        .then(function (response) { return response.json(); })
        .then(function (result) {
          if (result && result.ok && result.report) {
            manualMessage = "已保存 App Store 付款框结果。";
            render(result.report);
          } else {
            manualError = "保存失败：" + ((result && result.error) || "未知错误");
            renderMeta(state);
          }
        })
        .catch(function (error) {
          manualError = "保存失败：" + (error && error.message ? error.message : "网络/脚本错误");
          renderMeta(state);
        });
    });

    $("clearManual").addEventListener("click", function () {
      manualMessage = "";
      manualError = "";
      fetch("?format=json", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "action=clear"
      })
        .then(function (response) { return response.json(); })
        .then(function (result) {
          if (result && result.ok && result.report) {
            manualMessage = "已清除人工记录。";
            render(result.report);
          } else {
            manualError = "清除失败：" + ((result && result.error) || "未知错误");
            renderMeta(state);
          }
        })
        .catch(function (error) {
          manualError = "清除失败：" + (error && error.message ? error.message : "网络/脚本错误");
          renderMeta(state);
        });
    });

    $("syncForm").addEventListener("submit", function (event) {
      event.preventDefault();
      syncMessage = "";
      syncError = "";
      var form = $("syncForm");
      var data = new URLSearchParams();
      data.append("action", "sync-config");
      data.append("enabled", form.elements.enabled.checked ? "1" : "0");
      data.append("owner", form.elements.owner.value);
      data.append("repo", form.elements.repo.value);
      data.append("issue", form.elements.issue.value);
      data.append("device", form.elements.device.value);
      data.append("token", form.elements.token.value);
      fetch("?format=json", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: data.toString()
      })
        .then(function (response) { return response.json(); })
        .then(function (result) {
          if (result && result.ok && result.report) {
            syncMessage = "同步设置已保存。";
            syncFormInitialized = false;
            form.elements.token.value = "";
            render(result.report);
          } else {
            syncError = "保存失败：" + ((result && result.error) || "未知错误");
            renderSync(state);
          }
        })
        .catch(function (error) {
          syncError = "保存失败：" + (error && error.message ? error.message : "网络/脚本错误");
          renderSync(state);
        });
    });

    $("syncNowBtn").addEventListener("click", function () {
      syncMessage = "";
      syncError = "";
      var button = $("syncNowBtn");
      button.disabled = true;
      syncMessage = "正在同步到 GitHub…";
      renderSync(state);
      fetch("?format=json", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "action=sync-now"
      })
        .then(function (response) { return response.json(); })
        .then(function (result) {
          if (result && result.ok) {
            syncMessage = "已上传到 GitHub。";
          } else {
            syncError = "同步失败：" + ((result && result.error) || "未知错误");
          }
          if (result && result.report) render(result.report);
          else renderSync(state);
        })
        .catch(function (error) {
          syncError = "同步失败：" + (error && error.message ? error.message : "网络/脚本错误");
          renderSync(state);
        })
        .then(function () { button.disabled = false; });
    });

    $("slotForm").addEventListener("submit", function (event) {
      event.preventDefault();
      slotMessage = "";
      slotError = "";
      var form = $("slotForm");
      var data = new URLSearchParams();
      data.append("action", "slot-test");
      data.append("candidates", form.elements.candidates.value);
      data.append("slots", form.elements.slots.value);
      data.append("offset", "0");
      fetch("?format=json", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: data.toString()
      })
        .then(function (response) { return response.json(); })
        .then(function (result) {
          if (result && result.ok && result.report) {
            slotMessage = "已写入本轮测试映射。请彻底划掉 Google One / Google App 后重新打开方案页，观察哪些槽位显示价格；不要确认付款。";
            render(result.report);
          } else {
            slotError = "测试失败：" + ((result && result.error) || "未知错误");
            renderSlotTest(state);
          }
        })
        .catch(function (error) {
          slotError = "测试失败：" + (error && error.message ? error.message : "网络/脚本错误");
          renderSlotTest(state);
        });
    });

    $("slotNextBtn").addEventListener("click", function () {
      slotMessage = "";
      slotError = "";
      fetch("?format=json", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "action=slot-next"
      })
        .then(function (response) { return response.json(); })
        .then(function (result) {
          if (result && result.ok && result.report) {
            slotMessage = "已写入下一轮测试映射。请彻底划掉 App 后重新打开方案页，观察价格；不要确认付款。";
            render(result.report);
          } else {
            slotError = "下一轮失败：" + ((result && result.error) || "未知错误");
            renderSlotTest(state);
          }
        })
        .catch(function (error) {
          slotError = "下一轮失败：" + (error && error.message ? error.message : "网络/脚本错误");
          renderSlotTest(state);
        });
    });

    $("slotRestoreBtn").addEventListener("click", function () {
      slotMessage = "";
      slotError = "";
      fetch("?format=json", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "action=slot-restore"
      })
        .then(function (response) { return response.json(); })
        .then(function (result) {
          if (result && result.ok && result.report) {
            slotMessage = "已恢复测试前映射。";
            render(result.report);
          } else {
            slotError = "恢复失败：" + ((result && result.error) || "未知错误");
            renderSlotTest(state);
          }
        })
        .catch(function (error) {
          slotError = "恢复失败：" + (error && error.message ? error.message : "网络/脚本错误");
          renderSlotTest(state);
        });
    });

    render(initial);
    setInterval(poll, 2000);
    poll();
  }

  function renderHtml(report) {
    var knownRows = KNOWN_STATUSES.map(function (item) {
      var status = classify(item.sku);
      return '<tr><td><code>' + escapeHtml(item.sku) + '</code></td><td>' + '<span class="badge ' + statusClass(status.status) + '">' + escapeHtml(status.label) + '</span></td><td>' + escapeHtml(item.note) + '</td></tr>';
    }).join("");

    var css = [
      "*{box-sizing:border-box}",
      "body{margin:0 auto;padding:20px 14px 40px;max-width:900px;font:16px/1.6 -apple-system,BlinkMacSystemFont,sans-serif;background:#f2f5f7;color:#142d39}",
      "h1{font-size:26px;margin:6px 0}h2{font-size:19px;margin:0 0 10px}h3{font-size:15px;margin:14px 0 4px}",
      "header,footer{padding:0 4px}small{font:600 12px ui-monospace,monospace;color:#12685d;letter-spacing:1px}",
      ".card,section{background:#fff;border:1px solid #dbe2e6;border-radius:14px;padding:14px;margin:12px 0}",
      ".notice{background:#fff0ef;border:1px solid #f0c4c0;color:#8b1e18;border-radius:14px;padding:14px;margin:12px 0}",
      ".notice strong{color:#7a1510}",
      ".muted{color:#5b6b78;font-size:14px}.error{background:#fff0ef;color:#9b2420;padding:10px;border-radius:8px;margin-top:8px}",
      ".good-box{background:#e0f4e8;color:#176238;padding:10px;border-radius:8px;margin-top:8px}",
      ".badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600}",
      ".badge.bad{background:#fde3e1;color:#9b2420}.badge.warn{background:#fff4e5;color:#8a4b0a}.badge.good{background:#e0f4e8;color:#176238}.badge.info{background:#e8f0ff;color:#1c4fa3}",
      ".summary{border-left:5px solid #1c4fa3;padding:10px 12px;background:#f8fafc;border-radius:8px}",
      ".summary.bad{border-left-color:#b3261e;background:#fff7f6}.summary.warn{border-left-color:#b96016;background:#fffaf3}.summary.good{border-left-color:#176238;background:#f3fbf6}",
      ".summary-title{font-size:18px;margin-bottom:6px}.summary ul{margin:4px 0 8px 20px;padding:0}",
      ".chain-row{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid #eef2f5}",
      ".chain-row:last-child{border-bottom:0}.dot{flex:0 0 24px;height:24px;border-radius:50%;text-align:center;line-height:24px;font-weight:700}",
      ".dot.ok{background:#e0f4e8;color:#176238}.dot.no{background:#fde3e1;color:#9b2420}",
      ".actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:10px 0}",
      "button{font:inherit;padding:10px 14px;border:0;border-radius:9px;background:#12685d;color:#fff;cursor:pointer;min-height:44px}",
      "button.secondary{background:#e8eef5;color:#1c2737}button:disabled{opacity:.55}",
      "input,select,textarea{font:inherit;width:100%;padding:10px;border:1px solid #cbd8de;border-radius:9px;background:#fff;color:#183543;margin-top:5px}",
      "input[type=checkbox]{width:auto;min-height:0;margin-right:6px}",
      "textarea{min-height:70px;resize:vertical}.form-row{margin:10px 0}label{display:block;font-size:14px;font-weight:600}",
      ".scroll{overflow:auto}table{border-collapse:collapse;width:100%;font-size:13px}th,td{padding:7px;border-bottom:1px solid #e3e9ee;text-align:left;vertical-align:top}th{background:#f5f8fa}",
      "code{overflow-wrap:anywhere;font-size:12px}.snippet{color:#46556b}.rewrites{margin:6px 0}",
      "tr.new{background:#f4fbf6}.probe-status{font-size:14px;color:#46556b;margin-left:6px}",
      "details{margin:12px 0}summary{cursor:pointer;font-weight:600;padding:8px 0}",
      "a{color:#1259be}ul{padding-left:20px}li{margin:4px 0}",
      "@media(max-width:520px){body{padding:14px 10px 30px}h1{font-size:22px}.actions button{width:100%}}"
    ].join("");

    var staticAnalysis = [
      '<details open><summary>iOS 工作链路（Shadowrocket 能看到的部分）</summary>',
      '<ol>',
      '<li><strong>MITM：</strong>Shadowrocket 解密 <code>one.google.com</code> 的 HTTPS 响应；需要开启 HTTPS 解密并信任证书。</li>',
      '<li><strong>改写：</strong><code>g1-acq.js</code> 在 <code>/ai</code>、<code>/plans</code>、<code>/subscribe</code> 等方案页响应里，把原始 SKU 字符串替换成目标 SKU（映射规则来自 <code>g1.sku.mappings.v1</code>）。</li>',
      '<li><strong>渲染：</strong>Google One App / Google App 拿到被改写后的方案 JSON，按钮对应的商品 ID 变成目标 SKU。</li>',
      '<li><strong>StoreKit：</strong>App 向 Apple App Store 查询并购买目标 SKU；商品是否存在、价格、优惠、地区资格由 Apple/Google 服务端决定。</li>',
      '<li><strong>校验：</strong>Google One 服务端验证收据和权益；即使 App Store 弹窗，也可能被服务端拒绝或权益不到账。</li>',
      '</ol>',
      '<p class="muted">Shadowrocket 只能看到第 1-2 步；第 3-5 步（StoreKit 付款框、到账、续费）必须人工确认。</p></details>',

      '<details open><summary>为什么现在会失效（按链路）</summary>',
      '<ol>',
      '<li><strong>服务端下架/封堵（最主要）：</strong>g1-acq-plus 仓库 2026-12-06 公告：所有 Ultra（20TB/30TB）开通方法已全部失效。客户端改写不能创造 Apple 商品，也不能恢复被下架的 SKU。</li>',
      '<li><strong>旧价线消失：</strong>Android 端 <code>g1.30tb</code>（2026-11-22）与 <code>g1.20tb</code>（2026-11-26）先后下架；iOS 旧 <code>g1.ios.30tb.m</code> 已被封堵。</li>',
      '<li><strong>促销关闭：</strong>商品 ID 还能弹窗，但 1 折属性被关闭时，App Store 会显示原价（例如 <code>g1.2tb.ai.12months_ip_90p</code>）。</li>',
      '<li><strong>跨平台混用：</strong>iOS StoreKit 与 Android Google Play 的商品目录隔离；把 Android 专属 SKU 填到 iOS，App Store 会报「购买交易未完成」。</li>',
      '<li><strong>地区/账号/付款方式：</strong>土区价格需要土区 Apple ID 和可用付款方式；账号风控、地区不匹配会拒绝或回退原价。</li>',
      '<li><strong>本地链路：</strong>模块未启用、HTTPS 解密/证书未信任、全局路由不是配置、App 缓存、源 SKU 改版未命中映射，都会让页面看起来「没反应」。</li>',
      '</ol></details>',

      '<details><summary>Android 工作链路（仅作对照）</summary>',
      '<p>MuMu 模拟器 Root + Frida 注入 Google One 进程，直接调用 Google Play <code>BillingClient.queryProductDetailsAsync</code> 查询隐藏 SKU，再用 <code>launchBillingFlow</code> 拉起 Play 收银台；部分脚本通过 <code>SubscriptionUpdateParams</code> 的 mode 5 做折算升级。Android 端同样受 Play 商品目录、账号资格、地区与风控约束；2026-11-22/26 的 Ultra 旧 SKU 下架已使土区便宜价线断裂。iOS 小火箭模块与 Android 脚本不可混用 SKU。</p></details>',

      '<details><summary>本页能验证什么 / 不能验证什么</summary>',
      '<p><strong>能：</strong>诊断脚本是否生效、g1-acq 是否抓到 <code>one.google.com</code> 响应、是否命中方案页端点、响应里有没有源 SKU、映射是否真的替换成功、目标 SKU 的已知状态、最新日志与地区/币种。</p>',
      '<p><strong>不能：</strong>StoreKit 是否接受目标 SKU、App Store 付款框显示的价格、Google One 权益是否到账、续费金额。这些必须通过第②步人工记录。页面会把你记录的结果与最新改写目标关联起来给出结论。</p></details>'
    ].join("");

    var html = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; connect-src \'self\' https://one.google.com; img-src data:; base-uri \'none\'; form-action \'self\'; frame-ancestors \'none\'">' +
      '<link rel="icon" href="data:,"><title>G1 ACQ Plus 诊断</title><style>' + css + '</style></head><body>' +
      '<header><small>G1 ACQ / DIAG · ' + escapeHtml(VERSION) + '</small><h1>G1 ACQ Plus 诊断与实时验证</h1>' +
      '<p class="muted">读取本模块内置改写脚本的映射、日志与测试记录；在手机上查看工作链路、判断失败原因，并实时验证改写是否命中。</p></header>' +
      '<div class="notice"><strong>2026-12-06 仓库公告：所有 Ultra（20TB / 30TB）开通方法已全部失效。</strong><br>本页会优先按这个结论判断；如果你的实测付款框仍显示目标价，请以付款框和 Google One 实际到账为准，并谨慎确认续费。</div>' +
      '<section><h2>实时结论</h2><div id="summary"><p class="muted">正在读取…</p></div></section>' +
      '<section><h2>工作链路检查</h2><div id="chain"><p class="muted">正在读取…</p></div></section>' +
      '<section><h2>实时验证</h2>' +
      '<div class="actions"><button id="probeBtn" type="button">① 发起链路探测</button><button id="refreshBtn" class="secondary" type="button">刷新</button><a href="https://one.google.com/ai?utm_source=g1&utm_medium=ios&utm_campaign=G1_DIAG_PROBE&g1_landing_page=75&hl=zh_CN" target="_blank" rel="noopener">打开 Google One 方案页 →</a><a href="https://apps.apple.com/account/subscriptions" target="_blank" rel="noopener">App Store 订阅管理 →</a><a href="https://one.google.com/g1-sku-report" target="_blank" rel="noopener">管理页 →</a><a href="?format=txt">导出诊断 TXT</a><a href="?format=json">导出 JSON</a></div>' +
      '<p id="probeMsg" class="probe-status">点①会向 one.google.com/ai 发一次请求；若 g1-acq 脚本和 MITM 正常，几秒内日志里会出现新的 /ai 记录。它只验证抓包/改写链路，不会发起购买。</p>' +
      '<form id="manualForm"><h3>② 记录 App Store 付款框结果</h3><p class="muted">打开 Google One / Google App → 方案页 → 点击目标方案，观察 Apple 付款框后回来填写。主目标：<code id="manualTarget">见上方</code></p>' +
      '<div class="form-row"><label>你点击的方案对应目标 SKU<select name="target" id="manualTargetSelect" required><option value="">尚无命中目标</option></select></label></div>' +
      '<div class="form-row"><label>付款框/点击结果<select name="result" required>' +
      '<option value="">请选择</option><option value="price_ok">弹出付款框，显示目标优惠价</option><option value="full_price">弹出付款框，但显示原价/非预期价</option><option value="not_completed">提示「购买交易未完成，请尝试重新选择方案」</option><option value="unable">提示 Unable to Complete Purchase / 无法完成购买</option><option value="no_sheet">点击后没有弹出付款框</option><option value="no_change">页面没有变化/找不到对应方案</option><option value="other">其他（见备注）</option>' +
      '</select></label></div>' +
      '<div class="form-row"><label>付款框显示的价格（可选）<input name="price" type="text" inputmode="decimal" placeholder="例如 ₺2,949.99 或 US$19.99/月"></label></div>' +
      '<div class="form-row"><label>备注（可选）<textarea name="note" maxlength="200" placeholder="例如：显示原价、报错文案、点击后无反应等"></textarea></label></div>' +
      '<div class="actions"><button type="submit">保存人工记录</button><button id="clearManual" class="secondary" type="button">清除人工记录</button></div></form>' +
      '<p class="muted">注意：StoreKit 付款框不经过 one.google.com，Shadowrocket 看不到；第②步是人工确认，不是自动读取。</p></section>' +
      '<section><h2>自动同步到 GitHub</h2>' +
      '<details><summary>配置 cron 自动上传（默认每 5 分钟检查一次）</summary>' +
      '<p class="muted">需要一个只对私有仓库 <code>ykwylyyyn/g1-acq-logs</code> 有 <strong>Issues: Read and write</strong> 权限的 fine-grained PAT。Token 只保存在本机 Shadowrocket 持久化存储，不会显示在页面或写入公开仓库。</p>' +
      '<form id="syncForm" autocomplete="off">' +
      '<label><input type="checkbox" name="enabled" id="syncEnabled"> 启用自动同步</label>' +
      '<div class="form-row"><label>GitHub owner<input name="owner" type="text" placeholder="ykwylyyyn"></label></div>' +
      '<div class="form-row"><label>仓库<input name="repo" type="text" placeholder="g1-acq-logs"></label></div>' +
      '<div class="form-row"><label>Issue 编号<input name="issue" type="text" inputmode="numeric" placeholder="1"></label></div>' +
      '<div class="form-row"><label>设备名<input name="device" type="text" placeholder="iphone"></label></div>' +
      '<div class="form-row"><label>GitHub Token（留空保持当前）<input name="token" type="password" autocomplete="new-password" placeholder="github_pat_..."></label></div>' +
      '<div class="actions"><button type="submit">保存同步设置</button><button id="syncNowBtn" class="secondary" type="button">立即同步</button></div>' +
      '</form><div id="syncStatus"></div></details></section>' +
      '<section><h2>候选 SKU 槽位测试</h2>' +
      '<details><summary>把候选 SKU 映射到源槽位，观察 StoreKit 是否显示价格</summary>' +
      '<p class="muted">测试会覆盖当前映射，开始前会自动备份；用「恢复测试前映射」还原。一次最多 10 个槽位，候选多于槽位时用「下一轮」。只观察价格/报错，<strong>不要确认付款</strong>。</p>' +
      '<form id="slotForm" autocomplete="off">' +
      '<div class="form-row"><label>候选目标 SKU（每行一个）<textarea name="candidates" id="slotCandidates" placeholder="com.google.one.30tb.m&#10;com.google.GoogleMobile.30tb.m&#10;..."></textarea></label></div>' +
      '<div class="form-row"><label>源槽位 SKU（每行一个，按顺序分配）<textarea name="slots" id="slotSlots"></textarea></label></div>' +
      '<div class="actions"><button type="submit">开始本轮测试</button><button id="slotNextBtn" class="secondary" type="button">下一轮</button><button id="slotRestoreBtn" class="secondary" type="button">恢复测试前映射</button></div>' +
      '</form><div id="slotStatus"></div></details></section>' +
      '<section><h2>最新改写与人工记录</h2><div id="latest"><p class="muted">正在读取…</p></div></section>' +
      '<section><h2>实时日志（最近 12 条）</h2><div id="meta"></div><div id="logs"><p class="muted">正在读取…</p></div></section>' +
      '<section><h2>已知失效/风险 SKU</h2><div class="scroll"><table><thead><tr><th>SKU</th><th>状态</th><th>依据</th></tr></thead><tbody>' + knownRows + '</tbody></table></div>' +
      '<p class="muted">状态来自 g1-acq-plus 仓库 README 与 docs（2026-12-06 公告、2026-11-22/26 下架记录、2026-12-01 实测表）。新 SKU 需以 App Store 付款框和实际到账为准。</p></section>' +
      '<section><h2>链路与失效分析</h2>' + staticAnalysis + '</section>' +
      '<footer><p class="muted">本页由 Shadowrocket 脚本在手机本地生成；数据保存在当前设备。诊断模块 v1.0.0 · 参考项目 <a href="https://github.com/Dgkncn/g1-acq-plus" target="_blank" rel="noopener">Dgkncn/g1-acq-plus</a>。若需重新读取，刷新页面或等待每 2 秒轮询。</p></footer>' +
      '<script>var INITIAL_REPORT=' + JSON.stringify(report).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029") + ';(' + clientApp.toString() + ')(INITIAL_REPORT);</script>' +
      '</body></html>';
    return html;
  }

  function renderText(report) {
    var lines = [
      "G1 ACQ Plus 诊断报告 (" + VERSION + ")",
      "生成时间 (UTC): " + new Date().toISOString(),
      "存储可用: " + (report.storageAvailable ? "yes" : "no"),
      "诊断结论: " + report.diagnosis.title,
      "原因:",
      report.diagnosis.reasons.map(function (item) { return "  - " + item; }).join("\n"),
      "下一步:",
      report.diagnosis.nextSteps.map(function (item) { return "  - " + item; }).join("\n"),
      "最新目标: " + (report.latest && report.latest.target ? report.latest.target : "无"),
      "映射状态: " + report.mappingConfig.status + " / 规则 " + report.mappingConfig.rules.length + " 条 / 启用 " + report.mappingConfig.enabledRules.length + " 条",
      "人工记录: " + (report.manual ? report.manual.result + " @ " + report.manual.updatedAt : "无"),
      "日志:"
    ];
    report.debugLogs.slice().reverse().forEach(function (log) {
      lines.push("  [" + log.at + "] " + log.method + " " + log.url + " | HTTP " + log.status + " | body " + log.bodyLen + " | found=" + (log.foundSkus.join(",") || "-") + " | rewritten=" + (log.rewritten.join(",") || "-"));
      if (log.snippet) lines.push("    snippet: " + log.snippet);
    });
    return lines.join("\n");
  }

  // POST: save/clear manual verification record.
  if (method === "POST") {
    var fields = parseForm(typeof $request.body === "string" ? $request.body : "");
    if (!fields) {
      $done({ response: { status: 400, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, body: JSON.stringify({ ok: false, error: "表单编码异常。" }) } });
      return;
    }
    if (fields.action === "slot-test" || fields.action === "slot-next") {
      var slotResult = handleSlotTest(fields);
      if (slotResult.ok) {
        $done({ response: { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, body: JSON.stringify({ ok: true, report: buildReport() }) } });
      } else {
        $done({ response: { status: 400, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, body: JSON.stringify({ ok: false, error: slotResult.error || "测试映射失败" }) } });
      }
      return;
    }
    if (fields.action === "slot-restore") {
      var restoreResult = handleSlotRestore();
      if (restoreResult.ok) {
        $done({ response: { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, body: JSON.stringify({ ok: true, report: buildReport() }) } });
      } else {
        $done({ response: { status: 400, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, body: JSON.stringify({ ok: false, error: restoreResult.error || "恢复失败" }) } });
      }
      return;
    }
    if (fields.action === "sync-config") {
      var syncConfigResult = handleSyncConfig(fields);
      if (syncConfigResult.ok) {
        $done({ response: { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, body: JSON.stringify({ ok: true, report: buildReport() }) } });
      } else {
        $done({ response: { status: 400, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, body: JSON.stringify({ ok: false, error: syncConfigResult.error || "保存失败" }) } });
      }
      return;
    }
    if (fields.action === "sync-now") {
      var reportForSync = buildReport();
      syncNow(reportForSync, true, function (syncResult) {
        var responseReport = buildReport();
        $done({ response: { status: syncResult.ok ? 200 : 400, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, body: JSON.stringify({ ok: syncResult.ok, error: syncResult.error || "", skipped: syncResult.skipped === true, report: responseReport }) } });
      });
      return;
    }
    var result = handleManual(fields);
    if (result.ok) {
      var reportAfter = buildReport();
      $done({ response: { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, body: JSON.stringify({ ok: true, report: reportAfter }) } });
    } else {
      $done({ response: { status: 400, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, body: JSON.stringify({ ok: false, error: result.error || "保存失败" }) } });
    }
    return;
  }

  if (query("ping") === "1") {
    $done({ response: { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }, body: "G1 DIAG OK" } });
    return;
  }

  var report = buildReport();
  var format = query("format");
  if (format === "json") {
    $done({ response: { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-G1-Diag-Version": VERSION }, body: JSON.stringify({ ok: true, report: report }) } });
    return;
  }
  if (format === "txt") {
    $done({ response: { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "Content-Disposition": 'attachment; filename="g1-acq-diag.txt"' }, body: renderText(report) } });
    return;
  }
  $done({
    response: {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-G1-Diag-Version": VERSION,
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self' https://one.google.com; img-src data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
      },
      body: renderHtml(report)
    }
  });
})();
