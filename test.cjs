// Offline tests. No account, controller, extension or remote website needed.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const src = fs.readFileSync(path.join(__dirname, "TipPad.user.js"), "utf8");
const { stamp } = require("./channel.cjs");
const { version } = require("./package.json");
const lock = require("./package-lock.json");
const stableURL = "https://raw.githubusercontent.com/nd4y/TipPad/main/TipPad.user.js";
const betaURL = "https://raw.githubusercontent.com/nd4y/TipPad/develop/TipPad.user.js";
assert.equal(lock.version, version);
assert.equal(lock.packages[""].version, version);
assert.equal(stamp(src, version), src);
const stable = stamp(src, "1.3.0");
const beta = stamp(stable, "1.4.0-beta.1");
for (const [code, url, expected] of [
  [stable, stableURL, "1.3.0"],
  [beta, betaURL, "1.4.0-beta.1"],
]) {
  const fields = code.split("// ==/UserScript==")[0].split("\n");
  for (const [key, value] of Object.entries({
    name: "TipPad - Xbox для Chaturbate",
    namespace: "https://github.com/nd4y/TipPad",
    version: expected,
    downloadURL: url,
    updateURL: url,
  })) {
    const entries = fields.filter((line) => line.startsWith("// @" + key + " "));
    assert.deepEqual(
      entries.map((line) => line.slice(4 + key.length).trim()),
      [value],
    );
  }
}
assert.equal(stamp(beta, "1.3.0"), stable);
assert.throws(() => stamp(src, "1.3.0-preview"));
assert.throws(() => stamp(src.replace("// @updateURL", "// @downloadURL"), "1.3.0"));
console.log("Stable/Beta metadata, versions and shared userscript identity passed");
const core = vm.runInNewContext(
  src.slice(0, src.indexOf("const demo =")) +
    "return {controller,panelGesture,activationGesture,activationConfirmation,pulseStick,original,valid,plan,examples,patternsFor,preference,chooseLayout,nextStep}; })();",
);
// The count picker ends at 100. A continuous run never expands that array.
const oneStep = { amount: 2 };
const alternate = { amount: 15 };
const continuous = { infinite: true, steps: [oneStep] };
for (let i = 0; i < 1001; i++) {
  const choice = i % 2 ? alternate : oneStep;
  assert.equal(core.nextStep(continuous, i, choice), choice);
}
assert.equal(continuous.steps.length, 1);
const fixed = { steps: [oneStep, alternate] };
assert.equal(core.nextStep(fixed, 0, alternate), oneStep);
assert.equal(core.nextStep(fixed, 1, oneStep), alternate);
assert.equal(core.nextStep(fixed, 2, oneStep), undefined);
console.log("1001 alternating continuous steps and fixed sequence boundaries passed");
const amounts = [2, 5, 20, 25, 3, 6, 9, 12, 10, 30, 40, 60];
assert.deepEqual(
  Array.from(core.original, (row) => row[0]),
  amounts,
);
assert.deepEqual(
  Array.from(core.original, (row) => row[2]),
  Array(12).fill(0),
);
assert(!core.valid({ limit: -1, slots: core.original }));
assert(!core.valid({ limit: 0, slots: [] }));
const base = { limit: 15, slots: core.original };
const repeating = { name: "Pulse", line: "2@1; 5; 9@20", seconds: 5, repeat: 2 };
const plan = core.plan(repeating);
assert.equal(plan.amount, 32);
assert.equal(plan.duration, 32);
assert.deepEqual(
  Array.from(plan.steps, (step) => [step.amount, step.wait]),
  [
    [2, 1],
    [5, 5],
    [9, 20],
    [2, 1],
    [5, 5],
    [9, 20],
  ],
);
assert.equal(core.plan({ ...repeating, line: "2", repeat: 100 }).amount, 200);
assert(core.valid(base));
assert(core.valid({ ...base, patterns: core.examples }));
assert(core.valid({ ...base, patterns: [null, null, null, null] }));
assert(!core.valid({ ...base, patterns: [null] }));
assert(!core.valid({ ...base, patterns: [null, null, null, { ...repeating, repeat: 0 }] }));
assert.equal(core.patternsFor(base, "demo_room").length, 4);
assert(core.patternsFor(base, "other").every((x) => x === null));
for (const change of [
  { line: "" },
  { line: "1;2;" },
  { line: "3@0" },
  { line: "2@3601" },
  { line: "1.2" },
  { line: "0" },
  { line: "-1" },
  { line: "1,2" },
  { line: "3e2" },
  { line: "5@5@5" },
  { line: "1000000" },
  { seconds: 0 },
  { seconds: 1.2 },
  { seconds: 3601 },
  { repeat: 34 },
  { repeat: 0 },
  { repeat: 1.5 },
  { name: " " },
])
  assert.throws(() => core.plan({ ...repeating, ...change }));
const xboxId =
  "Xbox Elite Wireless Controller Series 2 (STANDARD GAMEPAD Vendor: 045e Product: 0b00)";
const psId = "Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)";
for (const [id, type] of [
  [xboxId, "xbox"],
  ["XInput STANDARD GAMEPAD", "xbox"],
  ["045e-028e-Controller", "xbox"],
  [psId, "ps"],
  ["054c-09cc-Wireless Controller", "ps"],
  ["DualShock 4", "ps"],
  ["DualSense Edge Wireless Controller", "ps"],
  ["PlayStation 5", "ps"],
  ["PS4 Controller", "ps"],
  ["Wireless Controller", "both"],
  ["", "both"],
  ["Unidentified", "both"],
])
  assert.equal(core.chooseLayout("auto", id).type, type);
assert.equal(core.preference("unknown"), "auto");
assert.equal(core.chooseLayout("ps", xboxId).type, "ps");
assert.equal(core.chooseLayout("xbox", psId).type, "xbox");
assert.deepEqual([...core.chooseLayout("auto", psId).keys], ["↓ ×", "→ ○", "← □", "↑ △"]);
assert.deepEqual([...core.chooseLayout("auto", xboxId).keys], ["↓ A", "→ B", "← X", "↑ Y"]);
function gamepadButtons(ids) {
  return Array.from({ length: 17 }, (_, i) => ({
    value: +ids.includes(i),
    pressed: ids.includes(i),
  }));
}

