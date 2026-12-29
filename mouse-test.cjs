"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
const { version } = require("./package.json");

// Only this synthetic room exists. The chat records click times separately
// from its delayed balance updates, so the test can distinguish the two.
function fixture({
  version,
  language = "en",
  limit = 100,
  delay = 250,
  noAPI = false,
  empty = false,
}) {
  const attach = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function () {
    return attach.call(this, { mode: "open" });
  };
  navigator.getGamepads = noAPI ? undefined : () => [];
  const slots = [
    [2, "Low", 1],
    [15, "Medium", 5],
    [50, "High", 10],
    [44, "Random 1-4", 0],
    [88, "Wave", 15],
    [100, "Intense", 20],
    ...Array.from({ length: 6 }, () => [0, "", 0]),
  ];
  const data = {
    "language.v1": language,
    "panelView.v1": { fullscreen: true },
    "roomProfiles.v1": empty ? [] : [["sample_room", { limit: 15, slots }]],
    "controls.v1": { limit, strength: 0, request: true, confirm: true, stop: true },
  };
  window.GM_info = { script: { version } };
  window.GM_getValue = (key, fallback) => structuredClone(data[key] ?? fallback);
  window.GM_setValue = (key, value) => (data[key] = structuredClone(value));
  window.sends = [];
  window.inputs = [];
  const field = document.querySelector("textarea");
  const balance = document.querySelector('[data-testid="header-token-balance"]');
  field.oninput = () => window.inputs.push(field.value);
  document.querySelector('[data-testid="send-button"]').onclick = () => {
    if (!/^\/tip [1-9]\d*$/.test(field.value)) throw Error("Unexpected chat command");
    const amount = Number(field.value.slice(5));
    const receipt = { amount, time: performance.now(), reserved: GM_getValue("sessionSpend.v1") };
    window.sends.push(receipt);
    field.value = "";
    field.focus();
    if (delay !== null)
      setTimeout(
        () => {
          receipt.updated = performance.now();
          balance.textContent = parseInt(balance.textContent, 10) - amount + " tokens";
        },
        Array.isArray(delay) ? delay[window.sends.length - 1] : delay,
      );
  };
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
            '<div class="ChatTabContents"><div class="inputDiv">' +
            '<textarea data-testid="chat-input"></textarea>' +
            '<button data-testid="send-button" type="button">Send</button></div></div>',
        })
      : route.abort(),
  );
  const load = async (options = {}) => {
    await page.goto(url);
    await page.evaluate(fixture, { version, ...options });
    await page.addScriptTag({ path: path.join(__dirname, "TipPad.user.js") });
    await page.click("#mouseTab");
  };
  const arm = async () => {
    await page.click("#arm");
    await page.click("#confirmLive");
    await page.locator("#mode").filter({ hasText: "LIVE" }).waitFor();
  };
  const untouched = async () =>
    assert.deepEqual(
      await page.evaluate(() => [window.inputs, window.sends, GM_getValue("sessionSpend.v1", 0)]),
      [[], [], 0],
    );
  const sends = () => page.evaluate(() => window.sends);
  const amount = (n) => page.locator('#mouseGrid button[data-amount="' + n + '"]');
  const gap = page.locator("#gap");
  const pulse = async () => {
    await page.click("#pulseTab");
    await amount(2).click();
  };
  const shot = async (file) => {
    if (!process.env.TIPPAD_SHOTS) return;
    await page.mouse.move(0, 0);
    await page.locator("main").screenshot({ path: path.join(process.env.TIPPAD_SHOTS, file) });
  };

  await load({ language: "ru" });
  await page.click("#compact");
  await pulse();
  await shot("mouse.png");
  await page.click("#pulseInfinite");
  await shot("infinite-ru.png");
  await page.click("#batchToggle");
  await shot("batch.png");
  await untouched();

  const quick = async (options) => {
    await load(options);
    await page.click("#compact");
    await pulse();
    await page.click("#batchToggle");
    assert.equal(await page.inputValue("#batchCount"), "30");
    assert.match(await page.innerText("#pulseCost"), /30 × 2 = 60 tokens/);
    assert(await gap.isHidden());
    assert(await page.isHidden("#pulseCount"));
    assert(await page.isVisible("#pulseInfinite"));
    assert.equal(await page.getAttribute("#pulseInfinite", "aria-pressed"), "false");
  };
  await quick({ delay: [450, 60, 120, 0] });
  await shot("batch-en.png");
  for (const n of ["", "1", "3.5", "101"]) {
    await page.fill("#batchCount", n);
    assert(await page.isDisabled("#startPulse"));
  }
  await page.fill("#batchCount", "100");
  assert(await page.isEnabled("#startPulse"));
  await page.fill("#batchCount", "4");
  await page.click("#batchToggle");
  assert.equal(await page.inputValue("#pulseCount"), "5");
  assert.equal(await gap.inputValue(), "2");
  await page.click("#batchToggle");
  await arm();
  await page.click("#startPulse");
  assert.match(await page.innerText("#liveLimit"), /Quick batch.*4 × 2 = 8 tokens/);
  await page.click("#cancelLive");
  await untouched();
  await page.click("#startPulse");
  await page.click("#confirmLive");
  await page.waitForFunction(() => window.sends.length === 1);
  await page.hover("#freeze");
  await page.mouse.down();
  await page.waitForTimeout(700);
  assert.equal((await sends()).length, 1, "pause must outlast the first receipt");
  await page.mouse.up();
  assert.equal(await page.innerText("#freeze"), "Resume");
  await page.click("#freeze");
  await page.waitForFunction(() => window.sends[3]?.updated);
  await page.waitForSelector("#run", { state: "hidden" });
  const receipts = await sends();
  assert.deepEqual(
    receipts.map((s) => [s.amount, s.reserved]),
    [
      [2, 2],
      [2, 4],
      [2, 6],
      [2, 8],
    ],
  );
  for (let i = 1; i < receipts.length; ++i)
    assert(receipts[i].time >= receipts[i - 1].updated, "never overlap payments");
  assert(receipts[3].time - receipts[1].time < 1700, "batch must skip effect timers");

  await quick({ limit: 59 });
  await arm();
  await page.click("#startPulse");
  assert.match(await page.innerText("#status"), /limit exceeded/i);
  await untouched();
  await quick({ limit: 0 });
  await amount(50).click();
  await arm();
  await page.click("#startPulse");
  await page.click("#confirmLive");
  assert.match(await page.innerText("#status"), /Insufficient tokens/);
  await untouched();

  // Two equal tips in different rooms, only one balance drop. The first
  // room's delayed debit must not clear the repeat warning in the second.
  await load({ delay: null });
  await page.evaluate(() => {
    const profiles = GM_getValue("roomProfiles.v1");
    GM_setValue("roomProfiles.v1", [...profiles, ["other_room", profiles[0][1]]]);
  });
  await arm();
  await amount(2).click();
  await page.waitForFunction(() => window.sends.length === 1);
  await page.evaluate(() => {
    history.pushState({}, "", "/other_room/");
    document.querySelector('[data-testid="roomSubject-roomName"]').textContent = "other_room";
  });
  await page.locator("#room").filter({ hasText: "other_room" }).waitFor();
  await page.waitForFunction(() => !GM_getValue("sessionOwner.v1"));
  await page.click("#mouseTab");
  await arm();
  await amount(2).click();
  await page.waitForFunction(() => window.sends.length === 2);
  await page.locator('[data-testid="header-token-balance"]').evaluate((el) => {
    el.textContent = "498 tokens";
  });
  await page.waitForTimeout(1000);
  await amount(2).click();
  await page
    .locator("#liveLimit")
    .filter({ hasText: /Unconfirmed 2 tokens/ })
    .waitFor();
  await page.click("#cancelLive");
  assert.equal((await sends()).length, 2);
  assert.equal(await page.evaluate(() => GM_getValue("sessionSpend.v1")), 4);
  assert.deepEqual(await page.evaluate(() => GM_getValue("attempts.v1").map(([room]) => room)), [
    "sample_room",
    "other_room",
  ]);

  // The first debit appears while preparing a different single tip. Settle
  // it before sampling the second balance. Each attempt still counts once.
  await load({ delay: null });
  await arm();
  await amount(2).click();
  await page.waitForFunction(() => window.sends.length === 1);
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    document.querySelector("textarea").addEventListener(
      "input",
      () => {
        document.querySelector('[data-testid="header-token-balance"]').textContent = "498 tokens";
      },
      { once: true },
    );
  });
  await amount(15).click();
  await page.waitForFunction(() => window.sends.length === 2);
  assert.deepEqual(await page.evaluate(() => GM_getValue("attempts.v1").map((r) => r[1])), [15]);
  await page
    .locator('[data-testid="header-token-balance"]')
    .evaluate((e) => (e.textContent = "483 tokens"));
  await page.waitForFunction(() => GM_getValue("attempts.v1").length === 0);
  assert.deepEqual(
    (await sends()).map((s) => [s.amount, s.reserved]),
    [
      [2, 2],
      [15, 17],
    ],
  );
  assert.equal(await page.evaluate(() => GM_getValue("sessionSpend.v1")), 17);

  // An early Start is not queued. The hold message must clear if the
  // original debit arrives while the user is still on the Pulse tab.
  await load({ delay: null });
  await page.evaluate(() => {
    const now = Date.now();
    window.advance = (ms) => (Date.now = () => now + ms);
    window.advance(0);
  });
  await arm();
  await amount(2).click();
  await page.waitForFunction(() => window.sends.length === 1);
  await page.waitForTimeout(900);
  await pulse();
  await page.evaluate(() => window.advance(1000));
  await page.click("#startPulse");
  const status = page.locator("#status");
  await status.filter({ hasText: /Sequences on hold.*59 s/ }).waitFor();
  await page.evaluate(() => window.advance(2000));
  await status.filter({ hasText: /Sequences on hold.*58 s/ }).waitFor();
  await page.locator('[data-testid="header-token-balance"]').evaluate((el) => {
    el.textContent = "498 tokens";
  });
  await status.filter({ hasText: /Wait over.*balance/ }).waitFor();
  await page.waitForTimeout(300);
  assert.equal((await sends()).length, 1);
  assert.equal(await page.evaluate(() => GM_getValue("sessionSpend.v1")), 2);
  assert.deepEqual(await page.evaluate(() => GM_getValue("attempts.v1")), []);
  assert.equal(await page.inputValue("textarea"), "");

  // Simulate a delayed storage update, even though tabs on this origin
  // normally share a lock. Never discard an unexpected record or advance
  // a sequence whose own record disappeared.
  for (const change of ["repeat", "overlap", "missing", "next step"]) {
    const series = change === "missing" || change === "next step";
    await load({ delay: null });
    if (series) await pulse();
    await arm();
    await page.evaluate((change) => {
      const field = document.querySelector("textarea");
      const button = document.querySelector('[data-testid="send-button"]');
      field.addEventListener("input", () => {
        if (!field.value) return;
        if (change === "repeat" || (change === "next step" && window.sends.length))
          GM_setValue("attempts.v1", [["sample_room", 2, Date.now()]]);
      });
      button.addEventListener("click", () => {
        const [own] = GM_getValue("attempts.v1");
        if (change === "missing") GM_setValue("attempts.v1", []);
        if (change === "overlap") GM_setValue("attempts.v1", [["other_room", 2, own[2]], own]);
        document.querySelector('[data-testid="header-token-balance"]').textContent = "498 tokens";
      });
    }, change);
    if (series) await page.click("#startPulse");
    else await amount(2).click();
    await page.locator("#mode").filter({ hasText: "TEST" }).waitFor();
    assert.match(await page.innerText("#status"), /Tip history changed/, change);
    assert.equal((await sends()).length, change === "repeat" ? 0 : 1, change);
    assert.equal(
      await page.evaluate(() => GM_getValue("sessionSpend.v1", 0)),
      change === "repeat" ? 0 : 2,
      change,
    );
    assert.deepEqual(
      await page.evaluate(() => GM_getValue("attempts.v1").map(([room]) => room)),
      change === "missing"
        ? []
        : change === "overlap"
          ? ["other_room", "sample_room"]
          : ["sample_room"],
      change,
    );
    assert.equal(await page.inputValue("textarea"), "", change);
  }

  // The single tip's delayed debit must not count as a receipt for a new batch.
  await load({ delay: [3000, 10000, 10000] });
  await arm();
  await amount(2).click();
  await page.waitForFunction(() => window.sends.length === 1);
  await page.waitForTimeout(900); // Past the single-tip cooldown, before its receipt.
  await pulse();
  await page.click("#batchToggle");
  await page.fill("#batchCount", "2");
  assert.equal(await page.innerText("#mode"), "LIVE");
  await page.click("#startPulse");
  if (await page.isVisible("#livePrompt")) await page.click("#confirmLive");
  assert.equal((await sends())[0].updated, undefined);
  const batchStatus = await page.innerText("#status");
  await page.waitForFunction(() => window.sends[0].updated);
  await page.waitForTimeout(250); // Allow a balance poll and chat preparation.
  assert(await page.isHidden("#run"));
  assert.deepEqual(
    (await sends()).map((s) => [s.amount, s.reserved]),
    [[2, 2]],
  );
  assert.equal(await page.evaluate(() => GM_getValue("sessionSpend.v1")), 2);
  assert.equal(await page.inputValue("textarea"), "");
  assert.match(batchStatus, /balance|unconfirmed/i);

  // An unrelated debit is not a receipt. Do not retry or continue the batch.
  await quick({ delay: null });
  await arm();
  await page.click("#startPulse");
  await page.click("#confirmLive");
  await page.waitForFunction(() => window.sends.length === 1);
  await page
    .locator('[data-testid="header-token-balance"]')
    .evaluate((e) => (e.textContent = "497 tokens"));
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor();
  assert.match(await page.innerText("#status"), /Unexpected balance change/);
  assert.equal((await sends()).length, 1);
  assert.equal(await page.evaluate(() => GM_getValue("sessionSpend.v1")), 2);
  assert.equal(await page.inputValue("textarea"), "");
  console.log(
    "Mouse quick batch counts, totals, confirmation, pause, pacing, balance and limits passed",
  );

  await load();
  await amount(2).click();
  assert.match(await page.innerText("#status"), /2 tokens/);
  await page.click("#compact");
  await pulse();
  assert.equal(await page.inputValue("#pulseCount"), "5");
  assert((await amount(44).isHidden()) || (await amount(44).isDisabled()));
  assert.equal(await gap.getAttribute("min"), "1");
  assert.equal(await gap.getAttribute("max"), "10");
  await shot("mouse-en.png");
  await page.check("#wideGap");
  assert.equal(await gap.getAttribute("max"), "50");
  await page.uncheck("#wideGap");
  await amount(15).click();
  assert.equal(await gap.getAttribute("max"), "50");
  assert.equal(await gap.inputValue(), "10");
  await page.check("#wideGap");
  assert.equal(await gap.getAttribute("max"), "250");
  await page.uncheck("#wideGap");
  await amount(2).click();
  await gap.press("Home");
  await gap.press("ArrowRight");
  assert.equal(await gap.inputValue(), "2");
  assert.match(await page.innerText("#pulseInfo"), /1\.2/);
  await page.fill("#pulseCount", "2");
  await page.click("#startPulse");
  await page.waitForSelector("#run");
  await page.waitForSelector("#run", { state: "hidden" });
  await untouched();
  await page.setViewportSize({ width: 320, height: 560 });
  assert(await page.locator("main").evaluate((el) => el.scrollWidth <= el.clientWidth));
  await page.setViewportSize({ width: 1050, height: 900 });

  // Only trusted input may submit. A missing gamepad API cannot prevent mouse use.
  await load({ noAPI: true, delay: null });
  await arm();
  await amount(2).evaluate((el) => el.click());
  await page.waitForTimeout(140);
  await untouched();
  await amount(2).click();
  await page.waitForFunction(() => window.sends.length === 1);
  assert.equal((await sends())[0].amount, 2);
  await page.waitForTimeout(900);
  await amount(2).click();
  await page.waitForSelector("#livePrompt");
  assert.match(await page.innerText("#livePrompt"), /Unconfirmed/);
  await page.click("#cancelLive");
  assert.equal((await sends()).length, 1);

  await load();
  await arm();
  await amount(50).click();
  await page.waitForSelector("#livePrompt");
  assert.match(await page.innerText("#livePrompt"), /50/);
  await untouched();
  await page.click("#confirmLive");
  await page.waitForFunction(() => window.sends.length === 1);
  assert.equal((await sends())[0].reserved, 50);

  // A continuous run has no upfront total. Cancel without reserving anything,
  // then use the last full step in a partially spent session.
  await load({ limit: 9 });
  await pulse();
  await page.fill("#pulseCount", "31");
  await page.click("#pulseInfinite");
  assert(await page.isHidden("#pulseCount"));
  await page.click("#pulseInfinite");
  assert.equal(await page.inputValue("#pulseCount"), "31");
  await page.fill("#pulseCount", "");
  await page.click("#pulseInfinite");
  await shot("infinite-en.png");
  await page.evaluate(() => GM_setValue("sessionSpend.v1", 7));
  await arm();
  await page.click("#startPulse");
  assert.match(await page.innerText("#liveLimit"), /∞.*2 tokens.*Remaining 2 tokens/);
  await page.click("#cancelLive");
  assert.deepEqual(await sends(), []);
  assert.equal(await page.evaluate(() => GM_getValue("sessionSpend.v1")), 7);
  await page.click("#startPulse");
  await page.click("#confirmLive");
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor();
  assert.deepEqual(
    (await sends()).map((r) => r.reserved),
    [9],
  );
  assert.match(await page.innerText("#status"), /Session limit.*0 tokens/);

  // No session cap still means explicit consent and whole tips only.
  await load({ limit: 0 });
  await pulse();
  await page.click("#pulseInfinite");
  await page
    .locator('[data-testid="header-token-balance"]')
    .evaluate((el) => (el.textContent = "3 tokens"));
  await arm();
  await page.click("#startPulse");
  assert.match(await page.innerText("#liveLimit"), /∞.*No spending limit/);
  assert.match(await page.innerText("#liveWarning"), /entire balance/);
  await untouched();
  await page.click("#confirmLive");
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor();
  assert.match(await page.innerText("#status"), /Insufficient balance/);
  assert.deepEqual(
    (await sends()).map((r) => r.reserved),
    [2],
  );

  // No receipt means no next attempt, even after several target intervals.
  await load({ limit: 0, delay: null });
  await pulse();
  await page.click("#pulseInfinite");
  await arm();
  await page.click("#startPulse");
  await page.click("#confirmLive");
  await page.waitForFunction(() => window.sends.length === 1);
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor({ timeout: 8000 });
  assert.deepEqual(
    (await sends()).map((r) => r.reserved),
    [2],
  );
  assert.match(await page.innerText("#status"), /check the last charge/);
  console.log("Continuous mouse pulses, caps, insufficient balance and missing receipt passed");

  // Switching during a pending receipt must leave the previous debit and
  // duration alone. The 19-token cap ends this run after exactly 2 + 15 + 2.
  const continuous = async (options) => {
    await load(options);
    await pulse();
    await page.click("#pulseInfinite");
    await arm();
    await page.click("#startPulse");
    await page.click("#confirmLive");
    await page.waitForFunction(() => window.sends.length === 1);
  };
  await continuous({ limit: 19, delay: 750 });
  await page.click("#switchNext");
  assert.match(await page.innerText("#switchCurrent"), /Medium.*15/);
  assert.equal(await gap.inputValue(), "2");
  assert.equal((await sends())[0].updated, undefined);
  await page.waitForFunction(() => window.sends.length === 2);
  await page.click("#switchPrev");
  assert.match(await page.innerText("#switchCurrent"), /Low.*2/);
  assert.equal(await gap.inputValue(), "2");
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor({ timeout: 8500 });
  const switched = await sends();
  assert.deepEqual(
    switched.map((s) => [s.amount, s.reserved]),
    [
      [2, 2],
      [15, 17],
      [2, 19],
    ],
  );
  assert(switched[1].time - switched[0].time >= 1150);
  assert(switched[2].time - switched[1].time >= 5150);

  // An unapproved price blocks the next click. Confirming it once in the
  // current run permits a round trip without another prompt.
  await continuous({ limit: 200, delay: [2400, 100] });
  await page.click("#switchNext");
  await page.click("#switchNext");
  assert.match(await page.innerText("#switchConfirm"), /High.*50/);
  await page.waitForTimeout(1400);
  assert.equal((await sends()).length, 1);
  assert.equal((await sends())[0].updated, undefined);
  assert(await page.isEnabled("#switchConfirm"));
  assert.match(await page.innerText("#status"), /High.*50.*Confirm/);
  await page.click("#switchConfirm");
  assert.match(await page.innerText("#switchCurrent"), /High.*50/);
  assert.equal((await sends()).length, 1);
  await page.waitForFunction(() => window.sends.length === 2);
  assert.deepEqual(
    (await sends()).map((s) => s.reserved),
    [2, 52],
  );
  await page.click("#switchPrev");
  await page.click("#switchNext");
  assert(await page.isHidden("#switchConfirm"));
  assert.match(await page.innerText("#switchCurrent"), /High.*50/);
  await page.click("#halt");

  await continuous({ limit: 10 });
  await page.click("#switchNext");
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor();
  assert.deepEqual(
    (await sends()).map((s) => s.reserved),
    [2],
  );
  await continuous({ limit: 100 });
  await page.click("#switchNext");
  await page.click("#switchNext");
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor({ timeout: 9000 });
  assert.deepEqual(
    (await sends()).map((s) => s.reserved),
    [2],
  );
  assert.match(await page.innerText("#status"), /timed out/);
  console.log("Continuous switching, delayed receipts, price consent, timeout and budget passed");

  for (const language of ["en", "ru"]) {
    await load({ language });
    await page.click("#compact");
    await pulse();
    await page.click("#pulseInfinite");
    await page.click("#startPulse");
    await page.click("#switchNext");
    await page.locator("#status").filter({ hasText: "Medium" }).waitFor();
    assert.equal(await gap.inputValue(), "2");
    await shot(language === "en" ? "switch-en.png" : "switch.png");
    await page.click("#freeze");
    await page.check("#wideGap");
    await gap.press("End");
    assert.equal(await gap.inputValue(), "250");
    await page.click("#switchPrev");
    assert.equal(await gap.inputValue(), "250");
    await gap.press("ArrowLeft");
    assert.equal(await gap.inputValue(), "249");
    assert.equal(await gap.getAttribute("max"), "250");
    await gap.press("ArrowRight");
    assert(await page.isDisabled("#switchPrev"));
    await page.click("#switchNext");
    assert.equal(await gap.inputValue(), "250");
    await page.click("#halt");
    await untouched();
  }

  // Both the session limit and the confirmation threshold apply to the sum.
  await load({ limit: 5 });
  await pulse();
  await page.fill("#pulseCount", "3");
  await arm();
  if (await page.isEnabled("#startPulse")) await page.click("#startPulse");
  await page.waitForTimeout(220);
  assert(await page.isHidden("#run"));
  await untouched();

  await load();
  await pulse();
  await arm();
  await page.fill("#pulseCount", "8");
  assert.match(await page.innerText("#pulseCost"), /\b16\b/);
  await page.click("#startPulse");
  await page.waitForSelector("#livePrompt");
  assert.match(await page.innerText("#livePrompt"), /16/);
  await untouched();
  await page.click("#cancelLive");
  await untouched();
  await page.click("#startPulse");
  await page.click("#confirmLive");
  await page.waitForFunction(() => window.sends.length === 1);
  await page.click("#halt");
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor();
  assert.equal((await sends())[0].amount, 2);

  await load();
  await arm();
  await page.click("#padTab");
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor();
  assert(await page.isHidden("#mousePane"));
  await untouched();

  await load();
  await pulse();
  await arm();
  await page.evaluate(() => document.documentElement.requestFullscreen());
  await page.waitForFunction(() => document.fullscreenElement);
  await page.waitForTimeout(240);
  await page.click("#startPulse");
  await page.waitForFunction(() => window.sends.length === 1);
  await page.click("#halt");
  await page.evaluate(() => document.exitFullscreen());
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor();
  assert.equal((await sends()).length, 1);

  // A late balance signal pushes the next two deadlines forward. It must
  // never cause back-to-back chat clicks to catch up with the original plan.
  await load({ delay: [1550, 100, 100] });
  await pulse();
  await gap.press("Home");
  await page.fill("#pulseCount", "3");
  await arm();
  await page.click("#startPulse");
  await page.waitForFunction(() => window.sends[2]?.updated);
  const [delayed, next, last] = await sends();
  assert(next.time >= delayed.updated);
  assert(last.time - next.time >= 1090);
  console.log(
    "Slow receipt, next two intervals (ms)",
    Math.round(next.time - delayed.time),
    Math.round(last.time - next.time),
  );

  // Start without a manual profile. Pick the hidden widget's exact amounts,
  // reject an unreadable replacement even if the cached menu is still present.
  async function widgetRoom() {
    await load({ empty: true });
    await page.evaluate(() => {
      const root = document.body
        .appendChild(document.createElement("lvs-content-ui"))
        .attachShadow({ mode: "open" });
      root.innerHTML =
        '<section class="tip-widget" hidden><div class="tip-widget__title"><b>sample_room</b></div>' +
        '<span class="tip-widget__toy-status">Lush3</span>' +
        '<div class="tip-widget__rule"><b class="tip-widget__rule-main">3</b><span class="tip-widget__rule-sub">Gentle · 1s</span></div></section>';
    });
    await page.waitForSelector("#autoProfile");
    await page.click("#pulseTab");
    await amount(3).click();
    await arm();
    await page.click("#startPulse");
    await page.waitForFunction(() => window.sends.length === 1);
  }
  // A hidden but present menu is usable. Unmounting it mid-run needs
  // explicit re-activation from the cached prices, even before the next poll.
  await widgetRoom();
  await page.locator("lvs-content-ui").evaluate((el) => el.remove());
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor();
  await page.waitForTimeout(1400);
  assert.equal((await sends()).length, 1);
  await page.waitForSelector("#autoProfile.cached");
  await arm();
  await page.click("#arm");
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor();
  assert.equal((await sends()).length, 1);

  await widgetRoom();
  await page.evaluate(() => {
    const widget = document.querySelector("lvs-content-ui").shadowRoot.querySelector(".tip-widget");
    widget.insertAdjacentHTML(
      "afterend",
      '<section class="auto-tip-floating">Auto Tip Running</section>',
    );
  });
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor();
  assert.equal((await sends()).length, 1);
  await widgetRoom();
  await page
    .locator("lvs-content-ui .tip-widget__rule-sub")
    .evaluate((el) => (el.textContent = "?"));
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor();
  assert.deepEqual(
    (await sends()).map((s) => s.amount),
    [3],
  );

  await widgetRoom();
  await page.evaluate(() => {
    const widget = document.querySelector("lvs-content-ui").shadowRoot.querySelector(".tip-widget");
    widget.insertAdjacentHTML(
      "beforeend",
      '<p class="tip-widget__room-empty">Model has no toy connected</p>',
    );
  });
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor();
  assert.equal((await sends()).length, 1);

  await load();
  await pulse();
  await arm();
  await page.click("#startPulse");
  await page.waitForFunction(() => window.sends.length === 1);
  await page.click("#freeze");
  await gap.press("End");
  await page.waitForTimeout(1250);
  assert.equal((await sends()).length, 1);
  await page.click("#freeze");
  await page.waitForFunction(() => window.sends.length === 2);
  await page.keyboard.press("Escape");
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor();
  assert.equal((await sends()).length, 2);

  await load();
  await pulse();
  await gap.press("Home");
  await arm();
  await page.click("#startPulse");
  await page.waitForFunction(() => window.sends.length === 2);
  assert(await gap.isVisible());
  assert(await page.isHidden("#padStop"));
  await gap.press("End");
  assert.equal(await gap.inputValue(), "10");
  await page.waitForFunction(() => window.sends[2]?.updated);
  const [first, second, third] = await sends();
  assert(first.updated - first.time >= 240);
  const fast = second.time - first.time;
  const slow = third.time - second.time;
  assert(fast >= 1090 && fast < 1320, "Expected 1 s + 0.1 s, got " + fast + " ms");
  assert(slow >= 1990 && slow < 2250, "Expected 1 s + 1 s, got " + slow + " ms");
  assert(await page.isVisible("#freeze"));
  await page.click("#halt");
  await page.waitForSelector("#run", { state: "hidden" });
  await page.waitForTimeout(2050);
  assert.deepEqual(
    (await sends()).map((r) => [r.amount, r.reserved]),
    [
      [2, 2],
      [2, 4],
      [2, 6],
    ],
  );
  assert.equal(await page.inputValue("textarea[data-testid=chat-input]"), "");
  console.log(
    "Pulse intervals with a 250 ms receipt delay (ms)",
    Math.round(fast),
    Math.round(slow),
  );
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
    console.log("Mouse tips, pulse pacing, confirmation, budget and stop passed");
  } finally {
    await browser.close();
  }
}

test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
