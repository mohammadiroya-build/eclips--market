export default {
  output: "export",
  trailingSlash: true,
  pageExtensions: ["tsx", "jsx"],
  experimental: { cpus: 2 },
  images: { unoptimized: true },
  webpack(config) {
    config.experiments = { ...config.experiments, asyncWebAssembly: true };
    // Keep TFHE's runtime-managed worker and browser WASM imports intact.
    return config;
  },
};