// Each segment is [duration in ms, ...held buttons]. Record every triggering frame.
function gestureTimes(...segments) {
  return runGesture(core.panelGesture(), segments);
}
function runGesture(gesture, segments) {
  const fired = [];
  let now = 0;
  for (const segment of segments) {
    if (segment === "reset") {
      gesture.reset();
      continue;
    }
    if (segment === "gap") {
      now += 260; // Missing frames during an otherwise valid inter-click pause.
      continue;
    }
    const [duration, ...ids] = segment;
    const buttons = gamepadButtons(ids);
    for (let dt = 0; dt < duration; dt += 10)
      if (gesture.step(now + dt, buttons)) fired.push(now + dt);
    now += duration;
  }
  return fired;
}
for (const trigger of [6, 7]) {
  const stick = trigger + 4,
    chord = [1100, trigger, stick];
  const times = (...steps) => runGesture(core.activationGesture(true), steps);
  assert.deepEqual(times([180], chord), [980]);
  assert.deepEqual(times([180], [150, trigger], chord), [1130]);
  for (const seq of [
    [chord],
    [[180], [790, trigger, stick]],
    [[180], [1100, trigger, stick ^ 1]],
    [[180], [400, trigger, stick], "gap", chord],
    [[180], [1000, trigger, stick, 0]],
  ])
    assert.deepEqual(times(...seq), []);
  const gesture = core.activationGesture(true);
  for (let t = 0; t < 1400; t += 20) {
    const buttons = gamepadButtons(t < 200 ? [] : [trigger, stick]);
    if (t >= 200) buttons[trigger].value = 0.65;
    assert.equal(gesture.step(t, buttons), undefined);
  }
}
for (const vertical of [1, 3]) {
  const axes = (value) => Array.from({ length: 4 }, (_, i) => (i === vertical ? value : 0));
  const { step } = core.pulseStick();
  assert.equal(step(0, axes(1), 1), 0);
  assert.equal(step(20, axes(0.16), 1), 0);
  assert.equal(step(40, axes(0.25), 1), 0);
  assert.equal(step(60, axes(-0.4), 1), -1);
  assert.equal(step(220, axes(-0.4), 1), 0);
  assert.equal(step(500, axes(-1), 1), 0);
  assert.equal(step(520, axes(-1), 1), 0);
  assert.equal(step(540, axes(0), 1), 0);
  assert.equal(step(560, [0, 0.7, 0, -0.8], 1), 0);
  assert.equal(step(580, axes(0.8), 1), 0);
  assert.equal(step(600, undefined, 1), 0);
  assert.equal(step(620, axes(NaN), 1), 0);
  const travel = (ms, value) => {
    const stick = core.pulseStick();
    stick.step(0, axes(0), 1);
    let ticks = 0;
    for (let t = 20; t <= 1020; t += ms) ticks += stick.step(t, axes(value), 1);
    return ticks;
  };
  assert.equal(travel(10, 1), travel(40, 1));
  assert(travel(10, 1) > travel(10, 0.4));
  assert.equal(travel(10, -1), -travel(10, 1));
}
console.log("Pulse chords, stick speed, neutral, frame rates and drift passed");
for (const bumper of [4, 5]) {
  const stick = bumper + 6,
    other = bumper === 4 ? 5 : 4;
  const both = [1500, bumper, stick];
  const times = (...steps) => runGesture(core.activationGesture(), steps);
  assert.deepEqual(times([180], both), [1380]);
  for (const first of [bumper, stick]) assert.deepEqual(times([180], [250, first], both), [1630]);
  for (const steps of [
    [both],
    [[100], both],
    [[180], [1190, bumper, stick]],
    [[180], [1500, bumper, other + 6]],
    [[180], [1500, bumper, stick, 0]],
    [[180], [900, stick], both],
    [[180], [400, bumper, stick], "gap", both],
    [[180], [400, bumper, stick], "reset", both],
    [[180], [500, bumper, stick], [100, bumper], both],
  ])
    assert.deepEqual(times(...steps), [], JSON.stringify(steps));
  const confirm = () => {
    const step = core.activationConfirmation(bumper, 0);
    return (ms, ...ids) => step(ms, gamepadButtons(ids));
  };
  const step = confirm();
  assert.equal(step(50, bumper, stick), "release");
  assert.equal(step(100, bumper), "release");
  assert.equal(step(150), "release");
  assert.equal(step(270), "ready");
  for (let now = 300; now < 1300; now += 100) assert.equal(step(now, bumper), "hold");
  assert.equal(step(1300, bumper), "accept");
  for (const wrong of [
    [100, bumper],
    [200, other],
    [200, bumper, stick],
    [200, 0],
    [280, bumper],
  ]) {
    const f = confirm();
    f(0);
    assert.equal(f(...wrong), "cancel");
  }
  const early = confirm();
  early(0);
  early(180, bumper);
  assert.equal(early(350), "cancel");
  const timeout = confirm();
  assert.equal(timeout(0), "release");
  for (let now = 200; now < 10000; now += 200) assert.equal(timeout(now), "ready");
  assert.equal(timeout(10000), "cancel");
}
console.log("Left and right activation, interruption, deadline and neutral checks passed");
for (const stick of [10, 11]) {
  for (const [first, pause, second, valid] of [
    [30, 50, 30, true],
    [300, 450, 300, true],
    [29, 100, 100, false],
    [301, 100, 100, false],
    [100, 49, 100, false],
    [100, 451, 100, false],
    [100, 100, 29, false],
    [100, 100, 301, false],
  ])
    assert.deepEqual(
      gestureTimes([120], [first, stick], [pause], [second, stick], [600]),
      valid ? [120 + first + pause + second] : [],
      JSON.stringify({ stick, first, pause, second }),
    );
  const click = [100, stick];
  const other = stick === 10 ? 11 : 10;
  for (const sequence of [
    [[119], click, [100], click],
    [[180], click],
    [[180], click, [100], [100, other]],
    [[180], click, [100], [100, 10, 11]],
    [[180], click, [50], [50, 4], [50], click],
    [[180], click, [100], [100, stick, 0]],
    [[180], click, [100], [1000, stick]],
    [[180], click, [50], "gap", [50], click],
    [[180], click, [50], "reset", [180], click],
  ])
    assert.deepEqual(gestureTimes(...sequence, [600]), [], JSON.stringify(sequence));
}
console.log("Both sticks, double-click timing, release, interruptions and reset passed");

function sim(limit = 15, plans = null, layout = core.chooseLayout("auto", xboxId)) {
  let time = 0;
  const tips = [],
    messages = [];
  const pad = core.controller(
    { limit, slots: core.original, plans },
    (t) => tips.push(t.amount),
    (m) => messages.push(m),
    undefined,
    () => layout,
  );
  function tick(ms, ...ids) {
    for (let dt = 0; dt < ms; dt += 20) {
      time += 20;
      pad.step(time, gamepadButtons(ids));
    }
  }
  tick(200);
  return {
    tick,
    tips,
    messages,
    pad,
    jump: () => {
      time += 500;
    },
  };
}
// A batch always requires explicit consent in live mode, even when the
// room threshold covers the total. Selection alone is enough for practice.
for (const [start, bumper] of [
  [13, 4],
  [0, 5],
]) {
  for (const n of [2, 30, 100]) {
    for (const live of [false, true]) {
      const batch = {
        live,
        batch: true,
        rule: oneStep,
        amount: 2 * n,
        steps: Array(n).fill(oneStep),
      };
      const { tick, tips, messages } = sim(9999, [batch]);
      tick(120, start);
      tick(300);
      assert.deepEqual(tips, live ? [] : [batch.amount]);
      if (!live) continue;
      assert(messages.at(-1).includes(n + " × 2 = " + batch.amount));
      tick(100, bumper);
      tick(120);
      tick(900, bumper);
      assert.deepEqual(tips, []);
      tick(500, bumper);
      tick(300);
      assert.deepEqual(tips, [batch.amount]);
    }
  }
}
console.log("Batch totals and both one-handed confirmations passed");
let count = 0;
for (const layout of [
  core.chooseLayout("auto", xboxId),
  core.chooseLayout("auto", psId),
  core.chooseLayout("auto", ""),
])
  for (const [buttons, bumper] of [
    [[13, 15, 14, 12], 4],
    [[0, 1, 2, 3], 5],
  ]) {
    for (let i = 0; i < 12; i++) {
      for (const limit of [0, 15, amounts[i], amounts[i] - 1]) {
        const { tick, tips, messages } = sim(limit, null, layout);
        const mod = i >= 8 ? [bumper + 2] : i >= 4 ? [bumper] : [];
        tick(80, ...mod);
        tick(140, ...mod, buttons[i % 4]);
        tick(80, ...mod);
        tick(280);
        if (amounts[i] > limit) {
          assert.deepEqual(tips, []);
          assert(messages.at(-1).includes(layout.banks[1]));
          tick(140, bumper);
          tick(120);
          assert(messages.at(-1).includes(layout.buttons[bumper]));
          tick(980, bumper);
          assert.deepEqual(tips, []);
          tick(1500, bumper);
        }
        assert.deepEqual(tips, [amounts[i]]);
        count++;
      }
    }
  }
for (const action of [
  (t) => t(5000, 4),
  (t) => {
    t(100, 5);
    t(100);
    t(1600, 4);
  },
  (t) => {
    t(100, 4);
    t(100);
    t(100, 4);
  },
  (t) => {
    t(100, 4);
    t(2000);
    t(1200, 4);
  },
  (t) => {
    t(7200);
    t(100, 4);
    t(100);
    t(1200, 4);
  },
  (t) => {
    t(100, 4);
    t(100);
    t(800, 4);
    t(500, 4, 2);
  },
  (t, p) => {
    t(100, 5);
    t(100);
    t(700, 5);
    p.pad.reset();
    t(500, 5);
  },
  (t, p) => {
    t(100, 5);
    t(100);
    t(700, 5);
    p.jump();
    t(500, 5);
  },
]) {
  const p = sim();
  p.tick(100, 2);
  p.tick(300);
  action(p.tick, p);
  assert.deepEqual(p.tips, []);
  count++;
}
for (const ids of [[0, 1], [12, 15], [4, 1], [6, 5, 12], [0, 4], [8], [16]]) {
  const p = sim(9999);
  p.tick(100, ...ids);
  p.tick(400);
  assert.deepEqual(p.tips, []);
  count++;
}
const p = sim();
p.tick(3600, 0);
p.tick(500);
assert.deepEqual(p.tips, []);
console.log("Controller checks passed:", count + 1);
for (const [button, bumper] of [
  [13, 4],
  [0, 5],
]) {
  for (const limit of [0, 3, 4, 15]) {
    const ticket = core.plan({ line: "2", name: "Two", seconds: 1, repeat: 2 });
    const { tick, tips } = sim(limit, [ticket, null, null, null]);
    tick(100, button);
    tick(300);
    if (limit < 4) {
      assert.deepEqual(tips, []);
      tick(140, bumper);
      tick(140);
      tick(1200, bumper);
    }
    assert.deepEqual(tips, [4]);
  }
}
console.log("Pattern syntax, limits, v1.0 profiles and total threshold passed");
if (process.argv.includes("--browser"))
  browserTest().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
