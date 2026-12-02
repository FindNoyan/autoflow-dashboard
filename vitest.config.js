import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Globals on: besides the shorter test files, this is what lets
    // React Testing Library auto-clean up the DOM between tests
    // (it hooks into the global afterEach).
    globals: true,
    // Node is the default environment: the pure helpers under
    // lib/workflows and the data module need no DOM. Component tests
    // opt into jsdom with a `// @vitest-environment jsdom` comment
    // at the top of the file.
    include: ["**/*.test.{js,jsx}"],
  },
});
