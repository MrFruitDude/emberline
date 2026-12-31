// Drives headless Chromium over its own protocol, for screenshots and checks of the page.
// No packages: Node has a WebSocket client.
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const wait = ms => new Promise(r => setTimeout(r, ms));

export async function browser() {
  const dir = await mkdtemp(join(tmpdir(), "look-"));
  const child = spawn("chromium", ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-first-run", "--hide-scrollbars", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--force-color-profile=srgb", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  process.once("exit", () => child.kill());
  const url = await new Promise(done => { let s = ""; child.stderr.on("data", d => { const m = /ws:\/\/\S+/.exec(s += d); if (m) done(m[0]); }); });
  const ws = new WebSocket(url);
  await new Promise(r => ws.addEventListener("open", r));
  let n = 0;
  const calls = new Map(), hears = new Set();
  ws.addEventListener("message", e => {
    const m = JSON.parse(e.data);
    if (m.id) { const c = calls.get(m.id); calls.delete(m.id); m.error ? c.no(new Error(m.error.message)) : c.ok(m.result); } else for (const h of hears) h(m);
  });
  const call = (method, params = {}, sessionId) => new Promise((ok, no) => { calls.set(++n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });

  return {
    async page(address, { width = 390, height = 844, scale = 2, theme = "light", touch = width < 800, reduced = false } = {}) {
      const { targetId } = await call("Target.createTarget", { url: "about:blank" });
      const { sessionId } = await call("Target.attachToTarget", { targetId, flatten: true });
      const c = (m, p) => call(m, p, sessionId);
      const problems = [], loaded = [];
      hears.add(m => {
        if (m.sessionId !== sessionId) return;
        if (m.method === "Runtime.exceptionThrown") problems.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
        if (m.method === "Log.entryAdded" && m.params.entry.level === "error") problems.push(`${m.params.entry.text} ${m.params.entry.url ?? ""}`);
        if (m.method === "Network.responseReceived") loaded.push({ id: m.params.requestId, url: m.params.response.url, at: Date.now() });
        if (m.method === "Network.loadingFinished") { const l = loaded.find(l => l.id === m.params.requestId); if (l) l.bytes = m.params.encodedDataLength; }
      });
      for (const d of ["Page", "Runtime", "Log", "Network"]) await c(`${d}.enable`);
      await c("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: touch });
      if (touch) await c("Emulation.setTouchEmulationEnabled", { enabled: true });
      await c("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }, { name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" }] });
      await c("Page.navigate", { url: address });
      await wait(1800);
      const run = async code => { const r = await c("Runtime.evaluate", { expression: code, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? "failed"); return r.result.value; };
      // Rows that were off the screen get their real height once they are near it, so it scrolls twice.
      const middle = css => run(`(async () => { const e = document.querySelector(${JSON.stringify(css)}); if (!e) throw new Error("not on the page: " + ${JSON.stringify(css)}); for (const _ of [1, 2]) { e.scrollIntoView({ block: "center" }); await new Promise(done => setTimeout(done, 40)); } const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height]; })()`);
      const mouse = (type, x, y, more = {}) => c("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, ...more });
      return {
        call: c, run, problems, loaded, middle,
        async tap(css) { const [x, y] = await middle(css); await mouse("mousePressed", x, y); await mouse("mouseReleased", x, y); await wait(900); },
        async drag(css, dx, dy, { steps = 12, hold = false } = {}) {
          const [x, y] = await middle(css);
          await mouse("mousePressed", x, y);
          for (let i = 1; i <= steps; i++) { await mouse("mouseMoved", x + dx * i / steps, y + dy * i / steps); await wait(16); }
          if (!hold) await mouse("mouseReleased", x + dx, y + dy);
        },
        async key(key, code = key, keyCode = 0) { for (const type of ["keyDown", "keyUp"]) await c("Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode: keyCode }); await wait(80); },
        async shot(path, { full = false } = {}) {
          let clip;
          if (full) {
            const h = await run("document.documentElement.scrollHeight");
            await c("Emulation.setDeviceMetricsOverride", { width, height: h, deviceScaleFactor: scale, mobile: touch });
            await wait(900);
            clip = undefined;
          }
          const { data } = await c("Page.captureScreenshot", { format: "png", clip });
          await writeFile(path, Buffer.from(data, "base64"));
          if (full) { await c("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: touch }); await wait(200); }
        },
        close: () => call("Target.closeTarget", { targetId }),
      };
    },
    async close() { ws.close(); child.kill(); await new Promise(r => child.once("exit", r)); await rm(dir, { recursive: true, force: true, maxRetries: 5 }); },
  };
}
