import nextJest from "next/jest.js";

const criar = nextJest({ dir: "./" });

const base = { clearMocks: true, restoreMocks: true };

const configuracao = async () => ({
  projects: [
    await criar({
      ...base,
      displayName: "node",
      testEnvironment: "node",
      testMatch: ["<rootDir>/tests/**/*.test.ts"],
    })(),
    await criar({
      ...base,
      displayName: "dom",
      testEnvironment: "jsdom",
      setupFilesAfterEnv: ["<rootDir>/tests/setup-dom.ts"],
      testMatch: ["<rootDir>/tests/**/*.test.tsx"],
    })(),
  ],
});

export default configuracao;
