# G1 订阅核对

在 iPhone 上对照 Apple 订阅和 Google One 会员方案。模块内置一个本地页面，可选读取已有的 JSON 报告。无需安装证书、启用 HTTPS 解密或重新购买订阅。

## 在 Shadowrocket 里添加模块

### 方式一 · 用 Safari 打开

在 iPhone 上把下一行完整复制到 **Safari 地址栏**，点「前往」，按提示打开 Shadowrocket 并确认下载。以 `shadowrocket://` 开头的这一行只供浏览器调起 App。

```text
shadowrocket://install?module=https://raw.githubusercontent.com/ykwylyyyn/g1-check/main/g1.module
```

如果你在电脑上看本页，可以用 iPhone 相机扫描下方二维码。它包含同一个安装地址。

![G1 Check 安装二维码](install.png)

### 方式二 · 在小火箭里下载

打开「配置 → 模块 → 右上角 ＋」，清空输入框，再粘贴下面一行并点「下载」。

```text
https://raw.githubusercontent.com/ykwylyyyn/g1-check/main/g1.module
```

**如果立刻提示 URL 无效**，确认是在「模块」页添加，输入框只有一个 `https://`，结尾是 `g1.module`，没有空格、换行、引号或其他文字。也可以改用方式一。

如果不能下载，可用 Safari 打开这条 HTTPS 直链检查网络。应能看到以 `#!name=G1 Check` 开头的文本，或下载同名文件。也可以复制文件的全部纯文本，在「配置 → 模块 → 新建模块」中粘贴并保存。

### 导入后打开核对页

1. 在模块列表启用「G1 Check」，连接 Shadowrocket。若此前已安装旧版「G1 订阅核对 · 本机只读」，只需启用其中一个。
2. 在 Safari 地址栏输入 `http://192.0.2.123/g1`，保留开头的 `http://`。看到「订阅核对」就说明本地页面已加载。

这个地址仅供安装后打开页面，由模块的 `[Map Local]` 规则在设备上响应。若打不开，请检查模块是否已启用、地址是否自动变成了 HTTPS，以及当前配置是否让该请求经过 Shadowrocket。

## 如何核对

- 选择已有的 G1 JSON 报告（可跳过，最大 2 MiB）。只显示最近一次网页改写的状态、时间和次数。
- 在「设置 → 你的姓名 → 订阅」查看 Apple 订阅是否有效，再到 Google One 确认账号和会员方案。回到核对页手动选择对应状态。
- 点「复制核对结果」获取摘要。若 Safari 限制剪贴板，可长按文本全选复制。点「清空本页」清除当前输入，原始文件不受影响。

**结果仅反映你选定的状态。** 页面无法直接读取 StoreKit 原生调用、交易商品 ID 或 Google 的服务端验单记录。即使两端显示相符，也无法确认它们来自同一笔交易。

## 隐私与版本

本模块不改写 Apple 或 Google 流量，不加载远程脚本，不上传选择的文件。请勿在公开的 Issue 中附上原始报告、账号或收据。更新模块时可先检查 [页面源码](G1-Check.html) 和 [模块配置](g1.module)。

v1.0 的页面逻辑通过 90 种状态组合的模拟测试。尚未在 iPhone 真机上验证 Shadowrocket 导入与 Safari 显示。
