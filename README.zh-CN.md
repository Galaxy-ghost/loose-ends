<p align="center">
  <a href="https://galaxy-ghost.github.io/loose-ends/">
    <img src="docs/loose-ends.webp" alt="一台 iPhone 被鲜艳的毛线织满。手指拉住一根白色线头，683 颗一样的白色针脚依次散开，光从洞里透进来。" width="100%">
  </a>
</p>

<h1 align="center">把 iPhone 的存储空间织成一块毛线</h1>

<p align="center">
  <a href="https://galaxy-ghost.github.io/loose-ends/"><b>打开 Loose Ends</b></a> · <a href="README.md">English</a>
</p>

iPhone 提示空间已满，占得最多的那一条叫“系统数据”。苹果有一个免费的诊断工具，能列出这一条背后的每个文件。Loose Ends 读取这份清单，把它织出来。在 128 GB 的手机上，一行就是 1 GB。

页面一打开就是一台示例手机，你可以先拉着玩，再读自己的。界面目前只有英文。

## 怎么看

| 你看到的 | 意思 |
|---|---|
| 一块毛线 | 手机里的一样东西，面积就是大小 |
| 洞 | 剩下的空间 |
| 线头 | 今天就能清掉。先拉一下演练，再照步骤做 |
| 死结 | iOS 想删但没删掉。升级 iOS 可能清掉，抹掉手机再恢复可以清掉 |
| 薄马海毛 | 空间不够时 iOS 会自己放手 |
| 织紧的部分 | 你自己的东西，或者手机需要的东西 |

拉线只是演练，网页删不了 iPhone 上的任何东西。每拉出一块，页面都会给出真实步骤、要付出的代价，以及这个办法有多可靠。

同样的针脚还可以按写入月份重新排列。你也可以比较两份快照，看看这段时间多了什么。

## AirPods 的问题

2026 年 12 月，有些配对了 AirPods Pro 3 的 iPhone 开始把同一个 18 MB 的固件更新存上几百遍。[MacRumors](https://www.macrumors.com/2026/12/28/airpods-pro-3-storage-bug/) 在 12 月 28 日报道了这件事。示例手机里有 683 份，每份是一颗白色针脚。如果你的手机也有这个问题，Loose Ends 会数出有多少份，并告诉你怎么止住。

## 怎么拿到文件

文件名是 `FilesystemMeta-<日期>.fsmeta.tgz`。页面里有 iPhone 上的详细步骤，简单说：

1. 在 Safari 地址栏输入 `applefeedback://`，新建一份关于 iOS 的反馈。
2. 选 Settings，再选 iPhone Storage，点 Gather iOS Storage Logs。
3. 把名字以 `FilesystemMeta` 开头的文件共享到“文件”App。不需要提交反馈。

苹果的 [Disk Space Diagnostics 描述文件](https://developer.apple.com/feedback-assistant/profiles-and-logs/?name=FSMetadata) 也能生成同样的文件。有电脑的话，可以用 `pymobiledevice3 crash pull` 拷出来。

## 隐私

这份文件里有你的 App 名和文件名，有时还有电话号码，但没有照片和短信的内容。不要把它发到网上。

Loose Ends 没有服务器。页面的内容安全策略设了 `connect-src 'none'`，浏览器会拦住一切向外发数据的请求。页面打开后你可以开启飞行模式，它照样能读文件。分享图里只有合计，没有路径。App 名默认不显示，要你自己打开。

## 还没有测过的

- 真实快照只读过一份，来自 iOS 16 的 iPhone 11 Pro，是 FCSC 2025 取证比赛公开的文件。iOS 27 的格式是按公开资料做的。
- 页面只在 Linux 的 Chromium 159 上跑过，没有在 iPhone 上跑过。
- 我们没找到有人从头到尾只用手机拿到过这个文件。如果你那里的步骤不一样，请[提一个 issue](https://github.com/Galaxy-ghost/loose-ends/issues)。
- 大小都是“最多”。iPhone 上的文件可能共用同一份数据，删掉后腾出的空间会比清单上少。

## 自己运行

需要 Node 24 或更新版本，以及 pnpm。

```sh
pnpm install
pnpm dev
```

[ARCHITECTURE.md](ARCHITECTURE.md) 说明了它的工作方式（英文）。

## 许可证

代码采用 [GNU AGPL 3.0](LICENSE)。字体是 Jacquard 24 和 Instrument Sans，都采用[开放字体许可证](src/ui/fonts)。

Loose Ends 与苹果公司无关。iPhone、iOS 和 AirPods 是苹果公司的商标。
