"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
const { version } = require("./package.json");

// Exercise the real shadow panel, keyboard, scrolling and gamepad loop on a local fixture.
function setup({ lang, empty, scale, version }) {
  const attach = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function () {
    if (this.localName === "lvs-content-ui") return attach.call(this, { mode: "open" });
    return (window.panel = attach.call(this, { mode: "open" }));
  };
  const profile = {
    limit: 15,
    slots: [2, 15, 50, 100, 44, 88, 99, 111, 222, 500, 1000, 2999].map((n, i) => [
      n,
      "Effect " + i,
      i + 1,
    ]),
  };
  const store = {
    "language.v1": lang,
    "roomProfiles.v1": empty ? [] : [["sample_room", profile]],
    "panelView.v1": { compact: empty, scale, fullscreen: true },
  };
  window.GM_getValue = (key, fallback) => structuredClone(store[key] ?? fallback);
  window.GM_setValue = (key, value) => {
    store[key] = structuredClone(value);
  };
  window.GM_info = { script: { version } };
  window.pad = {
    index: 0,
    connected: true,
    mapping: "standard",
    id: "Xbox Elite 2",
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })),
  };
  navigator.getGamepads = () => (empty ? [] : [window.pad]);
  window.requests = [];
  const chat = document.querySelector("textarea");
  document.querySelector('[data-testid="send-button"]').onclick = () => {
    requests.push(chat.value);
    chat.value = "";
  };
}

