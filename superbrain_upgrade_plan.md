# 超脑进化体：OpenClaw 升级与多模型路由实施方案

## 一、 可视化架构与旧版升级规划

### 1. 架构可视化
您不再需要复制粘贴到外部工具。以下是超脑进化体直观架构图（您可以点击该文件在编辑器或默认图片查看器中打开）：

[Superbrain Visual Architecture](file:///Users/liuzengyu/.gemini/antigravity/brain/459e97a8-2743-4354-a3a0-da18072e83c2/superbrain_visual_arch_1771836105102.png)

> [!TIP]
> **关于查看 Mermaid 代码图**:
> 在您当前的 VS Code (OSS v1.107.0) 中，只需在打开 `superbrain_architecture.md` 文件时，按下快捷键 **`Cmd + Shift + V`**，或者编辑器右上角的**“打开侧边栏预览 (Open Preview to the Side)”**按钮，即可直接将 Mermaid 代码块渲染为精美的矢量架构图。

### 2. 旧版无感升级实施规划
针对您终端 (`@zsh 33086`) 中的旧版 OpenClaw，我们将按照以下步骤实施“包裹式”升级：
1. **隔离与备份**：锁定当前 OpenClaw 进程，将其工作目录内的 `memory/` 和 `skills/` 进行增量快照备份。
2. **内核平滑替换**：通过 `npm` 或 `git pull` 拉取最新的 **2026.2.22** 版本代码部署至影子目录。
3. **注入超脑总线 (Hyper-Bus)**：不覆盖旧配置，而是修改 OpenClaw 的 `config.yaml`，将其出入口重定向到我们编写的“超脑网关 (Sensorium)”本地端口。
4. **热切换**：启动新内核，路由网关将流量瞬间切至新内核，旧内核优雅降级后销毁。

---

## 二、 微信与飞书生态接入确认

经核实，**OpenClaw 2026.2.22 已经原生/社区级支持微信与飞书的无缝接入**：

- **飞书 (Feishu/Lark)**：已支持通过官方 WebSocket 插件 (`feat(feishu) plugin`) 和社区 `feishu-openclaw` 桥接服务接入，无需繁琐的公网 Webhook 配置，天然支持文本、图片和视频的文件流转。
- **微信 (WeChat)**：针对国内生态，可通过 Extension Channels 列表中的 `OpenClawWeChat` 小程序/网关项目实现零配置接入（无需科学上网）。

超脑网关将在这两者的基础上包裹一层“鉴权隔离层”，确保多设备的聊天请求不会造成状态污染。

---

## 三、 IDE 内嵌大模型 (Gemini Ultra) 的分工与无感切换方案

基于您当前 Antigravity 1.18.4 账号体系下的 Gemini Ultra 能力（包含 Thinking, Pro, Flash 型号），超脑进化体将通过**动态模型路由 (Dynamic LLM Router)** 模块来实现分发。

### 1. 模型分工与路由规则矩阵

| 触发场景 (Intention/Context) | 路由目标模型 | 分配阈值/特性 | 核心作用在体系中的定位 |
| :--- | :--- | :--- | :--- |
| **基础问答、前端 UI 调整、简单查信** | **Gemini 3 Flash** | 毫秒级响应，低耗损 (TPM 友好) | **小脑反射区**：处理高频、明确的 I/O 请求，保证极速体验。 |
| **重度代码编写、架构设计、自动化** | **Gemini 3 Pro** | 超大上下文全盘摄入 | **大脑皮层**：主力执行器，深入阅读海量代码。 |
| **复杂 Bug 追踪、死锁问题、数学推导** | **Deep Think (3.1+)** | 极高推理深度要求，每日限额较低 (单日 10-20 次) | **专家会诊级推理**：遇到极其棘手的深水区问题时，主动调用。 |
| **图像/屏幕结构解析 (Semantic Snap)** | **Gemini Multimodal** | 包含图片 Base64 或视频流的输入 | **视觉神经**：直接理解 IDE 截图或网页形态。 |

### 2. 无感切换实现方案：Router Agent

我们将把 OpenClaw 的默认 LLM Provider 设置为我们的**本地超脑代理路由 (Local Proxy Router)**，而非单一的大模型 API：

1. **统一输入前置**：用户的所有 Query 先进入超脑的预认知层 (Pre_Cog)。
2. **意图嗅探 (Intent Sniffing)**：超脑根据 Query 的长度、关键字（如“分析、重构、画图”）、附加文件类型快速打标分类。
3. **透明中继**：识别后，将请求附带系统级 Prompt（注入 Antigravity Ide Token）转发给最合适的 Gemini 模型。
4. **统一输出组装**：用户（或 OpenClaw 的执行工具）只看到一个统一返回的响应流，完全感知不到底层已经更换了多颗“心脏”。

---
> 🚀 **指令等待中...**
> 规划已全部就绪。请确认是否可以连接到您指定的 `zsh` 终端开始实施“内核升级与超脑注入”？
