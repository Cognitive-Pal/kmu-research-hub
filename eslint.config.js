import { tanstackConfig } from "@tanstack/eslint-config"

export default [
  ...tanstackConfig,
  {
    ignores: [
      "eslint.config.js",
      "src/routeTree.gen.ts",
      "dist/**",
      ".wrangler/**",
      "design/**",
      "worker-configuration.d.ts",
    ],
  },
  {
    // Browser-reachable code never touches the database or server modules.
    files: [
      "src/domain/**",
      "src/components/**",
      "src/routes/**",
      "src/features/**",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: ["pg", "drizzle-orm*", "node:*", "@/server/*"] },
      ],
    },
  },
  {
    // Server functions import server code dynamically inside handlers only.
    files: [
      "src/features/**/*.functions.ts",
      "src/features/shared/middleware.ts",
    ],
    rules: { "no-restricted-imports": "off" },
  },
]
