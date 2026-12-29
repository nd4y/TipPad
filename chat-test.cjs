"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");

function setup(kind) {
  const attach = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function () {
    return attach.call(this, { mode: "open" });
  };
  const data = {
    "panelView.v1": { fullscreen: true },
    "roomProfiles.v1": [
      ["sample_room", { limit: 15, slots: Array.from({ length: 12 }, () => [2, "Sample", 0]) }],
    ],
  };
  window.GM_getValue = (key, fallback) => structuredClone(data[key] ?? fallback);
  window.GM_setValue = (key, value) => {
    data[key] = structuredClone(value);
  };
  navigator.getGamepads = () => [
    {
      id: "Xbox Wireless Controller",
      connected: true,
      mapping: "standard",
      index: 0,
      buttons: Array.from({ length: 17 }, (_, i) => {
        const pressed = (!i && !!window.down) || window.keys?.includes(i) || false;
        return { pressed, value: +pressed };
      }),
    },
  ];
  const tab = document.querySelector(".ChatTabContents");
  const area = tab.querySelector(".inputDiv");
  const send = tab.querySelector('[data-testid="send-button"]');
  let field = tab.querySelector("textarea");
  if (kind === "text") {
    field.outerHTML = '<input type="text" data-testid="chat-input">';
    field = area.querySelector("input");
  }
  if (kind === "editable" || kind === "wrapped") {
    const editor = '<div contenteditable="true" style="min-height:22px"';
    field.outerHTML =
      kind === "wrapped"
        ? '<div data-testid="chat-input">' + editor + "><br></div></div>"
        : editor + ' data-testid="chat-input"></div>';
    field = area.querySelector("[contenteditable]");
  }
  if (kind === "pm") tab.className = "PMTabContents";
  if (kind === "secondChat") {
    const other = tab.cloneNode(true);
    other.className = "PMTabContents";
    tab.after(other);
  }
  if (kind === "duplicate") tab.after(tab.cloneNode(true));
  if (kind === "twoFields") field.after(field.cloneNode(true));
  if (kind === "twoButtons") send.after(send.cloneNode(true));
  if (kind === "readonly") field.readOnly = true;
  if (kind === "disabled") field.disabled = true;
  if (kind === "spaces") field.value = "  ";
  if (kind === "draft") field.value = "Draft";
  if (kind === "blocked") send.disabled = true;
  window.changes = [];
  window.clicked = [];
  window.readChat = () => field.value ?? field.textContent;
  document.addEventListener(
    "input",
    (e) => {
      if (!area.contains(e.target)) return;
      window.changes.push(readChat());
      if (!readChat()) return;
      if (kind === "replace") field.replaceWith(field.cloneNode());
      if (kind === "switch") tab.className = "PMTabContents";
      if (kind === "composition")
        field.dispatchEvent(new Event("compositionstart", { bubbles: true }));
      if (kind === "focus") field.focus();
    },
    true,
  );
  document.addEventListener(
    "click",
    (e) => {
      if (!e.target.matches('[data-testid="send-button"]')) return;
      window.clicked.push([readChat(), GM_getValue("sessionSpend.v1", 0)]);
      if (kind === "stuck") return;
      if (field.isContentEditable) field.textContent = "";
      else field.value = "";
      field.focus();
    },
    true,
  );
}

