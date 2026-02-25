# OpenClaw Feishu Gateway 架构与数据流转图

本文档旨在从宏观到微观详细解答系统各组件之间的依赖关系、上下游链路，以及一段涉密文本（如包含手机号的敏感信息）在整个流水线上的完整生命周期。

## 1. 系统概览与组件依赖地图

在这个架构中，我们使用了**端云混合（Edge-Cloud Hybrid）**的设计模式。本地负责通讯和脱敏守护，云端负责大算力推理。

```mermaid
graph TD
    classDef feishu fill:#4A90E2,stroke:#000,stroke-width:2px,color:#fff;
    classDef m4 fill:#F39C12,stroke:#000,stroke-width:2px,color:#fff;
    classDef hp fill:#8E44AD,stroke:#000,stroke-width:2px,color:#fff;
    classDef google fill:#E74C3C,stroke:#000,stroke-width:2px,color:#fff;
    classDef proxy fill:#2ECC71,stroke:#000,stroke-width:2px,color:#fff;

    Client["Feishu Client 手机/PC客户端"]:::feishu
    FeishuServer["Feishu Open Platform 飞书开放平台"]:::feishu

    subgraph "M4 Node.js 服务器 (主网关守护进程)"
        Gateway["feishu_gateway.cjs\n(长连接通讯与鉴权)"]:::m4
        Router["superbrain_router.cjs\n(大模型智能路由与重试机制)"]:::m4
        Cache["In-Memory Set\n(防重试风暴缓存池)"]:::m4
    end

    subgraph "算力网络"
        ClashProxy["127.0.0.1:7897\n(全局透明代理)"]:::proxy

        subgraph "本地局域网 (L1 安全防线)"
            HPServer["192.168.3.22:8000\n(HP 物理机运行 Qwen2.5)"]:::hp
        end

        subgraph "Google 国际网络 (L2 核心算力)"
            Gemini["Google Gemini API\n(Flash/Pro 模型)"]:::google
        end
    end

    Client -- "发消息1: 包含商业机密" --> FeishuServer
    FeishuServer -- "WebSocket 长连接回调" --> Gateway
    Gateway <-->|"读写判重"| Cache
    Gateway -- "提取纯文本发送并立刻ACK(异步)" --> Router
    Router -- "所有的 HTTP/Fetch 请求" --> ClashProxy

    ClashProxy -- "阶段1: PII脱敏请求" --> HPServer
    HPServer -- "返回 JSON PII 字典与密文" --> ClashProxy
    ClashProxy -- "转发给路由器" --> Router

    Router -- "阶段2: 拿着密文去推理" --> ClashProxy
    ClashProxy -- "穿透 GFW" --> Gemini
    Gemini -- "返回密文推理结果" --> ClashProxy
    ClashProxy -- "转发给路由器" --> Router

    Router -- "阶段3: 根据 PII 字典将 [DATA_1] 还原回真实信息(如手机号)" --> Router
    Router -- "组装最终文本" --> Gateway
    Gateway -- "调用 lark-sdk 回复 API" --> FeishuServer
    FeishuServer -- "推送到聊天框" --> Client
```

### 核心组件与其指责：
1. **`feishu_gateway.cjs` (入口通讯层)**：位于上游。负责维持与飞书服务器的长连接，拦截垃圾重试请求（利用 `Set` 缓存），并将用户说的纯文本异步交给路由器，同时负责最终把 AI 答案组装发送回飞书。
2. **`superbrain_router.cjs` (调度与推理层)**：位于中游。它是整个系统的大脑。负责决定调用哪个模型、执行重试（防 Google 429 封杀）、执行 PII 脱敏的加密与解密。**它是所有大模型服务（L1 和 L2）的绝对上游**。
3. **`192.168.3.22` (L1 本地防御节点)**：位于下游。唯一职责是阅读用户的原始命题，利用 Qwen **找出敏感词（如手机号），并生成替换占位符（如 `[DATA_1]`）及其字典**。它绝对不负责最终的商业问答。
4. **`gemini-2.5` (L2 云端算力节点)**：位于下游。职责是接收“被打码”的安全文本，进行高度复杂的逻辑推理。它从头到尾都不知道“张三”是谁，也不知道其“手机号”是什么。

---

## 2. 一条敏感消息的完整流转剖析图 (Data Lifecycle)

以下步骤展示了包含**“张三”和“139xxxx”手机号**的句子，是如何防泄漏并完整走过流水线的。

```mermaid
sequenceDiagram
    participant U as User (Feishu)
    participant G as Gateway (M4)
    participant R as Router (M4)
    participant L1 as Qwen (HP Server L1)
    participant L2 as Gemini (Google L2)

    U->>G: 消息: "负责人是张三，电话139...，请提炼这段简报" (原始请求)
    G->>R: invoke processRequest(完整文本)
    
    note over R, L1: 🛡️ 阶段 1: 数据进入本地清洗池
    R->>L1: Prompt: "请提取敏感数据并返回加密字典" + "负责人是张三..."
    L1-->>R: 返回 JSON 字典: {"[NAME_A]": "张三", "[PHONE_1]": "139..."}<br>密文: "负责人是[NAME_A]，电话[PHONE_1]，请提炼这段简报"

    note over R, L2: ☁️ 阶段 2: 将脱敏数据送出海
    R->>L2: 拿着密文提问: "负责人是[NAME_A]... 请提炼这段简报"
    L2-->>R: Gemini 回复: "1. 请赋能 [NAME_A] 的项目团队。2. 请建立与 [PHONE_1] 的专线联系机制以确保..." 

    note over R: 🔄 阶段 3: 本地精准回填 (Unmasking)
    R->>R: 查阅 PII 字典，将回复中的 [NAME_A] 替换回 "张三"<br>将 [PHONE_1] 替换回 "139..."
    
    R-->>G: 将还原后的长文本返回给网关
    G->>U: 飞书回复: "1. 请赋能张三... 2. 请建立与 139..."
```

### 为什么之前日志里没打全手机号？
之前版本由于工程师编写保护性代码，日志里强制加了 `.substring(0, 100)` 来截断密文预览。如果用户的原文本超过了 100 个字，这个手机号（含脱敏符）自然就在日志里被切掉了。
目前这个限制已经被物理清除。您在 `feishu_gateway.log` 中将能完整看到 **100% 原始原文**、**100% 脱敏后丢给 L2 的云端原文** 和 **100% 解码后发还给飞书的全文**。
