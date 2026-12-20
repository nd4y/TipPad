"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");

function fixture() {
  const attach = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function () {
    return attach.call(this, { mode: "open" });
  };
  window.GM_getValue = (key, fallback) => JSON.parse(localStorage.getItem(key)) ?? fallback;
  window.GM_setValue = (key, value) => {
    if (window.failSpend && key === "sessionSpend.v1") {
      window.writeFailed = true;
      throw Error("storage fault");
    }
    localStorage.setItem(key, JSON.stringify(value));
  };
  if (!GM_getValue("roomProfiles.v1")) {
    GM_setValue("language.v1", "ru");
    const profile = {
      limit: 100,
      slots: Array.from({ length: 12 }, () => [40, "Test", 0]),
      patterns: [{ name: "Pair", line: "15;15", seconds: 1, repeat: 1 }, null, null, null],
    };
    GM_setValue("roomProfiles.v1", [
      ["alpha", profile],
      ["beta", profile],
    ]);
    GM_setValue("controls.v1", {
      limit: 100,
      strength: 0,
      request: true,
      confirm: true,
      stop: true,
    });
  }
  // Keep both clients focused to exercise mutual exclusion independently of blur.
  window.confirm = () => true;
  document.hasFocus = () => !window.unfocused;
  Object.defineProperty(document, "hidden", { value: false });
  Object.defineProperty(document, "visibilityState", { value: "visible" });
  window.addEventListener(
    "blur",
    (event) => {
      if (event.target === window && event.isTrusted) event.stopImmediatePropagation();
    },
    true,
  );
  document.addEventListener("visibilitychange", (event) => event.stopImmediatePropagation(), true);
  navigator.getGamepads = () => [
    {
      id: "Xbox Wireless Controller",
      connected: true,
      mapping: "standard",
      index: 0,
      buttons: Array.from({ length: 17 }, (_, i) => {
        const pressed = i === 0 && !!window.down;
        return { pressed, value: +pressed };
      }),
    },
  ];
  window.sent = [];
  window.opened = 0;
  const form = document.querySelector("form");
  document.querySelector("#sendTipButton").onclick = () => {
    window.opened++;
    form.parentElement.hidden = false;
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    // Deliberately never acknowledge a payment or change the balance.
    window.sent.push([+form.querySelector("input").value, GM_getValue("sessionSpend.v1", 0)]);
    form.parentElement.hidden = true;
  };
}

const spent = (page) => page.evaluate(() => GM_getValue("sessionSpend.v1", 0));
const sent = (page) => page.evaluate(() => window.sent);
const showing = (page, selector, hasText) => page.locator(selector).filter({ hasText }).waitFor();
async function load(page, room) {
  if (room) await page.goto("https://fixture.invalid/" + room + "/");
  else await page.reload();
  await page.evaluate(fixture);
  await page.addScriptTag({ path: path.join(__dirname, "TipPad.user.js") });
  await showing(page, "#mode", "ТЕСТ");
  await page.waitForTimeout(300);
}
async function arm(page) {
  await page.click("#arm");
  await showing(page, "#mode", "ТОКЕНЫ");
  await page.waitForTimeout(300); // Neutral controller after arming.
}
async function tap(page) {
  await page.evaluate(() => (window.down = true));
  await page.waitForTimeout(140);
  await page.evaluate(() => (window.down = false));
  await page.waitForTimeout(400);
}

