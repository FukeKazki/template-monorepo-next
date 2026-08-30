/** @type {import('next').NextConfig} */
const nextConfig = {
  cacheComponents: true,
  reactCompiler: true,
  typedRoutes: true,
  transpilePackages: ["@repo/schema"],
};

export default nextConfig;
