# dsh-ocg-usage — 打包与发布检查

这个目录本身就是一个可直接安装的 DSH bundle（已包含所需全部文件）。以下命令在仓库根执行。

## 本地快速安装（未发布）

```powershell
# 桌面端：插件 → 添加插件 → 粘贴绝对路径；或
# 命令行（使 profile 生效）：
dsh plugin --profile desktop add "D:\path\to\dsh-ocg-usage"
```

## 打包校验

```powershell
npm pack --dry-run
# 期望文件：index.js client.js cordis.patch.yml locale/*.json docs/DETAIL.md icon.svg README.md LICENSE package.json
```

## 发布到 npm

```powershell
# 1) 把 package.json 里的 repository/homepage 改成你的仓库
# 2) 登录并发布
npm login
npm publish --access public
```

发布后其他用户即可：

```powershell
dsh plugin --profile <profile> add dsh-ocg-usage
```

## 版本说明

- `1.0.3`：额度条宽度与输入框左右对齐；Host 用 `ctx.inject(['connection'])` 等待 connection 就绪再注册路由。
- `1.0.2`：修复中文乱码；宽度复用 composer 变量。
- `1.0.1`：修复 Web 组合顺序下路由未注册。
- `1.0.0`：首个可用版本。

## 兼容性

- DeepSeek Harness 0.2.2-rc.5（桌面端 + `web` profile）实测通过。
- 需要 `dsh-web-app` bundle（`conversation.input.dock` 槽位）。
- 无依赖、无构建脚本；Windows / macOS / Linux 通用。
