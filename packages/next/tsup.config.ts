import { defineConfig } from "tsup";

const shared = {
    format: ["esm" as const],
    dts: true,
    sourcemap: true,
    target: "es2022",
    external: ["react", "next", "@novacore-ecosystem/frontend-foundation"],
};

export default defineConfig([
    {
        ...shared,
        entry: {
            "server/index": "src/server/index.ts",
            "middleware/index": "src/middleware/index.ts",
            "session/index": "src/session/index.ts",
        },
    },
    {
        ...shared,
        entry: { "client/index": "src/client/index.ts" },
        banner: { js: '"use client";' },
    },
]);
