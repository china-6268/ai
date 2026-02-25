# 🧠 最强大脑：OpenCode 深度源码融合 GLM-4.7 季包全纪实与最佳实践

本记录总结了我们在将 OpenCode 客户端与智谱 GLM “Coding Max-包季计划”打通时，遇到的一系列深层架构坑点及最终破局方案。这是保证后续跨机器无缝迁徙的**标准指导手册**。

## ⚠️ 核心问题复盘：为什么之前会一直“卡死”（思考中）？

在早期测试中，当我们选择 `GLM-4.7` 发送消息时，UI 会永远卡在“思考中...”，没有任何错误弹窗。造成这个极具迷惑性问题的根本原因分为两层：

### 1. 第一层：Tauri 沙箱对环境变量的物理隔离（“无声的卡死”）
OpenCode 桌面端使用了底层的 Tauri 框架引擎。Tauri 出于极其严格的安全机制，会**硬性切断前端主进程对操作系统外部 [.env](file:///Users/liuzengyu/Documents/2026.2.23/superbrain_core/config/skills_secrets.env) 文件和系统级环境变量的直接读取权限**。
在应用刚启动时，后端的 AI SDK 执行了鉴权循环 `Env.all()` 试图寻找 `ZHIPU_API_KEY`。但因为沙箱隔离，它什么都没找到。
由于传给底层 `@ai-sdk/openai-compatible` 的 API Key 是 `undefined`，导致 SDK 的 HTTP Request 直接失败并抛出异常，**而前端 UI 并未对这种底层初始化失败做 Catch (异常捕捉) 和抛出提示**，于是界面就进入了无尽的 Loading（思考中）。

**【破局方案】**：我们在 `supplier.ts(models.ts)` 启动加载器 (`CUSTOM_LOADERS`) 中，直接使用 Bun 原生 `Bun.file(绝对路径).text()` 方法物理突破沙箱，强行跨域读取本机的 [glm_credentials.env](file:///Users/liuzengyu/Documents/2026.2.23/superbrain_core/config/glm_credentials.env) 并写入内存 `Env.set()`，才真正完成了鉴权透传。

### 2. 第二层：智谱双轨计费系统的“隐身错位”
当我们成功把 API Key 传过去后，却在终端日志截获了 `余额不足或无可用资源包` 和 `模型不存在` 两个报错（界面依旧可能表现为卡死或请求阻断）。这是智谱大模型平台最深的一个“坑”：

* **坑点 A (走错门)**：普通的 GLM API 网关位于 `https://open.bigmodel.cn/api/paas/v4/`。当我们向这里声明我们想使用季包时，普通网关不认账，它只会去检查我们账户里的“通用令牌余额”，发现是 0，直接拒绝（余额不足）。
* **坑点 B (对错暗号)**：如果我们向普通网关发送带有专属前缀的 `coding-glm` 模型名，它会认为这是一串无效乱码，直接拒收（模型不存在）。

**【破局方案】**：智谱对于 `Coding Max` 类别的高级季度计划，开辟了一条**完全独立于基础大模型的物理专线**。必须在代码底层硬编码，将该供应商的所有网络流量强制劫持到：
👉 `https://open.bigmodel.cn/api/coding/paas/v4/`（注意这个专属的 `/coding` 路由）。
只有在此专版网关下发送 `glm-4.7` 的字面量请求，服务器才会正确对接到您的包季无限额度计费系统。

---

## 🛠️ 最佳实践部署指南 (供其他 Mac 复用)

未来在任何其他机器上重现这一超脑组合，只需遵循以下 4 步“白皮书”流水线：

### Step 1: 建立独立防污染的凭证中枢
创建并保管你的 [glm_credentials.env](file:///Users/liuzengyu/Documents/2026.2.23/superbrain_core/config/glm_credentials.env)，不要写任何拼接逻辑，只需去[智谱控制台](https://open.bigmodel.cn/usercenter/proj-mgmt/apikeys)把 `API Key` 列中**自带小数点 (`.`) 的完整字符串**原样粘贴。

```env
ZHIPU_API_KEY="完整拷贝自带小数点的ID与Secret字符串"
GLM_BASE_URL="https://open.bigmodel.cn/api/coding/paas/v4/"
```

### Step 2: 源码级劫持拦截网关与动态拉取
永远不要使用预编译好的 dmg 安装包。你必须 Clone 了 OpenCode 源码之后：
1. **阻截云端污染**：在 [models.ts](file:///Users/liuzengyu/Documents/2026.2.23/opencode_src/packages/opencode/src/cli/cmd/models.ts) 强行植入一个 `id: "superbrain-zhipu"` (私有季包) 供应商，将其与来自公网 `models.dev` 同步的闲杂标签物理隔离，防止本地模型列表被云端覆盖。
2. **硬编码绑定专线**：将新供应商的 API 请求地址直接锁死在 `https://open.bigmodel.cn/api/coding/paas/v4/` 上。模型 [id](file:///Users/liuzengyu/Documents/2026.2.23/opencode_src/packages/opencode/src/provider/models.ts#82-83) 保持 `glm-4.7`。
3. **注入原生读取**：利用 `Bun.file()` 挂载 Step 1 中的配置文件环境。

### Step 3: 一键接管编译与自动安装
运行我们写好的自动化执行脚本 ([build_opencode.sh](file:///Users/liuzengyu/Documents/2026.2.23/build_opencode.sh))：
该脚本负责接管 Node 环境校验、类型检查、Tauri App 的 Bundle 构建；随后脚本将全自动 `killall OpenCode` 阻断旧版进程，覆盖 `/Applications` 下残留，并重新唤起拥有上帝视角的完全魔改版。

### Step 4: 摒弃历史脏会话，零污染开启
重新进入新编译构建的 App 时，因为旧版存留的聊天会话往往绑定着错乱的供应商缓存（如旧的 `Z.AI Coding Plan`），必须通过点击左上角的“➕”开启全新独立会话。只有在新会话中点击底部下拉菜单的 `GLM-4.7 (季包畅享)`，所有干净的特俗路由和计费钩子才会完美生效，实现“零秒级”光速响应！