async function test(page) {
  const errors = [];
  page.setDefaultTimeout(4500);
  page.on("pageerror", (err) => errors.push(err.message));
  const url = "https://fixture.invalid/sample_room/";
  await page.route("**/*", (route) =>
    route.request().url() === url
      ? route.fulfill({
          contentType: "text/html",
          body: '<span data-testid="roomSubject-roomName">sample_room</span><span data-testid="header-token-balance">500 tokens</span><div class="ChatTabContents"><div class="inputDiv"><textarea data-testid="chat-input"></textarea><button data-testid="send-button" type="button">Send</button></div></div>',
        })
      : route.abort(),
  );
  async function load(lang, width, height, { empty = false, scale = 100 } = {}) {
    await page.setViewportSize({ width, height });
    await page.goto(url);
    await page.evaluate(setup, { lang, empty, scale, version });
    await page.addScriptTag({ path: path.join(__dirname, "TipPad.user.js") });
    await page.waitForSelector("#tabs");
    await page.waitForTimeout(240);
  }
  const main = page.locator("main");
  const click = (id) => page.click("#" + id);
  const tab = async (id) =>
    assert.deepEqual(
      await page
        .locator("#tabs [aria-pressed=true]")
        .evaluateAll((nodes) => nodes.map((n) => n.id)),
      [id],
    );
  const focus = async (id) => assert.equal(await page.evaluate(() => panel.activeElement?.id), id);
  const noTips = async () => assert.deepEqual(await page.evaluate(() => requests), []);
  const fits = async () => {
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    assert(await main.evaluate((el) => el.scrollWidth <= el.clientWidth));
  };
  async function visible(id) {
    await fits();
    const info = await page.locator("#" + id).evaluate((node) => {
      const root = node.getRootNode();
      const top = root.querySelector("header").getBoundingClientRect().bottom;
      const main = root.querySelector("main").getBoundingClientRect();
      const rect = node.getBoundingClientRect();
      const hit = root.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
      return {
        inside:
          rect.width > 0 &&
          rect.top >= top - 1 &&
          rect.bottom <= main.bottom + 1 &&
          rect.bottom <= innerHeight + 1,
        hit: node.contains(hit),
        target: hit?.id,
        top,
        y: rect.y,
        end: rect.bottom,
        bottom: main.bottom,
      };
    });
    assert(info.inside && info.hit, id + " " + JSON.stringify(info));
  }
  for (const lang of ["en", "ru"]) {
    await load(lang, 320, 500, { empty: true });
    await visible("setupRoom");
    await click("toysTab");
    await click("toysTab");
    await tab("padTab");
    assert.match(await page.innerText("#status"), /No profile|Нет профиля/);
    await click("setupRoom");
    await focus("name");
    assert.equal(await page.inputValue("#name"), "sample_room");
    await page.keyboard.press("Escape");
    await focus("setupRoom");
    await click("setupRoom");
    await page.fill("#limit", "7");
    await page.keyboard.press("Escape");
    await focus("back");
    assert.equal(await page.inputValue("#limit"), "7");
    await click("save");
    await visible("grid");
    assert(await page.isDisabled("#arm"));
    await noTips();

    await load(lang, 1280, 720);
    await tab("padTab");
    await visible("arm");
    await visible("settings");
    await click("devices");
    await page.keyboard.press("Escape");
    await focus("devices");
    await click("session");
    await page.keyboard.press("Escape");
    await focus("session");
    await click("view");
    await page.keyboard.press("Escape");
    await focus("view");
    await click("padPulseTab");
    await visible("pulseCost");
    await visible("padStartHelp");
    await click("mouseTab");
    await tab("mouseTab");
    await click("pulseTab");
    await visible("startPulse");
    assert(await page.isVisible("#moreEffects"));
    await click("batchToggle");
    await click("pulseInfinite");
    await click("pulseTimed");
    assert.equal(await page.getAttribute("#pulseTimed", "aria-pressed"), "true");
    assert.equal(await page.locator("#pulseModes [aria-pressed=true]").count(), 1);
    await page.locator('#mouseGrid [data-amount="15"]').click();
    assert.match(await page.innerText("#status"), /Effect 1.*15/);
    // A changed menu can replace the selected rule in practice. The highlighted
    // effect, the price line and the total must refer to the same new selection.
    await page.evaluate(() => {
      const host = document.body.appendChild(document.createElement("lvs-content-ui"));
      const shadow = Element.prototype.attachShadow.call(host, { mode: "open" });
      shadow.innerHTML =
        '<section class="tip-widget" hidden><div class="tip-widget__title"><b>sample_room</b></div>' +
        '<div class="tip-widget__rule"><b class="tip-widget__rule-main">3</b><span class="tip-widget__rule-sub">Gentle · 1s</span></div>' +
        '<div class="tip-widget__rule"><b class="tip-widget__rule-main">7</b><span class="tip-widget__rule-sub">Powerful · 3s</span></div></section>';
    });
    const picked = page.locator("#mouseGrid [aria-pressed=true]");
    await picked.filter({ hasText: /Gentle/ }).waitFor();
    assert.match(await page.innerText("#status"), /Gentle.*3/);
    assert.match(await page.innerText("#pulseCost"), /3 × 5 = 15/);
    await click("padTab");
    await click("padPulseTab");
    await page.locator('#mouseGrid [data-amount="7"]').click();
    await page
      .locator("lvs-content-ui .tip-widget__rule-main")
      .last()
      .evaluate((el) => (el.textContent = "8"));
    await picked.filter({ hasText: /Gentle/ }).waitFor();
    assert.match(await page.innerText("#status"), /Gentle.*3 × 5 = 15/);
    await click("mouseTab");
    await page.setViewportSize({ width: 320, height: 480 });
    await fits();
    await click("pulseInfinite");
    await click("startPulse");
    await page.waitForSelector("#halt");
    await visible("halt");
    await main.evaluate((el) => (el.scrollTop = el.scrollHeight));
    await visible("freeze");
    await click("halt");
    await noTips();
  }
  await load("en", 670, 380, { scale: 130 });
  await click("arm");
  await click("confirmLive");
  await page.locator("#mode").filter({ hasText: "LIVE" }).waitFor();
  await page.waitForTimeout(250);
  await main.evaluate((el) => (el.scrollTop = el.scrollHeight));
  const key = async (id, on) =>
    page.evaluate(
      ([id, pressed]) => {
        pad.buttons[id] = { pressed, value: Number(pressed) };
      },
      [id, on],
    );
  await key(2, true);
  await page.waitForTimeout(105);
  await key(2, false);
  await page
    .locator("#status")
    .filter({ hasText: /50 tokens.*Tap/ })
    .waitFor();
  await visible("status");
  await main.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await visible("status");
  await click("toysTab");
  await tab("toysTab");
  assert.equal(await page.innerText("#mode"), "TEST");
  assert(await page.isHidden("#arm"));
  await key(4, true);
  await key(10, true);
  await page.waitForTimeout(1400);
  assert(await page.isHidden("#livePrompt"));
  await key(4, false);
  await key(10, false);
  await click("padTab");
  await tab("padTab");
  await noTips();
  // Even after the panel has scrolled as far as it can, a very short
  // viewport may not fit the price. Disarm without accepting a blind gesture.
  await click("arm");
  await click("confirmLive");
  await page.locator("#mode").filter({ hasText: "LIVE" }).waitFor();
  await page.waitForTimeout(250);
  await key(2, true);
  await page.waitForTimeout(110);
  await key(2, false);
  await page
    .locator("#status")
    .filter({ hasText: /50 tokens.*Tap/ })
    .waitFor();
  await page.setViewportSize({ width: 670, height: 160 });
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor();
  assert.match(await page.innerText("#status"), /cancelled.*full amount/i);
  await noTips();
  assert.deepEqual(errors, []);
  console.log(
    "Bilingual navigation, keyboard focus, compact setup, action visibility and gamepad price checks passed",
  );
}

(async () => {
  const browser = await chromium.launch();
  try {
    await test(await browser.newPage({ serviceWorkers: "block" }));
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
