# G1 ACQ Plus 工作链路、失效原因与手机端实时验证

分析对象：[Dgkncn/g1-acq-plus](https://github.com/Dgkncn/g1-acq-plus)（本地克隆在 `repo-acq/`，提交 `e13aaee`，README 版本 `v9.7.0`）。
一体化模块：[g1-acq-diag.sgmodule](g1-acq-diag.sgmodule)（内置 [g1-acq-rewrite.js](g1-acq-rewrite.js)、[g1-acq-report.js](g1-acq-report.js)、[g1-acq-diag.js](g1-acq-diag.js)），手机页面：`http://192.0.2.123/g1diag` / `https://one.google.com:8443/g1diag`。只需要安装这一个模块，不需要再装 g1-acq-plus 模块。

模块组成（上游脚本已按原样内置，保留署名）：

- `g1-acq-rewrite.js`：来自 g1-acq-plus 的 `g1-acq.js`（v9.7.0），负责拦截 `one.google.com` 响应、替换 SKU、写映射/测试/日志/采集记录；
- `g1-acq-report.js`：来自 g1-acq-plus 的 `g1-sku-report.js`，负责 `https://one.google.com/g1-sku-report` 管理页（模板、映射编辑、抓包日志）；
- `g1-acq-diag.js`：本仓库新增，负责 `http://192.0.2.123/g1diag` 和 `https://one.google.com:8443/g1diag` 的链路诊断、实时轮询、链路探测、人工 StoreKit 结果记录；
- `g1-acq-diag.sgmodule`：把上面三个脚本、MITM、UDP 443 拦截和本地规则打包成一个模块。

## 一、结论先说

1. **仓库自己在 2026-12-06 置顶公告：所有 Ultra（20TB / 30TB）开通方法已全部失效。** 这是目前最直接的原因，优先于 README 下方 2026-12-01 的“存活”表。
2. iOS 小火箭模块只能做一件事：**把 `one.google.com` 方案页响应里的商品 ID 字符串替换成目标 SKU**。它不能创造 Apple 商品、不能恢复被下架的 SKU、不能改变促销资格、不能绕过 Apple/Google 的账号/地区/风控校验。
3. 所以“页面改写命中”与“App Store 真的能买”是两件事：
   - 改写命中：Shadowrocket 脚本和 MITM 正常；
   - 能买：Apple App Store 仍上架该 SKU、当前 Apple ID 店面和账号有资格、Google 服务端验单通过。
   现在的失效主要发生在第二段。
4. 手机诊断页 `http://192.0.2.123/g1diag` 会读取本机 g1-acq-plus 的映射、日志、测试记录，实时显示链路卡在哪一步、目标 SKU 的已知状态，并可发起链路探测、记录 App Store 付款框的实际结果。
5. **StoreKit 付款框不经过 `one.google.com`，Shadowrocket 看不到**，所以最终购买结果必须在页面第②步人工记录；页面会把它和最新改写目标关联起来给出结论。

## 二、iOS 工作链路（代码级）

### 1. 模块与脚本

[`g1-acq-v8.sgmodule`](https://github.com/Dgkncn/g1-acq-plus/blob/main/g1-acq-v8.sgmodule) 做四件事：

- `[Rule]`：`AND,((PROTOCOL,UDP),(DEST-PORT,443)),REJECT-NO-DROP`，拦截 UDP 443（QUIC），迫使支持回退的请求改走 TCP，便于 MITM。
- `[Script]`：
  - `g1-acq.js`：`type=http-response`，匹配 `^https://one.google.com/`，读取并改写响应正文；
  - `g1-sku-report.js`：`type=http-request`，匹配 `^https://one.google.com/g1-sku-report...`，返回本地管理页。
- `[MITM]`：`hostname = %APPEND% one.google.com`，需要开启 HTTPS 解密并信任证书。

### 2. 改写脚本 `g1-acq.js`

关键步骤（行号对应当前上游文件）：

1. **只处理目标端点**：`isTargetEndpoint` 正则只匹配 `/ai`、`/plans`、`/subscribe`、`/upsell`、`/about/plans`（[g1-acq.js#L486](https://github.com/Dgkncn/g1-acq-plus/blob/main/g1-acq.js#L486)）。
2. **读取映射配置**：从 `$persistentStore` 的 `g1.sku.mappings.v1` 读取规则；没有保存过就用默认规则（[g1-acq.js#L27-L33](https://github.com/Dgkncn/g1-acq-plus/blob/main/g1-acq.js#L27-L33)）：
   - `g1.ios.30tb.ai.pro.m` → `com.google.one.30tb.m`
   - `g1.ios.30tb.m` → `com.google.one.30tb.m`
   - `g1.ios.20tb.m.v2` → `g1.ios.20tb.m`
3. **匹配规则**：exact 精确匹配、prefix 最长前缀匹配（[g1-acq.js#L400-L412](https://github.com/Dgkncn/g1-acq-plus/blob/main/g1-acq.js#L400-L412)）。
4. **字符串替换**：在响应正文中按 token 边界替换 SKU（[g1-acq.js#L493-L511](https://github.com/Dgkncn/g1-acq-plus/blob/main/g1-acq.js#L493-L511)）。默认模式下如果 UA/URL 识别为 Google App（`GSA/`、`GoogleMobile`），会把 30TB 目标自动切到 `com.google.GoogleMobile.30tb.m`（[g1-acq.js#L501-L503](https://github.com/Dgkncn/g1-acq-plus/blob/main/g1-acq.js#L501-L503)）。
5. **写本地记录**：
   - `g1.pro.annual.test.v1`：最近一次方案页改写结果（命中数、源/目标、状态）；
   - `g1.sku.scan.v1`：累计采集到的候选 SKU；
   - `g1.debug.logs.v1`：最近 25 条 `one.google.com` 响应日志（路径、RPC、国家/币种、正文长度、发现 SKU、实际改写、正文切片）。
6. **返回改写后的响应**：`$done(hits ? { body: out } : {})`（[g1-acq.js#L559](https://github.com/Dgkncn/g1-acq-plus/blob/main/g1-acq.js#L559)）。

### 3. 从改写走到购买

1. Google One App / Google App 收到被改写后的方案 JSON；
2. App 用目标 SKU 调 StoreKit 2 查询商品；
3. Apple App Store 返回商品/价格/优惠，或返回错误（商品不存在、当前店面无此商品、促销不可用等）；
4. 用户确认后 Apple 扣款，Google One 服务端验证收据并发放权益；
5. 续费、权益到账、风控都在 Apple/Google 服务端。

**Shadowrocket 只能看到第 1 步的 HTTP 响应，看不到第 2-5 步。** 这就是为什么“日志显示改写成功”不等于“已经成功开通”。

### 4. 管理页 `g1-sku-report.js`

- 地址：`https://one.google.com/g1-sku-report`（需要 MITM 才能被脚本返回）。
- 功能：映射规则编辑、预制模板、隐藏活动链接、实时抓包日志、采集记录、最近一次映射执行。
- 它已经能看到“改写是否命中”，但**没有**把以下两件事做成明确结论：
  - 目标 SKU 的已知失效状态（仓库 2026-12-06 公告）；
  - App Store 付款框实际结果的人工记录与关联分析。
- 本仓库新增的 `g1-acq-diag` 就是补这两个缺口，并增加 2 秒轮询与链路探测。

## 三、Android 工作链路（对照）

- 目录 [`android-mumu-scripts/`](https://github.com/Dgkncn/g1-acq-plus/tree/main/android-mumu-scripts) 基于 MuMu 模拟器 Root + Frida 注入 Google One 进程。
- 通过 `BillingClient.queryProductDetailsAsync` 查询隐藏 SKU，用 `launchBillingFlow` 拉起 Google Play 原生收银台；`g1stack.py` 等脚本用 `SubscriptionUpdateParams`（mode 5）把已叠出来的 Pro 折算升级 Ultra。
- 主要免费池（README 2026-12-04）：`g1.2tb.ai.subs_variant`、`g1.2tb.ai.12months_eft`、`.6months_eft`、`.3months_eft` 等。
- 失败点：
  - 2026-11-22 `g1.30tb` 下架，2026-11-26 `g1.20tb` 下架，土区旧价线断裂；
  - Ultra 没有新的 `$0` 免费档，`ip_` 折扣档全部消耗/下架；
  - 跨 SKU token 不能把 Pro 的免费 offer 用到 Ultra 上；
  - 账号资格、地区、风控、Play 商品目录仍然决定最终结果。
- **iOS 与 Android 的商品目录隔离**：Android 专属 `g1.2tb.ai.*` 填进 iOS 小火箭，Apple Store 查无此 ID，点击会报「购买交易未完成」；反之 Android 也查不到 iOS 专属 `com.google.one.*` / `com.google.GoogleMobile.*` / `g1.ios.*`。
- 手机诊断页只验证 iOS 侧；Android 侧需要在 MuMu/Play 端另行验证。

## 四、为什么现在会失效（按可能性排序）

### 1. Ultra 目标 SKU 已被下架/封堵（最主要）

- 仓库置顶公告（2026-12-06）：**所有 Ultra（20TB / 30TB）开通方法已全部失效**，请勿继续尝试。
- 2026-12-01 的 v9.7.0 还在用：
  - `com.google.one.30tb.m`（Google One App 30TB 土区三折）；
  - `com.google.GoogleMobile.30tb.m`（Google App 30TB）；
  - `g1.ios.20tb.m`（土区 20TB 5x）。
- 这些是“旧价格线”SKU；Apple/Google 随时可以在服务端下架或关闭资格。一旦下架，客户端怎么改字符串都没用：StoreKit 查不到商品，点击就是「购买交易未完成」或没有付款框。
- README 下方 2026-12-01 的“存活”表已经过期，和顶部 2026-12-06 公告冲突；诊断页按最新公告把 20TB/30TB/ultra 目标统一标为失效，同时保留人工实测记录入口。

### 2. 旧价线与折扣档被拉闸

- iOS 旧 `g1.ios.30tb.m` 已被封堵（README 表格）。
- iOS 75p / 1 个月免费试用 `.acq` 商品已下架（`g1.20tb.3months_ip_75p.acq`、`g1.ai.ultra.3months_ip_75p.acq`、`g1.20tb.1month_eft.acq`、`g1.ai.ultra.1month_eft.acq`、90p 系列）。
- Android `g1.30tb`（11-22）、`g1.20tb`（11-26）下架；Ultra 的 `ip_` 折扣档全部消耗/下架。
- 这些在仓库 README 与 [docs/SKU-新发现-20261204.md](https://github.com/Dgkncn/g1-acq-plus/blob/main/docs/SKU-%E6%96%B0%E5%8F%91%E7%8E%B0-20261204.md) 都有实测记录。

### 3. 商品还在，但促销属性被关闭

- 典型：`g1.2tb.ai.12months_ip_90p` 在 iOS 端还能弹窗，但 1 折促销已关，App Store 显示原价 **US$19.99/月**（README 2026-12-01 表）。
- 页面会把这种人工结果记为 `full_price`，并判断为“商品存在但优惠未生效”。

### 4. 账号/地区/付款方式不匹配

- 土区价格需要土区 Apple ID 和可用付款方式；非土区账号可能看到原价、报错或没有购买入口。
- 诊断页日志会显示响应里解析出的国家/币种（例如 `TR / TRY`）；人工记录时也保存当时的地区/币种。
- 账号被风控（例如 `com.google.gemini.2tb.ai.m.3month_ip_99p` 部分账号/地区被拦截）也会导致失败。

### 5. 跨平台混用 SKU

- iOS StoreKit 与 Android Play 的商品目录完全隔离；把 Android 的 `g1.2tb.ai.12months_eft` 等填进 iOS 小火箭，Apple Store 查无此商品，点击必报「购买交易未完成」。
- 诊断页会把这类目标归到“未收录/Pro 档需实测”，但最终以 App Store 付款框为准。

### 6. 本地链路问题（可以用诊断页实时排除）

- 本模块的改写脚本未加载（模块未启用、脚本 URL 不可达，Raw 被拦截时脚本不会加载）；
- HTTPS 解密未开启，或 Shadowrocket 根证书未在系统「证书信任设置」中信任；
- 全局路由不是「配置」；
- App 缓存了旧方案页，没有彻底划掉重开；
- 方案页端点变化（不在 `/ai`、`/plans` 等改写范围）；
- 响应里没有源 SKU（未登录、无资格、服务端改格式）；
- 源 SKU 不在启用映射里；
- 映射配置读取异常/版本不一致。

### 7. 服务端验单与权益发放

- 即使 App Store 付款框正常，Google One 服务端仍可能拒绝收据或权益不到账（跨区、跨渠道、风控）。
- 这一步 Shadowrocket 完全看不到，只能通过 Google One 账号的订阅状态、Apple 订阅管理、Google One 实际容量来确认。

## 五、手机端诊断页怎么用

### 安装

1. 安装并启用 **G1 ACQ Diag**（本模块已内置改写脚本、管理页脚本和诊断脚本；不需要再装 g1-acq-plus 模块）。如果之前装过旧的 **G1 ACQ Plus**，请关闭或删除，避免重复的改写/报告脚本。
2. Shadowrocket → 配置 → 模块 → `＋`，粘贴：

```text
https://raw.githubusercontent.com/ykwylyyyn/g1-check/main/g1-acq-diag.sgmodule
```

3. 启用 **G1 ACQ Diag**，全局路由设为「配置」。
4. Safari 打开：

```text
http://192.0.2.123/g1diag
```

如果这个 HTTP 页面白屏，改用同一模块的 HTTPS 入口（需要 g1-acq-plus 的 HTTPS 解密和证书已开启；这个端口不在 g1-acq 的 `one.google.com` 改写/日志范围内，不会污染抓包日志）：

```text
https://one.google.com:8443/g1diag
```

> 诊断页 HTTP 入口不需要 MITM；模块用 `force-http-engine-hosts` 让 `192.0.2.123` 的请求走 HTTP 引擎，由 `http-request` 脚本直接返回页面/JSON。HTTPS 入口 `one.google.com:8443` 走 MITM，由同一个脚本返回页面/JSON。g1-acq 的日志由本模块内置的 `g1-acq-rewrite.js` 写入，不需要外部 g1-acq-plus 模块，但仍需要 HTTPS 解密/证书正常。页面每 2 秒自动轮询。
>
> 如果页面白屏：先打开 `?ping=1` 看脚本是否被调用（显示 `G1 DIAG OK` 说明脚本生效；也是白屏说明脚本没被调用）；再打开 `?format=json` 看报告生成是否正常；最后打开 `https://one.google.com/g1-sku-report` 检查 g1-acq-plus 的模块/MITM/证书/全局路由是否正常。
>
> 诊断页按 g1-acq-plus `v9.7.0` 的持久化键（`g1.sku.mappings.v1`、`g1.debug.logs.v1`、`g1.pro.annual.test.v1`、`g1.sku.scan.v1`）读取；旧版脚本如果没写这些键，页面会显示没有日志。

### 页面上的链路检查

| 步骤 | 含义 | 失败时优先检查 |
| --- | --- | --- |
| 诊断页已加载 | 诊断脚本本身生效 | 模块启用、全局路由=配置、Safari 没升级 HTTPS |
| g1-acq 抓包脚本已运行 | 捕获到 `one.google.com` 响应 | 模块/脚本下载、HTTPS 解密、证书信任、VPN |
| 命中方案页端点 | 抓到 `/ai`、`/plans` 等 | 进入升级方案页，或端点已变化 |
| 响应里发现源 SKU | 响应正文含 SKU | 登录、账号资格、缓存、响应格式 |
| 映射改写已命中 | 源 SKU 被替换 | 映射规则、启用状态、配置版本 |
| 已记录 App Store 结果 | 人工确认付款框 | 第②步表单 |

### 两个操作

1. **① 发起链路探测**：页面向 `https://one.google.com/ai?...` 发一次请求，若 g1-acq 脚本/MITM 正常，几秒内日志会出现新的 `/ai` 记录。它只验证抓包/改写链路，不会发起购买。
2. **② 记录 App Store 付款框结果**：打开 Google One / Google App → 方案页 → 点目标方案，观察 Apple 付款框后回来填写：
   - 先选择你点击的方案对应的目标 SKU（一次改写可能同时命中 20TB、30TB 等多个目标，页面会全部列出并标注状态）；
   - 再选择付款框结果：
     - 弹出付款框，显示目标优惠价；
     - 弹出付款框，但显示原价/非预期价；
     - 提示「购买交易未完成，请尝试重新选择方案」；
     - 点击后没有弹出付款框；
     - 页面没有变化/找不到对应方案；
     - 其他（备注）。
   页面会保存目标 SKU、时间、地区/币种、映射版本，并与最新改写目标关联。

### 结果怎么读

- **没有日志**：本地链路没通，不是 SKU 问题；先查 MITM/证书/模块/路由。
- **有方案页响应但没有 SKU**：登录/资格/缓存/响应格式问题。
- **有源 SKU 但没改写**：映射不匹配或规则停用；在 `https://one.google.com/g1-sku-report` 修规则。
- **改写命中 + 目标含 20TB/30TB/ultra**：按 2026-12-06 公告判定为服务端下架/封堵；本地无法修复。
- **改写命中 + 人工记录 `not_completed`**：App Store 拒绝目标 SKU（下架/当前店面无此商品/风控）。
- **改写命中 + 人工记录 `full_price`**：商品存在但促销已停或账号/地区不满足。
- **改写命中 + 人工记录 `price_ok`，但公告标记失效**：以实际付款框、Google One 到账和续费金额为准；谨慎确认。
- **jserror 日志出现购买/商品错误关键词**：页面会把它作为辅助证据，但仍需人工确认。

### 页面不能做什么

- 不能直接调用 StoreKit，不能读取 Apple 付款框价格，不能替用户确认购买；
- 不能读取 Google 服务端验单/权益结果；
- 不能恢复被下架的 SKU 或改变促销资格；
- 不能验证 Android Play 侧（需在 MuMu/Play 端另行检查）。

### 自动同步到 GitHub 与联动调试

模块里有一条 `type=cron` 脚本（`cronexpr="0 */5 * * * *"`），每 5 分钟运行一次：

1. 读取本机持久化记录，生成诊断快照（`mapping`、`test`、`manual`、最近 10 条 `logs`、`chain`、`diagnosis`）；
2. 只有快照哈希变化时才上传；
3. 用 `$httpClient.post` 把快照作为评论追加到私有仓库 `ykwylyyyn/g1-acq-logs` 的 issue #1；
4. 页面上的「立即同步」按钮可以手动触发同一条上传路径。

需要的 Token：fine-grained PAT，Repository access 只选 `g1-acq-logs`，Permissions 给 **Issues: Read and write**。Token 只保存在手机 Shadowrocket 持久化存储，页面只显示「已保存」，不会回显。

联动调试的方式：我这边可以按 5 分钟周期读取 issue #1 的新评论，分析 `diagnosis`、日志和目标 SKU，必要时更新模块/脚本并推送。限制：

- cron 需要 Shadowrocket 在运行/被系统调度，iOS 后台可能延迟；
- GitHub API + 轮询有秒到分钟级延迟，不是流式实时；
- StoreKit 付款框仍要人工记录，cron 无法自动读取；
- 不要把原始账号、收据、Cookie 发到公开仓库；日志快照只进私有仓库。

### 候选 SKU 槽位测试

诊断页新增「候选 SKU 槽位测试」：

- 输入候选目标 SKU（每行一个）和源槽位 SKU（默认 `g1.ios.30tb.ai.pro.m`、`g1.ios.20tb.m.v2`、`g1.ios.2tb.ai.m` 等）；
- 页面自动备份当前 `g1.sku.mappings.v1` 到 `g1.acq.diag.mapping.backup.v1`，写入本轮测试映射；
- 彻底划掉 Google One / Google App 后重新打开方案页，App 会向 StoreKit 查询被映射后的目标 SKU；观察哪些槽位显示价格；
- 候选多于槽位时点「下一轮」按顺序继续；测完点「恢复测试前映射」还原。

限制：一次最多 10 个槽位；只说明 StoreKit 认识/能显示价格，不代表能买；不会发起购买；不是批量枚举。普通 iPhone 上无法像 Android `BillingClient` 那样枚举任意候选，批量扫描需要越狱/TrollStore + Frida 注入 Google One 的 StoreKit 查询。

## 六、代码级验证记录

在本机用 Node 模拟 Shadowrocket 脚本环境验证过：

1. `g1-acq-rewrite.js`（上游 `g1-acq.js`）收到模拟 `https://one.google.com/ai` 响应（含 `g1.ios.30tb.ai.pro.m`、`g1.ios.20tb.m.v2`）：
   - 输出被替换为 `com.google.one.30tb.m`、`g1.ios.20tb.m`；
   - 写入 `g1.pro.annual.test.v1`（`status=rewritten`、`hitCount=2`）；
   - 写入 `g1.debug.logs.v1`。
2. 模拟 `User-Agent: GSA/123` 时，30TB 目标自动切换为 `com.google.GoogleMobile.30tb.m`。
3. 模拟非目标路径 `/foo`：不改写，但写入调试日志。
4. `g1-acq-report.js`（上游 `g1-sku-report.js`）读取同一份 mock 存储，正常返回管理页 HTML。
5. `g1-acq-diag.js` 覆盖了以下分支：
   - 无日志；
   - 有日志但无方案页端点；
   - 有方案页响应但无 SKU；
   - 有源 SKU 但未命中映射；
   - 改写命中但目标为已失效 Ultra；
   - 人工记录 `not_completed` / `full_price` / `price_ok`。
6. 页面内嵌客户端脚本通过 `node --check` 语法检查；页面每 2 秒轮询 `?format=json`，POST 保存人工记录。
7. 独立模块集成测试：改写脚本 → 管理页脚本 → 诊断页脚本使用同一份持久化数据，诊断页能识别改写命中和失效目标。

本仓库内可重复运行：

```bash
node tests/g1-acq-diag.test.cjs
node tests/g1-acq-standalone.test.cjs
```

## 七、给上游/后续维护的建议

1. **把 2026-12-06 公告同步到默认配置和模板**：当前 `g1-acq.js` 的默认规则和多个“存活”模板仍指向已失效的 Ultra SKU；建议默认禁用或标记为 dead，避免用户继续按旧表操作。
2. **在 `g1-sku-report.js` 增加“目标 SKU 已知状态”和“App Store 付款框结果”字段**：本仓库的 `g1-acq-diag.js` 已实现，可参考合并。
3. **让 `g1-acq.js` 对已知失效目标打日志/告警**：改写命中时若目标是 dead，明确写“本地改写成功但目标已下架”，而不是只显示 hitCount。
4. **区分“改写成功”和“购买成功”**：README 的表格建议同时列出 SKU 状态、测试日期、App Store 实测结果和地区/账号条件。
5. **不要把 iOS 与 Android 的 SKU 混写**：在模块/脚本层面提示命名空间来源。
6. **新 SKU 上线前**：用诊断页的链路探测 + 人工付款框记录跑一遍，再更新“存活”表。
