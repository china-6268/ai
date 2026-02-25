#!/bin/bash
set -e
export https_proxy=http://127.0.0.1:7897 http_proxy=http://127.0.0.1:7897 all_proxy=socks5://127.0.0.1:7897
export npm_config_proxy=http://127.0.0.1:7897
export npm_config_https_proxy=http://127.0.0.1:7897

echo "[OpenCode Builder] 正在通过 ZIP 直链全速下载 v1.2.10 源码..."
cd ~/Documents/2026.2.23
curl -SL -o opencode.zip "https://github.com/anomalyco/opencode/archive/refs/tags/v1.2.10.zip"

echo "[OpenCode Builder] 下载完成，正在解压..."
unzip -q opencode.zip
mv opencode-1.2.10 opencode_src
rm opencode.zip

cd opencode_src
echo "[OpenCode Builder] 解压成功！正在安装 NPM 依赖..."
npm install

echo "[OpenCode Builder] 依赖全部安装完成！"
