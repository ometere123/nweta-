import {defineConfig} from "@playwright/test";
// PLAYWRIGHT_BASE_URL runs the suite against a hosted deployment instead of a local dev server.
// Locally the API origin is a placeholder that the specs mock; nothing reaches it.
const hosted=process.env.PLAYWRIGHT_BASE_URL;
export default defineConfig({testDir:"./tests",use:{baseURL:hosted||"http://localhost:3000"},
  webServer:hosted?undefined:{command:"npm run dev",url:"http://localhost:3000",reuseExistingServer:false,timeout:120_000,
    env:{NEXT_PUBLIC_API_URL:process.env.NEXT_PUBLIC_API_URL||"https://api.nweta.invalid"}},
  projects:[{name:"desktop",use:{viewport:{width:1440,height:900}}},{name:"mobile",use:{viewport:{width:390,height:844}}}]});
