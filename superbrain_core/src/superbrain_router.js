const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../config/skills_secrets.env') });
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { ProxyAgent, setGlobalDispatcher } = require('undici');

// 使用 undici 拦截全局 Node.js 原生 fetch，强制走挂接的 Clash 代理 (端口: 7897)
const proxyAgent = new ProxyAgent('http://127.0.0.1:7897');
setGlobalDispatcher(proxyAgent);

class SuperbrainRouter {
    constructor() {
        // 初始化 Gemini 客户端 (fetch 会自动走全局 dispatcher)
        this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

        // 当前可用的 Gemini 官方模型映射
        this.models = {
            FAST: 'gemini-2.5-flash',  // 适合普通聊天、日常问答
            HEAVY: 'gemini-2.5-pro',   // 适合深度代码分析、复杂上下文
            DEEP: 'gemini-2.5-pro'     // 目前分配给 2.5 Pro
        };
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

        // 3. 默认回退到极速模型 (Gemini Flash)
        console.log("⚡ [Router] 属于高频敏捷请求，分配给 Gemini Flash...");
        return this.models.FAST;
    }

    /**
     * 真实调用 Google Gemini API 处理请求
     */
    async processRequest(query) {
        const selectedModel = this.sniffIntention(query);

        try {
            console.log(`🌐 [Router] 正在请求 Google AI Studio API (模型: ${selectedModel})...`);
            const model = this.genAI.getGenerativeModel({ model: selectedModel });
            const result = await model.generateContent(query);
            const responseText = await result.response.text();

            return `[超脑引擎: ${selectedModel}]\n\n${responseText}`;
        } catch (error) {
            console.error("❌ [Router] Gemini API 调用失败:", error);
            return `[超脑崩溃] 无法连接到大模型神经元: ${error.message}`;
        }
    }
}

module.exports = SuperbrainRouter;