async function browserTest() {
  const { chromium } = require("playwright");
  const browser = await chromium.launch({
    executablePath: process.env.TIPPAD_BROWSER,
    headless: true,
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1050, height: 820 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const html = `<style>body{background:#565668}</style><span data-testid="roomSubject-roomName">sample_room</span>
      <div id="ChatTabContainer"><div class="ChatTabContents"><div class="inputDiv">
      <textarea data-testid="chat-input"></textarea><button data-testid="send-button" type="button">Send</button>
      </div></div></div>`;
    await page.route("**/*", (route) =>
      route.request().url() === "https://fixture.invalid/sample_room/"
        ? route.fulfill({ contentType: "text/html", body: html })
        : route.abort(),
    );
    const fixture = ({ version, storage }) => {
      const orig = Element.prototype.attachShadow;
      Element.prototype.attachShadow = function () {
        return orig.call(this, { mode: "open" });
      };
      window.sent = [];
      window.GM_info = { script: { version } };
      window.locale = "ru";
      Object.assign(window, storage);
      const fields = {
        "language.v1": "locale",
        "roomProfiles.v1": "saved",
        "buttonLayout.v1": "labels",
        "panelView.v1": "panelView",
        "controls.v1": "prefsControl",
        "sessionSpend.v1": "spent",
        "attempts.v1": "attempts",
        "sessionOwner.v1": "owner",
      };
      window.GM_getValue = (k, d) => structuredClone(window[fields[k]] ?? d);
      window.GM_setValue = (k, v) => {
        if (!Object.hasOwn(fields, k)) throw Error("Unknown storage key");
        window[fields[k]] = structuredClone(v);
      };
      // The test page serves only the inline fixture.
      window.confirm = () => true;
      const field = document.querySelector('[data-testid="chat-input"]');
      document.querySelector('[data-testid="send-button"]').onclick = () => {
        const match = /^\/tip ([1-9]\d{0,5})$/.exec(field.value);
        if (!match) throw Error("Unexpected chat message");
        sent.push(match[1]);
        if (window.behavior !== "open") field.value = "";
        // The site can return focus to the composer after a successful send.
        field.focus();
        window.onChatTip?.(match[1]);
      };
      window.down = [];
      window.pads = 1;
      window.beforePads = [];
      window.afterPads = [];
      window.padId = "Xbox Elite Wireless Controller Series 2";
      window.mapping = "standard";
      window.buttonCount = 17;
      navigator.getGamepads = () => {
        const primary = Array.from({ length: window.pads }, () => ({
          id: window.padId,
          connected: true,
          vibrationActuator: window.motor,
          mapping: window.mapping,
          buttons: Array.from({ length: window.buttonCount }, (_, i) => ({
            pressed: down.includes(i),
            value: +down.includes(i),
          })),
        }));
        return [...window.beforePads, ...primary, ...window.afterPads].map(
          (p, index) => p && { ...p, index },
        );
      };
    };
    const openFixture = async (storage = {}) => {
      await page.goto("https://fixture.invalid/sample_room/");
      await page.evaluate(fixture, { version, storage });
      await page.addScriptTag({ content: src });
    };
    await openFixture();
    const status = () => page.locator("#status").innerText();
    const sent = () => page.evaluate(() => window.sent);
    const key = async (ids, ms = 120) => {
      await page.evaluate((ids) => (window.down = ids), ids);
      await page.waitForTimeout(ms);
    };
    const arm = async () => {
      await page.click("#arm");
      await page.waitForSelector("#livePrompt", { timeout: 3000 });
      assert.equal(await page.textContent("#mode"), "ТЕСТ");
      assert.match(await page.innerText("#livePrompt"), /sample_room/);
      await page.click("#confirmLive", { timeout: 3000 });
      await page
        .locator("#mode")
        .filter({ hasText: "ТОКЕНЫ" })
        .waitFor({ state: "attached", timeout: 3000 });
      await key([], 230);
      assert.equal(await page.innerText("#mode"), "ТОКЕНЫ", await status());
    };
    const tap = async (i = 0) => {
      await key([i]);
      await key([], 350);
    };
    const shot = async (file) => {
      if (process.env.TIPPAD_SHOTS)
        await page
          .locator("main")
          .screenshot({ path: path.join(process.env.TIPPAD_SHOTS, file + ".png") });
    };
    await page.waitForSelector("#arm", { timeout: 2000 });
    assert.equal(await page.locator("#arm").isDisabled(), true);
    await gestureWithoutProfile({ page, key, sent, openFixture });
    await page.click("#settings");
    assert.equal(await page.inputValue("#list"), "demo_room");
    await page.click("#copy");
    assert.equal(await page.inputValue("#name"), "sample_room");
    await page.click("#save");
    assert.equal(await page.evaluate(() => saved[1][1].patterns.length), 4);
    assert.deepEqual(await sent(), []);
    await page.waitForFunction(
      () =>
        [...document.body.children].some((el) =>
          el.shadowRoot?.getElementById("device").textContent.includes("готов"),
        ),
      null,
      { timeout: 3000 },
    );
    await key([], 500);
    await tap(1);
    assert.match(await status(), /Тест · 5/);
    assert.deepEqual(await sent(), []);
    assert.equal(await page.locator("#grid span").count(), 12);
    await shot("panel");
    await arm();
    await page.click("#updates summary");
    assert.equal(await page.innerText("#mode"), "ТЕСТ");
    assert.equal(
      await page.getAttribute("#switchChannel", "href"),
      version.includes("-beta.") ? stableURL : betaURL,
    );
    assert.deepEqual(await sent(), []);
    await page.click("#updates summary");
    await devicesBrowser({ page, key, tap, arm, sent, openFixture, shot });
    await fullscreenBrowser({ page, key, arm, tap, sent, openFixture, shot });
    await panelBrowser({ page, key, arm, tap, sent, openFixture });
    await layoutBrowser({ page, key, tap, arm, sent, status, shot });
    await page.click("#settings");
    assert.equal(await page.locator(".entry").count(), 12);
    await shot("editor");
    await page.locator(".entry").last().scrollIntoViewIfNeeded();
    assert(
      await page
        .locator(".entry")
        .last()
        .evaluate(
          (el) =>
            el.getBoundingClientRect().bottom <=
            el.getRootNode().querySelector("footer").getBoundingClientRect().top + 1,
        ),
    );
    await page.setViewportSize({ width: 320, height: 560 });
    assert(await page.locator("main").evaluate((el) => el.scrollWidth <= el.clientWidth));
    await page.click("#copy");
    await page.fill("#name", "test_room");
    await page.fill("#limit", "0");
    await page.locator(".entry input[type=number]").first().fill("23");
    await page.click("#save");
    assert.deepEqual(
      await page.evaluate(() => saved.map(([name, p]) => [name, p.limit, p.slots[0][0]])),
      [
        ["demo_room", 15, 2],
        ["sample_room", 15, 2],
        ["test_room", 0, 23],
      ],
    );
    await page.setViewportSize({ width: 1050, height: 820 });
    await page.click("#probe");
    await page.waitForTimeout(220);
    assert.match(await status(), /Чат готов/);
    const composer = page.locator('[data-testid="chat-input"]');
    assert.equal(await composer.inputValue(), "");
    assert.deepEqual(await sent(), []);
    await page.click("#arm");
    assert(
      await page.locator("#cancelLive").evaluate((el) => el.getRootNode().activeElement === el),
    );
    await page.click("#cancelLive");
    assert(await page.isHidden("#livePrompt"));
    assert.equal(await page.innerText("#mode"), "ТЕСТ");
    await page.click("#arm");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#livePrompt", { state: "hidden", timeout: 3000 });
    assert.equal(await page.innerText("#mode"), "ТЕСТ");
    assert.deepEqual(await sent(), []);
    await arm();
    await tap(1);
    assert.deepEqual(await sent(), ["5"]);
    assert.equal(await composer.inputValue(), "");
    assert(await composer.evaluate((el) => el !== document.activeElement));
    assert.equal(await page.innerText("#mode"), "ТОКЕНЫ");
    await key([], 1100);
    await tap(2);
    assert.match(await status(), /20 ток/);
    await shot("confirm");
    await page.click("#compact");
    await shot("mini");
    await key([5]);
    await key([]);
    await key([5], 1400);
    await key([], 300);
    assert.deepEqual(await sent(), ["5", "20"]);
    await page.click("#compact");
    await key([], 1000);
    await tap(12);
    await page.keyboard.press("Escape");
    await key([4]);
    await key([]);
    await key([4], 1200);
    await key([], 300);
    assert.deepEqual(await sent(), ["5", "20"]);
    await arm();
    await tap(12);
    await page.evaluate(() => (window.pads = 0));
    await key([], 100);
    assert.equal(await page.innerText("#mode"), "ТЕСТ");
    await page.evaluate(() => (window.pads = 1));
    await key([], 300);
    await arm();
    await tap(12);
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await key([], 200);
    assert.equal(await page.innerText("#mode"), "ТЕСТ");
    await arm();
    await composer.evaluate((el) => (el.value = "draft"));
    await tap();
    assert.equal(await page.innerText("#mode"), "ТЕСТ", await status());
    assert.equal(await composer.inputValue(), "draft");
    await composer.evaluate((el) => (el.value = ""));
    for (const type of ["cancel", "switch", "edit", "submit"]) {
      await arm();
      await composer.evaluate((input, type) => {
        input.addEventListener(
          "input",
          () => {
            if (type === "cancel") window.dispatchEvent(new Event("blur"));
            if (type === "switch")
              document.querySelector('[data-testid="roomSubject-roomName"]').textContent = "wrong";
            if (type === "edit") input.value = "46";
            if (type === "submit") document.querySelector('[data-testid="send-button"]').click();
          },
          { once: true },
        );
      }, type);
      await tap();
      await key([], 150);
      assert.equal(await composer.inputValue(), type === "edit" ? "46" : "", type);
      await composer.evaluate((input) => {
        input.value = "";
        input.blur();
        document.querySelector('[data-testid="roomSubject-roomName"]').textContent = "sample_room";
      });
      assert.equal(await page.innerText("#mode"), "ТЕСТ");
    }
    assert.deepEqual(await sent(), ["5", "20"]); // reject a second script trying to submit during input
    await page.evaluate(() => {
      history.pushState(null, "", "/test_room/");
      document.querySelector('[data-testid="roomSubject-roomName"]').textContent = "test_room";
    });
    await key([], 750);
    assert.match(await page.innerText("#summary"), /Все суммы/);
    await tap();
    assert.match(await status(), /23 ток/);
    await page.evaluate(() => {
      window.padId = "DualSense Edge";
      window.buttonCount = 18;
    });
    await key([], 260);
    assert.match(await page.innerText("#device"), /PlayStation/);
    await patternBrowser({ page, key, tap, arm, shot, sent, status });
    await updateBrowser(page);
    await page.addInitScript(() => {
      const orig = Element.prototype.attachShadow;
      Element.prototype.attachShadow = function () {
        return orig.call(this, { mode: "open" });
      };
    });
    await page.unrouteAll();
    await page.route("**/*", (route) =>
      route.request().url().startsWith("file:") ? route.continue() : route.abort(),
    );
    await page.goto(require("node:url").pathToFileURL(path.join(__dirname, "demo.html")).href);
    await page.waitForSelector("#grid", { timeout: 3000 });
    assert.equal(await page.isVisible("#updates"), false);
    assert.equal(await page.locator("#arm").isVisible(), false);
    assert.equal(await page.locator("#probe").isVisible(), false);
    assert.equal(await page.locator("#grid span").count(), 12);
    await page.click("#mouseTab");
    await page.click("#pulseTab");
    await page.click('#mouseGrid button[data-amount="2"]');
    assert.match(await page.innerText("#pulseInfo"), /1[.,]2/);
    await page.click("#startPulse");
    await page.waitForSelector("#run");
    await page.click("#halt");
    // Let the cancelled step leave the playback loop before switching inputs.
    await page.waitForTimeout(150);
    await page.click("#padTab");
    await page.click('[data-layout="ps"]');
    await page.click("#seriesTab");
    assert.equal(await page.locator(".card").count(), 4);
    assert.equal(await page.innerText(".card b"), "↓ ×");
    assert.equal(await page.locator("#arm").isVisible(), false);
    assert.deepEqual(errors, []);
    console.log("Offline browser checks passed:", browser.version());
  } finally {
    await browser.close();
  }
}

async function doubleClickStick(key, stick) {
  await key([stick]);
  await key([]);
  await key([stick]);
  await key([], 280);
}

async function gestureWithoutProfile({ page, key, sent, openFixture }) {
  await key([], 280);
  await key([10]);
  await key([], 560);
  assert(await page.isVisible("#settings"), "a single click must not collapse the panel");
  await key([10]);
  await key([]);
  await key([11]);
  await key([], 560);
  assert(await page.isVisible("#settings"), "clicks on different sticks must not combine");
  await doubleClickStick(key, 10);
  assert(await page.isVisible("main.mini"));
  const panelView = await page.evaluate(() => window.panelView);
  assert.equal(panelView.collapsed, true);
  assert.deepEqual(await sent(), []);

  await openFixture({ panelView });
  await page.waitForSelector("main.mini", { timeout: 3000 });
  await key([], 280);
  await doubleClickStick(key, 11);
  assert(await page.isVisible("#settings"));
  assert.equal(await page.evaluate(() => window.panelView.collapsed), false);
  assert(await page.isDisabled("#arm"));
  assert.deepEqual(await sent(), []);
}

async function devicesBrowser({ page, key, tap, arm, sent, openFixture, shot }) {
  const initial = await page.evaluate(() => ({ saved, labels: window.labels }));
  const effects = () => page.evaluate(() => window.effects);
  const result = (hasText) =>
    page.locator("#vibrationResult").filter({ hasText }).waitFor({ timeout: 2000 });
  const save = async () => {
    await page.click("#saveSession");
    await page.locator("#sessionEditor").waitFor({ state: "hidden", timeout: 2000 });
  };
  await page.evaluate((id) => {
    window.padId = id;
    window.beforePads = [
      {
        id: "Keychron Link",
        connected: true,
        mapping: "standard",
        buttons: Array(17).fill({ pressed: false, value: 0 }),
      },
    ];
    window.effects = [];
    window.motor = {
      effects: ["dual-rumble"],
      async playEffect(type, options) {
        window.effects.push({ type, ...options });
        if (window.muted) throw Error("Motor unavailable");
        return "complete";
      },
    };
  }, xboxId);
  await key([], 250);
  await page.click("#devices");
  assert(await page.isHidden("#panel"));
  assert(await page.isDisabled("#testVibration"));
  await result("Вибрация выключена в разделе «Сеанс»");
  await page.click("#doneDiagnostics");
  await page.click("#session");
  assert.equal(await page.inputValue("#strength"), "0");
  assert.equal(await page.inputValue("#sessionLimit"), "0");
  await page.fill("#sessionLimit", "300");
  await page.locator("#strength").evaluate((el) => {
    el.value = "60";
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await save();
  const settings = { limit: 300, strength: 60, request: true, confirm: true, stop: true };
  assert.deepEqual(await page.evaluate(() => window.prefsControl), settings);
  await page.click("#session");
  assert.equal(await page.inputValue("#strength"), "60");
  assert.equal(await page.inputValue("#sessionLimit"), "300");
  await shot("session");
  await page.fill("#sessionLimit", "50");
  await page.click("#closeSession");
  assert.deepEqual(await page.evaluate(() => window.prefsControl), settings);

  await page.click("#devices");
  assert.equal(await page.locator("#deviceList li").count(), 2);
  assert.match(await page.innerText("#deviceList"), /Пропущен · Keychron/);
  const selected = await page.innerText("#deviceList .selected");
  assert.match(selected, /#1 · Xbox/);
  assert.match(selected, /standard · кнопок 17 · есть вибрация/);
  assert.doesNotMatch(selected, /Vendor|045e|0b00/);
  await key([0, 5]);
  assert.match(await page.innerText("#deviceButtons"), /Нажато · A \+ RB/);
  await shot("devices");
  await key([]);
  assert.equal(await page.innerText("#deviceButtons"), "Кнопки отпущены");
  assert.deepEqual(await effects(), []);
  await page.click("#testVibration");
  await result("Команда выполнена");
  assert.deepEqual(await effects(), [
    {
      type: "dual-rumble",
      duration: 180,
      startDelay: 0,
      weakMagnitude: 0.6,
      strongMagnitude: 0.42,
    },
  ]);
  await page.evaluate(() => (window.muted = true));
  await page.click("#testVibration");
  await result("Браузер не подтвердил вибрацию");
  await page.evaluate(() => (window.pads = 2));
  await page
    .locator("#deviceIssue")
    .filter({ hasText: /один совместимый/ })
    .waitFor({ timeout: 2000 });
  assert.equal(await page.locator("#deviceList .selected").count(), 0);
  assert(await page.isDisabled("#testVibration"));
  await page.evaluate(() => {
    window.pads = 1;
    window.afterPads = [
      { id: "<img> Serial: ABC9876543", connected: true, mapping: "", buttons: [] },
    ];
    window.motor.effects = ["unsupported"];
  });
  await result("Вибрация недоступна в браузере");
  assert(await page.isDisabled("#testVibration"));
  assert.match(await page.innerText("#deviceList"), /<img>/);
  assert.doesNotMatch(await page.innerText("#deviceList"), /ABC9876543/);
  assert.equal(await page.locator("#deviceList img").count(), 0);
  assert.deepEqual(await sent(), []);

  // An actuator failure must not interrupt controller input or trigger a retry.
  await page.evaluate(() => {
    window.motor.effects = ["dual-rumble"];
    window.effects = [];
    window.afterPads = [];
  });
  await page.click("#doneDiagnostics");
  await arm();
  await tap(2);
  await key([5]);
  await key([]);
  await key([5], 1400);
  await key([], 300);
  assert.deepEqual(await sent(), ["20"]);
  await page.click("#devices");
  assert.equal(await page.innerText("#mode"), "ТЕСТ");
  assert.deepEqual(
    (await effects()).map((e) => e.duration),
    [85, 145, 260],
  );
  await tap(1);
  assert.deepEqual(await sent(), ["20"]);
  await page.click("#doneDiagnostics");
  await page.click("#session");
  for (const id of ["#vibRequest", "#vibConfirm", "#vibStop"]) await page.uncheck(id);
  await save();
  assert.deepEqual(await page.evaluate(() => window.prefsControl), {
    ...settings,
    request: false,
    confirm: false,
    stop: false,
  });
  await arm();
  await tap(2);
  await page.keyboard.press("Escape");
  assert.equal((await effects()).length, 3);
  assert.deepEqual(await sent(), ["20"]);
  await openFixture(initial);
  await key([], 250);
  console.log(
    "Session controls, gamepad diagnostics, configurable feedback and motor failure passed",
  );
}

async function fullscreenBrowser({ page, key, arm, tap, sent, openFixture, shot }) {
  const main = page.locator("main");
  const notice = page.locator("#notice");
  const initial = await page.evaluate(() => ({ saved, labels: window.labels }));
  const mode = async (expected) => {
    await key([], 320);
    assert.equal(await page.textContent("#mode"), expected, await page.textContent("#status"));
  };
  const confirm = async () => {
    await key([5]);
    await key([]);
    await key([5], 1400);
    await key([], 300);
  };
  const enter = async (tag) => {
    await page.evaluate(async (tag) => {
      const player = document.createElement(tag);
      document.body.append(player);
      const ready = new Promise((done) =>
        document.addEventListener("fullscreenchange", () => done(), { once: true }),
      );
      await player.requestFullscreen();
      await ready;
    }, tag);
    assert.equal(await page.evaluate(() => document.fullscreenElement.localName), tag);
  };
  const exit = async () => {
    await page.evaluate(async () => {
      const ready = new Promise((done) =>
        document.addEventListener("fullscreenchange", () => done(), { once: true }),
      );
      await document.exitFullscreen();
      await ready;
    });
    await main.waitFor({ state: "visible", timeout: 3000 });
  };

  // The visibility preference must never arm sending on its own.
  await enter("div");
  assert(await main.isHidden());
  await mode("ТЕСТ");
  await tap(0);
  assert.deepEqual(await sent(), []);
  await exit();
  await mode("ТЕСТ");
  assert(await page.isVisible("#grid"));
  await page.click("#seriesTab");
  await key([], 300);
  await tap(0);
  assert(await page.isVisible("#run"));
  await enter("div");
  await exit();
  await mode("ТЕСТ");
  assert(await page.isHidden("#run"));
  await page.click("#singleTab");

  // A held button cannot send on release across a transition. A new press
  // after neutral can send, even when the panel is intentionally hidden.
  for (const tag of ["div", "video"]) {
    await openFixture(initial);
    await arm();
    await key([0]);
    await enter(tag);
    assert(await main.isHidden());
    await mode("ТОКЕНЫ");
    assert.deepEqual(await sent(), []);
    await tap(1);
    assert.deepEqual(await sent(), ["5"]);
    await key([], 1000);
    await tap(2);
    assert(await notice.isVisible());
    assert.match(await notice.textContent(), /20 ток/);
    assert(await main.isHidden());
    assert.equal(await notice.evaluate((el) => getComputedStyle(el).pointerEvents), "none");
    if (process.env.TIPPAD_SHOTS && tag === "video")
      await page.screenshot({ path: path.join(process.env.TIPPAD_SHOTS, "fullscreen.png") });
    assert.deepEqual(await sent(), ["5"]);
    if (tag === "div") {
      // The prompt cannot be accepted after exiting fullscreen.
      await exit();
      await mode("ТОКЕНЫ");
      await confirm();
      assert.deepEqual(await sent(), ["5"]);
      await tap(0);
      assert.deepEqual(await sent(), ["5", "2"]);
    } else {
      await confirm();
      assert.deepEqual(await sent(), ["5", "20"]);
      await key([], 1000);
      await key([0]);
      await page.evaluate(() => (window.pads = 0));
      await mode("ТЕСТ");
      await page.evaluate(() => (window.pads = 1));
      await mode("ТЕСТ");
      await tap(0);
      await exit();
      await mode("ТЕСТ");
      assert.deepEqual(await sent(), ["5", "20"]);
    }
  }
  for (const raw of [0, 2]) {
    await openFixture(initial);
    await arm();
    await enter("div");
    await mode("ТОКЕНЫ");
    await tap(raw);
    // Stop during cooldown or before a large tip has been confirmed.
    await doubleClickStick(key, raw === 0 ? 10 : 11);
    await mode("ТЕСТ");
    assert(await main.isHidden());
    assert.match(await notice.textContent(), /выключена/);
    await exit();
    await mode("ТЕСТ");
    assert.deepEqual(await sent(), raw === 0 ? ["2"] : []);
  }
  for (const cause of ["hidden", "offscreen"]) {
    await openFixture(initial);
    await arm();
    await enter("div");
    await mode("ТОКЕНЫ");
    await tap(2);
    await notice.evaluate((el, cause) => {
      if (cause === "hidden") el.hidden = true;
      else el.style.transform = "translateX(200vw)";
    }, cause);
    await mode("ТЕСТ");
    assert.deepEqual(await sent(), []);
    await exit();
  }
  await openFixture(initial);
  await arm();
  await enter("div");
  await mode("ТОКЕНЫ");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await mode("ТЕСТ");
  await tap(0);
  await exit();
  await mode("ТЕСТ");
  assert.deepEqual(await sent(), []);

  await page.click("#view");
  assert(!(await page.isChecked("#fullscreen")));
  const size = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 520 });
  assert(await main.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await page.focus("#fullscreen");
  await page.keyboard.press("Space");
  assert(await page.isChecked("#fullscreen"));
  await page.keyboard.press("Space");
  assert(!(await page.isChecked("#fullscreen")));
  await page.setViewportSize(size);
  await page.click('[data-corner="tr"]');
  await page.locator("#opacity").evaluate((input) => {
    input.value = "60";
    input.dispatchEvent(new Event("change"));
  });
  await page.check("#fullscreen");
  await shot("appearance");
  const panelView = await page.evaluate(() => window.panelView);
  assert.equal(panelView.fullscreen, true);
  assert.equal(panelView.opacity, 60);
  for (const tag of ["div", "video"]) {
    await openFixture({ ...initial, panelView });
    await arm();
    await enter(tag);
    await mode("ТОКЕНЫ");
    assert(await main.isVisible());
    await tap(0);
    assert.deepEqual(await sent(), ["2"]);
    await exit();
    await mode("ТОКЕНЫ");
    assert.deepEqual(await sent(), ["2"]);
  }
  await openFixture({ ...initial, panelView });
  await enter("video");
  // Native playback controls own pointer input. Keep the sticks available.
  await mode("ТЕСТ");
  assert(await main.evaluate((el) => el.getRootNode().host.matches(":popover-open")));
  await doubleClickStick(key, 11);
  assert(await page.isVisible("main.mini"));
  await doubleClickStick(key, 10);
  assert(await page.isVisible("#grid"));
  await exit();
  await mode("ТЕСТ");
  assert.deepEqual(await sent(), []);

  await enter("div");
  await mode("ТЕСТ");
  // Confirm that the fullscreen player does not intercept the controls.
  assert(
    await main.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return document.elementFromPoint(r.x + 20, r.y + 20) === el.getRootNode().host;
    }),
  );
  await page.click("#compact", { timeout: 3000 });
  await page.click("#compact");
  await page.click("#arm");
  await page.click("#cancelLive", { timeout: 3000 });
  await mode("ТЕСТ");
  assert(await page.isHidden("#livePrompt"));
  await page.click("#arm");
  await page.waitForSelector("#livePrompt", { timeout: 3000 });
  await exit();
  await mode("ТЕСТ");
  assert(await page.isHidden("#livePrompt"), "leaving fullscreen must cancel live activation");
  assert.deepEqual(await sent(), []);
  await enter("div");
  await mode("ТЕСТ");
  await arm();
  assert.equal(await page.evaluate(() => document.fullscreenElement?.localName), "div");
  // The player's styles can hide an open popover without leaving fullscreen.
  await main.evaluate((el) =>
    el.getRootNode().host.style.setProperty("display", "none", "important"),
  );
  await key([], 250);
  assert(await main.isHidden());
  assert.equal(await page.textContent("#mode"), "ТЕСТ");
  await main.evaluate((el) => el.getRootNode().host.style.removeProperty("display"));
  await arm();
  await exit();
  await mode("ТОКЕНЫ");
  assert.deepEqual(await sent(), []);
  await enter("div");
  await mode("ТОКЕНЫ");
  await page.click("#view");
  await page.uncheck("#fullscreen");
  assert(await main.isHidden());
  assert.equal(await page.evaluate(() => window.panelView.fullscreen), false);
  await exit();
  await mode("ТЕСТ");
  assert(await page.isVisible("#grid"));
  assert.deepEqual(await sent(), []);
  await openFixture(initial);
  await key([], 300);
  console.log("Fullscreen tips, confirmation, hidden panel, native video and cancellation passed");
}

async function panelBrowser({ page, key, arm, tap, sent, openFixture }) {
  const main = page.locator("main");
  const grip = page.locator("#grip");
  const view = () => page.evaluate(() => window.panelView);
  const practice = async () => assert.equal(await page.textContent("#mode"), "ТЕСТ");
  const box = async () => {
    // Let resize observers position the panel before measuring the rendered, scaled box.
    await main.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
    const b = await main.boundingBox();
    const { width, height } = page.viewportSize();
    assert(
      b.x >= -1 && b.y >= -1 && b.x + b.width <= width + 1 && b.y + b.height <= height + 1,
      JSON.stringify({ b, width, height }),
    );
    return b;
  };
  const corner = async (id) => {
    const b = await box();
    const { width, height } = page.viewportSize();
    assert((id[0] === "t" ? b.y : height - b.y - b.height) < 30, id);
    assert((id[1] === "l" ? b.x : width - b.x - b.width) < 30, id);
  };
  const opacity = async (expected) => {
    const actual = await main.evaluate(async (el) => {
      await Promise.all(el.getAnimations().map((animation) => animation.finished));
      return Number(getComputedStyle(el).opacity);
    });
    assert.equal(actual, expected);
  };
  const leave = async () => {
    await page.mouse.move(1, 1);
    await main.evaluate((el) => el.getRootNode().activeElement?.blur());
  };
  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 1150, height: 1100 });
  await corner("bl");
  await arm();
  const start = await box();
  const handle = await grip.boundingBox();
  const x = handle.x + handle.width / 2;
  const y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 180, y - 110, { steps: 6 });
  await page.mouse.up();
  await practice();
  const moved = await box();
  assert(moved.x > start.x + 150 && moved.y < start.y - 80);
  await arm();
  await grip.press("ArrowRight");
  await practice();
  assert((await box()).x > moved.x);
  const position = await view();
  assert(position.x > 0 && position.x < 1 && position.y > 0 && position.y < 1);

  await arm();
  await page.click("#view");
  await practice();
  assert(await page.isVisible("#appearance"));
  for (const [selector, min, max] of [
    ["#scale", 70, 130],
    ["#opacity", 20, 100],
  ]) {
    const slider = page.locator(selector);
    const bounds = await slider.evaluate((el) => [el.type, +el.min, +el.max, +el.step]);
    assert.deepEqual(bounds, ["range", min, max, 5]);
  }
  await page.press("#scale", "End");
  await page.press("#opacity", "Home");
  await page.press("#opacity", "ArrowRight");
  for (const id of ["tl", "bl", "br", "tr"]) {
    await page.click('[data-corner="' + id + '"]');
    await corner(id);
  }
  await page.click("#doneView");
  assert(Math.abs((await box()).width - start.width * 1.3) < 2);
  await leave();
  await opacity(0.25);
  await grip.hover();
  await opacity(1);
  await grip.focus();
  await page.mouse.move(1, 1);
  await opacity(1);
  await arm();
  await leave();
  await tap(2);
  assert.match(await page.innerText("#status"), /20 ток/);
  await opacity(1);
  await page.click("#compact");
  assert.equal(await page.textContent("#mode"), "ТОКЕНЫ");
  assert(await page.isVisible("#grid"));
  assert(await page.isHidden("#options"));
  await page.click("#collapse");
  await practice();
  assert(await page.isVisible("main.mini"));
  assert.deepEqual(await sent(), []);
  const storage = await page.evaluate(() => ({ saved, labels: window.labels, panelView }));
  assert.deepEqual(storage.panelView, {
    x: 1,
    y: 0,
    scale: 130,
    opacity: 25,
    compact: true,
    collapsed: true,
    fullscreen: false,
  });
  await openFixture(storage);
  await page.waitForSelector("main.mini", { timeout: 3000 });
  await corner("tr");
  await page.click("#collapse");
  await practice();
  assert(await page.isVisible("#grid"));
  assert(await page.isHidden("#options"));
  await page.click("#compact");
  assert(await page.isVisible("#grid"));
  await leave();
  await opacity(0.25);
  await page.setViewportSize({ width: 320, height: 560 });
  await corner("tr");
  assert(await main.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await page.setViewportSize(viewport);
  await corner("tr");
  assert(Math.abs((await box()).width - start.width * 1.3) < 2);
  await page.click("#view");
  await page.click("#resetView");
  if (await page.isVisible("#doneView")) await page.click("#doneView");
  assert.deepEqual(await view(), {
    x: 0,
    y: 1,
    scale: 100,
    opacity: 100,
    compact: false,
    collapsed: false,
    fullscreen: false,
  });
  await corner("bl");
  assert(Math.abs((await box()).width - start.width) < 2);
  await leave();
  await opacity(1);
  await practice();
  assert.deepEqual(await sent(), []);
  console.log("Panel movement, visibility, persistence, resize and disarming passed");

  await arm();
  await doubleClickStick(key, 11);
  await practice();
  assert(await page.isVisible("main.mini"));
  assert.equal((await view()).collapsed, true);
  await tap(0);
  assert(await page.isVisible("main.mini"));
  await doubleClickStick(key, 10);
  await practice();
  assert(await page.isVisible("#grid"));
  assert.equal((await view()).collapsed, false);
  assert.equal(await page.getAttribute("#singleTab", "aria-pressed"), "true");
  await tap(0);
  assert.deepEqual(await sent(), []);
  console.log("Panel gestures with and without a profile, persistence and disarming passed");
}

