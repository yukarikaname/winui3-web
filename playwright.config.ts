import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:5173",
  },
  retries: process.env.CI ? 1 : 0,
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], launchOptions: { args: ["--mute-audio"] } },
    },
    {
      name: "firefox",
      testIgnore: ["**/gallery.spec.ts", "**/shell.spec.ts", "**/items.spec.ts"],
      use: {
        ...devices["Desktop Firefox"],
        /* Firefox headless is the real binary and pipes media audio to CoreAudio, unlike
           Chromium's silent headless shell; the browser-wide volume scale zeroes it. */
        launchOptions: { firefoxUserPrefs: { "media.volume-scale": 0 } },
      },
    },
    {
      name: "webkit",
      testIgnore: ["**/gallery.spec.ts", "**/shell.spec.ts", "**/items.spec.ts"],
      use: { ...devices["Desktop Safari"] },
    },
  ],
  webServer: {
    command: "npm run dev -- --port 5173 --strictPort --host 127.0.0.1",
    url: "http://127.0.0.1:5173/tests/fixture.html",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