async function run(page) {
  const url = "https://fixture.invalid/sample_room/";
  await page.route("**/*", (route) =>
    route.request().url() === url
      ? route.fulfill({
          contentType: "text/html",
          body:
            '<span data-testid="roomSubject-roomName">sample_room</span>' +
            '<span data-testid="header-token-balance">500 tokens</span>' +
            '<div id="ChatTabContainer"><div class="ChatTabContents"><div class="inputDiv">' +
            '<textarea data-testid="chat-input"></textarea><button data-testid="send-button" type="button">Send</button></div></div></div>',
        })
      : route.abort(),
  );
  async function load(kind) {
    await page.goto(url);
    await page.evaluate(setup, kind);
    await page.addScriptTag({ path: path.join(__dirname, "TipPad.user.js") });
    await page.waitForSelector("#arm:enabled");
  }
  const state = () =>
    page.evaluate(() => ({
      value: readChat(),
      inputs: window.changes,
      sent: window.clicked,
      spent: GM_getValue("sessionSpend.v1", 0),
    }));
  const mode = (text) => page.locator("#mode").filter({ hasText: text }).waitFor();
  const ready = () => page.locator("#status").filter({ hasText: /Chat ready/i });
  async function tap() {
    await page.waitForTimeout(280);
    await page.evaluate(() => (window.down = true));
    await page.waitForTimeout(135);
    await page.evaluate(() => (window.down = false));
  }
  const keys = (...ids) =>
    page.evaluate((buttons) => {
      window.keys = buttons;
    }, ids);
  async function startGesture(bumper) {
    await page.waitForTimeout(260);
    await keys(bumper, bumper + 6);
    await page.waitForSelector("#padPrompt");
    assert.equal(await page.innerText("#liveRoom"), "sample_room");
    assert.match(await page.innerText("#liveLimit"), /15/);
    await keys();
    await page
      .locator("#padPrompt")
      .filter({ hasText: /To enable/ })
      .waitFor();
    await page.waitForTimeout(250);
  }
  for (const bumper of [4, 5]) {
    await load("textarea");
    const before = await state();
    if (bumper === 5) {
      await page.click('[data-layout="ps"]');
      await page.click("#view");
      await page.uncheck("#fullscreen");
      await page.click("#doneView");
      await page.evaluate(() =>
        document.body.appendChild(document.createElement("video")).requestFullscreen(),
      );
      await page.waitForSelector("main", { state: "hidden" });
    }
    await startGesture(bumper);
    assert.match(await page.innerText("#padPrompt"), bumper === 4 ? /LB/ : /R1/);
    await keys(bumper === 4 ? 5 : 4);
    await page.waitForSelector("#livePrompt", { state: "hidden" });
    assert.equal(await page.textContent("#mode"), "TEST");
    await keys();
    await startGesture(bumper);
    await keys(bumper);
    await page.waitForTimeout(350);
    assert.equal(await page.textContent("#mode"), "TEST");
    await page.locator("#mode").filter({ hasText: "LIVE" }).waitFor({ state: "attached" });
    await keys(bumper, bumper === 4 ? 13 : 0);
    await page.waitForTimeout(180);
    await keys();
    await page.waitForTimeout(250);
    assert.deepEqual(await state(), before, "activation must consume held buttons");
    if (bumper === 5) {
      assert.match(await page.innerText("#noticeMode"), /LIVE/);
      await page.evaluate(() => document.exitFullscreen());
    }
    await page.click("#arm");
    await mode("TEST");
  }
  await load("textarea");
  await startGesture(4);
  await page.evaluate(() => {
    navigator.getGamepads = () => [];
  });
  await page.waitForSelector("#livePrompt", { state: "hidden" });
  assert.equal(await page.innerText("#mode"), "TEST");
  assert.deepEqual(await state(), { value: "", inputs: [], sent: [], spent: 0 });
  await load("textarea");
  await startGesture(4);
  await page.evaluate(
    () =>
      (document.querySelector('[data-testid="roomSubject-roomName"]').textContent = "other_room"),
  );
  await page.waitForSelector("#livePrompt", { state: "hidden" });
  assert.equal(await page.innerText("#mode"), "TEST");
  assert.deepEqual(await state(), { value: "", inputs: [], sent: [], spent: 0 });
  for (const kind of [
    "pm",
    "secondChat",
    "duplicate",
    "twoFields",
    "twoButtons",
    "readonly",
    "disabled",
    "spaces",
    "draft",
    "blocked",
  ]) {
    await load(kind);
    const before = await state();
    await page.click("#probe");
    assert.equal(await ready().count(), 0, kind);
    await page.click("#arm");
    assert(await page.isHidden("#livePrompt"), kind);
    assert.equal(await page.innerText("#mode"), "TEST", kind);
    assert.deepEqual(await state(), before, kind);
  }
  const interruptions = ["replace", "switch", "composition", "focus"];
  for (const kind of ["textarea", "text", "editable", "wrapped", ...interruptions, "stuck"]) {
    await load(kind);
    const before = await state();
    await page.click("#probe");
    await ready().waitFor();
    assert.deepEqual(await state(), before, kind);
    await page.click("#arm");
    await page.click("#confirmLive");
    await mode("LIVE");
    await tap();
    if (interruptions.includes(kind) || kind === "stuck") {
      await mode("TEST");
    } else {
      await page.waitForFunction(() => window.clicked.length > 0);
    }
    const result = await state();
    const attempted = !interruptions.includes(kind);
    if (kind === "stuck")
      assert.equal(await page.innerText("#status"), "Check chat and balance · Send result unknown");
    if (!attempted) assert.match(await page.innerText("#status"), /^Stopped before sending/);
    assert.deepEqual(result.sent, attempted ? [["/tip 2", 2]] : [], kind);
    assert.equal(result.spent, attempted ? 2 : 0, kind);
    assert.equal(
      await page.evaluate(() => GM_getValue("attempts.v1", []).length),
      attempted ? 1 : 0,
      kind,
    );
    if (kind !== "replace" && kind !== "switch") assert.equal(result.value, "", kind);
  }
  // A failed click can have been charged. The same small amount requires the
  // normal controller gesture even after turning live tips back on.
  await page.evaluate(() => document.activeElement.blur());
  await page.click("#arm");
  await page.click("#confirmLive");
  await mode("LIVE");
  await tap();
  await page
    .locator("#status")
    .filter({ hasText: /Unconfirmed 2 tokens.*Tap/ })
    .waitFor();
  assert.deepEqual((await state()).sent, [["/tip 2", 2]]);
  await keys(4);
  await page.waitForTimeout(120);
  await keys();
  await page.waitForTimeout(160);
  await keys(4);
  await mode("TEST");
  await keys();
  assert.deepEqual((await state()).sent, [
    ["/tip 2", 2],
    ["/tip 2", 4],
  ]);
  // A full attempt history must cancel before the click and clear the draft.
  await load("textarea");
  await page.evaluate(() => {
    const now = Date.now();
    const records = Array.from({ length: 128 }, (_, i) => ["other_room", 2, now - i]);
    GM_setValue("attempts.v1", records);
    GM_setValue("sessionSpend.v1", 256);
  });
  const fullHistory = await page.evaluate(() => GM_getValue("attempts.v1"));
  await page.click("#arm");
  await page.click("#confirmLive");
  await mode("LIVE");
  await tap();
  await mode("TEST");
  assert.equal(
    await page.innerText("#status"),
    "Stopped before sending · Wait before trying again",
  );
  const blocked = await state();
  assert.equal(blocked.value, "");
  assert.deepEqual(blocked.sent, []);
  assert.equal(blocked.spent, 256);
  assert.deepEqual(await page.evaluate(() => GM_getValue("attempts.v1")), fullHistory);

  // Fail the second reservation write. Roll back the first write and explain
  // that this command never reached Send, without suggesting a charge.
  await load("textarea");
  await page.click("#arm");
  await page.click("#confirmLive");
  await mode("LIVE");
  await page.evaluate(() => {
    const write = window.GM_setValue;
    window.GM_setValue = (key, value) => {
      if (key === "sessionSpend.v1" && value > 0) throw Error("Simulated storage error");
      write(key, value);
    };
  });
  await tap();
  await mode("TEST");
  const failedSave = await state();
  assert.equal(failedSave.value, "");
  assert.equal(failedSave.spent, 0);
  assert.deepEqual(failedSave.sent, []);
  assert.deepEqual(await page.evaluate(() => GM_getValue("attempts.v1")), []);
  assert.equal(
    await page.innerText("#status"),
    "Stopped before sending · Could not record tip. Session total unchanged.",
  );

  // The balance is shared. A late debit from another room can match the new
  // amount even if the earlier record expires while waiting for the update.
  await load("textarea");
  await page.evaluate(() => {
    const now = Date.now();
    window.advance = (ms) => (Date.now = () => now + ms);
    window.advance(0);
    GM_setValue("attempts.v1", [["other_room", 2, now - 59000]]);
    GM_setValue("sessionSpend.v1", 2);
  });
  await page.click("#arm");
  await page.click("#confirmLive");
  await mode("LIVE");
  await tap();
  await page.waitForFunction(() => window.clicked.length === 1);
  await page.evaluate(() => {
    window.advance(1500);
    document.querySelector('[data-testid="header-token-balance"]').textContent = "498 tokens";
  });
  await page.waitForTimeout(1000);
  await tap();
  await page
    .locator("#status")
    .filter({ hasText: /Unconfirmed 2 tokens.*Tap/ })
    .waitFor();
  assert.deepEqual((await state()).sent, [["/tip 2", 4]]);
  assert.equal((await state()).spent, 4);

  // The balance can change synchronously inside Send. If storing that
  // result fails, the attempted tip still counts, even after re-arming.
  await load("textarea");
  await page.click("#arm");
  await page.click("#confirmLive");
  await mode("LIVE");
  await page.evaluate(() => {
    const write = window.GM_setValue;
    window.GM_setValue = (key, value) => {
      if (key === "attempts.v1" && !value.length) throw Error("Simulated storage error");
      write(key, value);
    };
    document.querySelector('[data-testid="send-button"]').onclick = () => {
      document.querySelector('[data-testid="header-token-balance"]').textContent = "498 tokens";
    };
  });
  await tap();
  await mode("TEST");
  assert.equal((await state()).spent, 2);
  assert.equal(await page.evaluate(() => GM_getValue("attempts.v1").length), 1);
  assert.equal(
    await page.innerText("#status"),
    "Check chat and balance · Balance check not saved. Attempt still counted.",
  );
  await page.click("#arm");
  await page.click("#confirmLive");
  await mode("LIVE");
  await tap();
  await page
    .locator("#status")
    .filter({ hasText: /Unconfirmed 2 tokens.*Tap/ })
    .waitFor();
  assert.deepEqual((await state()).sent, [["/tip 2", 2]]);
  assert.equal((await state()).spent, 2);

  // A matching delayed balance change allows a normal repeat without approval.
  // At 60s an old record may still be stored, but is no longer pending.
  for (const expired of [false, true]) {
    await load("textarea");
    if (expired)
      await page.evaluate(() => {
        const now = Date.now();
        Date.now = () => now;
        GM_setValue("attempts.v1", [["other_room", 2, now - 60000]]);
        GM_setValue("sessionSpend.v1", 2);
      });
    await page.click("#arm");
    await page.click("#confirmLive");
    await mode("LIVE");
    await tap();
    await page.waitForFunction(() => window.clicked.length === 1);
    await page.evaluate(
      () =>
        (document.querySelector('[data-testid="header-token-balance"]').textContent = "498 tokens"),
    );
    await page.waitForFunction(() => GM_getValue("attempts.v1").length === 0);
    await page.waitForTimeout(950);
    await tap();
    await page.waitForFunction(() => window.clicked.length === 2);
    assert.equal((await state()).spent, expired ? 6 : 4);
  }
  await load("textarea");
  await page.evaluate(async () => {
    const player = document.body.appendChild(document.createElement("video"));
    const ready = new Promise((resolve) =>
      document.addEventListener("fullscreenchange", () => resolve(), { once: true }),
    );
    await player.requestFullscreen();
    await ready;
  });
  await page.waitForSelector("main");
  await page.waitForSelector("#arm:enabled");
  await page.keyboard.press("Alt+y");
  await page.waitForSelector("#livePrompt");
  assert(await page.locator("#cancelLive").evaluate((el) => el.matches(":focus")));
  await page.waitForSelector("#arm:disabled");
  await page.keyboard.press("Enter");
  await page.waitForSelector("#livePrompt", { state: "hidden" });
  await mode("TEST");
  // The next animation frame re-enables activation after cancellation.
  await page.waitForSelector("#arm:enabled");
  assert.deepEqual(await state(), { value: "", inputs: [], sent: [], spent: 0 });
  await page.keyboard.press("Alt+y");
  await page.waitForSelector("#livePrompt");
  assert.match(await page.innerText("#livePrompt"), /sample_room/);
  if (process.env.TIPPAD_SHOTS)
    await page
      .locator("#livePrompt")
      .screenshot({ path: path.join(process.env.TIPPAD_SHOTS, "live-en.png") });
  await page.click("#confirmLive");
  await mode("LIVE");
  await page.keyboard.press("Alt+y");
  await mode("TEST");
  assert.deepEqual(await state(), { value: "", inputs: [], sent: [], spent: 0 });
  await page.evaluate(() => document.exitFullscreen());
  await page.evaluate(() =>
    document.body.appendChild(document.createElement("div")).requestFullscreen(),
  );
  await page.click("#view");
  await page.locator("#language").press("ArrowDown");
  await mode("ТЕСТ");
  await page.click("#doneView");
  await page.click("#arm");
  await page.waitForSelector("#livePrompt");
  if (process.env.TIPPAD_SHOTS)
    await page
      .locator("#livePrompt")
      .screenshot({ path: path.join(process.env.TIPPAD_SHOTS, "live.png") });
  await page.keyboard.press("Tab");
  assert(await page.locator("#confirmLive").evaluate((el) => el.matches(":focus")));
  await page.keyboard.press("Enter");
  await mode("ТОКЕНЫ");
  await page.click("#arm");
  await mode("ТЕСТ");
  await page.evaluate(() => document.exitFullscreen());
}

async function test() {
  const browser = await chromium.launch({ executablePath: process.env.TIPPAD_BROWSER });
  try {
    const page = await browser.newPage({
      viewport: { width: 1050, height: 900 },
      serviceWorkers: "block",
    });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await run(page);
    assert.deepEqual(errors, []);
    console.log("Public chat safety, single attempts and fullscreen shortcut passed");
  } finally {
    await browser.close();
  }
}
test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