async function updateBrowser(page) {
  // Simulate manager replacement in one storage slot, including a manual downgrade.
  const storage = {
    "roomProfiles.v1": [["sample_room", base]],
    "buttonLayout.v1": "ps",
    "language.v1": "ru",
  };
  await page.setViewportSize({ width: 320, height: 560 });
  for (const code of [stable, beta, stable]) {
    const v = code.match(/^\/\/ @version +(\S+)/m)[1];
    await page.goto("https://fixture.invalid/sample_room/");
    await page.evaluate(
      ({ v, storage }) => {
        const attach = Element.prototype.attachShadow;
        Element.prototype.attachShadow = function () {
          return attach.call(this, { mode: "open" });
        };
        window.GM_info = { script: { version: v } };
        window.GM_getValue = (key, fallback) => structuredClone(storage[key] ?? fallback);
        window.GM_setValue = () => {
          throw Error("Reinstall must not rewrite preferences");
        };
      },
      { v, storage },
    );
    await page.addScriptTag({ content: code });
    await page.click("#updates summary", { timeout: 3000 });
    assert.equal(await page.innerText("#edition"), (code === stable ? "Stable " : "Beta ") + v);
    assert.equal(
      await page.getAttribute("#switchChannel", "href"),
      code === stable ? betaURL : stableURL,
    );
    assert.equal(await page.getAttribute("#switchChannel", "rel"), "noopener noreferrer");
    if (code === stable) {
      assert(await page.isHidden("#switchChannel"));
      await page.check("#allowBeta");
    }
    assert(await page.isVisible("#switchChannel"));
    assert.equal(await page.innerText("#mode"), "ТЕСТ");
    assert.equal(await page.getAttribute('[data-layout="ps"]', "aria-pressed"), "true");
    assert.equal(await page.locator("#grid span").count(), 12);
    assert(await page.locator("main").evaluate((el) => el.scrollWidth <= el.clientWidth));
  }
  console.log("Stable to Beta and back: channel links, practice mode and stored profile passed");
}

