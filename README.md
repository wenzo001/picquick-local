# 图片快工

自用的本地批量图片处理工具。压缩、改尺寸、转格式、重命名和打包均在浏览器完成。

使用 Node.js 24 运行 `npm ci && npm test && npm run build`，双击 `dist/index.html` 即可打开。首次构建会生成独立的签发配置和随机管理密码，请妥善备份 `private`，不要提交。管理页为 `dist` 中另一个 HTML 文件。

仅部署 `dist`，也可以只部署首页，保留本地管理页。GitHub Pages 测试需启用 Actions 并将 `private/owner.json` 内容设为仓库 Secret `PICQUICK_CONFIG`。不要上传密码。静态验签依赖设备时间，无法防止密钥分享或修改客户端。
