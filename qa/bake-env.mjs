// Bakes the bay's own IBL: node qa/bake-env.mjs [size]  (needs `npm run dev` on 5173 and a display)
// Opens the app on WebGL2, frames the bay overview with covers closed and the environment visible, renders a cube
// probe of the static bay from eye height at the bay centre and writes public/env/fab_bay.env.
import { chromium } from "playwright";
import fs from "node:fs";
const size = Number(process.argv[2] ?? 256);
const out = "public/env/fab_bay.env";
const browser = await chromium.launch({ channel: "chrome", headless: false, args: ["--ignore-gpu-blocklist", "--window-size=1280,800"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); if (m.text().startsWith("[bake]")) console.log(m.text()); });
page.on("pageerror", (e) => errors.push(e.message));
await page.goto("http://localhost:5173/?renderer=webgl2&env=studio");
await page.waitForFunction(() => window.__pecvdTwin && window.__pecvdTwin.isReady(), null, { timeout: 90000 });
await page.evaluate(() => {
  const st = window.__pecvdTwin.store.getState();
  st.setOverview(true);
  st.setViewMode("assembled");
  if (st.setCoverMode) st.setCoverMode("closed");
  if (st.setEnvironment) st.setEnvironment({ visible: true, ceiling: true, walls: true });
  st.setQualityPreset("high");
});
await page.waitForTimeout(2500);
const b64 = await page.evaluate((s) => window.__pecvdTwin.bakeBayEnv(s), size);
const buf = Buffer.from(b64, "base64");
const magic = [0x86, 0x16, 0x87, 0x96, 0xf6, 0xd6, 0x96, 0x36];
if (!magic.every((b, i) => buf[i] === b)) throw new Error("bake did not produce a Babylon .env");
fs.mkdirSync("public/env", { recursive: true });
fs.writeFileSync(out, buf);
console.log("wrote", out, buf.length, "bytes; page errors:", errors.length ? errors : 0);
await browser.close();
