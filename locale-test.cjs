"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const yaml = require("yaml");
const { version } = require("./package.json");

// Only a synthetic room is served. The fixture never contacts a chat server.
function fixture(version) {
  const attach = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function () {
    return attach.call(this, { mode: "open" });
  };
  window.GM_info = { script: { version } };
  window.GM_getValue = (key, fallback) => JSON.parse(localStorage.getItem(key)) ?? fallback;
  window.GM_setValue = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  window.confirm = () => {
    throw Error("Unexpected native confirmation");
  };
  const chat = document.querySelector('[data-testid="chat-input"]');
  const proto = HTMLTextAreaElement.prototype;
  const value = Object.getOwnPropertyDescriptor(proto, "value");
  Object.defineProperty(proto, "value", {
    ...value,
    set(text) {
      if (this === chat && text) localStorage.setItem("unexpectedChatInput", text);
      value.set.call(this, text);
    },
  });
  document.querySelector('[data-testid="send-button"]').onclick = () => {
    if (!/^\/tip [1-9]\d*$/.test(chat.value)) throw Error("Invalid chat command");
    chat.value = "";
    chat.focus();
    throw Error("Unexpected chat send during language test");
  };
  navigator.getGamepads = () =>
    ["Keychron Link", "Xbox Elite Wireless Controller Series 2"].map((id, index) => ({
      id,
      index,
      connected: true,
      mapping: "standard",
      buttons: Array.from({ length: 17 }, (_, i) => {
        const pressed = Boolean(index && window.pressButtons && (i === 0 || i === 5));
        return { pressed, value: +pressed };
      }),
      vibrationActuator: index ? { playEffect: async () => "complete" } : null,
    }));
}

// Check the whole userscript UI, including hidden hints and accessible labels.
// Run only on the unmodified example data, never on user-provided strings.
async function checkEnglish(page) {
  const leftovers = await page.locator("main").evaluate((main) => {
    const values = [];
    for (const el of main.getRootNode().querySelectorAll("*")) {
      if (el.matches("style, #language option[value=ru]")) continue;
      for (const node of el.childNodes)
        if (node.nodeType === Node.TEXT_NODE) values.push(node.data);
      values.push(el.title, el.getAttribute("aria-label"), el.placeholder, el.value);
    }
    return values.filter(
      (value) => typeof value === "string" && /\p{Script=Cyrillic}/u.test(value),
    );
  });
  assert.deepEqual(leftovers, [], "unexpected Russian UI strings in English");
}

