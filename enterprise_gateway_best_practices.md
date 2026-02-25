# 混合云大模型网关：架构避坑与最佳实践指南

在构建 `superbrain_core` 的过程中，我们实现了从“单机直连”到“L1本地前置脱敏 -> L2云端深度计算 -> L1实体回填”的跨代升级。期间暴露出的大量在 Node.js 服务端、系统级网络代理、以及并发长轮询上的诡异坑点，特此沉淀为企业级最佳实践。

## 1. Node.js 全局 Proxy 污染机制
在混合云架构（同时请求局域网本地模型和跨国 API）中，网络代理是最致命的盲区。

### 🚨 致命诱因：`setGlobalDispatcher` 与 SDK 冲突
当我们在 Node.js 20+ 中使用内置 `fetch` 时，通常会用 `undici` 的 `setGlobalDispatcher(new ProxyAgent('...'))` 来实现全局翻墙。
但在引入如飞书 SDK、Google Generative AI SDK 等复杂集成库后，它们底层的发包逻辑极易覆盖、冲刷或者无视我们挂载的 Dispatcher，导致请求“裸奔”直接被 Google API 拒绝 (400 User Location Not Supported)。

### ✅ 最佳实践：强劫持 `globalThis.fetch`
不要寄希望于 SDK 作者暴露 `customFetch` 接口。最稳妥、霸道的解法是接管当前运行时的系统网卡（Native Fetch）：

```javascript
const { ProxyAgent, Agent } = require('undici');
const proxyAgent = new ProxyAgent('http://127.0.0.1:7897'); // 翻墙节点
const directAgent = new Agent({ connect: { timeout: 60000 } }); // 直连节点

const originalFetch = globalThis.fetch;
globalThis.fetch = async (url, init = {}) => {
    // 规则 1: 局域名直连，绝对逃逸代理
    if (url.toString().includes('192.168.3.')) {
        return originalFetch(url, { ...init, dispatcher: directAgent });
    }
    // 规则 2: 外网一律套配代理
    return originalFetch(url, { ...init, dispatcher: proxyAgent });
};
```
> **注意**：必须事先缓存 `originalFetch`，在拦截器中调用 `originalFetch` 而不是 `fetch`，否则会导致 `Maximum call stack size exceeded` 无限递归灾难。

## 2. Linux / macOS 后台驻留差异

### 🚨 致命诱因：幽灵进程与内存热更
热代码（脚本修改）对已经分配运行时的 Node 守护进程是不生效的。
在测试 WebSocket 网关时，由于使用 `nohup` 或者 `launchd` 拉起了旧版本代码，后续无论怎么修改 `superbrain_router.js`，飞书收到的都将是旧版报错。

### ✅ 最佳实践：杀伐果断的 Deployment 脚本
绝对不要信任 `Ctrl+C`。在启动服务前，先彻底扫荡同名旧进程：
`pkill -f feishu_gateway.js && nohup node src/feishu_gateway.js > gateway.log 2>&1 &`

## 3. 端云脱敏 (Serial PII Pipeline) 策略

### 🚨 致命诱因：过度依赖云端的 "System Instructions"
将涉及公司账簿、姓名、源码架构的敏感数据发给国外公有云来“清洗”，无异于自掩耳目，依然存在实质性数据泄露风险。

### ✅ 最佳实践：建立前置 L1 清洗集群 (实体物理隔离)
利用内网的一台带 GPU 的服务器（如跑着 vLLM Qwen2.5-7B-AWQ 的 HP 节点），强加 JSON 输出格式限制：
1. L1 生成脱敏密文：`"月度营业额 [DATA_1] 万"`
2. L1 生成解密字典：`"DATA_1": "500"`
3. L2 (Gemini) 仅收到 `DATA_1`，完成深度思考后返回携带 `DATA_1` 的复杂论述。
4. 本地正则大替换 `finalOutput.replace(/\[DATA_1\]/g, '500')`。
实现 **零数据出境的顶级安全审计闭环**。

---

*沉淀于：2026.02*
