// Offline only. Exercise the userscript's own codec and compare it with a separate YAML parser.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const vm = require("node:vm");
const yaml = require("yaml");

const src = fs.readFileSync(path.join(__dirname, "TipPad.user.js"), "utf8");
const { readConfig, writeConfig } = vm.runInNewContext(
  src.slice(0, src.indexOf("const demo =")) + "return {readConfig,writeConfig}; })();",
);
const panel = {
  x: 0.5,
  y: 0.25,
  scale: 85,
  opacity: 80,
  compact: false,
  collapsed: false,
  fullscreen: true,
};
const profile = {
  limit: 0,
  slots: Array.from({ length: 12 }, (_, i) => [i, "Пример " + i, i * 3]),
  patterns: [
    { name: 'Волна: "A" #1', line: "2@1;5;9", seconds: 4, repeat: 2 },
    null,
    { name: "Вторая 🌙", line: "3", seconds: 1, repeat: 1 },
    null,
  ],
};
profile.slots[0][1] = 'Тест: #1 "А" \\ путь 🌙';
profile.slots[1][1] = "null";
profile.slots[2][1] = "42";
const controls = { limit: 250, strength: 40, request: true, confirm: false, stop: true };
const config = { profiles: new Map([["sample_room", profile]]), layout: "ps", panel, controls };
const document = {
  format: "TipPad/1",
  layout: "ps",
  panel,
  controls,
  profiles: [
    {
      room: "sample_room",
      limit: profile.limit,
      slots: profile.slots.map(([amount, label, seconds]) => ({ amount, label, seconds })),
      patterns: profile.patterns,
    },
  ],
};
const stringify = (value) =>
  yaml.stringify(value, {
    aliasDuplicateObjects: false,
    defaultKeyType: "PLAIN",
    defaultStringType: "QUOTE_DOUBLE",
    doubleQuotedAsJSON: true,
    lineWidth: 0,
  });
const exported = writeConfig(config);
const legacy = structuredClone(document);
delete legacy.panel.fullscreen;
delete legacy.controls;
assert.equal(readConfig(stringify(legacy)).panel.fullscreen, undefined);
assert.equal(yaml.parse(writeConfig({ ...config, panel: legacy.panel })).panel.fullscreen, false);
assert.deepEqual(yaml.parse(exported), document);
for (const text of [exported, exported.replace(/\r?\n/g, "\r\n"), stringify(document)]) {
  // Clone across the vm boundary to compare Maps and objects in this realm.
  const restored = structuredClone(readConfig(text));
  assert.deepEqual(restored, config);
  assert.deepEqual(yaml.parse(writeConfig(restored)), document);
}
const partial = (profiles) => stringify({ format: document.format, profiles });
const profilesOnly = readConfig(partial(document.profiles));
assert.equal(profilesOnly.layout, undefined);
assert.equal(profilesOnly.panel, undefined);
assert.equal(profilesOnly.controls, undefined);
assert.equal(profilesOnly.language, undefined);
assert.equal(profilesOnly.autoLimit, undefined);
for (const autoLimit of [0, 15, 999999]) {
  const source = writeConfig({ ...config, autoLimit });
  assert.equal(yaml.parse(source).autoLimit, autoLimit);
  assert.equal(readConfig(source).autoLimit, autoLimit);
}
for (const language of ["en", "ru"]) {
  const file = writeConfig({ ...config, language });
  assert.equal(readConfig(file).language, language);
  assert.equal(yaml.parse(file).language, language);
}
assert.deepEqual(structuredClone(profilesOnly.profiles), config.profiles);

