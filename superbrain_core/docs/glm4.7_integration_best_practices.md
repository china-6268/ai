# 智谱 GLM-4.7 Coding Max 集成最佳实践指南

本指南总结了在 `superbrain_core` 架构下，将智谱 GLM-4.7 (专享版季包配额) 成功集成到飞书通讯网关中的核心“踩坑”经验与最佳实践配置。

## 核心配置经验汇总

### 1. 确保环境变量多入口加载 (环境穿透)
在 Node.js 中使用 `dotenv` 加载环境变量时，必须确保应用的**主入口点**（如 `feishu_gateway.js`）或者核心路由器都显式地加载了含有秘钥的文件。
如果子模块加载了 `.env`，但主入口没有加载，会导致整个服务在收到触发事件时拿不到环境变量。

**最佳实践**:
```javascript
// 在入口文件顶部显式声明所有需要的独立凭证文件
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../config/feishu_credentials.env') });
require('dotenv').config({ path: path.join(__dirname, '../config/glm_credentials.env') }); // <- 关键
```

### 2. 精确对接模型标识 (Model ID Matching)
智谱通过兼容 OpenAI 的 API 方式提供服务时，对于**特定的活动/套餐接口** (例如 Coding Max 季包专用的 `https://open.bigmodel.cn/api/coding/paas/v4/`)，其后端网关对 `model` 参数有严苛的校验。

在代码中发起 Fetch 请求时，普通的 `glm-4` 可能会被专属通道拒收，必须使用与 OpenCode 套餐配置**强一致**的标识符。

**最佳实践**:
```json
// Fetch API payload 中的强一致命名
{
    "model": "glm-4.7", // 必须精确到小数点后版本号（与 opencode 源码校验一致）
    "messages": [ ... ],
    "max_tokens": 4096
}
```

### 3. 全局流量代理的精准绕过 (Bypass Proxy)
为了能够使用国外的模型（如 Gemini），框架层面通常会被注入全局 Undici 代理 (`127.0.0.1:7897`)。
但智谱作为国内最高速无墙的专线大模型，如果它的 API (`open.bigmodel.cn`) 也跟随全局被强行路由到翻墙代理，不仅会增加无谓的请求延迟和丢包率，反而可能触发 WAF 阻断或超时。

**最佳实践**:
在接管 `globalThis.fetch` 时，一定要将智谱域名加入直连白名单：
```javascript
const originalFetch = globalThis.fetch;
const directAgent = new (require('undici').Agent)({ connect: { timeout: 60000 } });
const proxyAgent = new ProxyAgent('http://127.0.0.1:7897');

globalThis.fetch = async (url, init = {}) => {
    const urlStr = url.toString();
    // 【白名单绕过】局域网节点与国内智谱专线 API 直连
    if (urlStr.includes('192.168.3.22') || urlStr.includes('open.bigmodel.cn')) {
        return originalFetch(url, { ...init, dispatcher: directAgent });
    }
    // 境外的 Gemini 流量继续走 Clash 代理
    return originalFetch(url, { ...init, dispatcher: proxyAgent });
};
```

### 4. 健壮的容灾降级防线 (Failover Strategy)
在使用新的专属通道时，网络拥塞或 API Key 读取故障可能导致单点崩溃。
我们引入了**静默梯次降级**的架构：当 GLM 抛出异常或因环境问题崩溃时，在 Node 代码的 `catch` 块中立即捕获，并在 `0.1` 秒内将同一个问题原封不动地抛给作为兜底的 `gemini-2.5-flash` 或 NVIDIA 端点。

这一设计确保了对飞书用户的 “永远有回应（秒回）” 体验，避免用户面临冰冷的报错栈。

---
*本文档已进行脱敏处理。请勿在此文件中记录任何真实的 ZHIPU_API_KEY。凭证应永远驻留在 `.env` 文件中并未经由 Git 追踪。*
