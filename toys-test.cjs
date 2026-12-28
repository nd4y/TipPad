"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");

const connected = "Lovense Lush 3 connected";
const levels = [
  "Lovense levels:",
  "[2 to 14 tokens] = 1 SECONDS (Low vibrations).",
  "[15 to 49 tokens] = 5 SECONDS (Low vibrations).",
  "99 tokens = Wave 15 sec",
].join("\n");
const disconnected =
  "My Lovense toy is disconnected. Tips will now be added to the queue until it reconnects.";
const disabled = () => [0, "", 0];
const expected = [
  [2, "Low", 1],
  [15, "Low", 5],
  [99, "Wave", 15],
  ...Array.from({ length: 9 }, disabled),
];
const profile = {
  limit: 23,
  slots: [[2, "Small", 0], [15, "Custom", 0], ...Array.from({ length: 10 }, disabled)],
  patterns: [{ name: "Keep me", line: "2;3", seconds: 2, repeat: 1 }, null, null, null],
};

function setup({ language, saved, restored }) {
  const now = Date.now;
  window.timeOffset = 0;
  Date.now = () => now() + window.timeOffset;
  const attach = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function () {
    return attach.call(this, { mode: "open" });
  };
  const data = restored ?? { "language.v1": language };
  if (saved) data["roomProfiles.v1"] = [["sample_room", saved]];
  window.copyStore = () => structuredClone(data);
  window.profileWrites = 0;
  window.widgetClicks = 0;
  window.GM_getValue = (key, fallback) => structuredClone(data[key] ?? fallback);
  window.GM_setValue = (key, value) => {
    if (key === "roomProfiles.v1") window.profileWrites++;
    data[key] = structuredClone(value);
  };
  navigator.getGamepads = () => [
    {
      id: "Xbox Wireless Controller",
      index: 0,
      connected: true,
      mapping: "standard",
      buttons: Array.from({ length: 17 }, (_, i) => {
        const pressed = window.button === i;
        return { pressed, value: +pressed };
      }),
    },
  ];
  const chat = document.querySelector(".ChatTabContents");
  window.chatEvents = [];
  window.commands = [];
  chat.querySelector('[data-testid="send-button"]').addEventListener("click", () => {
    const input = chat.querySelector('[data-testid="chat-input"]');
    window.commands.push(input.value);
    const tip = input.value.match(/^\/tip (\d+)$/);
    if (tip) {
      const balance = document.querySelector('[data-testid="header-token-balance"]');
      balance.textContent = parseInt(balance.textContent, 10) - Number(tip[1]) + " tokens";
    }
    input.value = "";
  });
  for (const event of ["click", "input"]) {
    chat.addEventListener(event, () => window.chatEvents.push(event), true);
  }
  window.messages = (texts, author) => {
    for (const text of texts) {
      const row = document.createElement("div");
      row.dataset.testid = "chat-message";
      if (author) {
        const username = row.appendChild(document.createElement("span"));
        username.dataset.testid = "chat-message-username";
        username.textContent = author.name + ":";
        if (author.broadcaster) username.className = "broadcaster";
        const body = row.appendChild(document.createElement("span"));
        body.dataset.testid = "chat-message-text";
        body.textContent = text;
      } else {
        const notice = row.appendChild(document.createElement("div"));
        notice.dataset.testid = "room-notice";
        const body = notice.appendChild(document.createElement("div"));
        body.dataset.testid = "room-notice-viewport";
        body.textContent = text;
      }
      chat.insertBefore(row, chat.querySelector(".inputDiv"));
    }
  };
}

function addHiddenWidget(room) {
  const widget = document.body.appendChild(document.createElement("lvs-content-ui"));
  const root = widget.attachShadow({ mode: "open" });
  root.addEventListener("click", () => window.widgetClicks++, true);
  const entries = [
    [1, "Нежный · 1s"],
    [15, "Дразнящий · 5s"],
    [50, "Дразнящий · 15s"],
    [100, "Мощный · 30s"],
    [250, "Интенсивный · 45s"],
    [500, "Интенсивный · 90s"],
  ];
  root.innerHTML =
    '<section class="tip-widget" style="display:none">' +
    '<div class="tip-widget__title"><b></b></div>' +
    '<div class="tip-widget__toy-status">Lush3</div>' +
    '<div class="tip-widget__toy-status">Domi2</div>' +
    '<div class="tip-widget__basic" hidden>' +
    entries
      .map(
        ([price, effect]) =>
          '<div class="tip-widget__rule"><div class="tip-widget__rule-main">' +
          price +
          '</div><div class="tip-widget__rule-sub">' +
          effect +
          "</div></div>",
      )
      .join("") +
    "</div></section>";
  root.querySelector(".tip-widget__title b").textContent = room;
}

function addRangeWidget({ room = "sample_room", updated = false } = {}) {
  const host = document.body.appendChild(document.createElement("lvs-content-ui"));
  const root = host.attachShadow({ mode: "open" });
  root.addEventListener("click", () => window.widgetClicks++, true);
  const row = (tokens, text, type = "") =>
    '<button type="button" class="tip-widget__rule">' +
    '<span class="tip-widget__rule-main">' +
    tokens +
    "</span>" +
    '<span class="tip-widget__rule-sub">' +
    (type
      ? '<div class="special-icon-content"><svg class="special-icon ' + type + '"></svg></div>'
      : "") +
    "<span>" +
    text +
    "</span></span></button>";
  root.innerHTML =
    '<div><section class="tip-widget" style="display:none">' +
    '<header class="tip-widget__header"><h2 class="tip-widget__title"><b></b></h2>' +
    '<p class="tip-widget__room"><span class="tip-widget__toy-status"><span>Lush3</span></span></p></header>' +
    '<div class="tip-widget__panel"><div class="tip-widget__rules">' +
    row(44, " · Level 1~4", "random") +
    row(88, " · 5~20s", "randomTime") +
    (updated ? row(110, "Powerful · 40s") : row(100, "Gentle · 15s")) +
    "</div></div></section></div>";
  root.querySelector(".tip-widget__title b").textContent = room;
}

