import {defineConfig,devices} from "@playwright/test";

const existingPreview=process.env.PLAYWRIGHT_BASE_URL;
const baseURL=existingPreview||"http://localhost:3100";
const bundledChromium=process.env.SETRA_E2E_BUNDLED_CHROMIUM==="1";
export default defineConfig({testDir:"./tests/browser",fullyParallel:false,retries:0,workers:process.env.CI?2:undefined,use:{baseURL,...devices["Desktop Chrome"],channel:bundledChromium?undefined:"chrome"},webServer:existingPreview?undefined:{command:"pnpm dev --port 3100",url:baseURL+"/test-use-previous",reuseExistingServer:!process.env.CI,timeout:120_000}});