async function test() {
  const browser = await chromium.launch({ executablePath: process.env.TIPPAD_BROWSER });
  try {
    const context = await browser.newContext({
      viewport: { width: 1050, height: 920 },
      serviceWorkers: "block",
    });
    context.setDefaultTimeout(5000);
    const errors = [];
    context.on("weberror", (error) => errors.push(error.error().message));
    await context.route("**/*", (route) => {
      const room = route
        .request()
        .url()
        .match(/^https:\/\/fixture\.invalid\/(alpha|beta)\/$/)?.[1];
      if (!room) return route.abort();
      const body =
        '<span data-testid="roomSubject-roomName">' +
        room +
        "</span>" +
        '<span data-testid="header-token-balance">500 tokens</span>' +
        '<button id="sendTipButton">open</button><div id="SplitModeTipCallout" hidden>' +
        '<form><input name="tip_amount" type="number" min="1" value="10">' +
        '<textarea class="tipMessageInput"></textarea><div class="sendTip">' +
        '<button type="submit">send</button></div></form></div>';
      return route.fulfill({ contentType: "text/html", body });
    });
    const a = await context.newPage();
    const b = await context.newPage();
    await load(a, "alpha");
    await load(b, "beta");
    await tap(a);
    assert.equal(await spent(a), 0);
    assert.equal(await a.evaluate(() => window.opened), 0);
    await arm(a);
    assert.ok(
      await a.evaluate(async () =>
        (await navigator.locks.query()).held.some(
          (lock) => lock.name === "TipPad.session.v1" && lock.mode === "exclusive",
        ),
      ),
    );
    await tap(a);
    assert.deepEqual(await sent(a), [[40, 40]]);

    await b.click("#session");
    await b.click("#resetSession");
    await showing(b, "#sessionError", /другой вкладке/);
    assert.equal(await spent(b), 40);
    await b.click("#closeSession");
    await b.click("#arm");
    await showing(b, "#status", /другой вкладке/);
    assert.equal(await b.innerText("#mode"), "ТЕСТ");
    assert.equal(await a.innerText("#mode"), "ТОКЕНЫ");
    await a.evaluate(() => {
      window.unfocused = true;
      window.dispatchEvent(new Event("blur"));
    });
    await showing(a, "#mode", "ТЕСТ");
    await b.waitForTimeout(300);
    assert.equal(await b.innerText("#mode"), "ТЕСТ", "a failed request must not be queued");
    await arm(b);
    await showing(b, "#budget", /Осталось 60/);
    await tap(b);
    assert.deepEqual(await sent(b), [[40, 80]]);
    await b.waitForTimeout(1000); // Past the normal single-tip cooldown.
    await tap(b);
    await showing(b, "#status", /лимит/i);
    assert.equal(await spent(b), 80);
    assert.deepEqual(await sent(b), [[40, 80]]);

    await load(b);
    await showing(b, "#budget", /Осталось 20/);
    await b.click("#seriesTab");
    await arm(b);
    await tap(b);
    await showing(b, "#status", /лимит/i);
    assert.equal(await b.evaluate(() => window.opened), 0, "reject the whole 15 + 15 series");
    assert.equal(await spent(b), 80);
    if ((await b.innerText("#mode")) === "ТОКЕНЫ") await b.click("#arm");

    await b.click("#singleTab");
    await b.click("#session");
    await b.fill("#sessionLimit", "120");
    await b.click("#saveSession");
    await showing(b, "#budget", /Осталось 40/);
    assert.equal(await spent(b), 80);
    await b.click("#session");
    await b.click("#resetSession");
    await b.waitForFunction(() => GM_getValue("sessionSpend.v1") === 0);
    await b.click("#closeSession");
    await showing(b, "#budget", /Осталось 120/);
    // A claim replaced by a different host must fail even if the native lock
    // is still held. An expired claim can be reclaimed without resetting spend.
    await arm(b);
    await b.evaluate(() =>
      GM_setValue("sessionOwner.v1", { id: "another", until: Date.now() + 12000 }),
    );
    await showing(b, "#mode", "ТЕСТ");
    await tap(b);
    assert.deepEqual(await sent(b), []);
    await b.evaluate(() =>
      GM_setValue("sessionOwner.v1", { id: "expired", until: Date.now() - 1 }),
    );
    await arm(b);
    await b.click("#arm");
    await showing(b, "#mode", "ТЕСТ");
    await b.evaluate(() => (window.failSpend = true));
    await arm(b);
    await tap(b);
    await b.waitForFunction(() => window.writeFailed);
    await showing(b, "#mode", "ТЕСТ");
    assert.deepEqual(await sent(b), []);
    assert.equal(await spent(b), 0);
    await load(b);
    await b.click("#session");
    await b.fill("#sessionLimit", "40");
    await b.click("#saveSession");
    await showing(b, "#budget", /Осталось 40/);
    await arm(b);
    await tap(b);
    assert.deepEqual(await sent(b), [[40, 40]]);
    await showing(b, "#budget", /Осталось 0 из 40/);
    assert.equal(await b.innerText("#mode"), "ТЕСТ", "stop sending at the exact cap");
    await b.click("#session");
    await b.evaluate(() => (window.confirm = () => false));
    await b.click("#resetSession");
    assert.equal(await spent(b), 40, "reset needs consent");
    await b.click("#closeSession");
    await b.click("#arm");
    await showing(b, "#status", /лимит/i);
    assert.equal(await b.innerText("#mode"), "ТЕСТ");
    await b.evaluate(() => {
      window.confirm = () => true;
      Object.defineProperty(navigator, "locks", { value: undefined });
      GM_setValue("sessionSpend.v1", 0);
    });
    await b.click("#arm");
    await showing(b, "#status", /блокировку вкладок/i);
    assert.equal(await b.innerText("#mode"), "ТЕСТ");
    assert.deepEqual(errors, []);
    console.log("Session controls passed");
  } finally {
    await browser.close();
  }
}

test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