async function run(page) {
  const load = async () => {
    await page.goto("https://fixture.invalid/sample_room/");
    await page.evaluate(fixture, version);
    await page.addScriptTag({ path: path.join(__dirname, "TipPad.user.js") });
    await page.waitForSelector("#mode");
  };
  const shot = async (name, selector = "main") => {
    if (!process.env.TIPPAD_SHOTS) return;
    await page.mouse.move(0, 0);
    await page.locator(selector).screenshot({
      path: path.join(process.env.TIPPAD_SHOTS, name + "-en.png"),
    });
  };
  const download = async () => {
    const [file] = await Promise.all([page.waitForEvent("download"), page.click("#exportYaml")]);
    return fs.readFileSync(await file.path(), "utf8");
  };
  const preview = (data) =>
    page.setInputFiles("#yamlFile", {
      name: "example.yaml",
      mimeType: "application/yaml",
      buffer: Buffer.from(data),
    });
  const language = async (code) => {
    // A native keyboard action exercises the same trusted change as a user.
    await page.locator("#language").press(code === "ru" ? "ArrowDown" : "ArrowUp");
    await page.waitForFunction((code) => GM_getValue("language.v1") === code, code);
    await page.waitForSelector("#appearance");
    assert.equal(await page.inputValue("#language"), code);
    assert.equal(await page.innerText("#mode"), code === "ru" ? "ТЕСТ" : "TEST");
    await page.click("#doneView");
  };

  await load();
  assert.match(await page.evaluate(() => navigator.language), /^ru/);
  assert.equal(await page.innerText("#mode"), "TEST");
  assert.equal(await page.innerText("#settings"), "Profiles");
  await checkEnglish(page);
  await page.click("#view");
  assert.equal(await page.inputValue("#language"), "en");
  await page.fill("#opacity", "60");
  await page.click('[data-corner="tr"]');
  await shot("appearance");
  await page.click("#resetView");
  await page.click("#doneView");

  await page.click("#transfer");
  const original = await download();
  assert.equal(yaml.parse(original).language, "en");
  await preview(original);
  await page.waitForSelector("#applyYaml:enabled");
  await checkEnglish(page);
  await shot("transfer", "#config");
  await page.click("#closeYaml");

  await page.click("#settings");
  await page.click("#copy");
  await checkEnglish(page);
  await page.locator("#entries .duration").first().fill("3");
  await page.click("#save");
  await page.click("#session");
  await page.fill("#sessionLimit", "300");
  await page.fill("#strength", "60");
  await page.click("#saveSession");
  await page.click("#session");
  assert.equal(await page.inputValue("#strength"), "60");
  await checkEnglish(page);
  await shot("session");
  await page.click("#closeSession");
  await page.click("#devices");
  await page.evaluate(() => (window.pressButtons = true));
  await page.locator("#deviceButtons").filter({ hasText: "A + RB" }).waitFor();
  await checkEnglish(page);
  await shot("devices");
  await page.evaluate(() => (window.pressButtons = false));
  await page.click("#doneDiagnostics");

  await page.click("#seriesTab");
  await checkEnglish(page);
  await shot("series");
  await page.locator(".card").nth(1).click();
  assert.match(await page.innerText("#cost"), /^17\b/);
  await checkEnglish(page);
  await shot("editor");
  await page.fill("#steps", "oops");
  assert.ok(await page.innerText("#invalid"));
  await checkEnglish(page);
  await page.click("#discard");
  await page.click("#singleTab");

  await page.click("#probe");
  await checkEnglish(page);
  await page.click("#arm");
  await page.waitForSelector("#livePrompt");
  assert.equal(await page.innerText("#mode"), "TEST");
  const prompt = await page.innerText("#livePrompt");
  assert.match(prompt, /sample_room/);
  assert.match(prompt, /\b15\b/);
  assert.match(prompt, /300/);
  assert.doesNotMatch(prompt, /\p{Script=Cyrillic}/u);
  await checkEnglish(page);
  await page.click("#cancelLive");
  await page.waitForSelector("#livePrompt", { state: "hidden" });
  assert.equal(await page.innerText("#mode"), "TEST");
  assert.equal(await page.evaluate(() => GM_getValue("sessionOwner.v1", null)), null);
  assert.equal(await page.evaluate(() => localStorage.getItem("unexpectedChatInput")), null);
  await page.click("#arm");
  await page.click("#confirmLive");
  await page.locator("#mode").filter({ hasText: "LIVE" }).waitFor();
  await checkEnglish(page);
  await page.click("#view");
  assert.equal(await page.innerText("#mode"), "TEST");
  await language("ru");
  assert.equal(await page.innerText("#settings"), "Профили");

  await load();
  assert.equal(await page.innerText("#mode"), "ТЕСТ");
  await page.click("#settings");
  const label = "Мой пример · Test";
  const firstLabel = page.locator(".entry input[maxlength]").first();
  const firstTime = page.locator("#entries .duration").first();
  const firstPrice = page.locator("#entries input[type=number]").first();
  const initialTime = await firstTime.inputValue();
  assert(+initialTime > 0);
  await firstLabel.fill(label);
  assert.equal(await firstTime.inputValue(), initialTime);
  await page.click("#save");
  await page.click("#transfer");
  const russian = await download();
  assert.equal(yaml.parse(russian).language, "ru");
  assert.equal(
    yaml.parse(russian).profiles.find((p) => p.room === "sample_room").slots[0].seconds,
    +initialTime,
  );
  await page.click("#closeYaml");
  await page.click("#view");
  await language("en");
  await load();
  assert.equal(await page.innerText("#mode"), "TEST");
  await page.click("#settings");
  assert.equal(await firstLabel.inputValue(), label, "preserve user text across languages");
  assert.equal(await firstTime.inputValue(), initialTime, "keep duration after renaming");
  const originalPrice = await firstPrice.inputValue();
  await firstTime.fill("7");
  await firstPrice.fill("");
  await firstPrice.fill("0" + originalPrice);
  assert.equal(
    await firstTime.inputValue(),
    "7",
    "retyping the same price keeps an edited duration",
  );
  await firstPrice.fill("17");
  assert.equal(await firstTime.inputValue(), "0", "never assume a new amount has the old duration");
  await firstTime.fill("86401");
  await page.click("#save");
  assert(await page.isVisible("#error"));
  await firstTime.fill("4");
  await page.click("#save");
  await page.click("#settings");
  assert.equal(await firstTime.inputValue(), "4");
  await page.click("#back");

  await page.click("#transfer");
  await preview(russian);
  // The built-in demo sequence names in this file are Russian. Replacing
  // the English demo profile must still go through the review checkbox.
  await page.waitForSelector("#replaceYaml");
  assert.match(await page.innerText("#preview"), /Replace · demo_room/);
  await page.check("#replaceYaml");
  await page.click("#applyYaml:enabled");
  await page.locator("#mode").filter({ hasText: "ТЕСТ" }).waitFor();
  assert.equal(await page.evaluate(() => GM_getValue("language.v1")), "ru");
  await page.click("#transfer");
  const legacy = russian.replace(/^language:.*\n/m, "");
  assert.notEqual(legacy, russian);
  await preview(legacy);
  await page.click("#applyYaml:enabled");
  await page.waitForSelector("#config", { state: "hidden" });
  assert.equal(await page.innerText("#mode"), "ТЕСТ", "legacy imports keep the selected language");
  assert.equal(await page.evaluate(() => GM_getValue("controls.v1").limit), 300);
  assert.equal(await page.evaluate(() => GM_getValue("sessionSpend.v1", 0)), 0);
  // With an old or corrupt preference, default to English without overwriting
  // other data. A failed save must keep the old UI and report the error.
  await page.evaluate(() => GM_setValue("language.v1", "other"));
  await page.setViewportSize({ width: 320, height: 540 });
  await load();
  await page.click("#view");
  assert.equal(await page.inputValue("#language"), "en");
  await page.evaluate(() => {
    const write = window.GM_setValue;
    window.GM_setValue = (key, value) => {
      if (key === "language.v1" && value === "ru") throw Error("write failed");
      write(key, value);
    };
  });
  await page.locator("#language").press("ArrowDown");
  await page.waitForSelector("#languageError:not(:empty)");
  assert.equal(await page.inputValue("#language"), "en");
  assert.equal(await page.innerText("#mode"), "TEST");
  assert(await page.locator("main").evaluate((el) => el.scrollWidth <= el.clientWidth));
  assert.equal(await page.evaluate(() => localStorage.getItem("unexpectedChatInput")), null);
}

async function test() {
  const browser = await chromium.launch({ executablePath: process.env.TIPPAD_BROWSER });
  try {
    const page = await browser.newPage({
      locale: "ru-RU",
      viewport: { width: 1050, height: 1100 },
      serviceWorkers: "block",
    });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) =>
      route.request().url() === "https://fixture.invalid/sample_room/"
        ? route.fulfill({
            contentType: "text/html",
            body:
              '<span data-testid="roomSubject-roomName">sample_room</span>' +
              '<div id="ChatTabContainer"><div class="ChatTabContents"><div class="inputDiv">' +
              '<textarea data-testid="chat-input"></textarea>' +
              '<button data-testid="send-button" type="button">Send</button></div></div></div>',
          })
        : route.abort(),
    );
    await run(page);
    assert.deepEqual(errors, []);
    console.log("English default, live prompt, UI language switching, persistence and YAML passed");
  } finally {
    await browser.close();
  }
}

test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
