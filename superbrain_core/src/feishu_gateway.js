const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../config/feishu_credentials.env') });
const lark = require('@larksuiteoapi/node-sdk');
const WebSocket = require('ws');
const SuperbrainRouter = require('./superbrain_router');

// 0. 初始化核心路由
const llmRouter = new SuperbrainRouter();

// 1. 初始化飞书客户端
const client = new lark.Client({
    appId: process.env.FEISHU_APP_ID,
    appSecret: process.env.FEISHU_APP_SECRET,
    appType: lark.AppType.SelfBuild,
    domain: lark.Domain.Feishu,
});

console.log("🚀 [Feishu Gateway] 正在启动超脑飞书通讯层...");

// 2. 初始化 WebSocket 客户端（飞书长连接模式）
// 注意：实际的端点需要根据应用信息生成，这里我们使用事件分发器
const eventDispatcher = new lark.EventDispatcher({
    encryptKey: process.env.FEISHU_ENCRYPT_KEY
}).register({
    'im.message.receive_v1': async (data) => {
        const messageId = data.message.message_id;
        const chatId = data.message.chat_id;
        let content = "";

        try {
            const parsed = JSON.parse(data.message.content);
            content = parsed.text || "非文本消息";
        } catch (e) {
            content = data.message.content;
        }

        console.log(`\n📥 [收到飞书消息] 来自 Chat: ${chatId} | 截断内容: ${content.substring(0, 50)}`);

        // ==========================================
        // 超脑 LLM 路由器介入分析 & 真实调用 API
        // ==========================================
        let replyText = "";
        try {
            replyText = await llmRouter.processRequest(content);
        } catch (err) {
            replyText = `系统异常: ${err.message}`;
        }

        // 3. 回复消息给飞书用户
        try {
            await client.im.message.reply({
                path: { message_id: messageId },
                data: {
                    content: JSON.stringify({ text: replyText }),
                    msg_type: 'text',
                },
            });
            console.log(`📤 [回复成功] 消息ID: ${messageId}`);
        } catch (error) {
            console.error(`❌ [回复失败]`, error);
        }

        return { code: 0, msg: 'success' };
    }
});

// 3. 创建长连接 (WebSocket) 监听飞书服务端
const wsClient = new lark.WSClient({
    appId: process.env.FEISHU_APP_ID,
    appSecret: process.env.FEISHU_APP_SECRET,
    loggerLevel: 'error'
});

wsClient.start({
    eventDispatcher: eventDispatcher
});

console.log("✅ [Feishu Gateway] WebSocket 监听已启动。等待您的飞书消息...");