async function controllerSelection({ page, set, key, tap, arm, sent, status }) {
  const extra = (id, mapping = "standard", count = 17) => ({
    id,
    connected: true,
    mapping,
    buttons: Array(count).fill({ pressed: false, value: 0 }),
  });
  const receiver = extra("Keychron Link");
  const device = () => page.innerText("#device");
  const blocked = async (reason) => {
    assert(await page.isDisabled("#arm"));
    assert.equal(await page.innerText("#mode"), "ТЕСТ");
    assert.match(await device(), reason);
    assert.deepEqual(await sent(), []);
  };
  await set({ pads: 0 });
  await blocked(/Подключите геймпад/);
  await set({ beforePads: [receiver] });
  await blocked(/Keychron/);
  await set({ pads: 1, padId: xboxId });
  assert.match(await device(), /Xbox · готов/);
  await tap(1);
  assert.match(await status(), /Тест · 5/);
  await arm();
  await page.evaluate((gamepad) => {
    for (const type of ["gamepadconnected", "gamepaddisconnected"]) {
      window.dispatchEvent(Object.assign(new Event(type), { gamepad }));
    }
  }, receiver);
  assert.equal(await page.innerText("#mode"), "ТОКЕНЫ");
  await key([0]);
  await set({ pads: 0 });
  await blocked(/Keychron/);
  await set({
    pads: 1,
    padId: psId,
    beforePads: [],
    afterPads: [
      receiver,
      extra("Joystick (Vendor: 3434 Product: D030)"),
      extra("3434-d030-USB"),
      extra("HID VID_3434&PID_D030"),
      extra("Joystick", ""),
      extra("Short", "standard", 15),
      { ...extra(xboxId), connected: false },
      null,
    ],
  });
  assert.match(await device(), /PlayStation · готов/);
  await arm();
  await key([0]);
  await set({ afterPads: [receiver, extra(xboxId)] });
  await blocked(/один совместимый геймпад/);
  await tap(1);
  await blocked(/один совместимый геймпад/);
  await set({ afterPads: [receiver], padId: xboxId });
  assert.equal(await page.innerText("#mode"), "ТЕСТ");
  assert.equal(await page.isDisabled("#arm"), false);
  await arm();
  await key([0]);
  await set({ padId: psId });
  assert.equal(await page.innerText("#mode"), "ТЕСТ");
  assert.deepEqual(await sent(), []);
  await set({ afterPads: [], padId: xboxId });
  console.log("Keychron, unsupported devices and controller loss, ambiguity and switch passed");
}