for (const [reason, edit] of [
  ["missing header", (d) => delete d.format],
  ["unknown version", (d) => (d.format = "TipPad/2")],
  ["unknown layout", (d) => (d.layout = "other")],
  ["unknown language", (d) => (d.language = "fr")],
  ["invalid language", (d) => (d.language = true)],
  ["unexpected top-level field", (d) => (d.live = true)],
  ["duplicate room", (d, p) => d.profiles.push(structuredClone(p))],
  ["bad room", (_, p) => (p.room = "../bad")],
  ["unknown profile field", (_, p) => (p.armed = true)],
  ["negative limit", (_, p) => (p.limit = -1)],
  ["oversized limit", (_, p) => (p.limit = 1000000)],
  ["fractional limit", (_, p) => (p.limit = 1.5)],
  ["quoted limit", (_, p) => (p.limit = "15")],
  ["missing slot", (_, p) => p.slots.pop()],
  ["bad amount", (_, p) => (p.slots[0].amount = -1)],
  ["unknown slot field", (_, p) => (p.slots[1].extra = 1)],
  ["bad slot duration", (_, p) => (p.slots[0].seconds = 86401)],
  ["missing pattern", (_, p) => p.patterns.pop()],
  ["invalid sequence", (_, p) => (p.patterns[0].line = "2;;4")],
  ["too many steps", (_, p) => (p.patterns[0].repeat = 34)],
  ["unknown pattern field", (_, p) => (p.patterns[0].extra = true)],
  ["bad position", (d) => (d.panel.x = 1.1)],
  ["bad scale", (d) => (d.panel.scale = 135)],
  ["bad opacity", (d) => (d.panel.opacity = 10)],
  ["bad flag", (d) => (d.panel.collapsed = "false")],
  ["bad fullscreen flag", (d) => (d.panel.fullscreen = "false")],
  ["unknown panel field", (d) => (d.panel.armed = true)],
  ["negative budget", (d) => (d.controls.limit = -1)],
  ["negative auto threshold", (d) => (d.autoLimit = -1)],
  ["fractional auto threshold", (d) => (d.autoLimit = 1.1)],
  ["oversize auto threshold", (d) => (d.autoLimit = 1000000)],
  ["quoted auto threshold", (d) => (d.autoLimit = "15")],
  ["fractional budget", (d) => (d.controls.limit = 0.5)],
  ["oversize budget", (d) => (d.controls.limit = 1000000000)],
  ["bad strength", (d) => (d.controls.strength = 101)],
  ["bad vibration flag", (d) => (d.controls.request = "true")],
  ["missing vibration flag", (d) => delete d.controls.confirm],
  ["stored session", (d) => (d.controls.spent = 0)],
]) {
  const draft = structuredClone(document);
  edit(draft, draft.profiles[0]);
  const text = stringify(draft);
  assert.throws(() => readConfig(text), reason);
}
const source = stringify(document);
for (const invalid of [
  "",
  'format: "TipPad/1"\n' + source,
  source.replace("limit: 0", "limit: 15\n    limit: 0"),
  source.replace('layout: "ps"', "layout: &layout ps"),
  source.replace('layout: "ps"', "layout: !!str ps"),
  source.replace("  x:", "\tx:"),
]) {
  assert.notEqual(invalid, source);
  assert.throws(() => readConfig(invalid));
}
console.log("YAML interoperability, round-trip, schema validation and duplicate checks passed");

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
    const page = await browser.newPage({ viewport: { width: 1050, height: 1100 } });
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (route) =>
      route.request().url().startsWith("file:") ? route.continue() : route.abort(),
    );
    await page.addInitScript(() => {
      const attach = Element.prototype.attachShadow;
      Element.prototype.attachShadow = function () {
        return attach.call(this, { mode: "open" });
      };
    });
    await page.goto(pathToFileURL(path.join(__dirname, "demo.html")).href);
    await page.waitForSelector("#transfer");
    assert.equal(await page.innerText("#mode"), "TEST");
    assert.equal(await page.locator("article:visible h1").innerText(), "Controller check");
    await page.click("#view");
    await page.locator("#language").press("ArrowDown");
    await page.click("#doneView");
    assert.equal(await page.innerText("#mode"), "ТЕСТ");
    assert.equal(await page.locator("article:visible h1").innerText(), "Проверка геймпада");
    await page.evaluate(() => {
      window.writes = [];
      const save = window.GM_setValue;
      window.GM_setValue = (key, value) => {
        window.writes.push(key);
        save(key, value);
        if (key === window.failOnce) {
          window.failOnce = null;
          throw Error("Simulated storage failure");
        }
      };
    });
    const state = async () => {
      const snapshot = await page.evaluate(() => ({
        writes: window.writes,
        language: GM_getValue("language.v1"),
        profiles: GM_getValue("roomProfiles.v1", []),
        layout: GM_getValue("buttonLayout.v1"),
        panel: GM_getValue("panelView.v1"),
        controls: GM_getValue("controls.v1"),
        autoLimit: GM_getValue("autoLimit.v1", 15),
      }));
      return { ...snapshot, profiles: new Map(snapshot.profiles) };
    };
    const open = async () => {
      await page.click("#transfer");
      await page.waitForSelector("dialog#config[open]");
      assert(await page.isDisabled("#applyYaml"));
    };
    const select = async (text) => {
      await page.setInputFiles("#yamlFile", {
        name: "synthetic.yaml",
        mimeType: "application/yaml",
        buffer: Buffer.from(text),
      });
    };
    const apply = async () => {
      await page.click("#applyYaml");
      await page.waitForSelector("#config", { state: "hidden" });
      assert.equal(await page.textContent("#mode"), "ТЕСТ");
    };
    const download = async () => {
      const [file] = await Promise.all([page.waitForEvent("download"), page.click("#exportYaml")]);
      assert.match(file.suggestedFilename(), /\.ya?ml$/i);
      return fs.readFileSync(await file.path(), "utf8");
    };
    const before = await state();
    await open();
    const original = await download();
    const demo = yaml.parse(original);
    assert.equal(demo.language, "ru");
    assert.equal(demo.autoLimit, 15);
    assert.deepEqual(demo.controls, {
      limit: 0,
      strength: 0,
      request: true,
      confirm: true,
      stop: true,
    });
    assert.deepEqual(
      demo.profiles.map((p) => p.room),
      ["demo_room"],
    );
    await select(original);
    await page.waitForSelector("#applyYaml:enabled");
    assert(await page.isHidden("#replaceYaml"), "identical demo profiles need no replacement");
    if (process.env.TIPPAD_SHOTS)
      await page
        .locator("#config")
        .screenshot({ path: path.join(process.env.TIPPAD_SHOTS, "transfer.png") });
    await select(exported);
    await page.waitForSelector("#applyYaml:enabled");
    assert.match(await page.textContent("#preview"), /sample_room/);
    await page.click("#closeYaml");
    assert.deepEqual(await state(), before, "cancelling a preview must not write preferences");

    await open();
    await select(exported);
    await page.waitForSelector("#applyYaml:enabled");
    await select(stringify({ ...document, format: "TipPad/2" }));
    await page.waitForSelector("#transferError:not(:empty)");
    assert(await page.isDisabled("#applyYaml"));
    assert.equal(await page.textContent("#preview"), "");
    assert.deepEqual(await state(), before, "a bad file must invalidate the previous preview");
    await select(stringify({ ...demo, autoLimit: 0 }));
    await page.waitForSelector("#applyYaml:enabled");
    await apply();
    assert.equal((await state()).autoLimit, 0);
    await open();
    await select(original);
    await page.waitForSelector("#replaceYaml");
    assert.match(await page.innerText("#preview"), /Автопрофили.+0.+15/);
    assert(await page.isDisabled("#applyYaml"), "a higher threshold requires review");
    await page.check("#replaceYaml");
    await apply();
    assert.equal((await state()).autoLimit, 15);
    await open();
    await select(exported);
    await apply();
    const added = await state();
    assert.deepEqual(added.profiles.get("sample_room"), profile);
    assert(added.profiles.has("demo_room"));
    assert.deepEqual(added.panel, panel);
    assert.deepEqual(added.controls, controls);
    await open();
    await select(stringify({ ...document, controls: { ...controls, limit: 0 } }));
    await page.waitForSelector("#replaceYaml");
    assert(await page.isDisabled("#applyYaml"), "removing a limit requires review");
    await page.click("#closeYaml");
    assert.deepEqual((await state()).controls, controls);
    assert(await page.isChecked("#fullscreen"));
    await open();
    await select(stringify(legacy));
    await page.waitForSelector("#applyYaml:enabled");
    assert.match(await page.textContent("#preview"), /полноэкранном плеере · показывать/);
    await apply();
    assert.deepEqual((await state()).panel, panel, "old backups preserve fullscreen preference");
    assert.deepEqual((await state()).controls, controls, "old backups preserve session settings");
    assert.equal(added.layout, "ps");
    assert.equal(await page.getAttribute('[data-layout="ps"]', "aria-pressed"), "true");

    const next = { ...document.profiles[0], room: "other_room", limit: 12 };
    const replacement = { ...document.profiles[0], limit: 22 };
    await open();
    await select(partial([replacement, next]));
    await page.waitForSelector("#replaceYaml");
    assert.equal(await page.isChecked("#replaceYaml"), false);
    assert(await page.isDisabled("#applyYaml"));
    assert.deepEqual(await state(), added, "hold all changes until replacement is allowed");
    await page.check("#replaceYaml");
    await apply();
    const merged = await state();
    assert.equal(merged.profiles.size, 3);
    assert.deepEqual(merged.profiles.get("sample_room"), { ...profile, limit: 22 });
    assert.deepEqual(merged.profiles.get("other_room"), { ...profile, limit: 12 });
    assert.deepEqual(merged.profiles.get("demo_room"), added.profiles.get("demo_room"));
    assert.deepEqual(merged.panel, panel);
    assert.equal(merged.layout, "ps");

    // Fail after the final storage mutation so rollback must restore all six keys.
    await open();
    await select(
      stringify({
        ...document,
        layout: "xbox",
        autoLimit: 4,
        language: "en",
        controls: { ...controls, strength: 15 },
        panel: { ...panel, scale: 95 },
        profiles: [{ ...next, room: "third_room" }],
      }),
    );
    await page.evaluate(() => (window.failOnce = "roomProfiles.v1"));
    await page.click("#applyYaml");
    await page.waitForSelector("#transferError:not(:empty)");
    const restored = await state();
    assert(restored.writes.length > merged.writes.length);
    assert.deepEqual(restored.profiles, merged.profiles);
    assert.deepEqual(restored.layout, merged.layout);
    assert.deepEqual(restored.panel, merged.panel);
    assert.deepEqual(restored.controls, merged.controls);
    assert.equal(restored.autoLimit, 15);
    assert.equal(restored.language, "ru");
    assert.equal(await page.locator("article:visible h1").innerText(), "Проверка геймпада");
    assert(await page.isDisabled("#applyYaml"));
    const final = yaml.parse(await download());
    assert.equal(final.profiles.length, 3);
    assert.deepEqual(final.panel, panel);
    assert.deepEqual(final.controls, controls);
    assert.equal(final.language, "ru");
    assert.equal(final.autoLimit, 15);
    assert.equal(final.layout, "ps");
    assert.deepEqual(
      final.profiles.find((p) => p.room === "demo_room"),
      demo.profiles[0],
    );
    assert.deepEqual(
      final.profiles.find((p) => p.room === "sample_room"),
      replacement,
    );
    assert.deepEqual(
      final.profiles.find((p) => p.room === "other_room"),
      next,
    );
    await select(partial([{ ...next, room: "new_room" }]));
    await page.waitForSelector("#applyYaml:enabled");
    await page.evaluate(() => GM_setValue("buttonLayout.v1", "xbox"));
    await page.click("#applyYaml");
    await page.waitForSelector("#transferError:not(:empty)");
    assert.equal((await state()).layout, "xbox", "do not override concurrent changes");
    assert.deepEqual((await state()).profiles, merged.profiles);

    // A pair of individually valid imports must not leave an unexportable configuration.
    const group = (prefix) =>
      Array.from({ length: 360 }, (_, i) => [
        prefix + i,
        {
          ...profile,
          slots: profile.slots.map(([n, , s]) => [n, "Я".repeat(35), s]),
        },
      ]);
    await page.evaluate((entries) => GM_setValue("roomProfiles.v1", entries), group("first_"));
    const second = writeConfig({ profiles: new Map(group("second_")) });
    assert(Buffer.byteLength(second) < 1024 * 1024 && Buffer.byteLength(second) > 512 * 1024);
    await select(second);
    await page.waitForSelector("#applyYaml:enabled");
    await page.click("#applyYaml");
    await page.waitForSelector("#transferError:not(:empty)");
    assert.match(await page.textContent("#transferError"), /1 МиБ/);
    assert.equal((await state()).profiles.size, 360);
    await page.click("#closeYaml");
    assert.deepEqual(errors, []);
    console.log("Offline YAML preview, cancellation, merge, replacement and export passed");
  } finally {
    await browser.close();
  }
}
