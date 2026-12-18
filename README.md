# G1 订阅核对

在 iPhone 上对照 Apple 订阅和 Google One 会员方案。模块内置一个本地页面，可选读取已有的 JSON 报告。无需安装证书、启用 HTTPS 解密或重新购买订阅。

## 在 Shadowrocket 里添加模块

复制下面的模块直链。

```text
https://raw.githubusercontent.com/ykwylyyyn/g1-check/main/G1-Check.sgmodule
```

1. 在 Shadowrocket 打开「配置 → 模块 → ＋」，粘贴上方链接并下载。
2. 启用「G1 订阅核对 · 本机只读」，连接 Shadowrocket。
3. 在 Safari 地址栏输入 `http://192.0.2.123/g1`，保留开头的 `http://`。看到「订阅核对」就说明本地页面已加载。

这个地址由模块的 `[Map Local]` 规则在设备上响应。无需在公网访问该 IP。若打不开，请先检查模块是否已启用、地址是否自动变成了 HTTPS，以及当前配置是否让该请求经过 Shadowrocket。若下载时收到 HTML，请核对使用的是上方的 raw 直链。

## 如何核对

- 选择已有的 G1 JSON 报告（可跳过，最大 2 MiB）。只显示最近一次网页改写的状态、时间和次数。
- 在「设置 → 你的姓名 → 订阅」查看 Apple 订阅是否有效，再到 Google One 确认账号和会员方案。回到核对页手动选择对应状态。
- 点「复制核对结果」获取摘要。若 Safari 限制剪贴板，可长按文本全选复制。点「清空本页」清除当前输入，原始文件不受影响。

**结果仅反映你选定的状态。** 页面无法直接读取 StoreKit 原生调用、交易商品 ID 或 Google 的服务端验单记录。即使两端显示相符，也无法确认它们来自同一笔交易。

## 隐私与版本

本模块不改写 Apple 或 Google 流量，不加载远程脚本，不上传选择的文件。请勿在公开的 Issue 中附上原始报告、账号或收据。更新模块时可先检查 [页面源码](G1-Check.html) 和 [模块配置](G1-Check.sgmodule)。

v1.0 的页面逻辑通过 90 种状态组合的模拟测试。尚未在 iPhone 真机上验证 Shadowrocket 导入与 Safari 显示。
