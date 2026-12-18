# G1 订阅核对

在 iPhone 上手动对照 Apple 订阅和 Google One 会员方案，可选读取已有的 JSON 报告。无需安装证书、启用 HTTPS 解密或重新购买订阅。

## 导入 Shadowrocket

打开「配置 → 模块 → 右上角 ＋」，粘贴下面一行并点「下载」。看到 **G1 Check v2** 后启用它，同一时间只启用一个版本。

```text
https://raw.githubusercontent.com/ykwylyyyn/g1-check/main/v2.module
```

也可在电脑上打开本页，用 iPhone 系统相机扫描二维码。二维码指向同一个模块，若提示「无效的配置 URL」，请用下方的本地新建方式。

![G1 Check v2 安装二维码](install-v2.png)

### 本地新建，跳过远程模块导入

进入「配置 → 模块 → 新建模块」，将下方完整内容粘贴到纯文本编辑页，保存并启用。若已经导入 v2，无需重复添加。

```ini
#!name=G1 Check v2
#!desc=Read-only checklist with a version-pinned HTML page

[Rule]
IP-CIDR,192.0.2.123/32,DIRECT,no-resolve

[Map Local]
^http://192\.0\.2\.123(?::80)?/g1/?$ data-type=file data="https://raw.githubusercontent.com/ykwylyyyn/g1-check/11ac572ad54493401baeb8e4796084fbe2d8cd1c/G1-Check.html" header="Content-Type:text/html"
```

### 打开核对页

连接 Shadowrocket，使用「配置」路由，在 Safari 地址栏输入 `http://192.0.2.123/g1`。保留开头的 `http://`。看到「订阅核对」就说明页面已加载。

### 区分导入和显示问题

- 仍提示「无效的配置 URL」时，可在同一模块下载入口试用下面的最小测试模块。只需看列表里是否出现 **G1 Import Test**，无需启用，用完即可删除。它只有一条规则，不提供核对页面。
- 测试模块也失败时，在 Safari 打开测试直链，查看能否获得第一行为 `#!name=G1 Import Test` 的纯文本文件。若出现登录页、错误页或连接失败，请先检查当前网络对 GitHub Raw 的访问。若能看到文本，记录 Shadowrocket 版本与报错界面。
- 仅测试模块可以导入时，优先检查本地映射的格式与客户端支持情况。若 v2 可以导入但页面打不开，检查是否自动跳转到 HTTPS、模块是否生效，以及能否访问固定版本的 [HTML 文件](https://raw.githubusercontent.com/ykwylyyyn/g1-check/11ac572ad54493401baeb8e4796084fbe2d8cd1c/G1-Check.html)。

```text
https://raw.githubusercontent.com/ykwylyyyn/g1-check/main/test.module
```

## 如何核对

- 选择已有的 G1 JSON 报告（可跳过，最大 2 MiB）。只显示最近一次网页改写的状态、时间和次数。
- 在「设置 → 你的姓名 → 订阅」查看 Apple 订阅是否有效，再到 Google One 确认账号和会员方案。回到核对页手动选择对应状态。
- 点「复制核对结果」获取摘要。若 Safari 限制剪贴板，可长按文本全选复制。点「清空本页」清除当前输入，原始文件不受影响。

**结果仅反映你选定的状态。** 页面无法直接读取 StoreKit 原生调用、交易商品 ID 或 Google 的服务端验单记录。即使两端显示相符，也无法确认它们来自同一笔交易。

## 隐私与版本

- [v2.module](v2.module) 只为 `192.0.2.123/32` 添加直连规则，映射仅匹配核对页。它从 GitHub Raw 获取固定提交版本的 [页面源码](G1-Check.html)，需要能访问该站点。GitHub 会收到文件下载请求。选择的报告仅在页面内处理。
- [g1.module](g1.module) 与 [G1-Check.sgmodule](G1-Check.sgmodule) 是保留的内嵌页面版本，也已补充相同的规则段。旧版二维码指向 g1.module。
- 模块不改写 Apple 或 Google 流量。请勿在公开的 Issue 中附上原始报告、账号或收据。

页面逻辑通过 90 种状态组合的模拟测试。未在 iPhone 真机验证 Shadowrocket 导入与 Safari 显示。