async function layoutBrowser({ page, key, tap, arm, sent, status, shot }) {
  const labels = () => page.locator("#grid b").allTextContents();
  const set = async (info) => {
    await page.evaluate((changes) => Object.assign(window, changes), info);
    await key([], 250);
  };
  const choose = async (button) => {
    await page.click('[data-layout="' + button + '"]');
    assert.equal(await page.evaluate(() => window.labels), button);
    await key([], 250);
  };
  await controllerSelection({ page, set, key, tap, arm, sent, status });
  assert.equal((await labels())[1], "↓ A");
  await page.click("#settings");
  const field = page.locator(".entry input[type=number]").first();
  await field.fill("91");
  await set({ padId: psId, buttonCount: 18 });
  assert.equal(await field.inputValue(), "91");
  assert.match(await field.getAttribute("aria-label"), /↓ ×/);
  assert.match(await page.innerText("#entries"), /L2 или R2/);
  await page.click("#back");
  await key([], 300);
  assert.equal((await labels())[1], "↓ ×");
  await page.click("#help summary");
  assert.match(await page.innerText("#switchHelp"), /L3 или R3/);
  await page.click("#help summary");
  await shot("ps");
  await key([7]);
  await key([7, 0]);
  assert.match(await page.innerText("#device"), /R2/);
  await key([], 280);
  assert.match(await status(), /10 ток/);
  await key([4]);
  await key([4, 13]);
  await key([], 280);
  assert.match(await status(), /3 ток/);
  await tap(17);
  assert.match(await status(), /Отменено/);
  await arm();
  await tap(2);
  assert.match(await status(), /L1 или R1/);
  await key([5]);
  await key([]);
  assert.match(await status(), /R1/);
  await choose("xbox");
  assert.equal(await page.innerText("#mode"), "ТЕСТ");
  assert.equal((await labels())[1], "↓ A");
  assert.equal(await page.evaluate(() => saved[1][1].slots[0][0]), 2);
  await set({ padId: "Wireless Controller" });
  await choose("auto");
  assert.equal((await labels())[1], "↓ A/×");
  await page.setViewportSize({ width: 320, height: 630 });
  assert(await page.locator("main").evaluate((el) => el.scrollWidth <= el.clientWidth));
  await page.setViewportSize({ width: 1050, height: 820 });
  await choose("ps");
  assert.equal((await labels())[1], "↓ ×");
  await arm();
  await set({ mapping: "" });
  assert(await page.isDisabled("#arm"));
  assert.match(await page.innerText("#device"), /Нет стандартной/);
  await set({ mapping: "standard", buttonCount: 15 });
  assert(await page.isDisabled("#arm"));
  await set({ buttonCount: 18, pads: 2 });
  assert(await page.isDisabled("#arm"));
  await set({ pads: 1, padId: psId });
  await choose("auto");
  await arm();
  await key([0]);
  await set({ padId: xboxId });
  assert.equal(await page.innerText("#mode"), "ТЕСТ");
  await arm();
  await page.evaluate(() => window.dispatchEvent(new Event("gamepaddisconnected")));
  await key([], 300);
  assert.equal(await page.innerText("#mode"), "ТЕСТ");
  assert.deepEqual(await sent(), []);
  await arm();
  await tap(2);
  assert.match(await status(), /LB или RB/);
  await page.keyboard.press("Escape");
  await key([], 250);
  console.log("Xbox, PlayStation, unknown labels, drafts, switch and unsupported mapping passed");
}

