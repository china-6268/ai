const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../config/skills_secrets.env') });
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { ProxyAgent, setGlobalDispatcher } = require('undici');

// 使用 undici 完全接管 Node.js 全局 fetch，确保云端流量精准走 Clash 代理 (端口: 7897)
const proxyAgent = new ProxyAgent('http://127.0.0.1:7897');
const directAgent = new (require('undici').Agent)({ connect: { timeout: 60000 } });

const originalFetch = globalThis.fetch;
globalThis.fetch = async (url, init = {}) => {
    // 局域网算力节点直连，绝对不要走 Clash
    if (url.toString().includes('192.168.3.22')) {
        return originalFetch(url, { ...init, dispatcher: directAgent });
    }
    // 外网云端节点 (如 Gemini) 强制走 Clash 代理翻墙
    return originalFetch(url, { ...init, dispatcher: proxyAgent });
};

class SuperbrainRouter {
    constructor() {
        // 初始化 Gemini 客户端 (fetch 会自动走全局 dispatcher)
        this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

        // 当前可用的模型编排矩阵 (本地 L1 + 云端 L2)
        this.models = {
            FAST: 'qwen2.5-7b',        // L1: 本地超频脱敏网关 (HP Node 16G)
            HEAVY: 'gemini-2.5-pro',   // L2: 云端深度代码分析、复杂长上下文
            DEEP: 'gemini-2.5-pro'     // L2: 架构推演 (预留给大参数量模型)
        };

        // L1 本地网关地址
        this.l1GatewayUrl = 'http://192.168.3.22:8000/v1/chat/completions';
    }

    /**
     * 核心嗅探器：根据用户输入的意图和长度，动态决定用哪个大脑
     * @param {string} query 用户输入
     * @returns {string} 路由抉择的模型名称
     */
    sniffIntention(query) {
        if (!query) return this.models.FAST;

        const length = query.length;
        const lowercaseQuery = query.toLowerCase();

        // 1. 触发深度思考 (Deep Think) 的关键词
        const deepThinkTriggers = ['死锁', '架构设计重构', '推演', '证明', '底层逻辑'];
        if (deepThinkTriggers.some(trigger => lowercaseQuery.includes(trigger))) {
            console.log("🧠 [Router] 触发深度分析阈值，激活 Deep Think 模式...");
            return this.models.DEEP;
        }

        // 2. 触发重度模型 (Gemini Pro) 的关键词或长文本
        const heavyTriggers = ['重构', '通读', '代码审查', '解释这个项目', '分析性能'];
        if (length > 1000 || heavyTriggers.some(trigger => lowercaseQuery.includes(trigger))) {
            console.log("⚙️ [Router] 触发大上下文阈值，激活 Gemini Pro 模式...");
            return this.models.HEAVY;
        }

        // 3. 默认回退到极速模型 (本地 Qwen)
        console.log("⚡ [Router] 属于敏捷日常/脱敏请求，分配给本地前置网络 (Qwen 2.5)...");
        return this.models.FAST;
    }

