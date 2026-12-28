"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");

// No device or network access. Only the room below can respond to a request.
function fixture(right) {
  const attach = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function () {
    return (window.panelRoot = attach.call(this, { mode: "open" }));
  };
  const slots = [
    [2, "Low", 1],
    [15, "Medium", 5],
    [44, "Random 1-4", 0],
  ];
  while (slots.length < 12) slots.push([0, "", 0]);
  const data = {
    "language.v1": right ? "ru" : "en",
    "roomProfiles.v1": [["sample_room", { limit: 15, slots }]],
  };
  window.GM_getValue = (key, fallback) => structuredClone(data[key] ?? fallback);
  window.GM_setValue = (key, value) => (data[key] = structuredClone(value));
  window.pad = {
    id: right ? "DualSense Wireless Controller" : "Xbox Elite Wireless Controller",
    index: 0,
    mapping: "standard",
    connected: true,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })),
  };
  navigator.getGamepads = () => (window.pad.connected ? [window.pad] : []);
  const field = document.querySelector("textarea");
  const balance = document.querySelector('[data-testid="header-token-balance"]');
  window.sends = [];
  window.drafts = [];
  field.oninput = () => window.drafts.push(field.value);
  document.querySelector('[data-testid="send-button"]').onclick = () => {
    window.sends.push({ command: field.value, time: performance.now() });
    const amount = Number(field.value.slice(5));
    field.value = "";
    balance.textContent = parseInt(balance.textContent, 10) - amount + " tokens";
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
            '<button type="button" data-testid="send-button">Send</button></div></div>',
        })
      : route.abort(),
  );
  const wait = (ms) => page.waitForTimeout(ms);
  const load = async (right, limit, threshold = 15) => {
    await page.goto(url);
    await page.evaluate(fixture, right);
    if (threshold !== 15)
      await page.evaluate((threshold) => {
        const rooms = GM_getValue("roomProfiles.v1");
        rooms[0][1].limit = threshold;
        GM_setValue("roomProfiles.v1", rooms);
      }, threshold);
    if (limit !== undefined)
      await page.evaluate((limit) => {
        window.GM_setValue("controls.v1", {
          limit,
          strength: 0,
          request: true,
          confirm: true,
          stop: true,
        });
      }, limit);
    await page.addScriptTag({ path: path.join(__dirname, "TipPad.user.js") });
    await page.waitForSelector("#padPulseTab");
    await wait(260);
  };
  const buttons = (...ids) =>
    page.evaluate((ids) => {
      window.pad.buttons.forEach((b, i) => {
        b.pressed = ids.includes(i);
        b.value = Number(b.pressed);
      });
    }, ids);
  const press = async (ids, ms = 115) => {
    await buttons(...ids);
    await wait(ms);
    await buttons();
    await wait(260);
  };
  const axis = (i, value) =>
    page.evaluate(([i, value]) => (window.pad.axes[i] = value), [i, value]);
  const gap = async () => Number(await page.inputValue("#gap"));
  const events = () => page.evaluate(() => window.sends);
  const arm = async () => {
    await page.click("#arm");
    await page.click("#confirmLive");
    await page
      .locator("#mode")
      .filter({ hasText: /LIVE|ТОКЕНЫ/ })
      .waitFor();
    await wait(260);
  };

  for (const right of [false, true]) {
    const [trigger, stick, vertical, start, next, previous] = right
      ? [7, 11, 3, 0, 1, 2]
      : [6, 10, 1, 13, 15, 14];
    await load(right);
    if (!right) {
      await press([6, 11], 950);
      assert.notEqual(await page.getAttribute("#padPulseTab", "aria-pressed"), "true");
      assert.deepEqual(await events(), []);
    }
    await page.click("#compact");
    await wait(260);
    await press([trigger, stick], 950);
    assert.equal(await page.getAttribute("#padPulseTab", "aria-pressed"), "true");
    assert.equal(await page.inputValue("#pulseCount"), "5");
    assert.equal(await gap(), 2);
    if (process.env.TIPPAD_SHOTS) {
      await page.mouse.move(0, 0);
      await page.locator("main").screenshot({
        path: path.join(process.env.TIPPAD_SHOTS, right ? "pad-pulse.png" : "pad-pulse-en.png"),
      });
    }
    await press([next]);
    assert.match(await page.innerText("#pulseCost"), /\b75\b/);
    await press([previous]);
    assert.match(await page.innerText("#pulseCost"), /\b10\b/);
    await axis(vertical, 0.15);
    await wait(300);
    assert.equal(await gap(), 2, "stick drift must not edit the gap");
    await axis(vertical, 0);
    await arm();
    await press([start]);
    await page.waitForFunction(() => window.sends.length === 1);
    assert(await page.isVisible("#gap"));
    assert(await page.isVisible("#padStop"));
    await wait(170);
    await axis(vertical, 1);
    await page.waitForFunction(() => window.panelRoot.getElementById("gap").valueAsNumber >= 6);
    await axis(vertical, 0);
    const rest = await gap();
    await page.waitForFunction(() => window.sends.length === 2);
    const [first, second] = await events();
    console.log(
      right ? "PS right" : "Xbox left",
      "target ms",
      1000 + rest * 100,
      "observed ms",
      Math.round(second.time - first.time),
    );
    assert(
      second.time - first.time >= 1000 + rest * 100 - 40,
      "moving the stick must shift the pending click",
    );
    await axis(vertical, -1);
    await page.waitForFunction(
      (old) => window.panelRoot.getElementById("gap").valueAsNumber < old,
      rest,
    );
    await axis(vertical, 0);
    await wait(260);
    await press([right ? stick : start], 300);
    await page.waitForSelector("#run", { state: "hidden" });
    await wait(1200);
    assert.deepEqual(
      (await events()).map((e) => e.command),
      ["/tip 2", "/tip 2"],
    );
    assert.equal(await page.evaluate(() => window.GM_getValue("sessionSpend.v1")), 4);
  }

  // A 75-token run needs a separate confirmation even though a single
  // 15-token tip fits the room's threshold. The confirming bumper is held.
  await load(true);
  await page.click("#padPulseTab");
  await wait(260);
  await press([1]);
  await arm();
  await press([0]);
  assert.deepEqual(await page.evaluate(() => window.drafts), []);
  assert(await page.isHidden("#run"));
  await press([5]);
  await press([5], 1150);
  await page.waitForFunction(() => window.sends.length === 1);
  assert.equal((await events())[0].command, "/tip 15");
  const initial = await page.innerText("#freeze");
  await press([5]);
  assert.notEqual(await page.innerText("#freeze"), initial);
  await press([5]);
  assert.equal(await page.innerText("#freeze"), initial);
  await page.evaluate(() => {
    window.pad.connected = false;
  });
  await page.waitForSelector("#run", { state: "hidden" });
  await page.locator("#mode").filter({ hasText: "ТЕСТ" }).waitFor();
  assert.equal((await events()).length, 1);

  await load(false);
  await page.click("#padPulseTab");
  await wait(260);
  await press([12]);
  assert.equal(await page.inputValue("#pulseCount"), "10");
  assert.match(await page.innerText("#pulseCost"), /\b20\b/);
  const infinite = async (on) => {
    assert.equal(await page.getAttribute("#pulseInfinite", "aria-pressed"), String(on));
    assert.equal(await page.isHidden("#pulseCount"), on);
    assert(await page.isHidden("#run"), "changing the repeat setting must never start a run");
  };
  // Holding a settings button past the payment timeout is still safe.
  await press([12], 2750);
  await infinite(true);
  await press([12]);
  await infinite(false);
  assert.equal(await page.inputValue("#pulseCount"), "10", "restore the previous finite count");
  await press([6, 10], 950);
  assert.notEqual(await page.getAttribute("#padPulseTab", "aria-pressed"), "true");
  assert.deepEqual(await events(), []);

  // No pointer input after entering fullscreen. Check both the activation
  // chord and a selection after the transient feedback has gone away.
  await load(false);
  await page.evaluate(() => document.documentElement.requestFullscreen());
  await page.waitForSelector("main", { state: "hidden" });
  await wait(300);
  await press([6, 10], 960);
  await press([4, 10], 1360);
  await page.waitForSelector("#padPrompt");
  await press([4], 1140);
  await page.waitForFunction(() => window.panelRoot.getElementById("mode").textContent === "LIVE");
  await page.waitForSelector("#notice", { state: "hidden" });
  await press([15]);
  assert.match(await page.innerText("#noticeText"), /15 × 5 = 75 tokens/);
  await press([14]);
  assert.match(await page.innerText("#noticeText"), /2 × 5 = 10 tokens/);
  await press([12], 950);
  assert.match(await page.innerText("#noticeText"), /∞.*2 tokens/);
  await press([12]);
  assert.match(await page.innerText("#noticeText"), /2 × 5 = 10 tokens/);
  await axis(1, 1);
  await page.waitForFunction(() => window.panelRoot.getElementById("gap").valueAsNumber > 10);
  await axis(1, 0);
  assert(await page.isChecked("#wideGap"));
  await wait(200);
  await press([13]);
  await page.waitForFunction(() => window.sends.length === 1);
  assert.match(await page.innerText("#noticeText"), /Gap/);
  await press([10]);
  assert.equal((await events()).length, 1);
  assert.equal(await page.textContent("#mode"), "TEST");
  await page.evaluate(() => document.exitFullscreen());

  await load(true);
  await page.click("#mouseTab");
  await page.click("#pulseTab");
  await page.fill("#pulseCount", "");
  await press([7, 11], 980);
  assert.equal(await page.getAttribute("#padPulseTab", "aria-pressed"), "false");
  await page.click("#singleTab");
  await page.click("#padPulseTab");
  assert.equal(await page.inputValue("#pulseCount"), "5");
  await wait(250);
  await press([0]);
  await page.waitForSelector("#run");
  assert(await page.isVisible("#gap"));
  assert(await page.isVisible("#padStop"));
  if (process.env.TIPPAD_SHOTS)
    await page
      .locator("main")
      .screenshot({ path: path.join(process.env.TIPPAD_SHOTS, "running-pad.png") });
  await press([11]);
  await page.waitForSelector("#run", { state: "hidden" });
  assert.deepEqual(await events(), []);

  // Left-hand practice continues beyond five steps, even when the session
  // budget could not pay for a single tip. A stick click stops it.
  await load(false, 1);
  await page.click("#padPulseTab");
  await wait(260);
  await press([12], 950);
  await infinite(true);
  await press([13]);
  await page.waitForSelector("#run");
  await wait(170);
  await axis(1, -1);
  await page.waitForFunction(() => window.panelRoot.getElementById("gap").valueAsNumber === 1);
  await axis(1, 0);
  await wait(5500);
  assert(await page.isVisible("#run"), "infinite practice must outlast the saved count");
  await press([4]);
  assert.equal(await page.innerText("#freeze"), "Resume");
  assert.match(await page.innerText("#remaining"), /∞/);
  // Change the next effect without resuming. Keep the stick's absolute
  // 0.1 s gap, skip Random, and stop at either end of the price list.
  const checkChoice = async (label, amount, ticks) => {
    const text = await page.innerText("#switchCurrent");
    assert(text.includes(label), text);
    assert.match(text, new RegExp("\\b" + amount + "\\b"));
    assert.equal(await gap(), ticks);
  };
  await checkChoice("Low", 2, 1);
  await press([14]);
  await checkChoice("Low", 2, 1);
  await buttons(15);
  await wait(160);
  await checkChoice("Low", 2, 1);
  await buttons();
  await wait(260);
  await checkChoice("Medium", 15, 1);
  await press([15]);
  await checkChoice("Medium", 15, 1);
  await press([14]);
  await checkChoice("Low", 2, 1);
  assert.equal(await page.innerText("#freeze"), "Resume");
  await press([4]);
  assert.equal(await page.innerText("#freeze"), "Pause");
  await press([10]);
  await page.waitForSelector("#run", { state: "hidden" });
  assert.deepEqual(await events(), []);
  assert.deepEqual(await page.evaluate(() => window.drafts), []);
  assert.equal(await page.evaluate(() => window.GM_getValue("sessionSpend.v1", 0)), 0);

  // Right-hand live playback requires confirmation even at 2 tokens per tip
  // with a room threshold of 15. Five tokens allow exactly two full steps.
  await load(true, 5);
  await page.click("#padPulseTab");
  await wait(260);
  await press([3], 950);
  await infinite(true);
  if (process.env.TIPPAD_SHOTS)
    await page
      .locator("main")
      .screenshot({ path: path.join(process.env.TIPPAD_SHOTS, "infinite-pad.png") });
  await press([3], 950);
  await infinite(false);
  assert.equal(await page.inputValue("#pulseCount"), "5");
  await arm();
  await press([3], 950);
  await infinite(true);
  await press([0]);
  assert(await page.isHidden("#run"));
  assert.match(await page.innerText("#status"), /∞.*2 ток.*5 ток/);
  await press([5]);
  assert.deepEqual(await page.evaluate(() => window.drafts), []);
  await press([5], 1150);
  await page.waitForFunction(() => window.sends.length >= 2);
  await page.waitForSelector("#run", { state: "hidden" });
  await wait(1300);
  assert.deepEqual(
    (await events()).map((e) => e.command),
    ["/tip 2", "/tip 2"],
  );
  assert.equal(await page.evaluate(() => window.GM_getValue("sessionSpend.v1")), 4);
  console.log("Infinite controller pulses, manual stop, confirmation and partial budget passed");

  // Circle selects the next price, square goes back. Each interval comes
  // from the effect already sent, even after the next selection changes.
  await load(true, 40);
  await page.click("#padPulseTab");
  await wait(260);
  await press([3], 950);
  await infinite(true);
  await arm();
  await press([0]);
  await press([5]);
  await press([5], 1150);
  await page.waitForFunction(() => window.sends.length === 1);
  await press([1]);
  await checkChoice("Medium", 15, 2);
  await page.waitForFunction(() => window.sends.length === 2);
  await press([2]);
  await checkChoice("Low", 2, 2);
  if (process.env.TIPPAD_SHOTS)
    await page
      .locator("main")
      .screenshot({ path: path.join(process.env.TIPPAD_SHOTS, "switch-pad.png") });
  await page.waitForFunction(() => window.sends.length >= 3, undefined, { timeout: 8000 });
  await press([11]);
  await page.waitForSelector("#run", { state: "hidden" });
  await wait(1300);
  const clicks = await events();
  assert.deepEqual(
    clicks.map((e) => e.command),
    ["/tip 2", "/tip 15", "/tip 2"],
  );
  assert.equal(await page.evaluate(() => window.GM_getValue("sessionSpend.v1")), 19);
  const short = clicks[1].time - clicks[0].time;
  const long = clicks[2].time - clicks[1].time;
  assert(short >= 1100 && short <= 2200, "Expected 1.2 s after Low, got " + short + " ms");
  assert(long >= 5050 && long <= 6800, "Expected 5.2 s after Medium, got " + long + " ms");
  console.log("Infinite 2 -> 15 -> 2 intervals (ms)", Math.round(short), Math.round(long));

  // In hidden fullscreen, a price above the room threshold blocks new
  // clicks until the same direction is held for 1 s and released.
  await load(false, 40, 2);
  await page.click("#padPulseTab");
  await wait(260);
  await press([12], 950);
  await page.evaluate(() => document.documentElement.requestFullscreen());
  await page.waitForSelector("main", { state: "hidden" });
  await wait(300);
  await press([4, 10], 1360);
  await page.waitForSelector("#padPrompt");
  await press([4], 1140);
  await page.waitForFunction(() => window.panelRoot.getElementById("mode").textContent === "LIVE");
  await press([13]);
  await press([4]);
  await press([4], 1150);
  await page.waitForFunction(() => window.sends.length === 1);
  await press([15]);
  assert.match(await page.innerText("#noticeText"), /Medium.*15.*Hold/);
  await press([15]);
  await wait(750);
  assert.equal((await events()).length, 1);
  await buttons(15);
  await wait(1200);
  assert.equal((await events()).length, 1);
  assert.match(await page.innerText("#noticeText"), /Release to confirm/);
  await buttons();
  await page.waitForFunction(() => window.sends.length === 2);
  await press([10]);
  assert.deepEqual(
    (await events()).map((e) => e.command),
    ["/tip 2", "/tip 15"],
  );
  assert.equal(await page.textContent("#mode"), "TEST");
  await page.evaluate(() => document.exitFullscreen());
  console.log("Hidden fullscreen direction confirmation passed");

  // A held direction selects a batch on release. It must not also select
  // the next effect or start sending. A short press still selects an effect.
  const checkBatch = async (count) => {
    assert.equal(await page.getAttribute("#batchToggle", "aria-pressed"), String(!!count));
    if (count) {
      assert.equal(await page.inputValue("#batchCount"), String(count));
      assert.equal(await page.getAttribute("#pulseInfinite", "aria-pressed"), "false");
    }
    assert(await page.isHidden("#run"), "changing batch settings must not start a run");
  };
  await load(false);
  await page.click("#padPulseTab");
  await wait(260);
  await buttons(15);
  await wait(950);
  await checkBatch(0);
  await buttons();
  await wait(260);
  await checkBatch(30);
  await press([15], 950);
  await checkBatch(0);
  await press([15]);
  assert.match(await page.innerText("#pulseCost"), /\b75\b/);
  await press([14]);
  await press([15], 950);
  await checkBatch(30);
  await press([12]);
  await checkBatch(50);
  await press([13]);
  await page.waitForSelector("#run");
  await press([10]);
  await page.waitForSelector("#run", { state: "hidden" });
  assert.deepEqual(await page.evaluate(() => window.drafts), []);
  assert.deepEqual(await events(), []);
  assert.equal(await page.evaluate(() => window.GM_getValue("sessionSpend.v1", 0)), 0);
  await press([12], 950);
  await infinite(true);
  await checkBatch(0);

  // The entire 60-token batch is below the room's 100-token threshold.
  // Still require a separate confirmation, and leave room for an erroneous
  // extra click so a session limit cannot hide an off-by-one error.
  await load(true, 120, 100);
  await page.click("#padPulseTab");
  await wait(260);
  await arm();
  await press([1], 950);
  await checkBatch(30);
  await press([0]);
  assert(await page.isHidden("#run"));
  assert.match(await page.innerText("#status"), /\b60\b/);
  await press([5]);
  assert.deepEqual(await page.evaluate(() => window.drafts), []);
  assert.deepEqual(await events(), []);
  await press([5], 1150);
  await page.waitForFunction(() => window.sends.length >= 30, undefined, { timeout: 16000 });
  await page.waitForSelector("#run", { state: "hidden" });
  await wait(500);
  const batch = await events();
  assert.deepEqual(
    batch.map((e) => e.command),
    Array(30).fill("/tip 2"),
  );
  assert.equal(await page.evaluate(() => window.GM_getValue("sessionSpend.v1")), 60);
  assert.equal(await page.inputValue('textarea[data-testid="chat-input"]'), "");
  console.log("Quick batch selection, manual stop, confirmation and 30 separate tips passed");
}

async function test() {
  const browser = await chromium.launch({ executablePath: process.env.TIPPAD_BROWSER });
  try {
    const page = await browser.newPage({
      viewport: { width: 1050, height: 900 },
      serviceWorkers: "block",
    });
    page.setDefaultTimeout(4500);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await run(page);
    assert.deepEqual(errors, []);
    console.log("One-handed Xbox and PlayStation pulses, timing, confirmation and stop passed");
  } finally {
    await browser.close();
  }
}

test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