async function patternBrowser({ page, key, tap, arm, shot, sent, status }) {
  const initialSpend = await page.evaluate(() => window.spent ?? 0);
  page.setDefaultTimeout(4000);
  await page.evaluate(() => {
    history.pushState(null, "", "/sample_room/");
    document.querySelector('[data-testid="roomSubject-roomName"]').textContent = "sample_room";
    const balance = document.createElement("span");
    balance.dataset.testid = "header-token-balance";
    document.body.append(balance);
    window.setBalance = (n) => {
      balance.textContent = String(n);
    };
    setBalance("1,000 tokens");
    window.behavior = "ok";
    window.sent = [];
    window.times = [];
    // The single-tip fixture had no balance. Finish its uncertainty window
    // before introducing our own ambiguous cross-room case.
    for (const record of window.attempts || []) record[2] -= 61000;
    window.onChatTip = (value) => {
      times.push(performance.now());
      if (behavior !== "stall")
        setBalance(
          Number(balance.textContent.replace(/\D/g, "")) -
            Number(value) -
            (behavior === "extra" ? 1 : 0),
        );
    };
    // Simulate an existing v1.0 storage entry.
    delete saved[0][1].patterns;
  });
  await key([], 900);
  await key([10], 1000);
  await key([], 300);
  assert(await page.isVisible("#seriesTab"), "holding the left stick must keep the panel open");
  assert.equal(await page.getAttribute("#seriesTab", "aria-pressed"), "true");
  const viewport = page.viewportSize();
  await page.setViewportSize({ ...viewport, height: 1080 });
  await page.locator("main").evaluate((el) => (el.scrollTop = 0));
  await shot("series");
  await page.setViewportSize(viewport);
  assert.equal(await page.innerText(".card b"), "↓ ×");
  await page.locator(".card").nth(1).click();
  assert.match(await page.innerText("#patternKey"), /→ ○/);
  await shot("staircase");
  assert.match(await page.innerText("#cost"), /17 ток. · с подтверждением/);
  await page.click("#discard");
  await key([], 350);
  await key([11], 1000);
  await key([], 250);
  assert(await page.isVisible("#singleTab"), "holding the right stick must keep the panel open");
  assert.equal(await page.getAttribute("#singleTab", "aria-pressed"), "true");
  await page.click("#seriesTab");
  await page.locator(".card").first().click();
  await page.fill("#patternName", "Проверка");
  await page.fill("#steps", "2;3@2");
  await page.fill("#cycles", "2");
  assert.match(await page.innerText("#cost"), /10 ток. · без/);
  assert.match(await page.innerText("#length"), /4 · .*4 с/);
  await shot("designer");
  await page.setViewportSize({ width: 320, height: 560 });
  assert(await page.locator("main").evaluate((el) => el.scrollWidth <= el.clientWidth));
  await page.fill("#cycles", "51");
  assert(await page.isDisabled("#store"));
  await page.fill("#cycles", "1");
  await page.fill("#steps", "2;3;4");
  await page.click("#store");
  await page.setViewportSize({ width: 1050, height: 820 });
  assert.equal(await page.evaluate(() => saved[1][1].patterns[0].line), "2;3;4");
  await page.click("#settings");
  await page.click("#save");
  assert.equal(await page.evaluate(() => saved[1][1].patterns[0].line), "2;3;4");
  assert.equal(await page.evaluate(() => saved[2][1].slots[0][0]), 23);
  await page.locator(".card").last().click();
  await page.click("#erase");
  assert.equal(await page.evaluate(() => saved[1][1].patterns[3]), null);
  await key([], 300);
  await tap(3);
  assert.match(await status(), /отключена/);
  await page.locator(".card").nth(1).click();
  await page.fill("#steps", "8;8");
  await page.fill("#spacing", "1");
  assert.match(await page.innerText("#cost"), /16 ток. · с подтверждением/);
  await page.click("#store");
  await key([], 300);
  await tap(13);
  await page.click("#freeze");
  assert.match(await page.innerText("#pauseHelp"), /L1 или R1/);
  await key([], 1200);
  assert.match(await status(), /Пауза/);
  await shot("paused");
  await page.click("#freeze");
  await key([], 2800);
  assert.match(await status(), /Тест завершён/);
  assert.deepEqual(await sent(), []);
  await key([], 1000);
  await page.evaluate(() => (window.attempts ??= []).push(["other_room", 2, Date.now()]));
  await arm();
  await tap(0);
  assert.match(await status(), /Списание не подтверждено.*Серии заблокированы/);
  assert.deepEqual(
    await sent(),
    [],
    "an unresolved charge in another room holds the shared balance",
  );
  await page.evaluate(() => {
    window.attempts.at(-1)[2] -= 61000;
  });
  await page
    .locator("#status")
    .filter({ hasText: /Ожидание завершено.*баланс/ })
    .waitFor();
  assert.deepEqual(await sent(), [], "an expired hold never starts the blocked sequence");
  await tap(0);
  assert.deepEqual(await sent(), ["2"]);
  await key([5]);
  await key([], 1300);
  assert.deepEqual(await sent(), ["2"]);
  await key([4]);
  await key([], 3100);
  assert.deepEqual(await sent(), ["2", "3", "4"]);
  assert.equal(
    await page.evaluate(() => window.spent),
    initialSpend + 9,
    "only attempted steps count",
  );
  assert(await page.evaluate(() => times.every((t, i) => !i || t - times[i - 1] >= 1000)));
  await key([], 900);
  await tap(15);
  assert.match(await status(), /16 ток/);
  assert.equal((await sent()).length, 3);
  await key([4]);
  await key([]);
  await key([4], 1250);
  assert.equal((await sent()).length, 3, "wait for confirmation button release");
  await key([], 470);
  assert.equal((await sent()).length, 4);
  await key([2]);
  await key([], 1300);
  assert.equal((await sent()).length, 4, "cancel between steps");
  assert.equal(await page.innerText("#mode"), "ТЕСТ");
  assert.equal(
    await page.evaluate(() => window.spent),
    initialSpend + (await sent()).reduce((sum, n) => sum + Number(n), 0),
  );
  console.log("Pattern UI, dry run, scheduling, pause and pad stop passed");
  await page.evaluate(() => setBalance(8));
  await arm();
  await tap();
  assert.match(await status(), /Недостаточно/);
  assert.equal((await sent()).length, 4);
  await page.evaluate(() => setBalance(500));
  await arm();
  await tap();
  const halt = await page.locator("#halt").boundingBox();
  await page.mouse.move(halt.x + 4, halt.y + 4);
  await page.mouse.down();
  await key([], 1100);
  await page.mouse.up();
  assert.equal((await sent()).length, 5);
  await arm();
  await tap();
  await page.evaluate(() => (window.pads = 0));
  await key([], 1200);
  assert.equal((await sent()).length, 6);
  await page.evaluate(() => (window.pads = 1));
  await key([], 350);
  await arm();
  await tap();
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await key([], 1200);
  assert.equal((await sent()).length, 7);
  await arm();
  await tap();
  await page.evaluate(() => (saved[1][1].limit = 4));
  await key([], 1200);
  assert.equal((await sent()).length, 8);
  await page.evaluate(() => (saved[1][1].limit = 15));
  const expireAttempt = () =>
    page.evaluate(() => {
      for (const record of window.attempts) record[2] -= 61000;
    });
  const checkUncertainSeries = async () => {
    assert.match(await status(), /Списание не подтверждено.*Серии заблокированы/);
    const before = await sent();
    await key([5]);
    await key([]);
    await key([5], 1150);
    await key([], 350);
    assert.deepEqual(await sent(), before, "confirmation cannot resolve an ambiguous balance");
    await expireAttempt();
    await tap();
  };
  for (const mode of ["extra", "stall", "open"]) {
    await page.evaluate((b) => (window.behavior = b), mode);
    const before = (await sent()).length;
    await arm();
    await tap();
    if (mode !== "extra") await checkUncertainSeries();
    await key([], mode === "stall" ? 5350 : 1100);
    assert.equal((await sent()).length, before + 1, mode);
    assert.equal(await page.innerText("#mode"), "ТЕСТ", mode);
    if (mode === "open") {
      assert.equal(
        await status(),
        "Стоп · Неизвестно, прошла ли отправка · шагов 0/3 · проверьте последнее списание",
      );
      assert.equal(await page.locator('[data-testid="chat-input"]').inputValue(), "");
    } else assert.match(await status(), /баланса|подтверждения/);
    await page.locator('[data-testid="chat-input"]').evaluate((input) => {
      input.value = "";
      input.blur();
    });
  }
  await page.evaluate(() => (window.behavior = "stall"));
  await arm();
  await tap();
  await checkUncertainSeries();
  await key([4]);
  await key([], 100);
  assert.match(await status(), /Пауза · Проверяем баланс/);
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await key([], 250);
  assert.match(await status(), /проверьте последнее списание/);
  await key([4, 10], 550);
  await page.keyboard.press("Escape");
  await key([4, 10], 1000);
  assert(await page.isHidden("#livePrompt"), "Esc cancels activation after a stopped sequence");
  await key([], 250);
  // Esc must invalidate an in-flight authorisation even while the previous
  // stopped run's warning is still displayed.
  await page.click("#arm");
  await page.locator("#confirmLive").evaluate((button) => {
    button.addEventListener(
      "click",
      () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })),
      { once: true },
    );
  });
  await page.click("#confirmLive");
  await key([], 300);
  assert.equal(await page.innerText("#mode"), "ТЕСТ", "cancel while acquiring the session lock");
  await page.evaluate(() => (window.behavior = "ok"));
  const previous = (await sent()).length;
  await expireAttempt();
  await arm();
  await tap(1);
  await key([5]);
  await key([]);
  await key([5], 3400);
  await key([], 300);
  assert.match(await status(), /Кнопка не отпущена/);
  assert.equal((await sent()).length, previous);
  await arm();
  await tap();
  await page.evaluate(
    () =>
      (document.querySelector('[data-testid="roomSubject-roomName"]').textContent = "another_room"),
  );
  await key([], 1200);
  assert.equal((await sent()).length, previous + 1, "no continuation after receiver change");
  assert.equal(await page.innerText("#mode"), "ТЕСТ");
  await page.evaluate(() => {
    document.querySelector('[data-testid="roomSubject-roomName"]').textContent = "sample_room";
    setBalance(500);
  });
  // The balance could have been read just before the room change.
  // Isolate this layout test from any unresolved receipt left by that interruption.
  await expireAttempt();
  await arm();
  await tap();
  const switchButton = page.locator('[data-layout="xbox"]');
  const target = await switchButton.boundingBox();
  await page.mouse.move(target.x + 8, target.y + 8);
  await page.mouse.down();
  assert.equal(await page.evaluate(() => window.labels), "xbox");
  assert.equal(await page.innerText("#mode"), "ТЕСТ");
  await page.mouse.up();
  await key([], 1300);
  assert.equal((await sent()).length, previous + 2, "no extra step after layout change");
  assert.equal(await page.innerText("#mode"), "ТЕСТ");
  assert.equal(await page.innerText(".card b"), "↓ A");
  await page.locator('[data-layout="ps"]').press("Enter");
  assert.equal(await page.innerText(".card b"), "↓ ×");
  await page.evaluate(() => setBalance("unknown"));
  await page.click("#arm");
  await page
    .locator("#status")
    .filter({ hasText: "Баланс не определён" })
    .waitFor({ timeout: 3000 });
  assert.match(await status(), /Баланс не определён/);
  assert.equal(await page.innerText("#mode"), "ТЕСТ");
  assert(await page.isHidden("#livePrompt"));
  console.log("Balance checks, cancellation, changed settings, no retry and timeouts passed");
}
