const fs = require("fs");
const http = require("http");

function request(method, url) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method }, (res) => {
      let body = "";
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => resolve({ status: res.statusCode, body }));
    });
    req.on("error", reject);
    req.end();
  });
}

function requestJson(method, url) {
  return request(method, url).then((res) => {
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`HTTP ${res.status} for ${url}: ${res.body.slice(0, 180)}`);
    }
    return JSON.parse(res.body);
  });
}

async function main() {
  const mobile = process.argv.includes("--mobile");
  const screenshot = process.argv.includes("--screenshot");
  const baseUrlArg = process.argv.find((arg) => arg.startsWith("--url="));
  const pageUrl = baseUrlArg ? baseUrlArg.slice("--url=".length) : "http://127.0.0.1:5000/showcase-game/";

  const pageResponse = await request("GET", pageUrl);
  if (pageResponse.status !== 200 || !pageResponse.body.includes("雪线回声")) {
    throw new Error(`Unexpected page response: ${pageResponse.status}`);
  }

  const target = await requestJson("PUT", `http://127.0.0.1:9333/json/new?${pageUrl}`);
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  let requestId = 0;
  const pending = new Map();

  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    }
  };

  await new Promise((resolve) => { socket.onopen = resolve; });

  const send = (method, params = {}) => new Promise((resolve) => {
    const id = ++requestId;
    pending.set(id, resolve);
    socket.send(JSON.stringify({ id, method, params }));
  });

  const evaluate = async (expression) => {
    const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.result.value;
  };

  const json = async (expression) => JSON.parse(await evaluate(`JSON.stringify(${expression})`));
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const waitFor = async (expression, timeout = 6000) => {
    const started = Date.now();
    while (Date.now() - started < timeout) {
      if (await evaluate(expression)) return true;
      await wait(120);
    }
    return false;
  };

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Network.setCacheDisabled", { cacheDisabled: true });
  await send("Emulation.setDeviceMetricsOverride", mobile
    ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }
    : { width: 1440, height: 960, deviceScaleFactor: 1, mobile: false });
  await waitFor(`document.querySelector("#scene-image").complete && document.querySelector("#scene-image").naturalWidth > 0`);

  const initial = await json(`{
    title: document.title,
    bodyText: document.body.innerText,
    imageReady: document.querySelector("#scene-image").complete && document.querySelector("#scene-image").naturalWidth > 0,
    start: document.querySelector("#start-button").textContent.trim(),
    bodyWidth: document.body.scrollWidth,
    viewport: window.innerWidth,
    topHudHeight: Math.round(document.querySelector(".top-hud").getBoundingClientRect().height),
    visibleOverlays: [...document.querySelectorAll("[data-overlay]")].filter((el) => getComputedStyle(el).display !== "none" && getComputedStyle(el).visibility !== "hidden").length
  }`);
  const hudLimit = mobile ? 130 : 80;
  if (!initial.title.includes("雪线回声") || /CALLING|呼唤|purple|violet|紫色/i.test(initial.bodyText) || !initial.imageReady || initial.start !== "进入舞厅" || initial.bodyWidth > initial.viewport + 2 || initial.topHudHeight > hudLimit) {
    throw new Error(`Unexpected initial state: ${JSON.stringify(initial)}`);
  }

  await evaluate(`document.querySelector("#start-button").click()`);
  await wait(450);
  await evaluate(`document.querySelector("#panel-actions .primary-action").click()`);
  await wait(260);
  await evaluate(`document.querySelector("#panel-actions .primary-action").click()`);
  await wait(120);

  const rhythm = await json(`{
    mode: document.querySelector("#game").dataset.mode,
    rhythmVisible: !document.querySelector("#rhythm-panel").hidden,
    panelRect: (() => { const r = document.querySelector("#rhythm-panel").getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) }; })(),
    centerCover: (() => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const center = { left: vw * .2, right: vw * .8, top: vh * .18, bottom: vh * .72 };
      return [...document.querySelectorAll("[data-overlay]")].reduce((sum, el) => {
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return sum;
        const r = el.getBoundingClientRect();
        const x = Math.max(0, Math.min(center.right, r.right) - Math.max(center.left, r.left));
        const y = Math.max(0, Math.min(center.bottom, r.bottom) - Math.max(center.top, r.top));
        return sum + x * y;
      }, 0);
    })()
  }`);
  if (rhythm.mode !== "rhythm" || !rhythm.rhythmVisible || rhythm.centerCover > 1000) {
    throw new Error(`Unexpected rhythm state: ${JSON.stringify(rhythm)}`);
  }

  for (let index = 0; index < 8; index += 1) {
    await waitFor(`(() => {
      const cursor = document.querySelector(".beat-cursor").getBoundingClientRect();
      const zone = document.querySelector(".beat-zone").getBoundingClientRect();
      const center = (cursor.left + cursor.right) / 2;
      return center >= zone.left + zone.width * .25 && center <= zone.right - zone.width * .25;
    })()`);
    await evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true }))`);
    await wait(260);
    const scoreNow = await evaluate(`document.querySelector("#sync-score").textContent.trim()`);
    if (scoreNow === "3 / 3") break;
  }
  await wait(800);

  const afterSync = await json(`{
    title: document.querySelector("#scene-title").textContent.trim(),
    videoActive: document.querySelector("#scene-video").classList.contains("active"),
    score: document.querySelector("#sync-score").textContent.trim(),
    routeCount: document.querySelectorAll("#route-list li").length
  }`);
  if (!afterSync.title.includes("地铁回波") || !afterSync.videoActive || afterSync.score !== "3 / 3" || afterSync.routeCount < 4) {
    throw new Error(`Unexpected after-sync state: ${JSON.stringify(afterSync)}`);
  }

  await evaluate(`document.querySelector("#panel-actions .primary-action").click()`);
  await wait(350);
  const branch = await json(`{
    mode: document.querySelector("#game").dataset.mode,
    choices: [...document.querySelectorAll(".choice-button")].map((item) => item.textContent.trim()),
    bodyWidth: document.body.scrollWidth,
    viewport: window.innerWidth
  }`);
  if (branch.mode !== "choice" || branch.choices.length !== 3 || !branch.choices.join("").includes("进入末班地铁") || branch.bodyWidth > branch.viewport + 2) {
    throw new Error(`Unexpected branch state: ${JSON.stringify(branch)}`);
  }

  await evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "2", bubbles: true }))`);
  await wait(500);
  const ending = await json(`{
    title: document.querySelector("#scene-title").textContent.trim(),
    routeText: document.querySelector("#route-list").innerText,
    restart: [...document.querySelectorAll("#panel-actions button")].some((item) => item.textContent.trim() === "重新开始")
  }`);
  if (!ending.title.includes("末班车名单") || !ending.routeText.includes("达成结局") || !ending.restart) {
    throw new Error(`Unexpected ending state: ${JSON.stringify(ending)}`);
  }

  await evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "h", bubbles: true }))`);
  await wait(420);
  const hidden = await json(`{
    hidden: document.querySelector("#game").classList.contains("ui-hidden"),
    buttonText: document.querySelector("#ui-toggle").textContent.trim(),
    storyOpacity: getComputedStyle(document.querySelector("#story-panel")).opacity,
    topOpacity: getComputedStyle(document.querySelector(".top-hud")).opacity,
    buttonPointer: getComputedStyle(document.querySelector("#ui-toggle")).pointerEvents
  }`);
  if (!hidden.hidden || hidden.buttonText !== "显示界面" || Number(hidden.storyOpacity) > 0.02 || hidden.topOpacity === "0" || hidden.buttonPointer !== "auto") {
    throw new Error(`Unexpected hidden-ui state: ${JSON.stringify(hidden)}`);
  }

  await evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "l", bubbles: true }))`);
  await wait(120);
  const route = await json(`{
    open: document.querySelector("#route-drawer").classList.contains("open"),
    count: document.querySelectorAll("#route-list li").length
  }`);
  if (!route.open || route.count < 6) {
    throw new Error(`Unexpected route drawer: ${JSON.stringify(route)}`);
  }

  if (screenshot) {
    const capture = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    const name = mobile ? "check-mobile.png" : "check-desktop.png";
    fs.writeFileSync(`${__dirname}/${name}`, Buffer.from(capture.result.data, "base64"));
  }

  console.log(JSON.stringify({ ok: true, viewport: mobile ? "390x844" : "1440x960", initial, rhythm, afterSync, branch, ending, hidden, route }, null, 2));
  await send("Emulation.clearDeviceMetricsOverride");
  socket.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
