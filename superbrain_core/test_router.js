const SuperbrainRouter = require('./src/superbrain_router');

async function test() {
    console.log("Starting test...");
    const router = new SuperbrainRouter();
    try {
        const result = await router.processRequest("我司本月营业额为500万，核心重点突破的大客户是苹果公司。这边的直接负责人叫张三。请根据这段简报，提炼出3条商业核心发力点。");
        console.log("\n--- Final Output ---\n");
        console.log(result);
    } catch (e) {
        console.error("Test failed:", e);
    }
}

test();
