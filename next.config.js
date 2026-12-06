/**
 * @type {import('next').NextConfig}
 *
 * 本 fork（sanpinyuzi-sys/ziwei-doushu）部署到 GitHub Pages 的改动：
 * - output: 'export'：纯静态导出，Pages 只能托管静态文件。
 * - basePath '/ziwei-doushu'：项目页地址是 sanpinyuzi-sys.github.io/ziwei-doushu/。
 * - trailingSlash: true：导出为 /chart/index.html 这种目录形式，Pages 才能用干净 URL 访问。
 * 上游原仓库没有这三项（它走 Vercel 动态部署），同步上游时注意保留。
 */
const nextConfig = {
  transpilePackages: ['lunar-javascript'],
  output: 'export',
  basePath: '/ziwei-doushu',
  trailingSlash: true,
};

module.exports = nextConfig;