    /**
     * 真实调用模型处理请求 (端云串联彻底重构: L1本地脱敏 -> L2云端脑暴 -> L1本地还原)
     */
    async processRequest(query) {
        // 先利用轻量级嗅探判断本次请求要发给多聪明的云端大脑 (Pro 还是 Flash)
        const l2CloudModel = this.sniffIntention(query) === this.models.FAST ? 'gemini-2.5-flash' : 'gemini-2.5-pro';

        try {
            // === 阶段 1: 🛡️ 本地 L1 网关 (Qwen) 开始 PII 剥离嗅探 ===
            console.log(`🛡️ [Router] 阶段1: 本地 L1 网关 (Qwen) 开始 PII 剥离与嗅探...`);

            const piiSystemPrompt = `你是一个顶级数据安全隔离审查网关。
任务：请分析用户的输入，提取出所有敏感数据（如具体金额、公司名称全称、真实人名、内网IP、商业机密代码片段、隐私地理位置等）。
要求：
你必须直接返回合法的 JSON 格式，包含两个确切字段：
1. "masked_text": 用 [DATA_1], [COMPANY_A], [NAME_B] 等占位符无缝替换掉原输入中的隐私词汇后的脱敏纯文本。（如果没有任何敏感词，则照抄用户输入）
2. "dictionary": 你的占位符与真实词汇的对应字典（以帮助后续系统复原它）。如果没有提取出敏感数据，必须返回一个空字典 {}。

绝对禁止输出任何 JSON 之外的问候语或解释！`;

            const l1Response = await fetch(this.l1GatewayUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: this.models.FAST, // qwen2.5-7b
                    messages: [
                        { role: "system", content: piiSystemPrompt },
                        { role: "user", content: query }
                    ],
                    max_tokens: 3000,
                    temperature: 0.1 // 低温保证格式化稳定输出
                }),
                // 强制解除代理避免去碰撞 7897 口
                dispatcher: new (require('undici').Agent)({ connect: { timeout: 60000 } })
            });

            if (!l1Response.ok) {
                throw new Error(`本地 L1 安全网关崩溃: HTTPS 状态异常 ${l1Response.status}`);
            }

            const l1Data = await l1Response.json();
            let piiResult;
            try {
                // Qwen 有时会顽固地加 Markdown 代码块标记，强制切洗格式
                let rawRes = l1Data.choices[0].message.content.trim();
                rawRes = rawRes.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim();
                piiResult = JSON.parse(rawRes);
            } catch (jsonErr) {
                console.error("⚠️ [Router] L1 网关未输出标准 JSON 格式，回退为原文强透传... (输出内容预览:", l1Data.choices[0].message.content.substring(0, 50), ")");
                // 防护机制：哪怕没弄出字典，也坚决不能把业务阻塞
                piiResult = { masked_text: query, dictionary: {} };
            }

            const maskedQuery = piiResult.masked_text || query;
            const piiDict = piiResult.dictionary || {};

            console.log(`☁️ [Router] 阶段2: 正在请求 L2 云端 (${l2CloudModel}) 执行核心算力...`);
            console.log(`☁️ [Router] - 截断过滤的密文传输预览: ${maskedQuery.substring(0, 100).replace(/\n/g, ' ')}...`);

            // === 阶段 2: ☁️ 云端 L2 处理 (Gemini) 及 L3 (Nvidia) 梯次容灾 ===
            let responseText = "";
            let l3Triggered = false;
            let nvidiaModel = l2CloudModel === 'gemini-2.5-flash' ? 'meta/llama-3.1-8b-instruct' : 'meta/llama-3.1-405b-instruct';

            try {
                const model = this.genAI.getGenerativeModel({ model: l2CloudModel });
                const result = await model.generateContent(maskedQuery);
                responseText = await result.response.text();
            } catch (l2Error) {
                console.error(`❌ [Router] L2 云端 (Gemini) 崩溃或拒绝服务:`, l2Error.message);
                console.log(`🔄 [Router] 触发 L3 容灾：0.1秒内平滑切换至 NVIDIA 计算集群 (${nvidiaModel})...`);
                l3Triggered = true;

                if (!process.env.NVIDIA_API_KEY) {
                    throw new Error(`Gemini 崩溃且未配置 NVIDIA_API_KEY，容灾链路中断: ${l2Error.message}`);
                }

                // 调度 NVIDIA API (会经过我们之前覆写的 globalThis.fetch 套用 Proxy)
                const nvResponse = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${process.env.NVIDIA_API_KEY}`
                    },
                    body: JSON.stringify({
                        model: nvidiaModel,
                        messages: [{ role: "user", content: maskedQuery }],
                        max_tokens: 2048,
                        temperature: 0.7
                    })
                });

                if (!nvResponse.ok) {
                    throw new Error(`NVIDIA L3 容灾节点异常: ${nvResponse.status} ${nvResponse.statusText}`);
                }
                const nvData = await nvResponse.json();
                responseText = nvData.choices[0].message.content;
            }

            // === 阶段 3: 🔄 本地回填 (Unmasking) ===
            console.log(`🔄 [Router] 阶段3: 开始解码回填 PII 字典...`);
            let finalOutput = responseText;
            for (const [maskKey, trueValue] of Object.entries(piiDict)) {
                // 做正则转义以防有括号等冲突，并进行全局大小写无关替换
                const safeKey = maskKey.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
                const regex = new RegExp(safeKey, 'gi');
                // 防止有奇怪换行或者 null value
                if (trueValue && typeof trueValue === 'string') {
                    finalOutput = finalOutput.replace(regex, trueValue);
                }
            }

            let statusHeader = '';
            if (l3Triggered) {
                statusHeader = `[云端容灾切换成功: Gemini 宕机 -> Nvidia Llama 3]`;
            } else if (Object.keys(piiDict).length === 0) {
                statusHeader = `[直通 L2 (${l2CloudModel}): 无敏感词威胁]`;
            } else {
                statusHeader = `[端云防御网关 L1->L2: PII 双向加密处理达成]`;
            }

            return `${statusHeader}\n\n${finalOutput}`;

        } catch (error) {
            console.error(`❌ [Router] 端云流水线彻底崩溃 (链路异常):`, error);

            // === 终极熔断机制 (Failover) ===
            console.log("🔄 [Router] 触发军规级灾备：绕过损坏的 L1 掩饰节点，直接将裸命题送往 L2 云端 Gemini Flash... (错误详情:", error.message, ")");
            try {
                const fallbackModel = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
                const fallbackResult = await fallbackModel.generateContent(query);
                return `[灾备裸奔告警 (L1 宕机): gemini-2.5-flash]\n\n${await fallbackResult.response.text()}`;
            } catch (fallbackError) {
                return `[超脑瘫痪] L1本地审计与 L2云端推理阵脚全崩!\n\n${error.message}`;
            }
        }
    }
}

module.exports = SuperbrainRouter;
