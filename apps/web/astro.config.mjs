import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import node from "@astrojs/node";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

const envDir = fileURLToPath(new URL("../../", import.meta.url));

// https://astro.build/config

export default defineConfig({
  envDir,
  integrations: [react()],
  output: "server",
  // Ensure consistent URL handling to prevent redirect reloads
  trailingSlash: 'never',
  build: {
    format: 'file'
  },
  // Prefetch configuration - only prefetch on hover (more conservative)
  prefetch: {
    prefetchAll: false,
    defaultStrategy: 'hover',
  },
  adapter: node({
    mode: "standalone",
  }),
  devToolbar: {
    enabled: false,
  },
  vite: {
    plugins: [tailwindcss()],
    // CRITICAL: Force single React instance to prevent Error #321
    // This ensures all dependencies use the same React version
    resolve: {
      dedupe: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
      ],
    },
    // Pre-bundle common dependencies to reduce requests in development
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'nanostores',
        '@nanostores/react',
        '@supabase/supabase-js',
        'clsx',
        'tailwind-merge',
        'class-variance-authority',
        'sonner',
      ],
      // Force re-optimization when React-related packages change
      force: false,
    },
    // SSR configuration to ensure consistent React usage
    ssr: {
      noExternal: ['sonner', '@nanostores/react'],
    },
    server: {
      allowedHosts: ["mimente.online"],
      proxy: {
        "/api": {
          target: process.env.API_INTERNAL_URL || "http://localhost:3000",
          changeOrigin: true,
          rewrite: path => path.replace(/^\/api/, ""),
          configure: (proxy, _options) => {
            proxy.on("proxyRes", (proxyRes, req, _res) => {
              // Fix for "too many transfer encodings" error
              if (proxyRes.headers["transfer-encoding"] === "chunked") {
                delete proxyRes.headers["transfer-encoding"];
              }
            });
          },
        },
      },
      watch: {
        usePolling: true,
      },
    },
  },
});