// VibeMate 1.6.2 puts this section beside its hidden tip widget. The pause
// image is part of the Stop button even when the series is running.
function addFloating(index = 0) {
  const root = document.querySelectorAll("lvs-content-ui")[index].shadowRoot;
  const card = document.createElement("section");
  card.className = "auto-tip-floating";
  card.innerHTML =
    '<header class="auto-tip-floating__header"><div class="auto-tip-floating__copy">' +
    "<h2>Auto Tip Running</h2><p>Tipping 2 TKS...</p></div>" +
    '<button type="button" class="auto-tip-floating__stop">' +
    '<span class="auto-tip-floating__pause" aria-hidden="true"><img alt=""></span>' +
    "<span>STOP</span></button></header>" +
    '<div class="auto-tip-floating__body"><div class="auto-tip-floating__track">' +
    '<span class="auto-tip-floating__fill" style="width:25%"></span></div>' +
    '<div class="auto-tip-floating__stats"><span><i>Sent:</i><b>24 TKS</b></span>' +
    "<span><i>Remaining:</i><b>72 TKS</b></span></div></div>";
  root.querySelector(".tip-widget").after(card);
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
  const rules = page.locator("#toyRules .toyRule");
  const mode = (text) => page.locator("#mode").filter({ hasText: text }).waitFor();
  async function load({
    language = "en",
    saved = profile,
    texts = [connected, levels],
    openToys = true,
    reload = false,
  } = {}) {
    const restored = reload ? await page.evaluate(() => window.copyStore()) : undefined;
    if (reload) await page.reload();
    else await page.goto(url);
    await page.evaluate(setup, { language, saved, restored });
    await page.evaluate((texts) => window.messages(texts), texts);
    await page.addScriptTag({ path: path.join(__dirname, "TipPad.user.js") });
    await page.waitForSelector("#room");
    if (!openToys) return;
    await page.click("#toysTab");
    await page.waitForSelector("#toys");
  }
  async function noTips() {
    const result = await page.evaluate(() => ({
      events: window.chatEvents,
      widgetClicks: window.widgetClicks,
      draft: document.querySelector('[data-testid="chat-input"]').value,
      total: GM_getValue("sessionSpend.v1", 0),
      attempts: GM_getValue("attempts.v1", []),
    }));
    assert.deepEqual(result, { events: [], widgetClicks: 0, draft: "", total: 0, attempts: [] });
  }
  const saved = () =>
    page.evaluate(() => new Map(GM_getValue("roomProfiles.v1", [])).get("sample_room"));
  async function checkMenu() {
    await rules.nth(2).waitFor();
    assert.equal(await rules.count(), 3);
    for (const [i, range, label, perMinute] of [
      [0, /2\s*[-–]\s*14/, /Low/, /120/],
      [1, /15\s*[-–]\s*49/, /Low/, /180/],
      [2, /99/, /Wave/, /396/],
    ]) {
      const row = await rules.nth(i).innerText();
      for (const pattern of [range, label, perMinute]) assert.match(row, pattern);
    }
    assert(await rules.nth(0).evaluate((el) => el.classList.contains("best")));
    assert(!(await rules.nth(1).evaluate((el) => el.classList.contains("best"))));
  }
  async function shot(name) {
    if (!process.env.TIPPAD_SHOTS) return;
    await page.mouse.move(0, 0);
    await page
      .locator("main")
      .screenshot({ path: path.join(process.env.TIPPAD_SHOTS, name + ".png") });
  }
  async function checkAuto(language, last = 500) {
    const cells = page.locator("#grid span");
    await cells
      .nth(5)
      .filter({ hasText: String(last) })
      .waitFor({ timeout: 4000 });
    assert(await page.isVisible("#autoProfile"));
    assert(await page.isHidden("#toys"));
    assert.deepEqual(await cells.allTextContents(), [
      "1",
      "15",
      "50",
      "100",
      "250",
      String(last),
      ...Array(6).fill("–"),
    ]);
    assert.deepEqual(await page.locator("#grid span.free").allTextContents(), ["1", "15"]);
    assert.equal(await page.locator("#grid span.ask").count(), 4);
    assert.equal(await page.locator("#grid span.off").count(), 6);
    assert.equal(await page.innerText("#mode"), language === "ru" ? "ТЕСТ" : "TEST");
    assert.match(
      await page.innerText("#summary"),
      language === "ru" ? /До 15 ток\. включительно/ : /Tips up to 15 tokens/,
    );
    assert.equal(await page.evaluate(() => window.profileWrites), 0);
    assert.equal(await saved(), undefined);
    await noTips();
  }
  async function switchRoom(room) {
    await page.evaluate((name) => {
      history.pushState(null, "", "/" + name + "/");
      document.querySelector('[data-testid="roomSubject-roomName"]').textContent = name;
    }, room);
    await page.locator("#room").filter({ hasText: room }).waitFor();
  }
  async function preview(limit, slots = expected) {
    await page.click("#toyCreate");
    await page.waitForSelector("#entries");
    assert.equal(await page.inputValue("#name"), "sample_room");
    assert.equal(await page.inputValue("#limit"), String(limit));
    const numbers = await page
      .locator("#entries .entry")
      .evaluateAll((rows) =>
        rows.map((row) => row.querySelector("input[type=number]").valueAsNumber),
      );
    assert.deepEqual(
      numbers,
      slots.map(([n]) => n),
    );
    assert.equal(await page.evaluate(() => window.profileWrites), 0);
  }
  async function create(limit, slots = expected) {
    await preview(limit, slots);
    await page.click("#save");
    await page.waitForSelector("#editor", { state: "hidden" });
    const result = await saved();
    assert.equal(result.limit, limit);
    assert.deepEqual(result.slots, slots);
    await noTips();
    return result;
  }

  await load();
  await checkMenu();
  assert.match(await page.innerText("#toysTab"), /Toys/);
  assert.match(await page.innerText("#toyState"), /\bConnected\b.*Lush 3/i);
  assert.match(await rules.nth(0).innerText(), /\bA\b/);
  assert.match(await rules.nth(1).innerText(), /\bB\b/);
  assert.match(await rules.nth(2).innerText(), /[–—-]/);
  await shot("toys-en");

  // Changing tabs while A is down must cancel the live selection before release.
  await page.click("#padTab");
  await enableLive();
  await page.waitForTimeout(280);
  await page.evaluate(() => (window.button = 0));
  await page
    .locator("#status")
    .filter({ hasText: /2 tokens.*release the buttons/i })
    .waitFor();
  await page.click("#toysTab");
  await mode("TEST");
  await page.evaluate(() => (window.button = null));
  await page.waitForSelector("#toys");
  await page.waitForFunction(() => !GM_getValue("sessionOwner.v1"));
  await noTips();

  // A practice tap must only start the estimate for the matching amount.
  await page.waitForTimeout(300);
  await page.evaluate(() => (window.button = 1));
  await page.waitForTimeout(140);
  await page.evaluate(() => (window.button = null));
  await page.waitForSelector("#toyRules .toyRule.active");
  assert(await rules.nth(1).evaluate((el) => el.classList.contains("active")));
  await page.locator("#toyClock").filter({ hasText: /\d/ }).waitFor();
  assert.equal(await page.innerText("#mode"), "TEST");
  await noTips();

  // Later menu updates and disconnects never rewrite a saved profile.
  await page.evaluate((text) => window.messages([text]), levels.replace("[2 to 14", "[3 to 14"));
  await rules
    .first()
    .filter({ hasText: /3\s*[-–]\s*14/ })
    .waitFor();
  await page
    .locator("#menuChanges")
    .filter({ hasText: /2\s*[-–]\s*14.*→.*3\s*[-–]\s*14/s })
    .waitFor();
  await page.evaluate((text) => window.messages([text]), disconnected);
  await page
    .locator("#toyState")
    .filter({ hasText: /Disconnected/i })
    .waitFor();
  assert(await page.isVisible("#toyWarning"));
  assert.deepEqual(await saved(), profile);
  assert.equal(await page.evaluate(() => window.profileWrites), 0);
  await noTips();

  await load({ language: "ru" });
  await checkMenu();
  assert.match(await page.innerText("#toysTab"), /Игрушки/);
  await shot("toys");
  await page.setViewportSize({ width: 320, height: 560 });
  assert(await page.locator("main").evaluate((el) => el.scrollWidth <= el.clientWidth));
  await page.setViewportSize({ width: 1050, height: 1100 });
  const updated = await create(profile.limit);
  assert.deepEqual(updated.patterns, profile.patterns);

  await load({ saved: null, texts: [] });
  assert(await page.isDisabled("#arm"));
  await page.evaluate(
    (texts) => {
      window.messages(texts, { name: "viewer" });
      window.messages(texts, { name: "sample_room" });
      window.messages(texts, { name: "other_room", broadcaster: true });
    },
    [connected, levels],
  );
  await page.waitForTimeout(1150);
  assert.equal(await rules.count(), 0, "viewer messages cannot provide toy rules");
  assert.match(await page.innerText("#toyState"), /Unknown/i);
  await page.evaluate((texts) => window.messages(texts), [connected, levels]);
  await checkMenu();
  assert.equal(await saved(), undefined);
  await create(0);

  // The same chat nodes stay on screen, but must not refresh their own age.
  await load();
  await checkMenu();
  assert.match(await page.innerText("#toyState"), /Connected/);
  await page.evaluate(() => (window.timeOffset = 91_000));
  await page
    .locator("#toyState")
    .filter({ hasText: /Unknown/i })
    .waitFor();
  assert(await page.isVisible("#toyWarning"));
  await checkMenu();
  await page.evaluate(() => (window.timeOffset = 601_000));
  await rules.first().waitFor({ state: "detached" });
  assert(await page.isDisabled("#toyCreate"));
  assert.equal(await page.evaluate(() => window.profileWrites), 0);
  await noTips();

  // Rebuilding the panel must not re-date old notices.
  await page.click("#view");
  await page.locator("#language").press("ArrowDown");
  await page.locator("#mode").filter({ hasText: "ТЕСТ" }).waitFor();
  await page.click("#doneView");
  await page.click("#toysTab");
  assert.equal(await rules.count(), 0);
  assert.match(await page.innerText("#toyState"), /неизвестен/);

  await load({
    texts: [
      "Is Lovense Lush connected?",
      "Max users connected",
      "Lovense levels:\nTip 1-14 LOW 1 second\nTip 15-49 MEDIUM 3 seconds\nPAUSE THE QUEUE for 21 seconds 2 Tokens\n500 | High | 1 min 40 s\n15 с волна 99 токенов\n44 | Random Level 1-4",
    ],
  });
  assert.match(await page.innerText("#toyState"), /Unknown/);
  assert.match(await page.innerText("#toyUnmatched"), /A.*2/);
  assert.doesNotMatch(await rules.first().innerText(), /\bA\b/);
  assert.match(await rules.nth(2).innerText(), /Random.*1[-–]4/s);
  await preview(profile.limit, [
    [1, "Low", 1],
    [15, "Medium", 3],
    [44, "Random 1-4", 0],
    [99, "Wave", 15],
    [500, "High", 100],
    ...Array.from({ length: 7 }, disabled),
  ]);
  await page.click("#back");
  assert.deepEqual(await saved(), profile);
  await noTips();

  // Only the current room's broadcaster can supply rules outside a notice.
  await load({ texts: [] });
  const special = "Lovense levels:\nTip 1-14 LOW 1 second\nWAVE Pattern 20 seconds 133 Tokens";
  await page.evaluate((text) => window.messages([text], { name: "viewer" }), special);
  await page.waitForTimeout(1150);
  assert.equal(await rules.count(), 0);
  await page.evaluate(
    (text) => window.messages([text], { name: "sample_room", broadcaster: true }),
    special,
  );
  await rules.nth(1).waitFor();
  assert.equal(await rules.count(), 2);
  assert.match(await rules.first().innerText(), /1\s*[-–]\s*14.*Low.*60/s);
  assert.match(await rules.nth(1).innerText(), /133.*Wave.*399/s);
  assert.match(await page.innerText("#toyState"), /Unknown/i);
  await preview(profile.limit, [
    [1, "Low", 1],
    [133, "Wave", 20],
    ...Array.from({ length: 10 }, disabled),
  ]);

  // Never save an out-of-date proposal, even if the visible editor has not changed.
  await page.evaluate((text) => window.messages([text]), levels);
  await page.click("#save");
  await page
    .locator("#error")
    .filter({ hasText: /Menu changed/i })
    .waitFor();
  assert(await page.isVisible("#editor"));
  assert.equal(await page.evaluate(() => window.profileWrites), 0);
  assert.deepEqual(await saved(), profile);
  await noTips();

  await load({ texts: [] });
  if (await page.isHidden("#toyText"))
    await page.locator("details:has(#toyText) summary").first().click();
  await page.fill("#toyText", "2 | Low | 1 s\n15 | Low | 5 s\n99 | Wave | 15 s");
  await page.click("#toyRead");
  await rules.nth(2).filter({ hasText: /Wave/ }).waitFor();
  assert.match(await rules.nth(2).innerText(), /396/);
  await page.click("#toyReset");
  await rules.first().waitFor({ state: "hidden" });
  for (const invalid of [
    "0 | Low | 1 s",
    "2 | Low | 0 s",
    "2 | Low | 1 s\n3 | Low",
    "2 | Low | 1 s\n2 | Wave | 3 s",
    "2-10 | Low | 1 s\n10-20 | Wave | 3 s",
    "10-2 | Low | 1 s",
    "1 | Low | 1.5 s",
    "1 | Low | -1 s",
    "99 Wave 15 s;222 Fireworks 30 s",
    "2 | Low | 1 s\n88 | Clear queue | 100 s",
  ]) {
    await page.fill("#toyText", invalid);
    await page.click("#toyRead");
    assert.match(await page.innerText("#toyError"), /Check every line/i, invalid);
    assert.equal(await rules.count(), 0, invalid);
    assert(await page.isDisabled("#toyCreate"), invalid);
  }
  assert.deepEqual(await saved(), profile);
  assert.equal(await page.evaluate(() => window.profileWrites), 0);
  await noTips();

  // An exact command takes precedence over the start of a range.
  await page.fill("#toyText", "2-10 | Low | 1 s\n2 | Wave | 3 s");
  await page.click("#toyRead");
  await rules.nth(1).waitFor();
  assert.equal(await page.innerText("#toyError"), "");
  assert.match(await rules.first().innerText(), /Wave.*\bA\b.*40/s);
  assert.match(await rules.nth(1).innerText(), /→\s*3.*Low.*180/s);
  await create(profile.limit, [
    [2, "Wave", 3],
    [3, "Low", 1],
    ...Array.from({ length: 10 }, disabled),
  ]);

  // Read only a widget for this room. Its public shadow root may appear late.
  await load({ texts: [] });
  await page.evaluate(() => {
    const widget = document.body.appendChild(document.createElement("lvs-content-ui"));
    const root = widget.attachShadow({ mode: "open" });
    root.innerHTML =
      '<div class="tip-widget"><div class="tip-widget__title"><b>other_room</b></div>' +
      '<div class="tip-widget__toy-status">Lush3</div>' +
      '<div class="tip-widget__rule"><div class="tip-widget__rule-main">40</div>' +
      '<div class="tip-widget__rule-sub">Gentle · 5s</div></div></div>';
  });
  await page.waitForTimeout(1150);
  assert.equal(await rules.count(), 0, "a different room must be ignored");
  await page
    .locator("lvs-content-ui .tip-widget__title b")
    .evaluate((el) => (el.textContent = "sample_room"));
  // A new title alone is not evidence that the previous room's rows were replaced.
  await page.waitForTimeout(1700);
  assert.equal(await rules.count(), 0);
  await page.locator("lvs-content-ui .tip-widget").evaluate((widget) => {
    for (const button of widget.querySelectorAll(".tip-widget__rule"))
      button.replaceWith(button.cloneNode(true));
  });
  await rules
    .first()
    .filter({ hasText: /Gentle/ })
    .waitFor();
  assert.match(await rules.first().innerText(), /480/);
  assert.match(await page.innerText("#toySource"), /VibeMate/i);
  await page.locator("lvs-content-ui .tip-widget").evaluate((widget) => {
    const rule = widget.querySelector(".tip-widget__rule").cloneNode(true);
    rule.querySelector(".tip-widget__rule-main").textContent = "88";
    rule.querySelector(".tip-widget__rule-sub").innerHTML =
      '<svg class="special-icon pulse"></svg> · 10s';
    widget.append(rule);
    widget.querySelector(".tip-widget__toy-status").outerHTML =
      '<span class="tip-widget__room-empty">Model has no toy connected.</span>';
  });
  await rules.nth(1).filter({ hasText: /Pulse/ }).waitFor();
  assert.match(await rules.nth(1).innerText(), /528/);
  assert.match(await page.innerText("#toyState"), /Disconnected/);
  assert(await page.isVisible("#toyWarning"));
  await page.locator("lvs-content-ui").evaluate((el) => el.remove());
  await page
    .locator("#toyState")
    .filter({ hasText: /Unknown/ })
    .waitFor();
  assert.equal(await rules.count(), 2);
  assert.match(await rules.first().innerText(), /Gentle/);
  assert.match(await rules.nth(1).innerText(), /Pulse/);
  assert.match(await page.innerText("#toySource"), /VibeMate/i);
  assert.deepEqual(await saved(), profile);
  assert.equal(await page.evaluate(() => window.profileWrites), 0);
  await noTips();

  // A late, closed widget can supply an automatic profile without entering Toys.
  const emptyRoom = { saved: null, texts: [], openToys: false };
  await load({ ...emptyRoom, language: "ru" });
  await page.evaluate(addHiddenWidget, "sample_room");
  await checkAuto("ru");
  await page
    .locator("#roomDevice")
    .filter({ hasText: /Lush3.*Domi2/s })
    .waitFor();
  await shot("auto-room");

  await load(emptyRoom);
  await page.evaluate(addHiddenWidget, "other_room");
  await page.waitForTimeout(1150);
  assert(await page.isHidden("#autoProfile"));
  assert(await page.isDisabled("#arm"));
  assert.equal(await page.locator("#grid span").count(), 0);
  await noTips();
  await page
    .locator("lvs-content-ui .tip-widget__title b")
    .evaluate((el) => (el.textContent = "sample_room"));
  // A new title alone is not evidence that the previous room's rows were replaced.
  await page.waitForTimeout(1700);
  assert.equal(await rules.count(), 0);
  await page.locator("lvs-content-ui .tip-widget").evaluate((widget) => {
    for (const button of widget.querySelectorAll(".tip-widget__rule"))
      button.replaceWith(button.cloneNode(true));
  });
  await checkAuto("en");
  await shot("auto-room-en");
  assert(await page.isHidden("lvs-content-ui .tip-widget"));

  // A menu update in TEST must preserve the open tab and replace the grid.
  await page.click("#toysTab");
  await rules.nth(5).waitFor();
  assert.match(await page.innerText("#toyState"), /Lush3/);
  assert.match(await page.innerText("#toyState"), /Domi2/);

  // Change the widget in the same click as Save, before a second stable sample.
  // The cached menu still says 500. It must not turn into a manual binding.
  await page.click("#toyCreate");
  await page.locator("#save").evaluate((button) => {
    button.addEventListener(
      "click",
      () => {
        const root = document.querySelector("lvs-content-ui").shadowRoot;
        root.querySelectorAll(".tip-widget__rule-main")[5].textContent = "510";
      },
      { capture: true, once: true },
    );
  });
  await page.click("#save");
  await page
    .locator("#error")
    .filter({ hasText: /Menu changed/i })
    .waitFor();
  assert(await page.isVisible("#editor"));
  assert.equal(await page.evaluate(() => window.profileWrites), 0);
  assert.equal(await saved(), undefined);
  await page.click("#back");
  if (await page.isHidden("#toys")) await page.click("#toysTab");
  await rules.nth(5).filter({ hasText: /510/ }).waitFor();
  await page.click("#padTab");
  await checkAuto("en", 510);

  // A malformed widget is different from a closed one. Keep the last good
  // profile but disarm live gamepad tips as soon as all rows become unreadable.
  await enableLive();
  await page.locator("lvs-content-ui .tip-widget__rule-sub").evaluateAll((rows) => {
    for (const row of rows) row.remove();
  });
  await mode("TEST");
  await page.waitForFunction(() => !GM_getValue("sessionOwner.v1"));
  await noTips();
  await page.locator("lvs-content-ui").evaluate((el) => el.remove());
  await page.waitForTimeout(1150);
  await checkAuto("en", 510);
  await enableLive();
  await page.click("#arm");
  await mode("TEST");
  await page.waitForFunction(() => !GM_getValue("sessionOwner.v1"));
  await noTips();

  // A full reload restores only the userscript store, without injecting a widget.
  await load({ ...emptyRoom, reload: true });
  await checkAuto("en", 510);
  await switchRoom("other_room");
  assert(await page.isHidden("#autoProfile"));
  assert(await page.isDisabled("#arm"));
  assert.equal(await page.locator("#grid span").count(), 0);
  await switchRoom("sample_room");
  await checkAuto("en", 510);

  // A change to a live auto profile disarms before rebinding any buttons.
  await page.evaluate(addHiddenWidget, "sample_room");
  await checkAuto("en");
  await page.click("#arm");
  await page.click("#confirmLive");
  await page.locator("#mode").filter({ hasText: "LIVE" }).waitFor();
  await page
    .locator("lvs-content-ui .tip-widget__rule-main")
    .nth(5)
    .evaluate((el) => (el.textContent = "555"));
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor();
  await checkAuto("en", 555);
  await page.click("#arm");
  await page.click("#confirmLive");
  await page.locator("#mode").filter({ hasText: "LIVE" }).waitFor();
  await page.locator("lvs-content-ui .tip-widget__basic").evaluate((el) => {
    el.innerHTML =
      '<div class="tip-widget__rule"><div class="tip-widget__rule-main">1</div>' +
      '<div class="tip-widget__rule-sub"><svg class="special-icon pause"></svg>Pause</div></div>';
  });
  await page.locator("#mode").filter({ hasText: "TEST" }).waitFor();
  await page.waitForSelector("#autoProfile", { state: "hidden" });
  assert(await page.isDisabled("#arm"));
  assert.equal(await page.locator("#grid span").count(), 0);
  await noTips();

  // An explicit profile takes precedence over both stored and fresh widget rules.
  await page.evaluate(addHiddenWidget, "sample_room");
  await page
    .locator("lvs-content-ui")
    .first()
    .evaluate((el) => el.remove());
  await checkAuto("en");
  await load({ ...emptyRoom, reload: true, saved: profile });
  await page.evaluate(addHiddenWidget, "sample_room");
  await page.click("#toysTab");
  await rules.nth(5).filter({ hasText: /500/ }).waitFor();
  await page.click("#padTab");
  assert(await page.isHidden("#autoProfile"));
  assert.deepEqual(await page.locator("#grid span.free").allTextContents(), ["2", "15"]);
  assert.equal(await page.locator("#grid span.off").count(), 10);
  assert.deepEqual(await saved(), profile);
  assert.equal(await page.evaluate(() => window.profileWrites), 0);
  await noTips();

  await load(emptyRoom);
  await page.evaluate(() => {
    const el = document.createElement("lvs-content-ui");
    document.body.append(el);
    el.attachShadow({ mode: "open" }).innerHTML =
      '<section class="tip-widget" hidden><div class="tip-widget__title"><b>sample_room</b></div>' +
      '<span class="tip-widget__room-empty">Checking toys...</span>' +
      '<div class="tip-widget__rule"><span class="tip-widget__rule-main">15</span><span class="tip-widget__rule-sub">Gentle · 5s</span></div>' +
      '<div class="tip-widget__rule"><span class="tip-widget__rule-main">15</span><span class="tip-widget__rule-sub"><svg class="special-icon wave"></svg> · 20s</span></div></section>';
  });
  await page.click("#toysTab");
  await page
    .locator("#toyState")
    .filter({ hasText: /Checking toys(?:…|\.\.\.)/ })
    .waitFor();
  assert.equal(await rules.count(), 0);
  assert(await page.isDisabled("#arm"));
  assert(await page.isHidden("#autoProfile"));
  await page.locator("lvs-content-ui .tip-widget__room-empty").evaluate((el) => el.remove());
  await page.waitForSelector("#autoProfile");
  assert.doesNotMatch(await page.innerText("#toyState"), /Checking toys/);
  await page.click("#padTab");
  await page.click("#settings");
  assert.equal(await page.inputValue("#list"), "sample_room");
  assert.equal(
    await page.locator("#entries .entry input:not([type=number])").first().inputValue(),
    "Wave",
  );
  page.once("dialog", (d) => d.accept());
  await page.click("#remove");
  await page.waitForSelector("#editor", { state: "hidden" });
  await page.waitForTimeout(1650);
  assert(await page.isHidden("#autoProfile"));
  await noTips();

  // The automatic threshold is inclusive and independent of manual room limits.
  async function setAutoLimit(before, value) {
    await page.click("#view");
    assert.equal(await page.inputValue("#autoLimit"), String(before));
    await page.fill("#autoLimit", String(value));
    await page.click("#applyAutoLimit");
    await page.waitForSelector("#autoLimit", { state: "hidden" });
    assert.equal(await page.evaluate(() => GM_getValue("autoLimit.v1")), value);
    await mode("TEST");
  }
  async function armAuto(limit) {
    await page.waitForSelector("#autoProfile");
    await page.click("#arm");
    assert.equal(
      await page.innerText("#liveLimit"),
      limit
        ? `No confirmation for tips up to ${limit} tokens.`
        : "Every amount requires confirmation.",
    );
    await page.click("#confirmLive");
    await mode("LIVE");
  }
  async function tap(index, result) {
    await page.waitForTimeout(280);
    await page.evaluate((button) => (window.button = button), index);
    await page.waitForTimeout(135);
    await page.evaluate(() => (window.button = null));
    if (result) await page.locator("#status").filter({ hasText: result }).waitFor();
  }
  async function checkAttempts(commands, spent) {
    const observed = await page.evaluate(() => ({
      commands: window.commands,
      events: window.chatEvents,
      widgetClicks: window.widgetClicks,
      spent: GM_getValue("sessionSpend.v1", 0),
      draft: document.querySelector('[data-testid="chat-input"]').value,
    }));
    assert.deepEqual(observed, {
      commands,
      events: commands.flatMap(() => ["input", "click"]),
      widgetClicks: 0,
      spent,
      draft: "",
    });
  }
  await load(emptyRoom);
  await page.evaluate(addHiddenWidget, "sample_room");
  await page
    .locator("lvs-content-ui .tip-widget__rule-main")
    .nth(2)
    .evaluate((el) => (el.textContent = "16"));
  await page.locator("#grid span.ask").filter({ hasText: /^16$/ }).waitFor();
  await armAuto(15);
  await tap(1, /Sent \/tip to chat/);
  await checkAttempts(["/tip 15"], 15);
  await page.waitForTimeout(850); // Allow the post-tip cooldown to finish.
  await tap(2, /16 tokens.*Tap /);
  await checkAttempts(["/tip 15"], 15);
  await page.keyboard.press("Escape");
  await mode("TEST");
  await page.click("#toysTab");
  await setAutoLimit(15, 16);
  assert(await page.isVisible("#toys"));
  await page.evaluate(() => GM_setValue("autoLimit.v1", 15));
  await page.locator("#grid .ask").filter({ hasText: /^16$/ }).waitFor({ state: "attached" });
  assert(await page.isVisible("#toys"));
  await setAutoLimit(15, 16);
  await page.click("#padTab");
  assert.deepEqual(await page.locator("#grid span.free").allTextContents(), ["1", "15", "16"]);
  assert.equal(await saved(), undefined);

  // Reload without the widget. The saved mapping must use the new global setting.
  await load({ ...emptyRoom, reload: true });
  await armAuto(16);
  await tap(2, /Sent \/tip to chat/);
  await checkAttempts(["/tip 16"], 31);
  await page.click("#arm");
  await mode("TEST");
  await setAutoLimit(16, 0);
  await load({ ...emptyRoom, reload: true });
  assert.equal(await page.locator("#grid span.ask").count(), 6);
  await armAuto(0);
  await tap(0, /1 token.*Tap /);
  await page.keyboard.press("Escape");
  await mode("TEST");
  await checkAttempts([], 31);
  assert.equal(await saved(), undefined);

  await load({ ...emptyRoom, reload: true, saved: profile });
  await setAutoLimit(0, 5);
  assert(await page.isHidden("#autoProfile"));
  assert.match(await page.innerText("#summary"), /Tips up to 23 tokens/);
  assert.deepEqual(await page.locator("#grid span.free").allTextContents(), ["2", "15"]);
  assert.deepEqual(await saved(), profile);
  await checkAttempts([], 31);

  // Random rules must retain their bounds across the widget, profile and cache.
  const bounds = [
    [44, "Random 1-4", 0],
    [88, "Random time 5-20s", 0],
    [100, "Gentle", 15],
    ...Array.from({ length: 9 }, disabled),
  ];
  await load(emptyRoom);
  await page.evaluate(addRangeWidget);
  await page.waitForSelector("#autoProfile");
  await page.locator("#roomDevice").filter({ hasText: /Lush3/ }).waitFor();
  await page.click("#toysTab");
  await preview(15, bounds);
  const labels = page.locator("#entries .entry input:not([type=number])");
  assert.equal(await labels.first().inputValue(), bounds[0][1]);
  assert.equal(await labels.nth(1).inputValue(), bounds[1][1]);
  await page.click("#back");
  await noTips();
  await load({ ...emptyRoom, reload: true });
  await page.waitForSelector("#autoProfile.cached");
  await page.click("#toysTab");
  await rules
    .nth(1)
    .filter({ hasText: /Random time 5[-–]20s/ })
    .waitFor();
  assert.match(await rules.first().innerText(), /Random\s+1[-–]4/);
  assert.equal(await rules.first().locator(".price").innerText(), "–");
  assert.equal(await rules.nth(1).locator(".price").innerText(), "–");
  assert.doesNotMatch(await page.innerText("#toyState"), /Connected/);

  // The first confirmed replacement after reload is compared to the cached menu.
  await page.evaluate(addRangeWidget, { updated: true });
  await rules
    .nth(2)
    .filter({ hasText: /110.*Powerful/s })
    .waitFor();
  const changes = page.locator("#menuChanges");
  await changes.filter({ hasText: /100.*→.*110/s }).waitFor();
  const diff = await changes.innerText();
  assert.match(diff, /Gentle.*→.*Powerful/s);
  assert.match(diff, /15\s*s.*→.*40\s*s/s);
  assert.match(diff, /← X/);
  assert.equal(await saved(), undefined);
  await page.evaluate(addFloating);
  const warning = page.locator("#autoTipWarning");
  await warning.filter({ hasText: /VibeMate.*24.*72/s }).waitFor();
  assert.doesNotMatch(await warning.innerText(), /paused/i);
  await shot("vibe-check");
  await page.setViewportSize({ width: 320, height: 560 });
  assert(await page.locator("main").evaluate((el) => el.scrollWidth <= el.clientWidth));
  await page.setViewportSize({ width: 1050, height: 1100 });
  await page.click("#dismissMenu");
  assert(await changes.isHidden());
  const counters = page.locator("lvs-content-ui .auto-tip-floating__stats b");
  await counters.evaluateAll(([sent, left]) => {
    sent.textContent = "95 TKS";
    left.textContent = "1 TK";
  });
  await warning.filter({ hasText: /95.*\b1\b/s }).waitFor();
  await page.locator("lvs-content-ui .auto-tip-floating").evaluate((el) => el.remove());
  await warning.waitFor({ state: "hidden" });
  await noTips();

  // Auto Tip in the current room never blocks practice or single tips.
  const manualRoom = { saved: profile, texts: [], openToys: false };
  async function enableLive() {
    await page.click("#arm");
    await page.click("#confirmLive");
    await mode("LIVE");
  }
  async function twoWidgets() {
    // Both roots coexist in the current room. Only the second has a running plan.
    await page.evaluate(addRangeWidget);
    await page.evaluate(addRangeWidget, { room: "SAMPLE_ROOM" });
    await page.evaluate(addFloating, 1);
    await warning.waitFor();
  }
  const pendingAmounts = () =>
    page.evaluate(() => GM_getValue("attempts.v1", []).map(([room, amount]) => [room, amount]));
  // A conflicting second widget must not keep an old automatic grid live.
  await load(emptyRoom);
  await page.evaluate(addRangeWidget);
  await page.waitForSelector("#autoProfile");
  await enableLive();
  await page.evaluate(addRangeWidget, { updated: true });
  await mode("TEST");
  await page
    .locator("#toyWarning")
    .filter({ hasText: /incomplete/i })
    .waitFor();
  await noTips();

  // Deleting a manual override and its cached profile is a single operation.
  // A silently dropped second write must retain the prior data in both keys.
  await load(manualRoom);
  await page.evaluate(addRangeWidget);
  await page.waitForFunction(() => GM_getValue("vibeRooms.v1", []).length === 1);
  await page.click("#settings");
  const previous = await page.evaluate(() => {
    const write = window.GM_setValue;
    window.GM_setValue = (k, v) => {
      if (k !== "roomProfiles.v1") write(k, v);
    };
    return GM_getValue("vibeRooms.v1");
  });
  page.once("dialog", (d) => d.accept());
  await page.click("#remove");
  await page
    .locator("#error")
    .filter({ hasText: /restored/i })
    .waitFor();
  assert.deepEqual(await saved(), profile);
  assert.deepEqual(await page.evaluate(() => GM_getValue("vibeRooms.v1")), previous);
  await noTips();

  // Matching a pasted price and time is insufficient if the effect differs.
  await load(manualRoom);
  await page.evaluate(addRangeWidget);
  async function paste(label) {
    await page.click("#toysTab");
    await page.click("#toyPaste summary");
    await page.fill("#toyText", "100 | " + label + " | 15 s");
    await page.click("#toyRead");
    await page.click("#mouseTab");
    await page.click("#arm");
  }
  await paste("Wave");
  assert(await page.isHidden("#livePrompt"));
  assert.match(await page.innerText("#status"), /check the toy/i);
  await paste("Low"); // The widget calls it Gentle.
  await page.waitForSelector("#livePrompt");
  await page.click("#cancelLive");
  await noTips();

  await load(manualRoom);
  await twoWidgets();
  await tap(0, /Test.*no charge/s);
  await noTips();
  await enableLive();
  await tap(0, /Sent \/tip to chat/);
  await checkAttempts(["/tip 2"], 2);
  assert.deepEqual(await pendingAmounts(), [["sample_room", 2]]);
  // A competing sender could have caused the exact same balance delta.
  await page.waitForTimeout(850);
  await tap(0, /Unconfirmed 2 tokens/);
  await checkAttempts(["/tip 2"], 2);
  assert.deepEqual(await pendingAmounts(), [["sample_room", 2]]);
  await page.keyboard.press("Escape");
  await mode("TEST");

  // A new live sequence is blocked before the first chat command.
  await load(manualRoom);
  await twoWidgets();
  await enableLive();
  await page.click("#seriesTab");
  await mode("LIVE");
  await tap(0);
  await mode("TEST");
  await page.waitForFunction(() => !GM_getValue("sessionOwner.v1"));
  assert(await page.isHidden("#run"));
  await noTips();

  // A floating plan may still be visible while the menu itself is unmounted.
  await load(manualRoom);
  await page.evaluate(addRangeWidget);
  await page.evaluate(addFloating);
  await page.locator("lvs-content-ui .tip-widget").evaluate((el) => el.remove());
  await warning.waitFor();
  await enableLive();
  await page.click("#seriesTab");
  await tap(0);
  await mode("TEST");
  await noTips();

  // A different room's card is irrelevant. A matching one arriving between
  // two steps must disarm TipPad and prevent the second command.
  await load(manualRoom);
  await page.evaluate(addRangeWidget, { room: "other_room" });
  await page.evaluate(addFloating);
  await page.click("#seriesTab");
  await enableLive();
  await tap(0, /Keep me.*3 tokens in/s);
  assert(await warning.isHidden());
  await checkAttempts(["/tip 2"], 2);
  assert.deepEqual(await pendingAmounts(), []);
  // Do not remove the other room's root. The current room is the second root.
  await page.evaluate(addRangeWidget);
  await page.evaluate(addFloating, 1);
  await mode("TEST");
  await page.waitForFunction(() => !GM_getValue("sessionOwner.v1"));
  await warning.waitFor();
  assert(await page.isHidden("#run"));
  await checkAttempts(["/tip 2"], 2);
  assert.deepEqual(await pendingAmounts(), []);
  assert.deepEqual(await saved(), profile);
}

async function test() {
  const browser = await chromium.launch({ executablePath: process.env.TIPPAD_BROWSER });
  try {
    const page = await browser.newPage({
      viewport: { width: 1050, height: 1100 },
      serviceWorkers: "block",
    });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await run(page);
    assert.deepEqual(errors, []);
    console.log("Toy menus, trusted sources, timers, manual and automatic room profiles passed");
  } finally {
    await browser.close();
  }
}
test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
