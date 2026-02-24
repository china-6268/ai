# HP 算力节点 (A5500 16G) L1 脱敏网关部署全景复盘与实施案

## 1. 方案复盘与反思 (Plan & Reflection)

**原始设想：** 在宿主机直接使用 `pip` 或 `venv` 安装大模型生态。
**反思致命缺陷：**
1. 大模型推理框架（尤其是 `vLLM` 核心引擎和量化插件 `AutoAWQ`）对底层 C++（GCC 版本）和 CUDA 工具链（nvcc 版本）的对齐要求达到了苛刻变态的地步。
2. HP 节点上刚更新了系统驱动 `580.126.20`，如果走原生 `apt/pip` 体系，极易陷入宿主机 CUDA 缺失或动态链接库 (so 库) 冲突的“依赖地狱”。
3. 之前创建的 `venv` 纯粹只是一个“包隔离层”，它根本无法隔离底层的 C 运行环境，等于穿了件防弹衣却没有戴头盔。

## 2. 优化重构方案 (Optimized Strategy)

**核心指导思想：【集装箱化隔离 + 国内源高速加持】**

1. **废弃轻隔离**：抹除残余的 `venv`。
2. **基建：Miniconda3**。静默下发 Miniconda 安装脚本。利用它打造出自带独立底层 C/C++ 依赖和隔离文件系统的独立生态位环境。
3. **版本选型：Python 3.11**。如前文分析，这是 2026 年针对 PyTorch 和 vLLM 量化插件编译成功率最高、预编译 Wheels 轮子最全的版本。
4. **引擎：vLLM 最新版**。用目前业界公认吞吐量最高、显存碎片压缩最极致的框架接管 Qwen2.5-7B-AWQ 的运行。
5. **服务化**：利用 `systemd`（或 `pm2` / `tmux`）将它包装成稳定的后台驻留进程，在后台释放 `/v1/chat/completions` 标准 OpenAI API，以便飞书的 `router` 无缝调用。

---

## 3. SSH 逐层实施步骤 (Execution Steps)

*(以下流程将由代码自动化顺次通过 SSH 丢入 192.168.3.22 终端执行)*

### Step 1: 部署底层隔离池 (Miniconda)
使用清华镜像无感拉取 Linux 64 位 Miniconda 最新版，静默安装于 `~/miniconda3`。并写入 `.bashrc` 初始化环境变量配置。

### Step 2: 浇筑 L1 超脑核心运行环境 (`superbrain-l1`)
指令：`conda create -n superbrain-l1 python=3.11 -y`
在独立的沙盒中准备好 3.11 运行底座。

### Step 3: 配置高速管道与核心武器库装载
配置清华/阿里源保证网络狂飙。
通过 pip 拉取 `vllm`、`autoawq`、`transformers` 以及处理 OpenAI 并发的请求库。

### Step 4: 拉起点阵雷达 (API 服务试运行)
校验 Qwen2.5-AWQ 模型完整性，尝试使用 vLLM 引擎通过 `python3 -m vllm.entrypoints.openai.api_server` 测试端口监听。脱敏过滤网关正式接单。
