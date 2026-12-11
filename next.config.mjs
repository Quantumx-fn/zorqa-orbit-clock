/** Static export. Set NEXT_PUBLIC_BASE_PATH when hosting under a sub path (GitHub Pages without a custom domain). */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  basePath,
  reactStrictMode: true,
};

export default nextConfig;
