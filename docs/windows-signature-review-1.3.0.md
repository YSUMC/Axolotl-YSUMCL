# YSUMC 启动器 1.3.0 Windows 签名核验

2026 年 12 月 28 日核对了 Windows x64 正式版。从皮肤站向 1.2.0 客户端返回的更新地址下载了安装包，文件与发布时保留的副本一致。玩家可登录[皮肤站下载页](https://skin.ysumc.net/user/launcher)获取当前正式版。安装包大小为 74,611,993 字节。使用该版启动器内置的更新公钥验证了安装包及签名附带的可信注释，两项均通过。

## 文件核对

| 文件 | Windows 嵌入签名 | SHA-256 |
| --- | --- | --- |
| `YSUMC-Launcher_1.3.0_windows-x64-setup.exe` | 无 | `aa9a8c219089ea9f433f01765462b7dc40397519cc9c2be67af0c2731d43af79` |
| 安装包内的 `YSUMC Launcher.exe` | 无 | `a41603b5ee4b07b86adf642c106917f1b2eb4ec691e077e9078fcdd13eacf7d8` |
| 安装包内的 `uninstall.exe` | 无 | `57b66a5481c42d5e747b81c4e8b75a8502c9df6dbf311d98e6f74ee99895f3fe` |

安装包使用 Windows Authenticode 检查。包内文件通过 7-Zip 读取，两个 PE 文件的证书表均为空。全程未运行安装程序。安装后的主程序应优先与表中第二行比较。Tauri 在打包时会写入安装类型标记，因此开发机上打包前的主程序哈希不同。

## 本次告警

维护者反馈，自动更新后卡巴斯基拦截的是 `YSUMC Launcher.exe`，检测名为 `PDM:Trojan.Win32.Generic`。[卡巴斯基对 PDM 的说明](https://encyclopedia.kaspersky.com/knowledge/heuristic-and-proactive-detections/)指出，这类检测会考虑程序执行的操作及顺序。仅凭检测名无法确定触发操作。

在 1.3.0 的 Windows 更新流程中，启动器从皮肤站取得制品链接和签名，Tauri 下载并验证更新包，启动器退出时调用 NSIS 安装。对应的源代码见 [下载流程](https://github.com/YSUMC/Axolotl-YSUMCL/blob/34fa682b00060dc4b388f3559254aca6ba97f8f3/apps/app/src/updater_impl.rs#L481)和[退出安装流程](https://github.com/YSUMC/Axolotl-YSUMCL/blob/34fa682b00060dc4b388f3559254aca6ba97f8f3/apps/app/src/main.rs#L993)。

核验环境的卡巴斯基事件日志未找到同名记录。上表列出的是官方发布包内文件的哈希，受影响设备上被拦截文件的哈希和版本仍待核对。告警可能涉及升级前的进程或新安装的程序，不能据此认定为误报。

## 复核告警时需要的信息

从卡巴斯基报告中记录触发时间、产品和病毒库版本、检测组件、完整检测名、被拦截的进程及对象路径、文件哈希和处置结果。标注发生在下载、安装、自动重启还是启动游戏时。公开材料中请隐去本机用户名、账号、令牌和私人路径。

如需厂商复核，可先用对应文件的 SHA-256 查询 [Kaspersky Threat Intelligence Portal](https://opentip.kaspersky.com/)，并按[卡巴斯基的复核说明](https://support.kaspersky.com/common/error/other/1870)提交检测详情。复核期间保留安全防护和隔离记录。

## 可用于厂商复核的描述

> We maintain YSUMC Launcher, a Minecraft launcher for a university club. A user reported that Kaspersky blocked the main executable, YSUMC Launcher.exe, with the verdict PDM:Trojan.Win32.Generic following an automatic update. Please review the behavioral detection. The Windows launcher downloads a signed Tauri update, verifies it with the bundled updater public key, and runs the NSIS installer when the application exits. The current 1.3.0 distribution does not carry Windows Authenticode signatures. The SHA-256 of the main executable extracted from the official 1.3.0 installer is a41603b5ee4b07b86adf642c106917f1b2eb4ec691e077e9078fcdd13eacf7d8. We have not yet confirmed the hash of the process on the affected machine. Please let us know what additional event details are needed to identify the triggering operation.
