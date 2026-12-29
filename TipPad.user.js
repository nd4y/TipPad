// ==UserScript==
// @name         TipPad - Xbox для Chaturbate
// @name:ru      TipPad - Xbox и PlayStation для Chaturbate
// @name:en      TipPad - Xbox and PlayStation for Chaturbate
// @namespace    https://github.com/nd4y/TipPad
// @version      1.20.1
// @updateURL    https://raw.githubusercontent.com/nd4y/TipPad/main/TipPad.user.js
// @downloadURL  https://raw.githubusercontent.com/nd4y/TipPad/main/TipPad.user.js
// @description  Mouse and gamepad tips, adjustable pulses and sequences. Starts in test mode.
// @description:ru Чаевые мышью и геймпадом, пульсация и серии. При запуске включён тест.
// @match        https://chaturbate.com/*
// @match        https://*.chaturbate.com/*
// @noframes
// @run-at       document-idle
// @inject-into  content
// @grant        GM_getValue
// @grant        GM_setValue
// ==/UserScript==

(() => {
  "use strict";
  // The unlocalized @name and @namespace preserve the installed 1.x script identity.
  const languageKey = "language.v1";
  const languageNames = { en: "English", ru: "Русский" };
  const readLanguage = () => (GM_getValue(languageKey, "en") === "ru" ? "ru" : "en");
  let language = "en";
  // Only translate built-in strings. Room names, user labels and sequences
  // remain data even when they happen to match a translated phrase.
  const t = (en, ru) => (language === "ru" ? ru : en);
  // Browser standard mapping defines the positions. The family only affects labels.
  function family(id = "") {
    if (/dual\s*(?:sense|shock)|play\s*station|\bps[45]\b|\b054c\b|vid_054c/i.test(id)) return "ps";
    if (/x[ -]?box|xinput|\b045e\b|vid_045e/i.test(id)) return "xbox";
    return "both";
  }
  const xbox = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "View", "Menu", "LS", "RS"];
  const ps = ["×", "○", "□", "△", "L1", "R1", "L2", "R2", "Share/Create", "Options", "L3", "R3"];
  function makeLayout(type) {
    const buttons = (
      type === "xbox" ? xbox : type === "ps" ? ps : xbox.map((key, i) => key + "/" + ps[i])
    ).concat(["↑", "↓", "←", "→"]);
    const pair = (i) => buttons[i] + t(" or ", " или ") + buttons[i + 1];
    return {
      type,
      title: type === "xbox" ? "Xbox" : type === "ps" ? "PlayStation" : "Xbox / PS",
      buttons,
      keys: ["↓", "→", "←", "↑"].map((arrow, i) => arrow + " " + buttons[i]),
      faces: buttons.slice(0, 4).join(" · "),
      banks: [t("No modifier", "Без модификатора"), pair(4), pair(6)],
      sticks: pair(10),
      rows:
        type === "both"
          ? [t("Normal", "Обычно"), "LB/RB · L1/R1", "LT/RT · L2/R2"]
          : [
              t("Normal", "Обычно"),
              buttons.slice(4, 6).join(" / "),
              buttons.slice(6, 8).join(" / "),
            ],
    };
  }
  function preference(raw) {
    return raw === "xbox" || raw === "ps" ? raw : "auto";
  }
  const chooseLayout = (choice, id) => layouts[choice === "auto" ? family(id) : choice];
  const starter = "demo_room";
  let layouts, original, examples;
  function localize(locale) {
    language = locale;
    layouts = { xbox: makeLayout("xbox"), ps: makeLayout("ps"), both: makeLayout("both") };
    original = [2, 5, 20, 25, 3, 6, 9, 12, 10, 30, 40, 60].map((amount) => [
      amount,
      t("Example ", "Пример ") + amount,
      0,
    ]);
    examples = [
      { name: t("Three pairs", "Три по два"), line: "2", seconds: 1, repeat: 3 },
      { name: t("Staircase", "Лесенка"), line: "2@1;5@2;10", seconds: 2, repeat: 1 },
      { name: t("Wave", "Волна"), line: "1;3;5;3;1", seconds: 2, repeat: 1 },
      { name: t("Alternating", "Чередование"), line: "3;7", seconds: 3, repeat: 2 },
    ];
  }
  localize(language);
  const whole = (value, max) => Number.isInteger(value) && value >= 1 && value <= max;
  function plan(pattern) {
    if (
      !pattern ||
      typeof pattern.name !== "string" ||
      !pattern.name.trim() ||
      pattern.name.length > 32 ||
      typeof pattern.line !== "string" ||
      pattern.line.length > 1400
    )
      throw Error(t("Enter a name and a sequence", "Введите название и последовательность"));
    const { name, line, seconds, repeat } = pattern;
    if (!whole(seconds, 3600) || !whole(repeat, 100))
      throw Error(
        t(
          "Use whole numbers. Delay 1-3600 s, repeats 1-100.",
          "Пауза от 1 до 3600 с, повторы от 1 до 100. Только целые числа.",
        ),
      );
    const parts = line.split(";");
    if (parts.length * repeat > 100)
      throw Error(t("Maximum 100 tips per run", "Не более 100 отправок за запуск"));
    const cycle = parts.map((part, i) => {
      const match = part.trim().match(/^(\d{1,6})(?:\s*@\s*(\d{1,4}))?$/);
      const amount = Number(match?.[1]);
      const wait = match?.[2] === undefined ? seconds : Number(match[2]);
      if (!whole(amount, 999999) || !whole(wait, 3600))
        throw Error(
          t("Step ", "Шаг ") +
            (i + 1) +
            t(
              " · use 1-999999 tokens and a delay of 1-3600 s",
              " · нужна сумма 1-999999 и пауза 1-3600 с",
            ),
        );
      return { amount, wait };
    });
    const steps = Array.from({ length: repeat }, () => cycle).flat();
    const total = steps.reduce((sum, s) => sum + s.amount, 0);
    const duration = steps.slice(0, -1).reduce((sum, s) => sum + s.wait, 0);
    return { label: name, amount: total, steps, duration };
  }
  function validPatterns(items) {
    if (items === undefined) return true; // Existing v1.0 profiles.
    if (!Array.isArray(items) || items.length !== 4) return false;
    try {
      return items.every((item) => item === null || !!plan(item));
    } catch {
      return false;
    }
  }
  const patternsFor = (p, key) =>
    p.patterns ?? (key === starter ? examples : [null, null, null, null]);
  const tokenCount = (amount) => amount + t(amount === 1 ? " token" : " tokens", " ток.");
  const tipCount = (count) => count + t(count === 1 ? " tip" : " tips", " шт.");
  const continuousCost = (amount) => "∞ · " + tokenCount(amount) + t(" per tip", " за шаг");
  const batchCost = (price, n) =>
    t("Quick batch", "Пакет") + " · " + n + " × " + price + " = " + tokenCount(price * n);
  const describe = (tip) =>
    tip.batch
      ? batchCost(tip.rule.amount, tip.steps.length)
      : tip.infinite
        ? continuousCost(tip.amount) +
          (tip.live
            ? (tip.remaining === null
                ? t(" · No spending limit", " · Без лимита расходов")
                : t(" · Remaining ", " · Осталось ") + tokenCount(tip.remaining)) +
              (tip.quick
                ? t(" · Switch freely up to ", " · Смена без подтверждения до ") +
                  tokenCount(tip.quick)
                : "")
            : "")
        : (tip.steps ? t("Sequence ×", "Серия ×") + tip.steps.length + " · " : "") +
          tokenCount(tip.amount);
  // An open-ended pulse resolves each step on demand. No future clicks are queued.
  const nextStep = (tip, done, selection) => (tip.infinite ? selection : tip.steps[done]);
  const durationText = (s) =>
    s < 60
      ? s + t(" s", " с")
      : Math.floor(s / 60) + t(" min ", " мин ") + (s % 60) + t(" s", " с");
  const roomOK = (name) => typeof name === "string" && /^[a-z0-9_]{1,50}$/.test(name);
  const validLimit = (value) => Number.isSafeInteger(value) && value >= 0 && value <= 999999;
  const valid = (p) =>
    p &&
    validLimit(p.limit) &&
    validPatterns(p.patterns) &&
    Array.isArray(p.slots) &&
    p.slots.length === 12 &&
    p.slots.every(
      (row) =>
        Array.isArray(row) &&
        Number.isSafeInteger(row[0]) &&
        row[0] >= 0 &&
        row[0] <= 999999 &&
        typeof row[1] === "string" &&
        row[1].length <= 40 &&
        Number.isInteger(row[2]) &&
        row[2] >= 0 &&
        row[2] <= 86400,
    );

  function pressedButtons(buttons) {
    const down = [];
    for (let i = 0; i < buttons.length; i++) {
      const b = buttons[i];
      if (b.pressed || b.value > 0.12) down.push(i);
    }
    return down;
  }

  // Only a clean press and release selects a slot. A held control cannot re-arm.
  function controller(
    profile,
    onTip,
    show,
    switchMode,
    getLayout = () => layouts.both,
    feedback = () => {},
    repeatWarning = () => "",
    sequenceHold = () => "",
  ) {
    const left = [13, 15, 14, 12],
      right = [0, 1, 2, 3];
    const other = [4, 5, 6, 7];
    let phase = "blocked",
      last = null,
      since = 0,
      neutral = null,
      warning = "",
      pending,
      modifier,
      button,
      deadline;
    function reset(message) {
      pending = null;
      warning = "";
      last = null;
      phase = "blocked";
      neutral = null;
      if (message) show(message);
    }
    function finish() {
      const tip = pending;
      const held = phase === "hold" ? button : null;
      reset();
      if (held !== null) feedback("confirm");
      onTip(tip, held);
    }
    function step(now, buttons) {
      const gap = last !== null && (now - last > 220 || now < last);
      last = now;
      if (gap)
        return reset(t("Input paused. Release the buttons", "Пауза ввода. Отпустите кнопки"));
      const down = pressedButtons(buttons);
      const n = down.length,
        k = down[0];
      const cancel = () =>
        reset(t("Cancelled · release the buttons", "Отменено · отпустите кнопки"));
      if (phase === "blocked") {
        if (n) neutral = null;
        else if (now - (neutral ??= now) >= 120) phase = "ready";
        return;
      }
      // Holding a settings button only changes a setting on release.
      // Keep payment selection and confirmation deadlines unchanged.
      if (pending && !pending.onHold && now >= deadline)
        return reset(t("Timed out · cancelled", "Время вышло · отменено"));
      if (phase === "switch") {
        if (!n && now - since <= 300) return reset(); // Possible first panel click.
        if (n !== 1 || k !== button) return cancel();
        if (now - since >= 800) {
          reset();
          switchMode();
        }
        return;
      }
      if (phase === "ready") {
        if (!n) return;
        if (switchMode && n === 1 && (k === 10 || k === 11)) {
          phase = "switch";
          button = k;
          since = now;
          return;
        }
        if ((profile.plans || profile.pulseAction) && down.some((i) => other.includes(i)))
          return cancel();
        const mods = down.filter((i) => other.includes(i));
        if (mods.length > 1 || n - mods.length > 1) return cancel();
        modifier = mods[0];
        phase = "select";
      }
      if (phase === "select") {
        const leftSide = modifier === 4 || modifier === 6;
        const mod = modifier !== undefined;
        if (mod && !down.includes(modifier)) return reset(t("Ready to select", "Готово к выбору"));
        if (mod && n === 1) {
          show(t("Group ", "Группа ") + getLayout().banks[modifier < 6 ? 1 : 2]);
          return;
        }
        if (n !== (mod ? 2 : 1) || (modifier >= 6 && buttons[modifier].value < 0.8))
          return cancel();
        button = down.find((i) => i !== modifier);
        const index = (left.includes(button) ? left : right).indexOf(button);
        if (index < 0 || (mod && left.includes(button) !== leftSide)) return cancel();
        const bank = mod ? (modifier < 6 ? 1 : 2) : 0;
        const [amount, label] = profile.slots[bank * 4 + index];
        pending = profile.pulseAction
          ? profile.pulseAction(index)
          : profile.plans
            ? profile.plans[index]
            : { amount, label };
        if (!pending?.amount && !pending?.adjust)
          return reset(t("Button disabled", "Кнопка отключена"));
        phase = "release";
        since = now;
        deadline = now + 2500;
        // Even a selection needs feedback when the fullscreen overlay is hidden.
        show(
          pending.adjust
            ? t("Release to change the selection", "Отпустите для изменения выбора")
            : describe(pending) + t(" · release the buttons", " · отпустите кнопки"),
        );
        return;
      }
      if (phase === "release") {
        if (down.some((i) => i !== button && i !== modifier)) return cancel();
        if (n) {
          if (pending.onHold && now - since >= 800) show(pending.holdHint);
          if (!down.includes(button)) phase = "releaseMod";
          return;
        }
      }
      if (phase === "releaseMod" || phase === "release") {
        if (n) {
          if (n !== 1 || k !== modifier) return cancel();
          return;
        }
        if (now - since < 25) return cancel();
        if (pending.adjust) {
          const adjust = pending.onHold && now - since >= 800 ? pending.onHold : pending.adjust;
          reset();
          return adjust();
        }
        const hold = pending.steps && sequenceHold(pending);
        if (hold) return reset(hold);
        warning = repeatWarning(pending);
        if (
          !warning &&
          (pending.infinite || pending.batch ? !pending.live : pending.amount <= profile.limit)
        )
          return finish();
        since = now;
        deadline = now + 7000;
        phase = "clear";
        feedback("request");
      }
      const prompt = (msg) =>
        show(warning + describe(pending) + " · " + msg, Math.ceil((deadline - now) / 1000));
      const instruction = () =>
        prompt(
          t("Tap ", "Коротко ") +
            getLayout().banks[1] +
            t(", then hold the same button for 1 s", ", затем держите ту же кнопку 1 с"),
        );
      if (phase === "clear") {
        if (n) return cancel();
        if (now - since < 180) return prompt(t("Release the buttons", "Отпустите кнопки"));
        phase = "tap";
        return instruction();
      }
      if (phase === "tap") {
        if (!n) return instruction();
        if (n !== 1 || (k !== 4 && k !== 5)) return cancel();
        button = k;
        since = now;
        phase = "tapped";
      }
      const name = getLayout().buttons[button];
      if (n && (n !== 1 || k !== button)) return cancel();
      const elapsed = now - since;
      if (phase === "tapped") {
        if (elapsed > 400) return cancel();
        if (n) return prompt(t("Release ", "Отпустите ") + name);
        if (elapsed < 40) return cancel();
        phase = "again";
        since = now;
        return prompt(t("Now hold ", "Теперь зажмите ") + name + t(" for 1 s", " на 1 с"));
      }
      if (phase === "again") {
        if (elapsed > 900) return cancel();
        if (!n) return;
        if (elapsed < 65) return cancel();
        since = now;
        phase = "hold";
        return prompt(t("Hold ", "Удерживайте ") + name);
      }
      if (phase === "hold") {
        if (!n) return cancel();
        if (elapsed >= 1000) return finish();
        prompt(
          t("Keep holding ", "Держите ") + name + " · " + Math.floor(elapsed / 100) * 10 + "%",
        );
      }
    }
    return {
      step,
      reset,
      get pending() {
        return !!pending;
      },
    };
  }

  // Independent of the room profile. Only the second clean release can toggle the panel.
  function panelGesture() {
    let phase = "idle",
      last = null,
      since = null,
      stick;
    function reset() {
      phase = "idle";
      last = since = null;
      return false;
    }
    function step(now, buttons) {
      if (!Number.isFinite(now) || (last !== null && (now < last || now - last > 220)))
        return reset();
      last = now;
      const down = pressedButtons(buttons);
      const key = down[0];
      if (down.length > 1 || (down.length && key !== 10 && key !== 11)) return reset();

      if (phase === "pause" && now - since > 450) phase = "idle";
      if (phase === "idle" || phase === "pause") {
        if (!down.length) {
          since ??= now;
          return false;
        }
        if (phase === "idle" && (since === null || now - since < 120)) return reset();
        if (phase === "pause" && (key !== stick || now - since < 50)) return reset();
        phase = phase === "idle" ? "first" : "second";
        stick = key;
        since = now;
        return false;
      }

      if (now - since > 300) return reset();
      if (down.length) return key === stick ? false : reset();
      if (now - since < 30) return reset();
      if (phase === "second") {
        reset();
        return true;
      }
      phase = "pause";
      since = now;
      return false;
    }
    return { step, reset };
  }

  // Both mode chords require a fresh neutral. A partial trigger must
  // never turn a normal modifier into a pulse-mode switch.
  function activationGesture(trigger = false) {
    const base = trigger ? 6 : 4;
    let neutral, first, since, last, bumper;
    function reset() {
      neutral = first = since = last = bumper = undefined;
    }
    function step(now, buttons) {
      if (last !== undefined && (now < last || now - last > 220)) reset();
      last = now;
      const down = pressedButtons(buttons);
      if (!down.length) {
        if (first !== undefined) reset();
        neutral ??= now;
        return;
      }
      if (neutral === undefined || now - neutral < 120) return reset();
      first ??= now;
      bumper ??= down[0] === base || down[0] === 10 ? base : base + 1;
      if (down.some((k) => k !== bumper && k !== bumper + 10 - base)) return reset();
      if (since === undefined && now - first > 500) return reset();
      if (down.length === 1) {
        if (since !== undefined) reset();
        return;
      }
      if (trigger && !(buttons[bumper].value >= 0.8)) {
        if (since !== undefined) reset();
        return;
      }
      since ??= now;
      if (now - since >= (trigger ? 800 : 1200)) {
        const side = bumper;
        reset();
        return side;
      }
    }
    return {
      step,
      reset,
      get holdingSince() {
        return since;
      },
    };
  }

  // Integrate tenths of a second by elapsed time, not by frame count.
  // A short nudge is one step. Recenter after a stall or competing sticks.
  function pulseStick() {
    let armed, last, direction, next, fraction;
    function reset() {
      armed = false;
      last = direction = undefined;
      return 0;
    }
    function step(now, axes, seconds) {
      const a = axes?.[1],
        b = axes?.[3];
      if (![now, a, b].every(Number.isFinite) || Math.max(Math.abs(a), Math.abs(b)) > 1)
        return reset();
      if (last !== undefined && (now < last || now - last > 220)) reset();
      const previous = last;
      last = now;
      if (Math.abs(a) <= 0.2 && Math.abs(b) <= 0.2) {
        armed = true;
        direction = undefined;
        return 0;
      }
      if (!armed || (Math.abs(a) > 0.2 && Math.abs(b) > 0.2)) return reset();
      const value = Math.abs(a) > 0.2 ? a : b;
      if (Math.abs(value) < 0.28) return 0;
      if (direction === undefined) {
        direction = Math.sign(value);
        next = now + 240;
        fraction = 0;
        return direction;
      }
      if (direction !== Math.sign(value)) return reset();
      if (now <= next) return 0;
      const tilt = (Math.abs(value) - 0.28) / 0.72;
      const max = Math.min(300, Math.max(20, seconds * 10));
      fraction += ((3 + (max - 3) * tilt * tilt) * (now - Math.max(next, previous))) / 1000;
      const steps = Math.floor(fraction);
      fraction -= steps;
      return direction * steps;
    }
    reset();
    return { reset, step };
  }

  function activationConfirmation(bumper, start) {
    let last = start,
      neutral,
      held;
    return (now, buttons) => {
      if (now < last || now - last > 220 || now - start >= 10000) return "cancel";
      last = now;
      const down = pressedButtons(buttons);
      if (neutral === undefined) {
        if (down.some((k) => k !== bumper && k !== bumper + 6)) return "cancel";
        if (down.length) return "release";
        neutral = now;
      }
      if (!down.length) {
        if (held !== undefined) return "cancel";
        return now - neutral < 120 ? "release" : "ready";
      }
      if (now - neutral < 120 || down.length !== 1 || down[0] !== bumper) return "cancel";
      held ??= now;
      return now - held >= 1000 ? "accept" : "hold";
    };
  }

  const defaultView = {
    x: 0,
    y: 1,
    scale: 100,
    opacity: 100,
    compact: false,
    collapsed: false,
    fullscreen: false,
  };
  const configLimit = 1024 * 1024;
  const defaultControls = { limit: 0, strength: 0, request: true, confirm: true, stop: true };
  const validControls = (p) =>
    p &&
    Number.isInteger(p.limit) &&
    p.limit >= 0 &&
    p.limit <= 999999999 &&
    Number.isInteger(p.strength) &&
    p.strength >= 0 &&
    p.strength <= 100 &&
    ["request", "confirm", "stop"].every((k) => typeof p[k] === "boolean");

  // TipPad/1 uses two-space block maps and lists. Quoted scalars use YAML's
  // JSON-compatible escapes. No object constructors, aliases, tags or includes.
  function parseBlocks(text) {
    const lines = [];
    const invalid = (line) => {
      throw Error(t("YAML error on line ", "Ошибка YAML в строке ") + line);
    };
    if (typeof text !== "string" || text.length > configLimit)
      throw Error(t("YAML size limit is 1 MiB", "Лимит YAML - 1 МиБ"));
    let finished = false;
    for (const [index, raw] of text
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/)
      .entries()) {
      const line = index + 1;
      const value = raw.trim();
      if (!value || value.startsWith("#")) continue;
      if (finished || /[\t\r\x00]/.test(raw) || lines.length > 60000) invalid(line);
      if (raw === "---" && !lines.length) continue;
      if (raw === "...") {
        finished = true;
        continue;
      }
      const spaces = raw.length - raw.trimStart().length;
      if (spaces % 2 || spaces > 8 || !raw.startsWith(" ".repeat(spaces))) invalid(line);
      const level = spaces / 2;
      if (value === "-" || value.startsWith("- ")) {
        const rest = value.slice(1).trim();
        lines.push({ level, value: rest === "null" ? "- null" : "-", line });
        if (rest && rest !== "null") lines.push({ level: level + 1, value: rest, line });
      } else lines.push({ level, value, line });
    }
    const scalar = (s, line) => {
      if (/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)$/.test(s))
        return JSON.parse(s);
      if (s.startsWith('"')) {
        try {
          return JSON.parse(s);
        } catch {
          invalid(line);
        }
      }
      if (/^'(?:[^']|'')*'$/.test(s)) return s.slice(1, -1).replaceAll("''", "'");
      if (/^[\p{L}_][\p{L}\p{N}_ .\/-]*$/u.test(s)) return s;
      invalid(line);
    };
    let i = 0;
    function block(level) {
      const first = lines[i];
      if (!first || first.level !== level || level > 4) invalid(first?.line ?? "EOF");
      const list = first.value.startsWith("-");
      const result = list ? [] : Object.create(null);
      while (i < lines.length && lines[i].level >= level) {
        const { value, line, level: indent } = lines[i++];
        if (indent !== level) invalid(line);
        if (list) {
          if (value !== "-" && value !== "- null") invalid(line);
          result.push(value === "-" ? block(level + 1) : null);
        } else {
          const pair = /^([a-zA-Z][a-zA-Z0-9]*):(?: +(.+))?$/.exec(value);
          if (!pair || Object.hasOwn(result, pair[1])) invalid(line);
          result[pair[1]] = pair[2] === undefined ? block(level + 1) : scalar(pair[2], line);
        }
      }
      return result;
    }
    return block(0);
  }

  function readConfig(text) {
    const data = parseBlocks(text);
    const check = (ok, field) => {
      if (!ok) throw Error(t("Check the YAML file · ", "Проверьте данные YAML · ") + field);
    };
    function fields(obj, names) {
      check(
        obj &&
          typeof obj === "object" &&
          !Array.isArray(obj) &&
          Object.keys(obj).every((k) => names.includes(k)),
        names.join(", "),
      );
    }
    fields(data, ["format", "language", "layout", "panel", "profiles", "controls", "autoLimit"]);
    if (data.autoLimit !== undefined)
      check(validLimit(data.autoLimit), t("auto profile threshold", "порог автопрофилей"));
    if (data.language !== undefined)
      check(data.language === "en" || data.language === "ru", t("language", "язык"));
    const { layout, panel, controls } = data;
    check(data.format === "TipPad/1", t("TipPad/1 format", "формат TipPad/1"));
    if (layout !== undefined)
      check(["auto", "xbox", "ps"].includes(layout), t("button layout", "раскладка"));
    if (controls !== undefined) {
      fields(controls, Object.keys(defaultControls));
      check(validControls(controls), t("session limit and vibration", "лимит и вибрация"));
    }
    if (panel !== undefined) {
      fields(panel, Object.keys(defaultView));
      check(
        [panel.x, panel.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 1) &&
          whole(panel.scale, 130) &&
          panel.scale >= 70 &&
          panel.scale % 5 === 0 &&
          whole(panel.opacity, 100) &&
          panel.opacity >= 20 &&
          panel.opacity % 5 === 0 &&
          typeof panel.compact === "boolean" &&
          typeof panel.collapsed === "boolean" &&
          (panel.fullscreen === undefined || typeof panel.fullscreen === "boolean"),
        t("panel settings", "вид панели"),
      );
    }
    const profiles = new Map();
    check(Array.isArray(data.profiles) && data.profiles.length, t("profiles", "профили"));
    for (const item of data.profiles) {
      fields(item, ["room", "limit", "slots", "patterns"]);
      const { room, limit, patterns } = item;
      check(
        roomOK(room) && !profiles.has(room),
        t("invalid or duplicate room name", "имя или повтор комнаты"),
      );
      check(
        Array.isArray(item.slots) && item.slots.length === 12,
        room + t(" · 12 amounts", " · 12 сумм"),
      );
      const slots = item.slots.map((row) => {
        fields(row, ["amount", "label", "seconds"]);
        return [row.amount, row.label, row.seconds];
      });
      check(
        Array.isArray(patterns) && patterns.length === 4,
        room + t(" · 4 sequences", " · 4 серии"),
      );
      for (const pattern of patterns) {
        if (pattern !== null) fields(pattern, ["name", "line", "seconds", "repeat"]);
      }
      const profile = { limit, slots, patterns };
      check(
        valid(profile),
        room + t(" · threshold, amounts or sequences", " · порог, суммы или серии"),
      );
      profiles.set(room, profile);
    }
    return {
      profiles,
      layout,
      panel,
      ...(controls !== undefined ? { controls } : {}),
      ...(data.autoLimit !== undefined ? { autoLimit: data.autoLimit } : {}),
      ...(data.language !== undefined ? { language: data.language } : {}),
    };
  }

  function writeConfig({ profiles, layout, panel, controls, language, autoLimit }) {
    const lines = ['format: "TipPad/1"'];
    const quote = (value) =>
      JSON.stringify(value).replace(
        /[\u0085\u2028\u2029]/g,
        (ch) => "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0"),
      );
    if (language !== undefined) lines.push("language: " + quote(language));
    if (autoLimit !== undefined) lines.push("autoLimit: " + autoLimit);
    if (layout !== undefined) lines.push("layout: " + quote(layout));
    if (controls !== undefined) {
      lines.push("controls:");
      for (const k of Object.keys(defaultControls))
        lines.push("  " + k + ": " + quote(controls[k]));
    }
    if (panel !== undefined) {
      lines.push("panel:");
      const settings = { fullscreen: false, ...panel };
      for (const k of Object.keys(defaultView)) lines.push("  " + k + ": " + quote(settings[k]));
    }
    lines.push("profiles:");
    for (const [room, p] of profiles) {
      lines.push("  - room: " + quote(room), "    limit: " + p.limit, "    slots:");
      for (const [amount, label, seconds] of p.slots) {
        lines.push(
          "      - amount: " + amount,
          "        label: " + quote(label),
          "        seconds: " + seconds,
        );
      }
      lines.push("    patterns:");
      for (const entry of patternsFor(p, room)) {
        if (!entry) lines.push("      - null");
        else
          lines.push(
            "      - name: " + quote(entry.name),
            "        line: " + quote(entry.line),
            "        seconds: " + entry.seconds,
            "        repeat: " + entry.repeat,
          );
      }
    }
    return lines.join("\n") + "\n";
  }

  function configFile(settings) {
    const source = writeConfig(settings);
    const file = new Blob([source], { type: "application/yaml;charset=utf-8" });
    if (file.size > configLimit)
      throw Error(
        t(
          "Combined settings exceed the 1 MiB limit",
          "Все настройки вместе превышают лимит в 1 МиБ",
        ),
      );
    readConfig(source);
    return file;
  }

  // Validate and preview first. Commit the spend-related profiles last and
  // restore earlier settings on any synchronous write or read-back failure.
  function saveConfig(updates, describeFailure) {
    const undo = [];
    try {
      for (const [key, value, previous] of updates) {
        if (JSON.stringify(previous) === JSON.stringify(value)) continue;
        undo.unshift([key, previous]);
        GM_setValue(key, value);
        if (JSON.stringify(GM_getValue(key, null)) !== JSON.stringify(value)) throw Error();
      }
    } catch {
      let restored = true;
      for (const [key, value] of undo) {
        try {
          GM_setValue(key, value);
          if (JSON.stringify(GM_getValue(key, null)) !== JSON.stringify(value)) restored = false;
        } catch {
          restored = false;
        }
      }
      if (describeFailure) throw Error(describeFailure(restored));
      throw Error(
        restored
          ? t(
              "Could not save changes. Previous settings restored.",
              "Не удалось сохранить изменения. Настройки восстановлены.",
            )
          : t(
              "Write failed. Check your settings and restore your backup.",
              "Ошибка записи. Проверьте настройки и восстановите резервную копию.",
            ),
      );
    }
  }

  // Viewer-side observations are hints. None of these inputs can send a tip
  // or change a saved binding. Only parse fixed, bounded formats.
  const effects = [
    ["Random time", /random\s*time|случайное время|рандомное время/i],
    ["Random", /\brandom\b|рандом|случайн/i],
    ["Earthquake", /\bearthquake\b|ступени|землетрясение/i],
    ["Fireworks", /\bfireworks?\b|всплески|фейерверк/i],
    ["Pulse", /\bpulse\b|импульс/i],
    ["Wave", /\bwave\b|волна/i],
    ["Ultra high", /\b(?:ultra[ -]?high|intense|ultra)\b|интенсивн|очень сильн/i],
    ["High", /\b(?:high|powerful|strong)\b|сильн|мощн/i],
    ["Medium", /\b(?:medium|tease|teasing)\b|средн|дразнящ/i],
    ["Low", /\b(?:low|gentle|light)\b|нежн|слаб/i],
  ];
  // Keep bounds in the portable slot label. A range never becomes an exact
  // duration, rate or timer, even when the lower and upper bounds coincide.
  function randomLabel(effect, detail) {
    const match = detail.match(
      /(?:^|[^\d.,+-])(\d{1,5})\s*(?:~|-|to\b|до)\s*(\d{1,5})\s*(seconds?|secs?|s\b|секунд[ыау]?|сек|с(?![а-я]))?(?=$|[\s|·)])/i,
    );
    if (!match) return effect;
    const min = Number(match[1]),
      max = Number(match[2]);
    const timed = effect === "Random time" || !!match[3];
    if (!whole(min, max) || !whole(max, timed ? 86400 : 4)) return effect;
    return (timed ? "Random time " : "Random ") + min + "-" + max + (timed ? "s" : "");
  }
  const randomBounds = (label) =>
    /^(?:Random [1-4]-[1-4]|Random time \d{1,5}-\d{1,5}s)$/.test(label) &&
    randomLabel("Random", label) === label;
  function parseRule(raw) {
    if (raw.length > 300 || /[;\r\n]/.test(raw)) return;
    const line = raw
      .replace(/^\s*(?:notice|уведомление)\s*:\s*/i, "")
      .replace(/(?:^|\s):[a-z][\w-]*/gi, " ")
      .replace(/^\s*-{3,}\s*/, "")
      .replace(/[–—]/g, "-")
      .replace(/^\s*level\s*\d+\s*[:.-]?\s*/i, "")
      .trim();
    const excluded = /\b(?:pause|clear|queue|control)\b|очеред|контрол|пауз/i.test(line);
    if (/\b(?:goal|discount|off|bonus|free)\b|скидк/i.test(line)) return;
    const reverse = line.match(
      /(?:^|\s)(\d{1,6})\s*(?:tokens?|tk|токен[а-яё]*|ток\.?)\s*[.!]?\s*$/i,
    );
    const direct =
      !reverse &&
      line.match(
        /^(?:tip\s*)?[\[(]?\s*(\d{1,6})(?:\s*(?:-|to\b|до)\s*(\d{1,6})|\s*(\+|plus\b))?(?=$|[\s|\])=:])/i,
      );
    const start = Number((direct || reverse)?.[1]);
    const end = direct?.[3] ? 999999 : Number(direct?.[2] || start);
    if (!whole(start, 999999) || !whole(end, 999999) || start > end) return;
    const detail = reverse ? line.slice(0, reverse.index) : line.slice(direct[0].length);
    if (/^\s*[-+]|^\s*(?:to|до)\s+\d/i.test(detail)) return;
    if (excluded) return { start, end, excluded: true };
    const hits = effects.filter(([, re]) => re.test(detail)).map(([label]) => label);
    if (
      (hits[0] === "Ultra high" && hits[1] === "High") ||
      (hits[0] === "Random time" && hits[1] === "Random")
    )
      hits.splice(1, 1);
    if (hits.length !== 1) return;
    const effect = hits[0];
    const variable = effect.startsWith("Random");
    let minutes, secs;
    const extra = detail.replace(
      /(\d+)\s*(seconds?|secs?|s\b|секунд[ыау]?|сек|с(?![а-я])|minutes?|mins?|min\b|минут[уыа]?|мин)(?![a-zа-я])/gi,
      (match, n, unit) => {
        if (/^[mм]/i.test(unit)) minutes = minutes === undefined ? Number(n) : NaN;
        else secs = secs === undefined ? Number(n) : NaN;
        return " ";
      },
    );
    if (
      !variable &&
      (/\d|[-+*/]/.test(extra.replace(/ultra-high/i, "")) ||
        /[.,]\s*\d/.test(detail) ||
        (minutes !== undefined && secs >= 60))
    )
      return;
    const seconds = variable ? 0 : (minutes ?? 0) * 60 + (secs ?? 0);
    if (!variable && !whole(seconds, 86400)) return;
    return { start, end, label: variable ? randomLabel(effect, detail) : effect, seconds };
  }
  function parseMenu(text) {
    if (!text || text.length > 8192) return [];
    const rows = text
      .replace(/(?:^|\s)(?:lovense(?:\s+(?:levels|menu|toys))?|уровни)\s*:\s*/gi, "\n")
      .split(/\r?\n|;|(?=\[\s*\d+\s*(?:to|-|–|tokens?))|(?=\bLevel\s*\d+\s*[-:]\s*Tip\b)/i);
    if (rows.length > 100) return [];
    return rows.map(parseRule).filter(Boolean);
  }
  function menuRules(rows) {
    // Exact commands override ranges. Don't assign an overlapping range
    // or compare a random duration as though it were a fixed price.
    if (!rows.length || rows.length > 100) return [];
    const blocked = rows
      .filter((r) => r.excluded)
      .map((r) => [r.start, r.end])
      .sort((a, b) => a[0] - b[0]);
    const rules = [
      ...new Map(rows.filter((r) => !r.excluded).map((r) => [JSON.stringify(r), r])).values(),
    ];
    for (const r of rules) {
      const exact = r.start === r.end;
      if (
        rules.some(
          (o) => o !== r && (o.start === o.end) === exact && o.start <= r.end && o.end >= r.start,
        )
      )
        return [];
    }
    const exact = new Set(rules.filter((r) => r.start === r.end).map((r) => r.start));
    return rules
      .map((r) => {
        let amount = r.start;
        const exceptions = blocked.filter(([a, b]) => a <= r.end && b >= r.start);
        for (const [a, b] of exceptions) {
          if (r.start !== r.end) while (exact.has(amount)) amount++;
          if (amount >= a && amount <= b) amount = b + 1;
        }
        if (r.start !== r.end) while (exact.has(amount)) amount++;
        return { ...r, amount, exceptions, rate: r.seconds ? (amount * 60) / r.seconds : 0 };
      })
      .filter((r) => r.amount <= r.end)
      .sort((a, b) => a.amount - b.amount);
  }
  function ruleAt(rules, amount) {
    return (
      rules.find((r) => r.start === amount && r.end === amount) ||
      rules.find(
        (r) =>
          r.start <= amount &&
          amount <= r.end &&
          !r.exceptions.some(([a, b]) => a <= amount && amount <= b),
      )
    );
  }
  // VibeMate 1.6.2 mounts the basic panel even when its window or tab is
  // closed. Read only the room-bound text. Never click its controls.
  const widgetOwners = new WeakMap();
  const ignoredRooms = new Set();
  const autoKey = "vibeRooms.v1";
  const autoLimitKey = "autoLimit.v1";
  function readAutoLimit() {
    const value = GM_getValue(autoLimitKey, 15);
    return validLimit(value) ? value : 0;
  }
  const menuSlots = (rows) =>
    Array.from({ length: 12 }, (_, i) =>
      rows[i] ? [rows[i].amount, rows[i].label, rows[i].seconds] : [0, "", 0],
    );
  const manualEntries = (profiles) => [...profiles].filter(([, p]) => !p.vibe);
  const automaticProfile = (entry, limit) => ({
    limit,
    slots: Array.from({ length: 12 }, (_, i) => entry.slots[i] || [0, "", 0]),
    patterns: [null, null, null, null],
    vibe: true,
  });
  const deviceName = (v) => typeof v === "string" && /^[\p{L}\d _.-]{1,32}$/u.test(v);
  function cachedRooms() {
    const rooms = new Map();
    const data = GM_getValue(autoKey, []);
    if (!Array.isArray(data)) return rooms;
    for (const item of data.slice(-64)) {
      if (!Array.isArray(item)) continue;
      const [key, value] = item;
      if (
        !roomOK(key) ||
        key === starter ||
        !Number.isSafeInteger(value?.at) ||
        value.at <= 0 ||
        !Array.isArray(value.names) ||
        value.names.length > 8 ||
        !value.names.every(deviceName) ||
        !Array.isArray(value.slots) ||
        !value.slots.length ||
        value.slots.length > 64
      )
        continue;
      let previous = 0,
        count = 0;
      for (const slot of value.slots) {
        if (!Array.isArray(slot) || slot.length !== 3) break;
        const [amount, label, seconds] = slot;
        if (
          !whole(amount, 999999) ||
          typeof label !== "string" ||
          label.length > 40 ||
          !(
            effects.some(([key]) => key === label) ||
            (seconds === 0 && randomBounds(label)) ||
            /^(?:Gentle|Tease|Intense|Powerful)$/i.test(label)
          ) ||
          !(whole(seconds, 86400) || (seconds === 0 && label.startsWith("Random"))) ||
          amount <= previous
        )
          break;
        previous = amount;
        count++;
      }
      if (count === value.slots.length)
        rooms.set(key, { at: value.at, names: value.names, slots: value.slots });
    }
    return rooms;
  }
  function cachedRules(entry) {
    return entry
      ? menuRules(entry.slots.map(([n, label, seconds]) => ({ start: n, end: n, label, seconds })))
      : [];
  }
  function roomUpdate(key, value) {
    const rooms = cachedRooms();
    rooms.delete(key);
    if (value) rooms.set(key, value);
    return [autoKey, [...rooms].slice(-64), GM_getValue(autoKey, [])];
  }

  // The regular and fullscreen hosts can coexist. Detect external sending
  // across both, independently of whether a menu can be trusted.
  function roomWidgets() {
    const hosts = new Set([
      ...document.querySelectorAll("lvs-content-ui"),
      ...(document.fullscreenElement?.querySelectorAll('[data-lvs-fullscreen-host="1"]') || []),
    ]);
    if (document.fullscreenElement?.matches('[data-lvs-fullscreen-host="1"]'))
      hosts.add(document.fullscreenElement);
    const roots = [...hosts].map((host) => host.shadowRoot).filter(Boolean);
    const widgets = roots.flatMap((root) =>
      [...root.querySelectorAll(".tip-widget")].map((widget) => {
        const titles = widget.querySelectorAll(".tip-widget__title b");
        const owner = titles.length === 1 ? titles[0].textContent.trim().toLowerCase() : "";
        return { widget, owner: roomOK(owner) ? owner : "" };
      }),
    );
    return { roots, widgets };
  }

  // VibeMate 1.6.2 mounts the active Auto Tip panel next to the widget.
  // An Auto tab with a filled-in form or a pause icon is not a running plan.
  function runningAutoTip(name, { roots, widgets } = roomWidgets()) {
    const panels = roots.flatMap((root) =>
      [...root.querySelectorAll("section.auto-tip-floating")].filter((el) => {
        if (
          el.matches(".auto-tip-floating-leave-active,.auto-tip-floating-leave-to") ||
          !visible(el)
        )
          return false;
        // A running card can outlive the menu. Unless clearly associated
        // with another room, keep protecting the shared balance.
        const siblings = widgets.filter((c) => c.widget.parentNode === el.parentNode);
        return !siblings.length || siblings.some((c) => !c.owner || c.owner === name);
      }),
    );
    if (!panels.length) return;
    const stats =
      panels.length === 1 ? panels[0].querySelectorAll(".auto-tip-floating__stats b") : [];
    const values = [...stats].map((el) => {
      const match = el.textContent.trim().match(/^(\d{1,9})\s*(?:TKS?|tokens?|ток\.?)$/i);
      return match ? Number(match[1]) : NaN;
    });
    return values.length === 2 && values.every(Number.isSafeInteger)
      ? { sent: values[0], remaining: values[1] }
      : {};
  }
  function widgetMenu(name, { widgets } = roomWidgets()) {
    // Sample other rooms too: an unchanged set of nodes must not be
    // attributed to a different owner after a title-only navigation.
    const menus = [];
    for (const context of widgets) {
      const menu = readWidget(name, context);
      if (context.owner === name || !context.owner) menus.push(menu);
    }
    if (!menus.length) return;
    const first = menus[0];
    if (!first || menus.some((m) => !m || JSON.stringify(m) !== JSON.stringify(first)))
      return { names: [], rules: [], complete: false };
    return first;
  }
  function readWidget(name, context) {
    const { widget, owner } = context;
    const names = [...widget.querySelectorAll(".tip-widget__toy-status")]
      .slice(0, 8)
      .map((n) => n.textContent.trim())
      .filter(deviceName);
    const empty = widget.querySelector(".tip-widget__room-empty")?.textContent.trim();
    if (/^(?:checking toys|проверка (?:игрушек|устройств))[.…]*$/i.test(empty || "")) {
      return owner === name ? { loading: true, rules: [], complete: false, names: [] } : undefined;
    }
    const offline = /^(?:model has no toy connected|у модели не подключена игрушка)[.!]?$/i.test(
      empty || "",
    );
    const rows = [];
    const buttons = [...widget.querySelectorAll(".tip-widget__rule")];
    const special = new Set();
    if (buttons.length > 64)
      return owner === name ? { names, offline, rules: [], complete: false } : undefined;
    let complete = true;
    for (const node of buttons) {
      const amount = node.querySelector(".tip-widget__rule-main")?.textContent.trim();
      const sub = node.querySelector(".tip-widget__rule-sub");
      if (!sub || !/^\d{1,6}$/.test(amount) || !Number(amount)) {
        complete = false;
        continue;
      }
      const icon = sub.querySelector(".special-icon");
      const key =
        icon &&
        ["wave", "pulse", "fireworks", "earthquake", "random", "randomTime"].find((k) =>
          icon.classList.contains(k),
        );
      if (icon) special.add(Number(amount));
      if (icon && !key) {
        rows.push({ start: Number(amount), end: Number(amount), excluded: true });
        continue;
      }
      const row = parseRule(amount + " | " + (key || "") + " " + sub.textContent.trim());
      if (row) {
        const display = sub.textContent.match(/\b(Gentle|Tease|Intense|Powerful)\b/i);
        if (display && !row.label.startsWith("Random")) row.label = display[1];
        if (icon) row.special = true;
        rows.push(row);
      } else complete = false;
    }
    // Reject unchanged DOM from another room during a single-page navigation.
    const signature = JSON.stringify(rows);
    const previous = widgetOwners.get(widget);
    if (
      previous &&
      previous.owner !== owner &&
      previous.signature === signature &&
      previous.buttons.some((button) => buttons.includes(button))
    )
      return;
    if (rows.length) widgetOwners.set(widget, { owner, signature, buttons });
    else widgetOwners.delete(widget);
    if (owner !== name || (empty && !offline)) return;
    // At the same displayed price VibeMate uses its special command.
    const effective = rows
      .filter((r) => r.special || r.excluded || !special.has(r.start))
      .map(({ special, ...rule }) => rule);
    const onlyCommands = effective.length > 0 && effective.every((row) => row.excluded);
    const rules = menuRules(effective);
    return {
      names,
      offline,
      rules,
      complete: complete && (!!rules.length || onlyCommands),
      onlyCommands,
    };
  }
  const seenRooms = new WeakMap();
  const observed = new WeakMap();
  function chatReader(name) {
    const seen = new WeakMap();
    let menu = [],
      menuAt = 0,
      headerAt = 0,
      device,
      awaitingRows = false;
    function consume(text, now) {
      if (text.length > 8192) return;
      const brand = /\blovense\b/i.test(text);
      const model =
        /\b(?:lush|domi|hush|nora|osci|ferri|gush|edge|vulse|dolce|flexer|gravity|ambi|exomoon|solace|mission|ridge|lapis|gemini|hyphy|calor|max)(?:[ ]?[1-9])?\b/gi;
      const names = [...new Set(text.match(model) || [])].slice(0, 8);
      if (
        (brand || names.some((n) => !/^(?:max|edge|mission|gravity|ridge|gemini)$/i.test(n))) &&
        !/[?？]/.test(text)
      ) {
        const off =
          /\b(?:disconnected|offline|not connected|no toys? connected|lost connection)\b|отключен|отключён|не подключ/i.test(
            text,
          );
        const on =
          /\b(?:connected|now online)\b|подключен|подключён/i.test(text) &&
          !/\b(?:if|when|until|users?|remain|not|never|should|will|is now reacting)\b|если|когда|пока/i.test(
            text,
          );
        if ((off || on) && (!device || now >= device.at))
          device = { offline: off, names: off ? [] : names, at: now };
      }
      const header = brand && /levels|menu|react to tips|respond to tips|уровни|меню/i.test(text);
      if (now < menuAt) return;
      if (header) {
        headerAt = now;
        awaitingRows = true;
      }
      if (
        !brand &&
        !(headerAt && now - headerAt < 30000) &&
        !/vibrations?|:lslvl\d|:lush|^(\s*level\s*\d+\s*[-:]\s*)?tip\s*\(?\d+\s*(?:[-+]|to\b|plus)|pattern\s+\d+\s*sec/i.test(
          text,
        )
      )
        return;
      const next = parseMenu(text);
      if (!next.length) return;
      if (awaitingRows || next.length > 1 || now - menuAt > 30000) menu = [];
      awaitingRows = false;
      const fresh = new Set(next.map((r) => r.start + ":" + r.end));
      menu = menu
        .filter((r) => !fresh.has(r.start + ":" + r.end))
        .concat(next)
        .slice(-64);
      menuAt = now;
    }
    return (now) => {
      const chats = all(".ChatTabContents");
      if (chats.length === 1) {
        const messages = chats[0].querySelectorAll('[data-testid="chat-message"]');
        for (let i = Math.max(0, messages.length - 80); i < messages.length; i++) {
          const message = messages[i];
          if (seenRooms.has(message) && seenRooms.get(message) !== name) continue;
          seenRooms.set(message, name);
          const notice = message.querySelector(
            '[data-testid="room-notice"]:not(.isTip,.titleChange),.roomNotice:not(.isTip,.titleChange)',
          );
          const author = message.querySelector('[data-testid="chat-message-username"].broadcaster');
          const fromRoom = author?.textContent.trim().replace(/:$/, "").toLowerCase() === name;
          const node =
            notice?.querySelector('[data-testid="room-notice-viewport"]') ||
            notice ||
            (fromRoom && message.querySelector('[data-testid="chat-message-text"]'));
          if (
            !node ||
            node.closest(
              '.isTip,.titleChange,.PMTabContents,.PmTabContents,[data-testid="pm-chat"],[role="dialog"]',
            )
          )
            continue;
          const text = node.textContent;
          if (!text || text.length > 8192 || seen.get(node) === text || !visible(node)) continue;
          seen.set(node, text);
          // A language switch rebuilds TipPad, but must not refresh old messages.
          const previous = observed.get(node);
          const at = previous?.text === text ? previous.at : now;
          observed.set(node, { text, at });
          consume(node.querySelector("br,div") ? node.innerText : text, at);
        }
      }
      return {
        device: device && now - device.at < 90000 ? device : null,
        rules: now - menuAt < 600000 ? menuRules(menu) : [],
        menuAt,
      };
    };
  }

  const demo = location.protocol === "file:" && location.pathname.endsWith("/demo.html");
  function room() {
    if (demo) return starter;
    return location.pathname.match(/^\/([a-z0-9_]{1,50})\/?$/i)?.[1].toLowerCase();
  }
  const visible = (el) =>
    el.getClientRects().length &&
    getComputedStyle(el).visibility === "visible" &&
    (!el.checkVisibility ||
      el.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
  const all = (sel, root = document) => [...root.querySelectorAll(sel)].filter(visible);
  function one(sel, root) {
    const nodes = all(sel, root);
    if (nodes.length !== 1)
      throw Error(t("Open a single public room chat", "Откройте один общий чат комнаты"));
    return nodes[0];
  }
  function receiver(name) {
    const nodes = [...document.querySelectorAll('[data-testid="roomSubject-roomName"]')];
    return (
      name === room() &&
      nodes.some(visible) &&
      nodes.every((el) => el.textContent.trim().toLowerCase() === name)
    );
  }
  function balance() {
    const fields = all('[data-testid="header-token-balance"]');
    const values = fields.map((el) => {
      const text = el.textContent.trim();
      const match = text.match(/^(\d+|\d{1,3}(?:[,\s.]\d{3})+)\s*(?:tokens?|токен(?:ов|а|ы)?)?$/i);
      return match ? Number(match[1].replace(/\D/g, "")) : NaN;
    });
    if (!Number.isSafeInteger(values[0]) || values.some((n) => n !== values[0]))
      throw Error(t("Could not read the balance", "Баланс не определён"));
    return values[0];
  }
  // Match the public room composer only. Other extensions may put text
  // boxes, timers and send buttons in the same page or a separate PM tab.
  function inspectChat(expected = "") {
    if (location.protocol !== "https:") throw Error(t("Test mode only", "Только тест"));
    const box = one(".ChatTabContents .inputDiv");
    const input = one('[data-testid="chat-input"]');
    const send = one('[data-testid="send-button"]', box);
    const editors =
      "input:not([type=hidden]), textarea, [contenteditable]:not([contenteditable=false])";
    const field = input.matches(editors) ? input : one(editors, input);
    const plain =
      field instanceof HTMLTextAreaElement ||
      (field instanceof HTMLInputElement && field.type === "text");
    const disabled = "[inert], [aria-hidden=true], [aria-disabled=true], :disabled";
    if (
      (!plain && !field.isContentEditable) ||
      field.readOnly ||
      field.closest(disabled) ||
      field.closest("[aria-readonly=true]") ||
      !box.contains(input) ||
      send.closest(disabled) ||
      !send.matches("button, [role=button], input[type=submit], input[type=button], div, span") ||
      send.contains(field) ||
      field.contains(send) ||
      box.closest('[role=dialog], .PMTabContents, .PmTabContents, [data-testid="pm-chat"]') ||
      field.closest(".inputDiv") !== box ||
      send.closest(".inputDiv") !== box
    )
      throw Error(t("Open the public room chat", "Откройте общий чат комнаты"));
    if (
      plain
        ? field.value !== expected
        : field.textContent !== expected ||
          [...field.children].some((child) => child.tagName !== "BR")
    )
      throw Error(
        t("Chat contains a draft or the text changed", "В чате есть черновик или текст изменился"),
      );
    return { box, field, send, plain };
  }
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const prepareMs = 70;
  async function sendChatTip(amount, guard, onAttempt, tuning, defer) {
    if (!whole(amount, 999999)) throw Error(t("Invalid tip amount", "Недопустимая сумма чаевых"));
    guard();
    const { box, field, send, plain } = inspectChat();
    const command = "/tip " + amount;
    if (plain && field.maxLength >= 0 && field.maxLength < command.length)
      throw Error(t("Chat input is too short", "Команда не помещается в поле чата"));
    const started = performance.now();
    let interrupted = false,
      edited = false,
      clicked = false;
    const read = () => (plain ? field.value : field.textContent);
    function write(text) {
      if (plain) {
        const proto =
          field instanceof HTMLTextAreaElement
            ? HTMLTextAreaElement.prototype
            : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, "value").set.call(field, text);
      } else field.textContent = text;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
    const events = [
      "pointerdown",
      "keydown",
      "submit",
      "click",
      "beforeinput",
      "input",
      "compositionstart",
    ];
    // Inside a closed shadow root, window sees the host, never the control.
    // Only pulse controls may change during chat preparation.
    const pendingEvents = new Set();
    const allowTuning = (event) => {
      if (tuning?.includes(event.target)) pendingEvents.delete(event);
    };
    const tuningRoot = tuning?.[0].getRootNode();
    const interrupt = (event) => {
      if (event.type === "input" && !event.isTrusted) return;
      if (event.isTrusted && tuningRoot && event.target === tuningRoot.host) {
        pendingEvents.add(event);
        return;
      }
      const inField = event.target instanceof Node && field.contains(event.target);
      if (event.type === "input" && inField) edited = true;
      interrupted = true;
      // A helper must not send our temporary command during preparation.
      if (
        !clicked &&
        ((event.type === "submit" && event.target === field.form) ||
          (event.type === "click" && event.target instanceof Node && send.contains(event.target)) ||
          (event.type === "keydown" && event.key === "Enter" && inField))
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    for (const type of events) {
      window.addEventListener(type, interrupt, true);
      tuningRoot?.addEventListener(type, allowTuning, true);
    }
    try {
      write(command);
      await pause(prepareMs);
      guard();
      const current = inspectChat(command);
      if (
        interrupted ||
        pendingEvents.size ||
        current.field !== field ||
        current.box !== box ||
        current.send !== send ||
        (plain && !field.validity.valid) ||
        performance.now() - started > 1000
      )
        throw Error(t("Chat input interrupted", "Ввод в чат прерван"));
      guard();
      // A paused batch can discard a prepared draft, never a submitted tip.
      if (defer?.()) return null;
      onAttempt();
      clicked = true;
      const clickedAt = performance.now();
      send.click();
      // Only release focus that the site moved synchronously to this composer.
      if (document.activeElement === field && !read()) field.blur();
      if (read() || !field.isConnected)
        throw Error(t("Send result unknown", "Неизвестно, прошла ли отправка"));
      return clickedAt;
    } finally {
      for (const type of events) {
        window.removeEventListener(type, interrupt, true);
        tuningRoot?.removeEventListener(type, allowTuning, true);
      }
      // Never leave a pending /tip in the composer for a later Enter key.
      // Preserve manual edits, including whitespace and rich-text drafts.
      if (
        !edited &&
        read() === command &&
        (plain || [...field.children].every((child) => child.tagName === "BR"))
      )
        write("");
    }
  }

  const controlsKey = "controls.v1",
    attemptsKey = "attempts.v1",
    spendKey = "sessionSpend.v1",
    ownerKey = "sessionOwner.v1";
  function loadControls() {
    const prefs = GM_getValue(controlsKey, defaultControls);
    if (!validControls(prefs))
      throw Error(t("Check session settings", "Проверьте настройки сеанса"));
    return prefs;
  }
  function readSpend() {
    const n = GM_getValue(spendKey, 0);
    if (!Number.isSafeInteger(n) || n < 0)
      throw Error(t("Invalid session counter", "Повреждён счётчик сеанса"));
    return n;
  }
  function writeSpend(n) {
    if (!Number.isSafeInteger(n) || n < 0)
      throw Error(t("Check the session total", "Проверьте сумму сеанса"));
    GM_setValue(spendKey, n);
    if (readSpend() !== n)
      throw Error(t("Could not save the session total", "Не удалось сохранить счётчик"));
  }
  // Web Locks serialize tabs on this origin. A short lease in userscript
  // storage also detects another host sharing this installation. Only the
  // owner may extend or clear its claim. No room or controller ID is stored.
  function sessionLock() {
    const occupied = t("Another tab is in control", "Управление занято в другой вкладке");
    let held;
    function claim(id) {
      GM_setValue(ownerKey, { id, until: Date.now() + 12000 });
    }
    function verify(id) {
      const lease = GM_getValue(ownerKey, null);
      if (!lease || lease.id !== id || !(lease.until > Date.now())) throw Error(occupied);
      return lease;
    }
    function check() {
      if (!held) throw Error(t("Controls disabled", "Управление отключено"));
      const lease = verify(held.id);
      if (lease.until - Date.now() < 6000) {
        claim(held.id);
        verify(held.id);
      }
    }
    function release() {
      held?.end();
      held = null;
    }
    async function exclusive(action) {
      if (demo) return action();
      if (!navigator.locks?.request)
        throw Error(
          t(
            "Your browser does not support tab locking",
            "Браузер не поддерживает блокировку вкладок",
          ),
        );
      await navigator.locks.request("TipPad.session.v1", { ifAvailable: true }, async (lock) => {
        if (!lock || GM_getValue(ownerKey, null)?.until > Date.now()) throw Error(occupied);
        const id = crypto.randomUUID();
        try {
          claim(id);
          // Allow remote updates to propagate before checking ownership.
          await pause(85);
          verify(id);
          if (action() === true)
            await new Promise((end) => {
              held = { id, end };
            });
        } finally {
          if (GM_getValue(ownerKey, null)?.id === id) GM_setValue(ownerKey, null);
        }
      });
    }
    return { check, release, exclusive };
  }

  // Store fractions of the space left around the panel, so corners stay pinned
  // when content, zoom or the viewport changes. Never persist an armed state.
  function panelView(main, $, disarm, click, onTransition) {
    const key = "panelView.v1";
    const defaults = defaultView;
    let prefs = { ...defaults };
    try {
      const saved = GM_getValue(key, null);
      for (const field of ["x", "y"]) {
        const value = saved?.[field];
        if (Number.isFinite(value) && value >= 0 && value <= 1) prefs[field] = value;
      }
      for (const field of ["opacity", "scale"]) {
        const input = $(field);
        if (!Number.isFinite(saved?.[field])) continue;
        input.value = saved[field];
        if (input.valueAsNumber === saved?.[field]) prefs[field] = input.valueAsNumber;
      }
      prefs.compact = saved?.compact === true;
      prefs.collapsed = saved?.collapsed === true;
      prefs.fullscreen = saved?.fullscreen === true;
    } catch {
      // An unreadable preference must not prevent the controls from opening.
    }
    const save = () => {
      try {
        GM_setValue(key, { ...prefs });
      } catch {
        $("status").textContent = t(
          "Panel settings only apply to this tab",
          "Вид панели сохранён только в этой вкладке",
        );
      }
    };
    const grip = $("grip");
    const corners = [...$("corners").children];
    // A mouse click should not keep the overlay opaque after the cursor leaves.
    // Keyboard navigation and editable fields retain their focus.
    main.addEventListener("click", (e) => {
      if (!e.isTrusted || !e.detail) return;
      const focused = main.getRootNode().activeElement;
      // Opening a dialog may already have moved focus to its Cancel button.
      if (focused?.matches("button,summary,a,#grip") && focused.contains(e.target)) focused.blur();
    });
    let drag, zoom, margin, width, height;
    function position(left, top) {
      const dx = Math.max(0, width - main.offsetWidth * zoom);
      const dy = Math.max(0, height - main.offsetHeight * zoom);
      if (left !== undefined && dx) prefs.x = Math.max(0, Math.min(1, (left - margin) / dx));
      if (top !== undefined && dy) prefs.y = Math.max(0, Math.min(1, (top - margin) / dy));
      const x = Math.round(margin + dx * prefs.x);
      const y = Math.round(margin + dy * prefs.y);
      main.style.transform = `translate(${x}px,${y}px) scale(${zoom})`;
      if (!$("appearance").hidden) {
        for (const button of corners) {
          const [v, h] = button.dataset.corner;
          button.setAttribute(
            "aria-pressed",
            String(prefs.x === +(h === "r") && prefs.y === +(v === "b")),
          );
        }
      }
    }
    function fit() {
      const screen = document.documentElement;
      margin = screen.clientWidth < 420 || screen.clientHeight < 420 ? 6 : 14;
      width = Math.max(1, screen.clientWidth - margin * 2);
      height = Math.max(1, screen.clientHeight - margin * 2);
      zoom = Math.min(prefs.scale / 100, width / (prefs.collapsed ? 150 : 320));
      main.style.setProperty("--max-w", Math.floor(width / zoom) + "px");
      main.style.setProperty("--max-h", Math.floor(height / zoom) + "px");
      position();
    }
    // Chromium routes pointer input only to descendants of the fullscreen
    // player. A native video cannot render children, so keep its overlay
    // in the top layer without taking input away from playback controls.
    const host = main.getRootNode().host;
    let target = null;
    function syncFullscreen() {
      const previous = target;
      if ($("config").open) $("config").close();
      target = document.fullscreenElement;
      main.hidden = !!target;
      $("notice").hidden = true;
      if (host.hasAttribute("popover")) {
        if (host.matches(":popover-open")) host.hidePopover();
        host.removeAttribute("popover");
      }
      const native = target?.matches("video, audio, iframe, canvas, object, embed, img");
      $("fullscreenNote").hidden = !native;
      const parent =
        target && !native && target !== document.documentElement ? target : document.body;
      if (host.parentNode !== parent) parent.append(host);
      if (target) {
        if (typeof host.showPopover === "function") {
          host.popover = "manual";
          try {
            host.showPopover();
            main.hidden = !prefs.fullscreen || !host.matches(":popover-open");
          } catch {
            // A player can be removed while entering fullscreen. Fail closed.
            main.hidden = true;
          }
        } else main.hidden = !prefs.fullscreen || !!native;
      }
      if (main.hidden && !$("appearance").hidden) settings(false);
      fit();
      if (previous !== target) onTransition();
    }
    function refreshTarget() {
      // The fullscreen element can change before the event is delivered.
      if (target !== document.fullscreenElement) syncFullscreen();
    }
    const hiddenPanel = () => !!target && !prefs.fullscreen;
    function controlsReady(requireNotice = false) {
      if (target !== document.fullscreenElement) return false;
      if (!target) return !main.hidden;
      const inPlayer = host.hasAttribute("popover")
        ? host.matches(":popover-open")
        : host.parentNode === target || target === document.documentElement;
      if (!inPlayer || !target.isConnected) return false;
      if (!hiddenPanel()) return !main.hidden && visible(main);
      // Only the explicit view preference may hide the panel. If the player
      // suppresses our feedback layer, don't accept a blind confirmation.
      const notice = $("notice");
      if (!visible(host)) return false;
      if (notice.hidden) return !requireNotice;
      const box = notice.getBoundingClientRect();
      return (
        visible(notice) &&
        box.width > 0 &&
        box.height > 0 &&
        box.top >= 0 &&
        box.left >= 0 &&
        box.right <= innerWidth &&
        box.bottom <= innerHeight
      );
    }
    function apply() {
      main.classList.toggle("compact", prefs.compact);
      main.classList.toggle("mini", prefs.collapsed);
      $("compact").textContent = prefs.compact ? t("Full", "Все") : t("Mini", "Мини");
      $("compact").setAttribute("aria-pressed", String(prefs.compact));
      $("collapse").textContent = prefs.collapsed ? "+" : "−";
      const action = prefs.collapsed
        ? t("Expand", "Развернуть")
        : t("Disable sending and collapse", "Выключить и свернуть");
      $("collapse").ariaLabel = action;
      $("collapse").title =
        action + t(" · double-click the same stick", " · дважды нажмите один и тот же стик");
      for (const field of ["scale", "opacity"]) {
        $(field).value = prefs[field];
        $(field + "Value").value = prefs[field] + "%";
      }
      main.style.setProperty("--rest", String(prefs.opacity / 100));
      const toggle = $("fullscreen");
      if (toggle.checked !== prefs.fullscreen) {
        toggle.checked = prefs.fullscreen;
        if (target) syncFullscreen();
      }
      fit();
    }
    function settings(open) {
      if (open) {
        $("autoLimit").defaultValue = $("autoLimit").value = String(readAutoLimit());
        $("autoError").textContent = "";
      }
      $("view").setAttribute("aria-expanded", String(open));
      $("appearance").hidden = !open;
      $("panel").hidden = $("compact").hidden = open;
      main.scrollTop = 0;
      position();
    }
    click("view", () => {
      disarm();
      settings($("appearance").hidden);
    });
    click("doneView", () => {
      settings(false);
      $("view").focus({ preventScroll: true });
    });
    click("resetView", () => {
      prefs = { ...defaults };
      apply();
      save();
    });
    $("fullscreen").onchange = (event) => {
      if (!event.isTrusted) return;
      prefs.fullscreen = $("fullscreen").checked;
      save();
      if (document.fullscreenElement) syncFullscreen();
    };
    for (const button of corners) {
      button.onclick = (e) => {
        if (!e.isTrusted) return;
        const [v, h] = button.dataset.corner;
        prefs.x = h === "r" ? 1 : 0;
        prefs.y = v === "b" ? 1 : 0;
        position();
        save();
      };
    }
    for (const field of ["scale", "opacity"]) {
      const input = $(field);
      input.oninput = () => {
        $(field + "Value").value = input.value + "%";
      };
      // Change size on release so the slider stays under the pointer.
      input.onchange = () => {
        prefs[field] = input.valueAsNumber;
        apply();
        save();
      };
    }
    click("compact", () => {
      prefs.compact = !prefs.compact;
      apply();
      save();
    });
    function collapse() {
      disarm();
      settings(false);
      prefs.collapsed = !prefs.collapsed;
      apply();
      save();
    }
    click("collapse", collapse);
    grip.onpointerdown = (e) => {
      if (!e.isTrusted || !e.isPrimary || e.button !== 0 || drag) return;
      const rect = main.getBoundingClientRect();
      grip.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left: rect.left, top: rect.top };
      main.classList.add("dragging");
      disarm();
    };
    grip.onpointermove = (e) => {
      if (drag?.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      position(drag.left + dx, drag.top + dy);
    };
    grip.onpointerup =
      grip.onpointercancel =
      grip.onlostpointercapture =
        (e) => {
          if (drag?.id !== e.pointerId) return;
          const { moved } = drag;
          drag = null;
          main.classList.remove("dragging");
          if (moved) save();
          else if (prefs.collapsed && e.type === "pointerup") collapse();
        };
    grip.onkeydown = (e) => {
      if (!e.isTrusted || e.ctrlKey || e.altKey || e.metaKey) return;
      const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
      const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
      if (!dx && !dy) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = main.getBoundingClientRect();
      disarm();
      position(rect.left + 10 * dx, rect.top + 10 * dy);
      save();
    };
    apply();
    syncFullscreen();
    document.addEventListener("fullscreenchange", refreshTarget);
    const observer = new ResizeObserver(() => position());
    observer.observe(main);
    window.addEventListener("resize", fit);
    function dispose() {
      observer.disconnect();
      document.removeEventListener("fullscreenchange", refreshTarget);
      window.removeEventListener("resize", fit);
    }
    return {
      collapse,
      dispose,
      refreshTarget,
      hiddenPanel,
      controlsReady,
      canArm: () => !main.hidden && controlsReady(),
      current: () => ({ ...prefs }),
      settings,
      restore(settings) {
        prefs = { ...settings };
        apply();
      },
    };
  }

  function mount(name, { reopenSettings = false, importedCount } = {}) {
    const locale = readLanguage();
    if (language !== locale) localize(locale);
    if (demo) document.documentElement.lang = language;
    const host = document.createElement("div");
    host.lang = language;
    host.style.cssText =
      "position:fixed!important;inset:0 auto auto 0!important;width:0!important;height:0!important;overflow:visible!important;z-index:2147483646!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;";
    const root = host.attachShadow({ mode: "closed" });
    document.body.append(host);
    root.innerHTML = `
      <style>
        :host{all:initial;color-scheme:dark}
        *{box-sizing:border-box}
        [hidden]{display:none!important}
        #notice{position:fixed;top:max(16px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);
          width:max-content;max-width:min(440px,calc(100vw - 24px));border:1px solid #535667;
          border-radius:12px;box-shadow:0 6px 24px #0005;background:#14141ef2;color:#f7f5ff;
          padding:9px 14px;pointer-events:none;user-select:none;text-align:center;overflow-wrap:anywhere;
          font:600 14px/1.4 system-ui,sans-serif;font-variant-numeric:tabular-nums}
        #notice b{display:block;color:#83edd5;font-size:11px;letter-spacing:.05em;margin-bottom:3px}
        #notice.live b{color:#ffc8a3}
        #notice.live{border-color:#c68c68}
        main{position:absolute;left:0;top:0;transform-origin:top left;max-width:var(--max-w);
          width:396px;max-height:var(--max-h);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;
          font:14px/1.4 system-ui,sans-serif;color:#f7f5ff;background:#171720;border:1px solid #464456;
          border-radius:16px;padding:14px;box-shadow:0 8px 34px #0007;overflow-wrap:anywhere}
        main{opacity:var(--rest,1);scroll-padding-block:60px 62px;scrollbar-color:#55516a #171720}
        main:is(:hover,:focus-within,.attention,.running,.dragging),
        main:has(#designer:not([hidden]),#editor:not([hidden]),#appearance:not([hidden])){opacity:1}
        header,.row,.actions{display:flex;align-items:center;gap:8px}
        header{position:sticky;top:0;z-index:2;background:#171720;box-shadow:0 -14px #171720,0 6px #171720;
          font-weight:750;font-size:16px;gap:6px}
        #grip{display:grid;grid-template-columns:10px auto 1fr;align-items:center;gap:0 7px;
          flex:1;min-width:0;min-height:32px;cursor:grab;touch-action:none;user-select:none;border-radius:6px}
        #grip::before{content:"";grid-row:1 / 3;width:10px;height:18px;
          background:radial-gradient(circle,#9691ac 1.3px,transparent 1.6px) 0 0 / 5px 6px}
        #grip:focus-visible{outline:2px solid #cc99ff;outline-offset:2px}
        .dragging #grip{cursor:grabbing}
        #room{grid-column:2 / -1;font-weight:500;font-size:12px;color:#c8c6d7;
          white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #mode{justify-self:start;white-space:nowrap}
        header button{flex:none}
        #view,#collapse{width:32px;height:32px;display:grid;place-items:center;padding:0}
        #view[aria-expanded=true],#corners button[aria-pressed=true]{
          background:#3b2c54;color:#efdfff;border-color:#ae85ff}
        main:has(#diagnostics:not([hidden]),#sessionEditor:not([hidden])){opacity:1}
        #diagnostics,#sessionEditor{margin-top:14px}
        #diagnostics h3,#sessionEditor h3{font-size:16px;flex:1;margin:0}
        #diagnostics .row button,#sessionEditor .row button{flex:none}
        #budget,#meter{font-size:13px;font-variant-numeric:tabular-nums;color:#98ecd5}
        #sessionBar{margin:6px 0 8px;line-height:1.28}
        #sessionBar #session{flex:none;padding:5px 9px;color:#b1f5e1;background:#16332f;border-color:#37685f;font-size:12px}
        #sessionBar #session:hover{background:#215047}
        .running #session{display:none}
        #meter{background:#163430;padding:10px;border-radius:10px;margin-bottom:12px}
        #budget.exhausted,#sessionError{color:#ffbe9c}
        #sessionEditor label{display:flex;align-items:center;gap:8px;margin:8px 0}
        #sessionLimit{width:118px;margin-left:auto}
        #strengthValue{margin-left:auto;color:#98ecd5;font-variant-numeric:tabular-nums}
        #sessionEditor input{accent-color:#b590ff}
        #strength{display:block;cursor:pointer;width:100%;padding:0;margin:0;height:24px}
        #sessionEditor input[type=checkbox]{height:17px;width:17px;margin:0}
        #sessionEditor fieldset{padding:0;margin:14px 0;border:0;border-top:1px solid #464456}
        #saveSession{background:#633aa5;border-color:#946ad7}
        #deviceList{display:grid;gap:7px;padding:0;margin:12px 0;list-style:none}
        #deviceList li,#deviceButtons{padding:10px;background:#252435;border:1px solid #3a394e;border-radius:10px}
        #deviceList li.selected{background:#152f2d;border-color:#337263}
        #deviceList span,#deviceList small{display:block;margin-top:3px}
        #deviceList span{font-size:13px;color:#e6c3a8}
        #deviceList .selected span,#deviceButtons{color:#94ead1}
        #deviceButtons{font-weight:600}
        #deviceIssue{color:#ffcfaf}
        #testVibration{width:100%;margin-top:4px}
        #vibrationResult{margin-bottom:0}
        #appearance{margin-top:15px}
        #appearance label{display:flex;align-items:center;justify-content:space-between;font-weight:600}
        #language{width:50%;min-height:36px}
        #appearance label[for=language]{padding-bottom:12px;margin-bottom:12px;border-bottom:1px solid #383546}
        #languageError:not(:empty),#autoError:not(:empty){margin-bottom:10px;color:#ffbe9c}
        #autoSettings{padding:10px 12px;margin-bottom:14px;background:#262236;border-radius:10px}
        #autoSettings h4{margin:0 0 6px;color:#a2f5df}
        #autoSettings label{font-size:13px;gap:8px;flex-wrap:wrap}
        #appearance #autoLimit{margin:0;width:94px;height:34px;padding:5px 8px;cursor:text;font-variant-numeric:tabular-nums}
        #autoSettings .row{margin-top:7px;flex-wrap:wrap}
        #autoSettings p{margin:0;flex:1 1 145px;font-size:12px}
        #applyAutoLimit{flex:none;border-color:#518b81;color:#a2f5df;background:#153431}
        #appearance output{font-variant-numeric:tabular-nums;color:#a2f5df}
        #appearance input{display:block;width:100%;height:26px;margin:4px 0 10px;accent-color:#b590ff;cursor:pointer;padding:0}
        #appearance .fullscreen{gap:12px;margin-top:12px;padding:10px;border-radius:10px;background:#262236;cursor:pointer;color:#efeaff}
        #appearance #fullscreen{appearance:none;flex:none;width:36px;height:21px;margin:0;border-radius:20px;background:#49485b;border:1px solid #77758b}
        #fullscreen::before{content:"";display:block;width:15px;height:15px;margin:2px;border-radius:50%;background:white}
        #appearance #fullscreen:checked{background:#297863;border-color:#6cdec0}
        #fullscreen:checked::before{transform:translateX(15px)}
        #corners{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
        #corners button{font-size:20px;padding:6px;line-height:1.2}
        #doneView{background:#633aa5;border-color:#946ad7}
        strong{color:#d2adff}
        small,p,label{font-size:13px;color:#c8c6d7}
        p{margin:8px 0}
        button,input,select{min-width:0;border:1px solid #535064;border-radius:8px;background:#282735;
          color:inherit;padding:7px 9px;font:inherit;line-height:1.3}
        button{cursor:pointer;font-weight:600}
        button:hover{background:#413b57}
        :is(button,input,summary,select,textarea,a,[tabindex]):focus-visible{outline:2px solid #cc99ff;outline-offset:1px}
        button:disabled{cursor:default;opacity:.55}
        #mode{border-radius:6px;font:bold 11px system-ui;letter-spacing:.06em;padding:5px 7px;
          color:#71e7ce;background:#14352f}
        .live #mode,.live #arm{background:#702d23;color:#ffe0cd;border-color:#e99974}
        #status{background:#262236;border-radius:9px;padding:9px 10px;margin:9px 0 6px;color:#efe4ff;
          font-weight:600;font-size:14px;min-height:38px;font-variant-numeric:tabular-nums}
        .live #status{background:#392924;color:#ffe1ce;box-shadow:inset 3px 0 #f3ac7f}
        #setupRoom{width:100%;margin-bottom:6px;background:#3d2c55;border-color:#946ad7}
        #summary{font-size:12px;margin:8px 0}
        #grid{display:grid;grid-template-columns:1.5fr repeat(4,1fr);gap:4px;text-align:center;align-items:center}
        #grid b{font-size:13px;color:#cbc7df}
        #grid span{background:#232430;border-radius:6px;padding:6px 0;font-weight:700;font-variant-numeric:tabular-nums}
        #grid .ask{color:#dfb8ff;background:#332644}
        :is(#grid .ask,.card .ask,#mouseGrid .ask b)::before{content:"";display:inline-block;width:10px;height:12px;
          vertical-align:-1px;margin-right:3px;background:currentColor;
          mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 14'%3E%3Cpath d='M3 6V4a3 3 0 1 1 6 0v2' fill='none' stroke='black' stroke-width='2'/%3E%3Crect x='1' y='6' width='10' height='8' rx='2'/%3E%3C/svg%3E") center/contain no-repeat}
        #grid span{display:flex;align-items:center;justify-content:center;flex-wrap:wrap}
        #grid .ask::before{flex:none}
        #grid .free{color:#90e6cc}
        #grid .off{color:#9390a6}
        .actions{margin-top:10px;flex-wrap:wrap}
        .actions button{flex:auto}
        #options{gap:5px}
        #options button{font-size:13px;padding:7px 5px}
        #liveBar,#runActions{position:sticky;bottom:0;z-index:1;background:#171720;
          box-shadow:0 14px #171720,0 -6px #171720;flex-wrap:nowrap}
        #arm,#halt{flex:1}
        #liveBar #probe{flex:none;font-size:13px;padding:8px}
        #liveBar #arm{flex:1}
        main:not(.running) #runActions,.browsing #liveBar,.live #probe{display:none}
        #arm,#save{background:#633aa5;border-color:#946ad7}
        .live #arm{font-weight:800}
        #device{display:block;margin:4px 0 6px;font-size:12px}
        #device.issue{color:#ffcbab}
        #layouts{display:flex;gap:3px;padding:2px;margin:6px 0 0;border-radius:9px;background:#101018}
        #layouts button{flex:auto;font-size:12px;padding:4px;color:#d8d5e6;background:transparent;border-color:transparent}
        #layouts button[aria-pressed=true]{color:#a2f5df;background:#14352f;border-color:#447c70}
        #layouts button:hover{border-color:#a2f5df}
        .compact :is(#layouts,#updates,#help){display:none}
        #updates,#help{font-size:13px;color:#c8c6d7}
        #help{border-top:1px solid #383546;padding-top:4px;margin-top:10px}
        #panel summary{cursor:pointer;padding:5px 0;line-height:1.2}
        #panel summary:hover{color:white}
        #betaWarning{color:#ffd2af}
        #updates a{color:#a2f5df;text-underline-offset:3px}
        #updates a:focus-visible,#updates summary:focus-visible{outline:2px solid #cc99ff;outline-offset:2px}
        .dual #grid{grid-template-columns:1.7fr repeat(4,1fr)}
        .dual #grid b{font-size:12px}
        .dual .card{grid-template-columns:54px 1fr auto}
        .row>*{flex:1}
        .entry,#entryTitles{display:grid;grid-template-columns:48px 65px minmax(0,1fr) 55px;gap:5px;align-items:center;margin:4px 0}
        .entry input{width:100%;font-size:13px;padding:7px 4px;font-variant-numeric:tabular-nums}
        .entry input[type=number]{appearance:textfield}
        .entry input::-webkit-inner-spin-button{appearance:none}
        #entryTitles{padding:5px 5px 5px 3px;color:#cac5df;font-size:12px;border-top:1px solid #3b394d}
        .entry b{font-size:13px}
        h4{font-size:13px;margin:10px 0 4px;color:#d2adff}
        #limit{width:90px}
        #name{width:100%}
        #editor{margin-top:10px}
        #editor footer{position:sticky;bottom:0;background:#171720;padding:4px 0;box-shadow:0 14px #171720}
        #entries{max-height:max(150px,calc(100dvh - 420px));overflow:auto;padding:0 5px 5px 3px;scrollbar-width:thin}
        #entries h4:first-child{margin-top:0}
        #compact{padding:5px 8px;font-size:12px;height:32px}
        .compact #panel>:is(#device:not(.issue),#summary,#options),.mini #compact{display:none}
        .compact #status{margin:6px 0 4px;padding:7px;min-height:32px;font-size:13px}
        .compact #grid span,.compact .card{padding-block:4px;font-size:13px}
        .compact #sessionBar{margin-block:4px}
        .compact{padding:10px;width:345px}
        .compact #arm{font-size:13px;padding:5px}
        #error,#invalid{color:#ffad9b}
        #tabs,.choices{display:flex;gap:4px;margin-top:8px}
        #tabs{background:#0e0e16;border-radius:11px;padding:3px;margin-top:11px}
        #tabs button,.choices button{padding:7px 2px;flex:1;font-size:13px}
        #tabs button{display:flex;align-items:center;justify-content:center;gap:5px;
          border-color:transparent;background:transparent;color:#ccc8dd}
        #tabs svg{width:17px;height:17px;flex:none;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
        .choices button{background:#20202d;color:#dcd9ed;border-color:#444155}
        #tabs button:hover,.choices button:hover{border-color:#b699e5}
        .choices button[aria-pressed=true]{color:#a2f5df;background:#153431;border-color:#4c887a}
        #autoProfile{margin:7px 0 2px;color:#a2f5df;font-size:12px;font-weight:600}
        #autoProfile.cached{color:#ffdbac}
        #roomDevice{font-size:12px;margin:5px 0;color:#c9c4dc;overflow-wrap:anywhere}
        #roomDevice.on{color:#94ead1}
        #roomDevice.off{color:#ffb8ae}
        #panel:has(#toys:not([hidden])) #roomDevice{display:none}
        #autoTipWarning,#menuChanges{background:#372b21;border:1px solid #795337;color:#ffdbac;border-radius:9px;
          padding:8px 10px;margin:7px 0;font-size:13px;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
        #autoTipWarning{white-space:pre-line;line-height:1.5}
        #menuChanges .row{justify-content:space-between;gap:4px}
        #menuChanges button{flex:none;font-size:12px;padding:3px 7px}
        #menuDiff{margin:4px 0 0;white-space:pre-line;max-height:105px;overflow:auto;line-height:1.5}
        #menuDiff b{display:inline-block;margin-right:6px;color:#fff3df}
        #menuDiff div+div{border-top:1px solid #654c38;padding-top:4px;margin-top:4px}
        #toyIdentity{display:grid;gap:2px;background:#20202d;padding:9px 10px;border-radius:9px;margin:9px 0}
        #toyState.connected,.toyRule.best .price{color:#89e6ce}
        #toyWarning,#toyClock,#toyProposal{font-size:13px;padding:8px;margin:7px 0;border-radius:8px}
        #toyWarning,#toyProposal{color:#ffdbac;background:#442e22}
        #toyClock{color:#a5f6de;background:#14352f;font-variant-numeric:tabular-nums}
        .toyLine{display:grid;grid-template-columns:1.1fr 1.65fr 1.22fr 1fr;align-items:center;gap:5px;padding:7px 6px;font-size:13px;font-variant-numeric:tabular-nums}
        #toyHeader{color:#c9c4dc;font-size:12px;padding-block:3px}
        .toyLine>:last-child{text-align:right}
        #toyRules{max-height:min(35vh,270px);overflow:auto;scrollbar-width:thin}
        .toyRule{border:1px solid transparent;border-radius:8px;background:#242333;margin:4px 0}
        .toyRule.active{background:#1d3a39;border-color:#74d9c1}
        .toyRule small{display:block;font-size:12px}
        .toyRule .price{font-weight:650}
        .toyRule .mapping{color:#cbc7df;font-weight:600;font-size:12px}
        .toyRule .mapping span{display:block;color:#a2f5df}
        .toyRule .mapping span.ask{color:#dfb8ff}
        #toyUnmatched{font-size:12px;color:#ffdbac}
        #toyPaste{font-size:13px;color:#cdc8dd;margin-top:10px}
        #toyPaste summary{cursor:pointer;color:#d2adff}
        #toyText{width:100%;resize:vertical;background:#101018;color:#fff;padding:8px;font:inherit;border-radius:8px;border:1px solid #686080}
        #toyError{color:#ffad9b}
        #toyCreate{width:100%;margin-top:10px;font-size:13px;border-color:#8666ac}
        .browsing #panel>:is(#layouts,#grid,#patterns,#summary,#help,#setupRoom){display:none}
        .running #panel>:is(#toyWarning,#toyClock):not([hidden]){display:block}
        #tabs button[aria-pressed=true]{color:#f7f2ff;border-color:#785ba2;background:#3b2c54}
        .mouse #panel>:is(#layouts,#grid,#patterns,#device),
        .mouse #help>:is(#singleHelp,#switchHelp,#seriesHelp,#panelHelp,#pulseShortcut),
        .mouse #panel:has(#pulseTab[aria-pressed=true])>:is(#toyClock,#summary),
        .mouse #pauseHelp,.running #mousePane>:not(#pulseControls),
        .running #pulseControls>:is(#pulseActions,#pulseCost),
        .running #mousePane:has(#batchToggle[aria-pressed=true]){display:none}
        .padPulse.running #panel>#toyClock:not([hidden]){display:none}
        .padPulse :is(#startPulse,#summary,#singleHelp,#switchHelp,#toyClock){display:none}
        #padStartHelp{font-size:13px;font-weight:650;color:#a2f5df;text-align:right;white-space:nowrap;flex:auto}
        #padGuide{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px;
          font-size:13px;line-height:1.55;margin-bottom:7px;color:#d9d4e9}
        .padPulse :is(#pulseCount,#batchCount){width:42px;text-align:center;border:0;background:#343049;padding:4px;
          appearance:textfield;font-weight:650;pointer-events:none}
        .padPulse :is(#pulseCount,#batchCount)::-webkit-inner-spin-button{appearance:none}
        .padPulse #pauseHelp{color:#d5c9e6}
        .padPulse #mouseHint{color:#b4e7db}
        #mousePane{font-variant-numeric:tabular-nums;margin:10px 0}
        #mouseGrid{position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;
          max-height:218px;overflow:auto;scrollbar-width:thin;padding:2px}
        #mouseGrid button{padding:7px 3px;border:1px solid #413e53;background:#252534}
        #mouseGrid button:hover{background:#38354b;border-color:#aaa2c3}
        #mouseGrid button[aria-pressed=true]{background:#382750;border-color:#c49bff;box-shadow:inset 0 0 0 1px #b58ced}
        #mouseGrid b{font-size:17px;color:#90ecd2}
        #mouseGrid .ask b{color:#dfbaff}
        #mouseGrid small{display:block;margin-top:2px;font-size:12px;font-weight:500;line-height:1.35;color:#e3def3}
        #mouseHint{font-size:12px;margin:6px 0 0}
        #pulseModes button{font-size:12px}
        #batchShortcut{display:block;font-weight:500;font-size:12px;margin-top:2px}
        #pulseControls{padding:10px 11px 9px;border-radius:11px;background:#232132;margin:9px 0}
        #pulseControls .row{justify-content:space-between;flex-wrap:wrap}
        #gapValue{font-size:17px;font-weight:700;color:#a1efdb}
        #gap{margin:2px 0;display:block;width:100%;height:25px;padding:0;cursor:pointer;accent-color:#c09aff}
        #gapScale{font-size:12px;color:#c6c1d9}
        #wideLabel{display:flex;gap:5px;align-items:center;font-size:12px;cursor:pointer}
        #wideGap{accent-color:#c09aff;margin:0;width:15px;height:15px}
        #pulseInfo,#pulseCost{font-size:13px;margin:6px 0 0;color:#e4defa}
        #pulseCost{color:#a1efdb;font-weight:650}
        #pulseActions{margin-top:9px}
        #countLabel,#batchLabel{flex:none;white-space:nowrap}
        #pulseCount,#batchCount{width:63px;margin-left:4px;padding:6px}
        #startPulse{flex:1;background:#5e389b;border-color:#9673c8}
        .live #startPulse{background:#733b2c;border-color:#d9977b}
        .compact #mouseGrid button{padding-block:5px}
        .compact #mouseGrid{max-height:179px}
        .padPulse:not(.running) :is(#layouts,#device:not(.issue)){display:none}
        #panel:has(#pulseControls:not([hidden])) #mouseGrid{max-height:clamp(112px,calc(100dvh - 606px),218px)}
        #panel:has(#pulseControls:not([hidden])) #mouseGrid button{padding-block:5px}
        #panel:has(#pulseControls:not([hidden])) #mouseGrid small{margin-top:0}
        #padGuide{margin-bottom:4px}
        #panel:has(#pulseControls:not([hidden])) #mouseGrid{scroll-snap-type:y proximity}
        #mouseGrid button{scroll-snap-align:start}
        #moreEffects{display:block;color:#b1e6db;font-size:12px;text-align:right;margin-top:3px}
        .padPulse #batchShortcut{display:inline;margin-left:4px}
        .padPulse #pulseModes button{line-height:1.2;padding-block:4px}
        .running #layouts{margin-block:4px}
        #patterns{display:grid;gap:6px}
        .card{display:grid;grid-template-columns:40px 1fr auto;align-items:center;text-align:left;gap:8px;padding:7px 8px}
        .card b{font-size:14px;color:#d5cbf0;text-align:center}
        .card span{min-width:0;overflow-wrap:anywhere}
        .card small{display:block;font-weight:400;font-size:12px}
        .card i{font-style:normal;font-weight:700;color:#8ce4ce}
        .card i.ask{color:#e5bbff}
        #designer{margin-top:12px}
        #designer input,#designer textarea{width:100%;display:block;margin-top:4px}
        #designer textarea{resize:vertical;padding:9px;background:#242333;color:white;border:1px solid #645579;
          border-radius:8px;font:15px/1.5 ui-monospace,monospace}
        #designer h4{margin-top:4px}
        #estimate{background:#242333;border-radius:10px;padding:12px;margin:12px 0 5px}
        #estimate strong{font-size:18px}
        #estimate small{display:block}
        #flow{margin-top:8px;max-height:88px;overflow:auto;color:#d6d2e6;font-size:13px}
        #store{background:#633aa5;border-color:#946ad7}
        #halt{color:#ffe6dc;background:#782c20;border-color:#e58461}
        #switcher{margin:8px 0 0}
        #switchCurrent{margin:0 0 7px;font-size:13px;font-weight:650;color:#a1efdb}
        #switcher .row button{padding:7px 4px;background:#282638;border-color:#514b69;
          font-size:13px;overflow-wrap:anywhere;line-height:1.4}
        #switcher .row button:enabled:hover{border-color:#a58fd5;background:#3c3352}
        #switcher #switchConfirm{background:#713d2d;border-color:#d9977b;color:#ffe0cd}
        #switchHint{margin:6px 0 0;font-size:12px;color:#d9d4e9}
        #progress{width:100%;height:8px;accent-color:#ae85ff}
        .running #panel>:not(#status,#run,#runActions,#layouts,#sessionBar,#mousePane){display:none}
        .compact :is(#tabs,.choices){margin-top:6px}
        .compact :is(#tabs,.choices) button{font-size:12px;padding:5px 2px}
        @media(max-width:380px){
          #tabs svg{display:none}
          #tabs button,.choices button,#options button{font-size:12px}
          #grid span{font-size:12px}
          #grid .ask::before{width:8px;margin-right:2px}
        }
        @media(max-height:460px){
          .running #pulseControls{padding-block:5px;margin:4px 0}
          .running #switchHint{display:none}
          .running :is(#remaining,#padStop,#pauseHelp,#pulseInfo){margin:3px 0}
          .running #mousePane{margin:4px 0}
          .running #switcher{margin-top:4px}
        }
        #collapse{font-size:20px}
        .mini{width:max-content;padding:5px 6px 5px 10px;border-radius:14px}
        .mini #grip{display:flex;flex:none}
        .mini #mode,.mini #room,.mini section,.mini #view{display:none}
        .mini header{box-shadow:none}
        #config,#livePrompt{color-scheme:dark;color:#f7f5ff;background:#171720;border:1px solid #535064;
          padding:18px;border-radius:16px;width:min(470px,calc(100vw - 24px));max-height:calc(100dvh - 32px);
          overflow:auto;overscroll-behavior:contain;font:14px/1.45 system-ui,sans-serif;box-shadow:0 14px 60px #0009}
        #config::backdrop,#livePrompt::backdrop{background:#090812a1}
        #livePrompt{width:min(396px,calc(100vw - 24px));overflow-wrap:anywhere}
        #livePrompt h3{font-size:18px;margin:0 0 12px}
        #liveContext{background:#171720;position:sticky;top:0;box-shadow:0 -18px #171720,0 6px #171720}
        #liveRoom{color:#ffc3a6;font-weight:700}
        #liveTerms{padding:10px 12px;background:#272236;border-radius:10px;font-weight:600}
        #liveBudget{display:block;color:#98ecd5;margin-top:5px;font-variant-numeric:tabular-nums}
        #padPrompt{color:#a2f5df;font-weight:600;padding:10px 12px;background:#153431;border-radius:10px}
        #expires{color:#ffccaa;font-variant-numeric:tabular-nums}
        #livePrompt .actions{margin:14px 0 0}
        #confirmLive{background:#843b26;border-color:#e99366;color:#fff0e7}
        #config h3{font-size:17px;margin:0}
        #config .actions{margin:12px 0}
        #preview{padding:10px 12px;background:#262236;border-radius:10px;max-height:36dvh;
          overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
        #preview:empty,#transferError:empty{display:none}
        #replaceRow{display:flex;align-items:center;gap:6px;color:#ffd3a8;margin-top:10px}
        #transferError{color:#ffb8ae}
        #applyYaml{background:#633aa5;border-color:#946ad7}
        #config .actions:last-child{margin-bottom:0}
      </style>
      <div id="notice" role="status" aria-atomic="true" hidden><b id="noticeMode"></b><span id="noticeText"></span></div>
      <main>
        <header>
          <div id="grip" tabindex="0" role="group" title="${t("Drag the panel or use the arrow keys", "Перетащите панель или перемещайте стрелками")}" aria-label="${t("Panel position. Drag or use the arrow keys", "Положение панели. Перетащите или используйте стрелки")}">
            TipPad <em id="mode">${t("TEST", "ТЕСТ")}</em><span id="room"></span>
          </div>
          <button id="view" aria-label="${t("Panel settings", "Настройки панели")}" title="${t("Panel settings", "Настройки панели")}" aria-expanded="false" aria-controls="appearance">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
              <path d="M2 6h3m5 0h8M2 14h8m5 0h3"/><circle cx="7.5" cy="6" r="2.4"/><circle cx="12.5" cy="14" r="2.4"/>
            </svg>
          </button>
          <button id="compact" aria-label="${t("Toggle compact view", "Переключить компактный вид")}">${t("Mini", "Мини")}</button>
          <button id="collapse" title="${t("Disable sending and collapse", "Выключить и свернуть")}" aria-label="${t("Collapse or expand", "Свернуть или развернуть")}">−</button></header>
        <section id="sessionEditor" hidden aria-labelledby="sessionTitle">
          <div class="row"><h3 id="sessionTitle">${t("Session", "Сеанс")}</h3><button id="resetSession">${t("New session", "Новый сеанс")}</button></div>
          <div id="meter" role="status"></div>
          <label for="sessionLimit">${t("Token limit", "Лимит в токенах")}<input type="number" min="0" max="999999999" step="1" required id="sessionLimit"></label>
          <p>${t("0 means unlimited. All rooms share this counter. Attempts count even when the site does not respond.", "0 - без лимита. Счётчик общий для всех комнат. Учитываем попытки отправки, даже если сайт не ответил.")}</p>
          <fieldset>
            <label for="strength"><strong>${t("Vibration", "Вибрация")}</strong><output id="strengthValue" for="strength"></output></label>
            <input type="range" min="0" max="100" step="1" id="strength">
            <label><input type="checkbox" id="vibRequest">${t("Confirmation needed", "Нужно подтверждение")}</label>
            <label><input type="checkbox" id="vibConfirm">${t("Gesture accepted", "Жест принят")}</label>
            <label><input type="checkbox" id="vibStop">${t("Live tips disabled", "Отправка выключена")}</label>
            <p>${t("Test vibration in Controllers.", "Проверить отклик можно в разделе «Геймпады».")}</p>
          </fieldset>
          <div id="sessionError" role="alert"></div>
          <div class="actions"><button id="closeSession">${t("Cancel", "Отмена")}</button><button id="saveSession">${t("Save", "Сохранить")}</button></div>
        </section>
        <section id="diagnostics" hidden aria-labelledby="deviceTitle">
          <div class="row">
            <h3 id="deviceTitle">${t("Controller diagnostics", "Диагностика геймпада")}</h3>
            <button id="doneDiagnostics">${t("Back", "Назад")}</button>
          </div>
          <p>${t("No tips will be sent. Press any button to let the browser detect your controller.", "Проверка без чаевых. Нажмите кнопку, чтобы браузер увидел геймпад.")}</p>
          <ul id="deviceList" aria-label="${t("Devices detected by the browser", "Устройства в браузере")}"></ul>
          <p id="deviceIssue" role="status" hidden></p>
          <p id="deviceButtons" hidden></p>
          <button id="testVibration" disabled>${t("Test vibration", "Проверить вибрацию")}</button>
          <p id="vibrationResult" role="status"></p>
        </section>
        <section id="appearance" hidden aria-label="${t("Panel settings", "Настройки панели")}">
          <label for="language">${t("Language", "Язык")}<select id="language">
            <option value="en" lang="en">English</option><option value="ru" lang="ru">Русский</option>
          </select></label>
          <div id="languageError" role="alert"></div>
          <div id="autoSettings">
            <h4>${t("Auto profiles", "Автопрофили")}</h4>
            <label for="autoLimit">${t("Send without confirmation up to", "Без подтверждения до")}
              <input id="autoLimit" type="number" min="0" max="999999" step="1" required aria-describedby="autoHelp autoError">
            </label>
            <div class="row">
              <p id="autoHelp">${t("Tokens, inclusive. Set 0 to confirm every tip.", "Токены, включительно. 0 - подтверждать каждую сумму.")}</p>
              <button id="applyAutoLimit">${t("Apply", "Применить")}</button>
            </div>
            <div id="autoError" role="alert"></div>
          </div>
          <label for="scale">${t("Scale ", "Масштаб ")}<output id="scaleValue" for="scale"></output></label>
          <input id="scale" type="range" min="70" max="130" step="5">
          <label for="opacity">${t("Idle opacity ", "Непрозрачность в покое ")}<output id="opacityValue" for="opacity"></output></label>
          <input id="opacity" type="range" min="20" max="100" step="5">
          <p>${t("The panel is fully visible on hover and during confirmation.", "При наведении и подтверждении панель видна полностью.")}</p>
          <label class="fullscreen" for="fullscreen">${t("Show in fullscreen player", "Показывать в полноэкранном плеере")}<input type="checkbox" role="switch" id="fullscreen"></label>
          <h4>${t("Move to corner", "Переместить в угол")}</h4>
          <div id="corners">
            <button data-corner="tl" aria-label="${t("Top left", "Слева вверху")}">↖</button>
            <button data-corner="tr" aria-label="${t("Top right", "Справа вверху")}">↗</button>
            <button data-corner="bl" aria-label="${t("Bottom left", "Слева внизу")}">↙</button>
            <button data-corner="br" aria-label="${t("Bottom right", "Справа внизу")}">↘</button>
          </div>
          <p>${t("Drag the header to position the panel anywhere.", "Потяните за заголовок, чтобы поставить панель в любое место.")}</p>
          <div class="actions"><button id="resetView">${t("Reset", "Сбросить")}</button><button id="doneView">${t("Done", "Готово")}</button></div>
        </section>
        <section id="panel">
          <div id="tabs" role="group" aria-label="${t("Controls", "Управление")}">
            <button id="padTab" aria-pressed="true" aria-controls="padModes">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 6h10c3 0 4 5 5 11 0 3-3 3-5 0l-2-2H9l-2 2c-2 3-5 3-5 0C3 11 4 6 7 6Z"/><path d="M6 11h4m-2-2v4m7-1h.1M18 10h.1"/></svg>
              ${t("Gamepad", "Геймпад")}
            </button>
            <button id="mouseTab" aria-pressed="false" aria-controls="mousePane">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/></svg>
              ${t("Mouse", "Мышь")}
            </button>
            <button id="toysTab" aria-pressed="false" aria-controls="toys">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h3l3-7 4 14 4-13 3 6h3"/></svg>
              ${t("Toys", "Игрушки")}
            </button>
          </div>
          <div id="padModes" class="choices" role="group" aria-label="${t("Gamepad mode", "Режим геймпада")}" hidden>
            <button id="singleTab" aria-pressed="true">${t("Single tips", "Одиночные")}</button>
            <button id="seriesTab" aria-pressed="false">${t("Sequences", "Серии")}</button>
            <button id="padPulseTab" hidden aria-pressed="false" aria-controls="mousePane">${t("Pulse", "Пульсация")}</button>
          </div>
          <div id="mouseModes" class="choices" role="group" aria-label="${t("Mouse mode", "Режим мыши")}" hidden>
            <button id="onceTab" aria-pressed="true">${t("Single tip", "Один раз")}</button>
            <button id="pulseTab" aria-pressed="false">${t("Pulse", "Пульсация")}</button>
          </div>
          <div id="status" role="status" aria-live="polite"></div>
          <div id="sessionBar" class="row"><div id="budget"></div><button id="session">${t("Session", "Сеанс")}</button></div>
          <button id="setupRoom" hidden>${t("Create room profile", "Создать профиль комнаты")}</button>
          <div id="layouts" role="group" aria-label="${t("Button labels", "Обозначения кнопок")}">
            <button data-layout="auto">${t("Auto", "Авто")}</button>
            <button data-layout="xbox">Xbox</button>
            <button data-layout="ps">PlayStation</button>
          </div>
          <small id="device"></small>
          <p id="fullscreenNote" hidden>${t("Video captures clicks? Alt+Y opens confirmation or disables live tips.", "Если видео забирает клики, Alt+Y открывает подтверждение или выключает отправку.")}</p>
          <div id="autoProfile" hidden></div>
          <div id="roomDevice" role="status" hidden></div>
          <div id="autoTipWarning" role="alert" hidden></div>
          <div id="menuChanges" hidden>
            <div class="row"><b>${t("Menu changed", "Меню изменилось")}</b><button id="dismissMenu">${t("Dismiss", "Скрыть")}</button></div>
            <div id="menuDiff" tabindex="0" role="status"></div>
          </div>
          <div id="toyWarning" role="alert" hidden></div>
          <div id="toyClock" hidden></div>
          <section id="toys" hidden aria-labelledby="toysTab">
            <div id="toyIdentity"><b id="toyState"></b><small id="toySource"></small></div>
            <div id="toyHeader" class="toyLine"><span>${t("Tokens", "Токены")}</span><span>${t("Effect", "Реакция")}</span><span>${t("Button", "Кнопка")}</span><span>${t("Tk/min", "Ток/мин")}</span></div>
            <div id="toyRules"></div>
            <p id="toyUnmatched" hidden></p>
            <p id="toyHint"></p>
            <details id="toyPaste">
              <summary>${t("Paste menu", "Вставить меню")}</summary>
              <p>${t("One rule per line. Use | between amount, effect and duration. Only recognized effects are shown.", "Одна строка на правило. Разделяйте сумму, реакцию и время знаком |. Появятся только распознанные реакции.")}</p>
              <textarea id="toyText" maxlength="8192" rows="3" spellcheck="false" aria-label="${t("Menu text", "Текст меню")}" placeholder="2-14 | Low | 1 s&#10;99 | Wave | 15 s"></textarea>
              <div class="actions"><button id="toyRead">${t("Read menu", "Прочитать меню")}</button><button id="toyReset">${t("Auto", "Авто")}</button></div>
              <p id="toyError" role="alert"></p>
            </details>
            <button id="toyCreate">${t("Preview profile", "Просмотр профиля")}</button>
          </section>
          <section id="mousePane" hidden aria-labelledby="mouseTab">
            <div id="padGuide" hidden><span id="padEffect"></span><span id="padCount"></span></div>
            <div id="mouseGrid" role="group" aria-label="${t("Effects", "Реакции")}"></div>
            <small id="moreEffects" hidden></small>
            <div id="pulseModes" class="choices" role="group" aria-label="${t("Repetition", "Повторение")}" hidden>
              <button id="pulseTimed" aria-pressed="true">${t("Fixed count", "По счёту")}</button>
              <button id="pulseInfinite" aria-pressed="false" aria-label="${t("Continuous pulse", "Бесконечная пульсация")}" title="${t("Pulse until stopped or out of tokens", "До остановки или исчерпания лимита или баланса")}">${t("∞ Continuous", "∞ Без конца")}</button>
              <button id="batchToggle" aria-pressed="false">${t("Quick batch", "Пакет")}<small id="batchShortcut" hidden></small></button>
            </div>
            <div id="pulseControls" hidden>
              <div id="pulseTiming">
              <div class="row"><label for="gap">${t("Gap after effect", "Пауза после реакции")}</label>
                <output id="gapValue" for="gap"></output></div>
              <input id="gap" type="range" min="1" max="10" step="1" value="2">
              <div class="row"><span id="gapScale"></span><label id="wideLabel"><input id="wideGap" type="checkbox"><span id="wideText"></span></label></div>
              </div>
              <p id="pulseInfo"></p>
              <p id="pulseCost"></p>
              <div class="row" id="pulseActions">
                <label id="countLabel">${t("Tips", "Чаевых")} <input id="pulseCount" type="number" min="2" max="100" step="1" value="5"></label>
                <label id="batchLabel" hidden>${t("Tips", "Чаевых")} <input id="batchCount" type="number" min="2" max="100" step="1" value="30"></label>
                <span id="padStartHelp" hidden></span>
                <button id="startPulse">${t("Start", "Старт")}</button>
              </div>
            </div>
            <p id="mouseHint"></p>
          </section>
          <div id="run" hidden>
            <section id="switcher" hidden>
              <p id="switchCurrent" aria-live="polite"></p>
              <div class="row">
                <button id="switchPrev"></button>
                <button id="switchNext"></button>
                <button id="switchConfirm" hidden></button>
              </div>
              <p id="switchHint"></p>
            </section>
            <progress id="progress" aria-label="${t("Steps completed", "Выполнено шагов")}" max="1" value="0"></progress>
            <p id="remaining"></p>
            <p id="padStop" hidden><span id="tiltHelp">${t("Tilt ↑ for shorter gaps, ↓ for longer. ", "Стик ↑ - пауза короче, ↓ - длиннее. ")}</span>${t("Click either stick to stop.", "Нажмите любой стик для остановки.")}</p>
            <p id="pauseHelp"></p>
          </div>
          <div id="patterns" hidden></div>
          <div id="grid"></div>
          <p id="summary"></p>
          <div class="actions" id="options"><button id="settings">${t("Profiles", "Профили")}</button><button id="devices">${t("Controllers", "Геймпады")}</button><button id="transfer">${t("Import / export", "Импорт / экспорт")}</button></div>
          <details id="help">
            <summary>${t("Controls and safety", "Управление и безопасность")}</summary>
            <p id="seriesHelp" hidden>${t("Select a row to edit. Press the D-pad or the matching face button to start. The threshold applies to the entire sequence.", "Нажмите строку для настройки. Для запуска нажмите стрелку или соответствующую правую кнопку. Порог действует на сумму всей серии.")}</p>
            <p id="singleHelp"></p>
            <p id="switchHelp"></p>
            <p id="pulseShortcut"></p>
            <p id="panelHelp"></p>
            <p id="safety">${t("Test mode spends no tokens. Esc cancels a selection. Switching browser tabs or input methods disables live tips.", "В тесте списаний нет. Esc отменяет выбор. Смена вкладки браузера или способа управления выключает отправку.")}</p>
          </details>
          <details id="updates" hidden>
            <summary>${t("Updates · ", "Обновления · ")}<strong id="edition"></strong></summary>
            <p>${t("Violentmonkey updates Stable by default. Check the version before switching channels.", "По умолчанию Violentmonkey обновляет Stable. Перед сменой канала проверьте версию.")}</p>
            <label id="betaWarning" hidden><input type="checkbox" id="allowBeta"> ${t("Show Beta link. Older builds can lack spending limits and other safeguards. Use only in test mode.", "Показать ссылку Beta. В старых версиях могут отсутствовать лимиты расходов и другие меры защиты. Используйте только тестовый режим.")}</label>
            <p>${t("To switch channels, confirm replacement in the extension and reload room tabs. Keep the script installed.", "Для смены канала подтвердите замену скрипта в расширении и обновите вкладки комнат. Не удаляйте скрипт.")}</p>
            <a id="switchChannel" target="_blank" rel="noopener noreferrer"></a>
          </details>
          <div class="actions" id="liveBar"><button id="probe">${t("Check chat", "Проверка чата")}</button><button id="arm">${t("Enable live tips", "Включить отправку")}</button></div>
          <div class="actions" id="runActions"><button id="freeze">${t("Pause", "Пауза")}</button><button id="halt">${t("Stop", "Стоп")}</button></div>
        </section>
        <section id="designer" hidden>
          <h4 id="patternKey"></h4>
          <label>${t("Name", "Название")}<input id="patternName" maxlength="32" autocomplete="off" placeholder="${t("My sequence", "Моя серия")}"></label>
          <p><label>${t("Amounts in order", "Суммы по порядку")}<textarea id="steps" rows="2" maxlength="1400" placeholder="2;5;10" spellcheck="false"></textarea></label></p>
          <p>${t("Separate amounts with semicolons. To set the delay after one step, enter ", "Разделяйте суммы точкой с запятой. Для своей паузы после шага напишите ")}<strong>5@2</strong>${t(" for 5 tokens followed by a 2-second delay.", " - 5 токенов, затем 2 секунды.")}</p>
          <div class="row">
            <label>${t("Default delay, s", "Общая пауза, с")}<input id="spacing" type="number" min="1" max="3600"></label>
            <label>${t("Repeat count", "Повторов списка")}<input id="cycles" type="number" min="1" max="100"></label>
          </div>
          <div id="estimate" aria-live="polite">
            <strong id="cost"></strong><small id="length"></small>
            <div id="flow"></div>
          </div>
          <p id="invalid" role="alert"></p>
          <p>${t("Up to 100 tips. Delays from 1 to 3600 s. Times are estimates. No delay after the last step.", "До 100 отправок. Паузы от 1 до 3600 с. Время ориентировочное. После последнего шага паузы нет.")}</p>
          <div class="actions"><button id="discard">${t("Back", "Назад")}</button><button id="erase">${t("Disable", "Отключить")}</button><button id="store">${t("Save", "Сохранить")}</button></div>
        </section>
        <section id="editor" hidden>
          <div id="toyProposal" hidden></div>
          <div class="row"><select id="list" aria-label="${t("Room profile", "Профиль комнаты")}"></select><button id="copy">${t("Copy profile", "Создать копию")}</button></div>
          <p><label>${t("Room name", "Имя комнаты")}<input id="name" maxlength="50" autocomplete="off"></label></p>
          <label>${t("Send without confirmation up to ", "Без подтверждения до ")}<input type="number" min="0" max="999999" id="limit">${t(" tokens", " ток. включительно")}</label>
          <p>${t("0 threshold = always confirm. 0 tokens = disabled. Set seconds for pulse. Changing the amount resets seconds.", "Порог 0 - подтверждать всё. Сумма 0 - отключить. Для пульсации укажите время. Изменение суммы сбрасывает время.")}</p>
          <div id="entryTitles"><span>${t("Key", "Кнопка")}</span><span>${t("Tokens", "Токены")}</span><span>${t("Effect", "Реакция")}</span><span>${t("Sec", "Сек.")}</span></div>
          <div id="entries"></div>
          <footer><div id="error" role="alert"></div>
          <div class="actions"><button id="back">${t("Back", "Назад")}</button><button id="remove">${t("Delete", "Удалить")}</button><button id="save">${t("Save", "Сохранить")}</button></div></footer>
        </section>
      </main>
      <dialog id="livePrompt" aria-labelledby="liveTitle" aria-describedby="liveTerms liveWarning">
        <div id="liveContext">
        <h3 id="liveTitle"><span id="liveQuestion"></span><span id="liveRoom"></span>?</h3>
        <div id="liveTerms"><span id="liveLimit"></span><span id="liveBudget"></span></div>
        </div>
        <p id="padPrompt" role="status" hidden></p>
        <p id="expires" hidden></p>
        <p id="liveWarning"></p>
        <p id="liveExit"></p>
        <div class="actions"><button id="cancelLive" autofocus>${t("Cancel", "Отмена")}</button><button id="confirmLive">${t("Enable", "Включить")}</button></div>
      </dialog>
      <dialog id="config" aria-labelledby="configTitle">
        <h3 id="configTitle">${t("Transfer settings", "Перенос настроек")}</h3>
        <p>${t("Exports include room names, amounts, thresholds, sequences, layout, language, session and panel settings. Keep this file private.", "Экспорт включает имена комнат, суммы, пороги, серии, раскладку, язык, настройки сеанса и панели. Храните файл в надёжном месте.")}</p>
        <div class="actions">
          <button id="exportYaml">${t("Export YAML", "Экспорт YAML")}</button>
          <input type="file" id="yamlFile" accept=".yaml,.yml" hidden>
          <button id="pickYaml">${t("Choose YAML", "Выбрать YAML")}</button>
        </div>
        <p>${t("Choose a TipPad file up to 1 MiB. Check the amounts before importing. Other rooms will be kept.", "Выберите файл TipPad до 1 МиБ. Сверьте суммы перед импортом. Остальные комнаты сохранятся.")}</p>
        <div id="preview" role="region" aria-label="${t("Import preview", "Предпросмотр импорта")}" tabindex="0"></div>
        <label id="replaceRow" hidden><input type="checkbox" id="replaceYaml">${t(" Allow profile replacement or an increase in the auto profile threshold or session limit", " Разрешить замену профилей, повышение порога автопрофилей или лимита сеанса")}</label>
        <p id="transferError" role="alert"></p>
        <div class="actions"><button id="closeYaml">${t("Close", "Закрыть")}</button><button id="applyYaml" disabled>${t("Import", "Импортировать")}</button></div>
      </dialog>`;
    const $ = (id) => root.getElementById(id);
    const main = root.querySelector("main");
    if (!demo && typeof GM_info !== "undefined" && GM_info.script?.version) {
      const version = GM_info.script.version;
      const beta = version.includes("-beta.");
      $("edition").textContent = (beta ? "Beta " : "Stable ") + version;
      const link = $("switchChannel");
      link.textContent = beta
        ? t("Switch back to Stable", "Вернуться на Stable")
        : t("Switch to Beta", "Перейти на Beta");
      link.href = beta
        ? "https://raw.githubusercontent.com/nd4y/TipPad/main/TipPad.user.js"
        : "https://raw.githubusercontent.com/nd4y/TipPad/develop/TipPad.user.js";
      $("betaWarning").hidden = beta;
      link.hidden = !beta;
      $("allowBeta").onchange = () => {
        link.hidden = !beta && !$("allowBeta").checked;
      };
      $("updates").ontoggle = () => {
        if (!beta && !$("updates").open) {
          $("allowBeta").checked = false;
          link.hidden = true;
        }
      };
      $("updates").hidden = false;
      $("updates").addEventListener("click", (event) => {
        if (!event.isTrusted || disposed || busy || room() !== name) {
          event.preventDefault();
          return;
        }
        if (live || active)
          stop(t("Live tips disabled · updates", "Отправка выключена · обновления"));
      });
    }
    const storage = "roomProfiles.v1";
    const session = sessionLock();
    let prefsControl = defaultControls,
      spent = 0,
      arming = false,
      nextRefresh = 0;
    function drawBudget() {
      const { limit } = prefsControl;
      const info =
        t("Counted ", "Учтено ") +
        tokenCount(spent) +
        " · " +
        (limit
          ? t("Remaining ", "Осталось ") + Math.max(0, limit - spent) + t(" of ", " из ") + limit
          : t("No limit", "Без лимита"));
      if ($("budget").textContent !== info) $("budget").textContent = info;
      $("budget").classList.toggle("exhausted", !!limit && spent >= limit);
      if ($("meter").textContent !== info) $("meter").textContent = info;
    }
    function refreshBudget() {
      prefsControl = loadControls();
      spent = readSpend();
      drawBudget();
    }
    function checkBudget(amount = 0) {
      session.check();
      if (!live || readSpend() !== spent || !unchanged())
        throw Error(
          t("Settings or session total changed", "Изменились настройки или счётчик сеанса"),
        );
      if (amount && prefsControl.limit && spent + amount > prefsControl.limit)
        throw Error(
          t("Session limit exceeded · remaining ", "Превышен лимит сеанса · осталось ") +
            tokenCount(Math.max(0, prefsControl.limit - spent)),
        );
    }
    // Store only the room, amount and time. A tab reload or mode switch must not
    // bypass confirmation. A matching balance change never refunds the budget.
    function attempts() {
      const records = GM_getValue(attemptsKey, []);
      if (
        !Array.isArray(records) ||
        records.length > 128 ||
        records.some(
          (r) =>
            !Array.isArray(r) ||
            r.length !== 3 ||
            !roomOK(r[0]) ||
            !whole(r[1], 999999) ||
            !Number.isSafeInteger(r[2]) ||
            r[2] <= 0,
        )
      )
        throw Error(t("Cannot verify recent attempts", "Не удалось проверить последние попытки"));
      return records;
    }
    const recent = (r) => Date.now() - r[2] < 60000;
    // The site exposes a shared balance, not a transaction ID. An earlier
    // debit could otherwise be mistaken for the first receipt of a new run.
    const holdMessage = t(
      "Unconfirmed tip. Check your balance. Sequences on hold",
      "Списание не подтверждено. Проверьте баланс. Серии заблокированы",
    );
    function holdSeconds() {
      const last = attempts()
        .filter(recent)
        .reduce((max, r) => Math.max(max, r[2]), 0);
      return last ? Math.max(1, Math.ceil((last + 60000 - Date.now()) / 1000)) : 0;
    }
    function sequenceHold() {
      checkSingleBalance();
      return holdSeconds() ? holdMessage : "";
    }
    function repeatWarning(tip, currentAttempt) {
      if (!live || (prefsControl.limit && spent + tip.amount > prefsControl.limit)) return "";
      const match = attempts()
        .reverse()
        .find(
          (r) =>
            r[0] === name &&
            recent(r) &&
            !(currentAttempt && r[1] === currentAttempt[1] && r[2] === currentAttempt[2]) &&
            (tip.steps ? tip.steps.some((step) => step.amount === r[1]) : tip.amount === r[1]),
        );
      if (!match) return "";
      const ago = Math.max(0, Math.floor((Date.now() - match[2]) / 1000));
      return (
        t("Unconfirmed ", "Не подтверждено ") +
        tokenCount(match[1]) +
        " · " +
        ago +
        t(
          " s ago. Check the balance before repeating. ",
          " с назад. Проверьте баланс перед повтором. ",
        )
      );
    }
    const historyChanged = t(
      "Tip history changed. Live tips disabled.",
      "История попыток изменилась. Отправка выключена.",
    );
    let receipt;
    function matchedAttempt(record) {
      session.check();
      const before = attempts();
      // Only an isolated attempt can ever be matched. A delayed storage
      // update must not clear a warning or advance an in-flight series.
      if (before.length !== 1 || before[0].some((value, i) => value !== record[i]))
        throw Error(historyChanged);
      // Only the balance check is being recorded. Spend is already counted.
      saveConfig([[attemptsKey, [], before]], (restored) =>
        restored
          ? t(
              "Balance check not saved. Attempt still counted.",
              "Результат проверки баланса не сохранён. Попытка учтена.",
            )
          : t(
              "Tip history may be incomplete. Attempt still counted.",
              "История попыток может быть неполной. Сумма учтена.",
            ),
      );
    }
    function checkSingleBalance() {
      if (!receipt) return;
      if (
        !live ||
        receipt.epoch !== epoch ||
        Date.now() - receipt.record[2] > 5000 ||
        !focused() ||
        !receiver(name) ||
        runningAutoTip(name)
      ) {
        receipt = null;
        return;
      }
      let current;
      try {
        current = balance();
      } catch {
        receipt = null;
        return;
      }
      if (current === receipt.before) return;
      const { before, record } = receipt;
      receipt = null;
      if (current === before - record[1]) matchedAttempt(record);
    }
    // Reserve and record immediately before a click. Neither a clear composer
    // nor an exception can establish that the attempted tip cost nothing.
    function accountAttempt(amount, { single = false, approved = false } = {}) {
      checkBudget(amount);
      receipt = null;
      const history = attempts();
      const next = history.filter(recent);
      if (next.length >= 128)
        throw Error(t("Wait before trying again", "Подождите перед повтором"));
      // Recheck after drafting. A new pending attempt blocks a series, or
      // a repeat that did not have approval when the draft was started.
      if (next.length && !single) throw Error(historyChanged);
      if (!approved && next.some(([room, n]) => room === name && n === amount))
        throw Error(historyChanged);
      if (!Number.isSafeInteger(spent + amount))
        throw Error(t("Invalid total", "Некорректный итог"));
      let before;
      if (single && !next.length) {
        try {
          if (!runningAutoTip(name)) before = balance();
        } catch {
          /* A repeat will require confirmation. */
        }
      }
      const record = [name, amount, Date.now()];
      next.push(record);
      saveConfig(
        [
          [attemptsKey, next, history],
          [spendKey, spent + amount, spent],
        ],
        (restored) =>
          restored
            ? t(
                "Could not record tip. Session total unchanged.",
                "Не удалось записать попытку. Сумма за сеанс не изменилась.",
              )
            : t(
                "Write failed. Check your session total and balance before continuing.",
                "Ошибка записи. Перед продолжением проверьте сумму за сеанс и баланс.",
              ),
      );
      spent += amount;
      drawBudget();
      return { record, before };
    }
    function reportAttempt(message) {
      if (live && prefsControl.limit && spent >= prefsControl.limit)
        stop(
          t(
            "Session limit reached · live tips disabled. ",
            "Лимит исчерпан · отправка выключена. ",
          ) + message,
        );
      else status(message);
      cooldown = performance.now() + 800;
    }
    const layoutKey = "buttonLayout.v1";
    let choice = preference(GM_getValue(layoutKey, "auto"));
    let layout = chooseLayout(choice);
    const controls = [...$("layouts").querySelectorAll("button")];
    const load = (autoLimit = readAutoLimit()) => {
      const stored = GM_getValue(storage, []);
      if (
        !Array.isArray(stored) ||
        stored.some((x) => !Array.isArray(x) || !roomOK(x[0]) || !valid(x[1]) || x[1].vibe)
      )
        throw Error(
          t("Invalid profiles. Live tips are blocked", "Ошибка профилей. Отправка заблокирована"),
        );
      const result = new Map(stored);
      if (!result.has(starter)) result.set(starter, { limit: 15, slots: original });
      if (!demo)
        for (const [key, entry] of cachedRooms()) {
          if (!result.has(key)) result.set(key, automaticProfile(entry, autoLimit));
        }
      return result;
    };
    let profiles,
      profile,
      machine,
      padKey,
      live = false,
      busy = false,
      epoch = 0,
      lastFrame = 0;
    let disposed = false,
      cooldown = 0,
      snapshot,
      widgetSeen = false;
    let series = false,
      padPulse = false,
      mouse = false,
      pulse = false,
      infinite = false,
      batch = false,
      selected,
      mouseMenu,
      gapRatio = 0.2,
      carriedTicks = 0,
      active = null,
      editingSlot = 0,
      stoppedRun = false;
    const gesture = panelGesture();
    const activation = activationGesture();
    const pulseChord = activationGesture(true);
    const stick = pulseStick();
    const prompt = $("livePrompt");
    let resolvePrompt, padConfirmation, promptTimer, paymentDeadline;
    const notice = $("notice");
    let noticeUntil = 0,
      transitioned = false;
    const focused = () =>
      !document.hidden &&
      document.hasFocus() &&
      room() === name &&
      host.isConnected &&
      view.controlsReady(live && (busy || machine?.pending));
    // The main panel can be scrolled between the sticky header and
    // action bar. Bring a gamepad request into that space before accepting it.
    function priceVisible(reveal = false) {
      if (main.hidden) return view.hiddenPanel() && view.controlsReady(true);
      const line = $("status");
      if (!visible(line)) return false;
      const bounds = main.getBoundingClientRect();
      const scale = bounds.width / main.offsetWidth;
      const top = Math.max(
        0,
        root.querySelector("header").getBoundingClientRect().bottom + 6 * scale,
      );
      const bar = $(active ? "runActions" : "liveBar").getBoundingClientRect();
      const bottom = Math.min(
        innerHeight,
        bounds.bottom,
        bar.height ? bar.top - 6 * scale : bounds.bottom,
      );
      const box = line.getBoundingClientRect();
      const inside = (rect) => rect.top >= top - 1 && rect.bottom <= bottom + 1;
      if (inside(box)) return true;
      if (reveal && scale > 0 && box.height <= bottom - top + 2) {
        main.scrollTop += (box.top - top) / scale;
        return inside(line.getBoundingClientRect());
      }
      return false;
    }
    const clippedPrice = t(
      "Cancelled · enlarge the panel to see the full amount",
      "Отменено · увеличьте область просмотра, чтобы видеть всю сумму",
    );
    // Keep the changing digits out of the live region's announcements.
    // Replacing the status detaches the timer and ends its updates.
    const holdTimer = document.createElement("span");
    holdTimer.setAttribute("aria-hidden", "true");
    function refreshHold() {
      if (!holdTimer.isConnected) return;
      const seconds = holdSeconds();
      if (seconds) {
        const text = " · ≤ " + durationText(seconds);
        if (holdTimer.textContent !== text) holdTimer.textContent = text;
        return;
      }
      const done = t(
        "Wait over. Check your balance before starting again.",
        "Ожидание завершено. Проверьте баланс перед новым запуском.",
      );
      $("status").textContent = done;
      // Do not reopen a dismissed fullscreen notice or extend its lifetime.
      if (!notice.hidden && $("noticeText").textContent === holdMessage)
        $("noticeText").textContent = done;
    }
    function status(message, sec) {
      const text = message + (sec ? " · " + sec + t(" s", " с") : "");
      if ($("status").textContent !== text) $("status").textContent = text;
      if (text === holdMessage) {
        holdTimer.textContent = "";
        $("status").append(holdTimer);
      }
      if (!main.hidden && (machine?.pending || active?.change?.button != null)) priceVisible(true);
      if (!main.hidden || !document.fullscreenElement) return;
      const heading =
        (live ? t("LIVE", "ТОКЕНЫ") : t("TEST", "ТЕСТ")) +
        " · " +
        name +
        (padPulse ? t(" · PULSE", " · ПУЛЬСАЦИЯ") : series ? t(" · SEQUENCES", " · СЕРИИ") : "") +
        (live && prefsControl.limit
          ? t(" · remaining ", " · осталось ") + Math.max(0, prefsControl.limit - spent)
          : "");
      if ($("noticeMode").textContent !== heading) $("noticeMode").textContent = heading;
      if ($("noticeText").textContent !== text) $("noticeText").textContent = text;
      notice.classList.toggle("live", live);
      notice.hidden = false;
      noticeUntil = performance.now() + 2600;
    }
    function stop(message, keepLive = false) {
      ++epoch;
      pulseChord.reset();
      stick.reset();
      activation.reset();
      finishPrompt(false);
      const wasLive = live;
      live = live && keepLive === true;
      if (wasLive && !live) {
        session.release();
        signal("stop");
      }
      gesture.reset();
      machine?.reset();
      if (active) {
        stoppedRun = true;
        if (message)
          message +=
            t(" · steps ", " · шагов ") +
            active.done +
            (active.tip.infinite
              ? " · " + tokenCount(active.spent)
              : "/" + active.tip.steps.length) +
            (active.awaiting
              ? t(" · check the last charge", " · проверьте последнее списание")
              : "");
        active = null;
        $("run").hidden = true;
      }
      main.classList.remove("running");
      main.classList.toggle("live", live);
      $("mode").textContent = live ? t("LIVE", "ТОКЕНЫ") : t("TEST", "ТЕСТ");
      $("arm").textContent = live
        ? t("Disable live tips", "Выключить отправку")
        : t("Enable live tips", "Включить отправку");
      if (message) {
        status(message);
        if (wasLive && !main.hidden && !$("panel").hidden) priceVisible(true);
      }
    }
    function fullscreenChanged() {
      transitioned = true;
      if (mouse && view.hiddenPanel())
        return stop(t("Mouse controls hidden · test mode", "Мышь недоступна · включён тест"));
      // Invalidate unfinished gestures and async work. Never resume a series
      // or re-arm a session that was already stopped.
      if (busy && (!active || active.sending || active.awaiting)) {
        stop(
          t(
            "Sending stopped · check chat and balance",
            "Отправка остановлена · проверьте чат и баланс",
          ),
        );
        return;
      }
      const action = active
        ? t("Sequence stopped", "Серия остановлена")
        : machine?.pending
          ? t("Selection cancelled", "Выбор отменён")
          : padPulse
            ? t("Pulse", "Пульсация")
            : series
              ? t("Sequences", "Серии")
              : t("Single tips", "Одиночные чаевые");
      stop(
        action +
          (live
            ? t(" · live tips enabled", " · отправка включена")
            : t(" · no charge", " · без списаний")),
        true,
      );
    }
    function labelEditor() {
      $("entries")
        .querySelectorAll("h4")
        .forEach((el, i) => (el.textContent = layout.banks[i]));
      $("entries")
        .querySelectorAll(".entry")
        .forEach((row, i) => {
          row.firstChild.textContent = layout.keys[i % 4];
          const [num, desc, duration] = row.querySelectorAll("input");
          num.ariaLabel =
            layout.banks[Math.floor(i / 4)] + " " + layout.keys[i % 4] + t(", tokens", ", токены");
          desc.ariaLabel = t("Label for ", "Название для ") + num.ariaLabel;
          duration.ariaLabel =
            t("Duration in seconds for ", "Длительность в секундах для ") +
            layout.keys[i % 4] +
            " · " +
            layout.banks[Math.floor(i / 4)];
        });
    }
    function labelGrid() {
      const labels = ["", ...layout.keys, ...layout.rows];
      $("grid")
        .querySelectorAll("b")
        .forEach((node, i) => (node.textContent = labels[i]));
    }
    function refreshLabels() {
      main.classList.toggle("dual", layout.type === "both");
      for (const button of controls) {
        button.setAttribute("aria-pressed", String(choice === button.dataset.layout));
      }
      $("singleHelp").textContent =
        t(
          "Use the D-pad on the left or these buttons on the right · ",
          "Слева используйте крестовину, справа - ",
        ) +
        layout.faces +
        t(
          ". For the other rows, first hold the bumper or fully press the trigger on the same side.",
          ". Для следующих строк сначала зажмите верхнюю кнопку или полностью выжмите курок на той же стороне.",
        );
      $("switchHelp").textContent =
        t("Hold ", "Удерживайте ") +
        layout.sticks +
        t(" for 0.8 s to switch modes.", " 0,8 с для смены режима.");
      const combo = (i) => layout.buttons[i] + " + " + layout.buttons[i + 6];
      const sides = combo(4) + t(" or ", " или ") + combo(5);
      const key = layout.buttons;
      $("pulseShortcut").textContent =
        t("Pulse · ", "Пульсация · ") +
        key[6] +
        " + " +
        key[10] +
        " / " +
        key[7] +
        " + " +
        key[11] +
        t(" · 0.8 s", " · 0,8 с");
      $("padStartHelp").textContent = "↓ / " + key[0] + t(" · Start", " · Старт");
      $("padEffect").textContent = "← → / " + key[2] + " " + key[1] + t(" · Effect", " · Реакция");
      $("padCount").textContent =
        "↑ / " + key[3] + t(" · Count · 0.8 s → ∞", " · Число · 0,8 с → ∞");
      $("batchShortcut").textContent = "→ / " + key[1] + t(" · 0.8 s", " · 0,8 с");
      $("panelHelp").textContent =
        (demo || name === starter
          ? ""
          : t(
              "To enable live tips, hold " + sides + " for 1.2 s. ",
              "Для включения отправки держите " + sides + " 1,2 с. ",
            )) +
        t(
          "Double-click " + layout.sticks + " to collapse or expand the panel.",
          "Свернуть или развернуть панель - дважды нажмите " + layout.sticks + ".",
        );
      $("pauseHelp").textContent =
        t("Press ", "") +
        layout.banks[1] +
        t(
          " to pause or resume. Click either stick or press Esc to stop.",
          " - пауза и продолжение. Нажмите стик или Esc для остановки.",
        );
      labelGrid();
      labelEditor();
      $("patterns")
        .querySelectorAll(".card b")
        .forEach((el, i) => (el.textContent = layout.keys[i]));
      $("patternKey").textContent = layout.keys[editingSlot] + " · " + name;
    }
    for (const button of controls) {
      // Stopping a run moves the panel. Apply the choice before the pointer leaves the button.
      const applyChoice = (e) => {
        if (!e.isTrusted || disposed || room() !== name) return;
        if (!stoppedRun || live || arming || active)
          stop(t("Test · release the controller buttons", "Тест · отпустите кнопки геймпада"));
        else machine?.reset();
        choice = preference(button.dataset.layout);
        layout = chooseLayout(choice, readPad()?.id);
        refreshLabels();
        try {
          GM_setValue(layoutKey, choice);
        } catch {
          if (!stoppedRun)
            status(
              t(
                "Button labels only apply to this tab",
                "Обозначения выбраны только для этой вкладки",
              ),
            );
        }
      };
      button.addEventListener("pointerdown", (e) => {
        if (e.isPrimary && e.button === 0) applyChoice(e);
      });
      button.addEventListener("click", (e) => {
        if (e.detail === 0) applyChoice(e); // keyboard and assistive activation
      });
    }
    function selectMode(next, withPulse = false) {
      if (!profile || busy || active) return;
      if (arming && !live) stop(t("Activation cancelled", "Включение отменено"));
      if (!withPulse) batch = false;
      padPulse = withPulse;
      pulseChord.reset();
      stick.reset();
      main.classList.toggle("padPulse", padPulse);
      $("padPulseTab").setAttribute("aria-pressed", String(padPulse));
      $("mousePane").hidden = !mouse && !padPulse;
      $("mousePane").setAttribute("aria-labelledby", padPulse ? "padPulseTab" : "mouseTab");
      $("padGuide").hidden = $("padStartHelp").hidden = $("padStop").hidden = !padPulse;
      for (const field of [count, batchCount]) {
        field.readOnly = padPulse;
        field.tabIndex = padPulse ? -1 : 0;
      }
      if (padPulse && (!whole(batchCount.valueAsNumber, 100) || batchCount.valueAsNumber < 2))
        batchCount.value = 30;
      if (padPulse && (!whole(count.valueAsNumber, 100) || count.valueAsNumber < 2))
        count.value = 5;
      mouseMenu = null;
      drawReactionButtons();
      toggleToys(false);
      series = next;
      stoppedRun = false;
      $("singleTab").setAttribute("aria-pressed", String(!series && !mouse && !padPulse));
      $("seriesTab").setAttribute("aria-pressed", String(series));
      $("patterns").hidden = $("seriesHelp").hidden = !series;
      $("grid").hidden = $("singleHelp").hidden = series || padPulse;
      const plans = series ? patternsFor(profile, name).map((item) => item && plan(item)) : null;
      machine = controller(
        { ...profile, plans, pulseAction: padPulse ? padAction : null },
        submit,
        status,
        () => {
          if ($("toys").hidden) selectMode(!series);
        },
        () => layout,
        signal,
        repeatWarning,
        (tip) => {
          if (!live) return ""; // Practice never uses the account balance.
          try {
            checkBudget(tip.amount);
            return sequenceHold();
          } catch (e) {
            stop(e.message);
            return e.message;
          }
        },
      );
      $("patterns").replaceChildren();
      plans?.forEach((tip, i) => {
        const card = document.createElement("button");
        card.className = "card";
        card.innerHTML = "<b></b><span></span><i></i>";
        card.firstChild.textContent = layout.keys[i];
        const title = card.children[1];
        title.textContent = tip ? tip.label : t("Set up sequence", "Настроить серию");
        if (tip) {
          const small = document.createElement("small");
          const preview = tip.steps
            .slice(0, 5)
            .map((s) => s.amount)
            .join(" › ");
          small.textContent =
            preview +
            (tip.steps.length > 5 ? " …" : "") +
            " · " +
            tipCount(tip.steps.length) +
            " · " +
            durationText(tip.duration);
          title.append(small);
          card.lastChild.textContent = tokenCount(tip.amount);
          card.lastChild.classList.toggle("ask", tip.amount > profile.limit);
        } else card.lastChild.textContent = "+";
        card.onclick = (e) => {
          if (e.isTrusted && !busy && !disposed && room() === name) design(i);
        };
        $("patterns").append(card);
      });
      if (padPulse) return showPulse();
      status(
        (live ? t("LIVE", "ТОКЕНЫ") : t("Test", "Тест")) +
          (series
            ? t(" · choose a sequence on the controller", " · выберите серию на геймпаде")
            : t(" · single tips", " · одиночные чаевые")),
      );
    }
    function render(keepToys = !$("toys").hidden) {
      renderProfile();
      if (keepToys) toggleToys(true);
    }
    function renderProfile() {
      stop();
      $("setupRoom").hidden = true;
      $("padPulseTab").hidden = true;
      mouseMenu = null;
      $("autoProfile").hidden = true;
      profile = undefined;
      machine = null;
      $("room").textContent = name;
      $("arm").disabled = $("probe").disabled = true;
      $("grid").replaceChildren();
      $("patterns").replaceChildren();
      $("patterns").hidden =
        $("seriesHelp").hidden =
        $("singleTab").hidden =
        $("seriesTab").hidden =
        $("switchHelp").hidden =
        $("singleHelp").hidden =
          true;
      toggleToys(false);
      $("tabs").hidden = false;
      $("summary").textContent = "";
      try {
        profiles = load();
      } catch (e) {
        status(e.message);
        return;
      }
      profile = profiles.get(name);
      $("setupRoom").hidden = !!profile || demo;
      $("autoProfile").hidden = !profile?.vibe;
      if (!profile) {
        padPulse = false;
        main.classList.remove("padPulse");
        $("padPulseTab").setAttribute("aria-pressed", "false");
        $("mousePane").hidden = !mouse;
        $("padGuide").hidden = $("padStartHelp").hidden = $("padStop").hidden = true;
        batch = false;
        count.readOnly = batchCount.readOnly = false;
        count.tabIndex = batchCount.tabIndex = 0;
        status(
          t(
            "No profile for this room. Open Toys to read a menu or create a profile.",
            "Нет профиля для этой комнаты. Откройте «Игрушки» для чтения меню или создайте профиль.",
          ),
        );
        return;
      }
      $("singleTab").hidden = $("seriesTab").hidden = $("switchHelp").hidden = false;
      selectMode(series, padPulse);
      const cell = (tag, text, cls = "") => {
        const node = document.createElement(tag);
        node.textContent = text;
        node.className = cls;
        $("grid").append(node);
        return node;
      };
      ["", ...layout.keys].forEach(() => cell("b", ""));
      profile.slots.forEach(([amount, label, seconds], i) => {
        if (!(i % 4)) cell("b", "");
        const button = cell(
          "span",
          amount || "–",
          !amount ? "off" : amount > profile.limit ? "ask" : "free",
        );
        button.title =
          label +
          (seconds ? " · " + seconds + t(" s", " с") : "") +
          (amount > profile.limit ? t(" · confirm", " · с подтверждением") : "");
      });
      labelGrid();
      $("summary").textContent = profile.limit
        ? t("Tips up to ", "До ") +
          tokenCount(profile.limit) +
          t(
            " without confirmation in LIVE. A lock marks higher amounts.",
            " включительно без подтверждения при отправке. Замок - для больших сумм.",
          )
        : t("All amounts require confirmation.", "Все суммы требуют подтверждения.");
      $("probe").disabled = false;
      if (mouse) mouseStatus();
      else if (!series && !padPulse)
        status(t("Test · press a controller button", "Тест · нажмите кнопку геймпада"));
    }

    let dirtyEditor = false;
    for (const id of ["editor", "designer"])
      $(id).addEventListener("input", () => {
        dirtyEditor = true;
      });
    function edit(key, copy = false) {
      dirtyEditor = false;
      const p = draft?.proposal || profiles.get(key) || { limit: 0, slots: original };
      $("error").textContent = "";
      $("name").readOnly = !copy;
      $("name").value = copy ? (profiles.has(name) ? "" : name) : key;
      $("remove").disabled = copy || key === starter;
      $("limit").value = p.limit;
      $("entries").replaceChildren();
      p.slots.forEach(([amount, label, seconds], i) => {
        if (i % 4 === 0) {
          const title = document.createElement("h4");
          title.textContent = layout.banks[i / 4];
          $("entries").append(title);
        }
        const row = document.createElement("div");
        row.className = "entry";
        row.innerHTML =
          '<b></b><input type="number" min="0" max="999999"><input maxlength="40"><input type="number" min="0" max="86400" class="duration">';
        const [num, desc, duration] = row.querySelectorAll("input");
        num.value = amount;
        desc.value = label;
        duration.value = seconds;
        // Keep edits local to this row and price, including while the
        // user clears and retypes the amount. New prices start at zero.
        const times = new Map([[amount, String(seconds)]]);
        duration.oninput = () => {
          if (validLimit(num.valueAsNumber)) times.set(num.valueAsNumber, duration.value);
        };
        num.oninput = () => {
          duration.value = times.get(num.valueAsNumber) ?? "0";
        };
        $("entries").append(row);
      });
      labelEditor();
      main.scrollTop = 0;
      $("entries").scrollTop = 0;
      $(copy ? "name" : draft ? "limit" : "list").focus({ preventScroll: true });
    }
    function closeEditor(saved = false) {
      const designOpen = !$("designer").hidden;
      const goBack = !saved && !$("toys").hidden;
      draft = null;
      $("toyProposal").hidden = true;
      $("list").closest(".row").hidden = $("remove").hidden = false;
      $("editor").hidden = $("designer").hidden = true;
      $("view").hidden = $("compact").hidden = $("collapse").hidden = false;
      main.classList.toggle("compact", $("compact").getAttribute("aria-pressed") === "true");
      $("panel").hidden = false;
      render(goBack);
      const backTo = goBack
        ? $("toyCreate")
        : designOpen
          ? $("patterns").children[editingSlot]
          : !$("setupRoom").hidden
            ? $("setupRoom")
            : $("settings");
      const fallback = $(goBack ? "toysTab" : mouse ? "mouseTab" : "padTab");
      (backTo && !backTo.disabled && visible(backTo) ? backTo : fallback).focus();
    }
    function write(key, p) {
      try {
        const latest = load();
        if (
          JSON.stringify(manualEntries(latest)) !== JSON.stringify(manualEntries(profiles)) ||
          JSON.stringify(latest.get(key)) !== JSON.stringify(profiles.get(key))
        )
          throw Error(
            t(
              "Profiles changed in another tab. Reopen settings.",
              "Профили изменены в другой вкладке. Откройте настройки заново.",
            ),
          );
        const updates = [];
        if (p) {
          latest.set(key, p);
          configFile({ ...snapshotConfig(), profiles: latest });
        } else {
          if (!demo && cachedRooms().has(key)) updates.push(roomUpdate(key, null));
          latest.delete(key);
        }
        updates.push([storage, manualEntries(latest), GM_getValue(storage, [])]);
        saveConfig(updates);
        if (!p && !demo) {
          ignoredRooms.add(key);
          if (key === name) {
            cached = recentMenu = undefined;
            candidate = "";
          }
        }
        if (draft || (key === name && !p)) {
          changed = false;
          $("menuChanges").hidden = true;
        }
        closeEditor(true);
      } catch (e) {
        $($("designer").hidden ? "error" : "invalid").textContent = e.message;
      }
    }
    const click = (id, fn) =>
      $(id).addEventListener("click", (e) => {
        if (e.isTrusted && !disposed && room() === name) fn();
      });
    const readChatMenu = chatReader(name);
    let manualRules = demo
        ? menuRules(parseMenu("2 | Low | 1 s;5 | Medium | 5 s;20 | High | 10 s"))
        : undefined,
      rules = [],
      menuId = "",
      lastTable = "",
      lastAutomatic = "",
      changed = false;
    let estimated,
      lastDevice = "",
      wasOnline = false,
      sourceKind = "",
      draft;
    function toggleToys(open) {
      main.classList.toggle("browsing", open);
      $("toys").hidden = !open;
      $("padTab").setAttribute("aria-pressed", String(!open && !mouse));
      $("mouseTab").setAttribute("aria-pressed", String(mouse));
      $("toysTab").setAttribute("aria-pressed", String(open));
      $("padModes").hidden = open || mouse || !profile;
      $("mouseModes").hidden = !mouse;
      $("singleTab").setAttribute("aria-pressed", String(!series && !open && !mouse && !padPulse));
      if (!open) $("toyPaste").open = false;
    }
    click("dismissMenu", () => {
      $("menuChanges").hidden = true;
      changed = false;
      refreshToys();
    });
    const conflictMessage = t(
      "VibeMate Auto Tip · live sequences blocked",
      "VibeMate Auto Tip · отправка серий заблокирована",
    );
    function displayAutoTip(plan) {
      const bar = $("autoTipWarning");
      bar.hidden = !plan;
      if (!plan) return;
      receipt = null;
      const message =
        conflictMessage +
        (plan.remaining === undefined
          ? ""
          : t("\nSent ", "\nОтправлено ") +
            tokenCount(plan.sent) +
            t(" · Remaining ", " · Осталось ") +
            tokenCount(plan.remaining));
      if (bar.textContent !== message) bar.textContent = message;
      if (active?.real) stop(conflictMessage);
    }
    function checkAutoTip() {
      const plan = runningAutoTip(name);
      if (!plan) return;
      displayAutoTip(plan);
      throw Error(conflictMessage);
    }
    function compareMenus(before, after, mapped = false) {
      if (!before || JSON.stringify(before) === JSON.stringify(after)) return;
      const describeRow = (slot) =>
        slot
          ? tokenCount(slot[0]) + " · " + slot[1] + (slot[2] ? " · " + durationText(slot[2]) : "")
          : "–";
      const diff = [];
      for (let i = 0; i < Math.max(before.length, after.length); i++) {
        if (JSON.stringify(before[i]) === JSON.stringify(after[i])) continue;
        const line = document.createElement("div");
        if (mapped && i < 12) {
          const key = document.createElement("b");
          key.textContent =
            (i < 4 ? "" : layout.rows[Math.floor(i / 4)] + " + ") + layout.keys[i % 4];
          line.append(key, " ");
        }
        line.append(describeRow(before[i]) + " → " + describeRow(after[i]));
        diff.push(line);
      }
      if (!diff.length) return;
      $("menuDiff").replaceChildren(...diff);
      $("menuDiff").scrollTop = 0;
      $("menuChanges").hidden = false;
    }
    // A separate input mode prevents a connected controller from confirming
    // or starting another payment while the pointer is in use.
    function switchMouse(on) {
      if (busy || (arming && !live) || mouse === on) return;
      stop();
      batch = false;
      mouse = on;
      if (!on) status(t("Test · controller mode", "Тест · управление геймпадом"));
      padKey = undefined;
      main.classList.toggle("mouse", on);
      $("mousePane").hidden = !on;
      toggleToys(false);
      if (!on) return;
      if (profile) selectMode(false);
      mouseMenu = null;
      refreshToys();
      mouseStatus();
    }
    function mouseStatus() {
      status(
        (live ? t("LIVE", "ТОКЕНЫ") : t("Test", "Тест")) +
          " · " +
          (!rules.length
            ? t("Open Toys to add a menu", "Добавьте меню в «Игрушках»")
            : pulse
              ? selected && batch
                ? selected.label + " · " + t("Quick batch", "Пакет")
                : selected && infinite
                  ? selected.label + " · " + continuousCost(selected.amount)
                  : selected
                    ? selected.label +
                      " · " +
                      tokenCount(selected.amount) +
                      " · " +
                      secondsText(selected.seconds)
                    : t("Choose a timed effect", "Выберите реакцию с таймером")
              : live
                ? t("Click an amount to tip", "Нажмите сумму для отправки")
                : t("Click an amount to preview", "Нажмите сумму для проверки")),
      );
    }
    click("mouseTab", () => switchMouse(true));
    click("padTab", () => {
      if (busy || active || (arming && !live) || (!mouse && $("toys").hidden)) return;
      if (mouse) switchMouse(false);
      else stop();
      if (profile) selectMode(false);
      else {
        toggleToys(false);
        status(t("No profile for this room", "Нет профиля для этой комнаты"));
      }
    });
    for (const [tab, next] of [
      ["onceTab", false],
      ["pulseTab", true],
    ])
      click(tab, () => {
        if (!mouse || busy || (arming && !live) || pulse === next) return;
        pulse = next;
        batch = false;
        mouseMenu = null;
        drawReactionButtons();
        mouseStatus();
      });
    const gap = $("gap"),
      wide = $("wideGap"),
      count = $("pulseCount"),
      batchCount = $("batchCount");
    const countField = () => (batch ? batchCount : count);
    const numeric = (n) => String(Number(n.toFixed(1))).replace(".", t(".", ","));
    const secondsText = (n) => numeric(n) + t(" s", " с");
    // All scheduling uses integer milliseconds. Scale the gap with a new
    // reaction, while preserving the absolute value when expanding the range.
    function updatePulse() {
      const shown = (padPulse || (mouse && pulse)) && !!selected;
      $("pulseControls").hidden = !shown;
      $("pulseModes").hidden = !shown;
      $("pulseTimed").setAttribute("aria-pressed", String(!batch && !infinite));
      $("batchShortcut").hidden = !padPulse;
      $("batchToggle").setAttribute("aria-pressed", String(batch));
      if (!shown) return;
      const { amount, seconds } = selected;
      $("pulseTiming").hidden = $("tiltHelp").hidden = batch;
      $("pulseInfinite").setAttribute("aria-pressed", String(infinite));
      $("countLabel").hidden = infinite || batch;
      $("batchLabel").hidden = !batch;
      const n = countField().valueAsNumber;
      const valid = infinite || (whole(n, 100) && n >= 2);
      $("startPulse").disabled = !valid;
      const invalid = t("Choose 2-100 tips", "Выберите от 2 до 100 чаевых");
      if (batch) {
        $("pulseInfo").textContent = t(
          "Each tip waits for the balance update only.",
          "Следующие чаевые - после сверки баланса.",
        );
        $("pulseCost").textContent = valid
          ? n +
            " × " +
            amount +
            " = " +
            tokenCount(amount * n) +
            t(" · confirm", " · с подтверждением")
          : invalid;
        return;
      }
      const fine = Math.min(60, seconds);
      // A long gap carried from a longer reaction must fit the slider.
      const extended = Math.max(Math.min(300, seconds * 5), carriedTicks / 10);
      gap.max = (wide.checked ? extended : fine) * 10;
      gap.value = Math.max(1, Math.round(seconds * gapRatio * 10));
      const rest = gap.valueAsNumber / 10;
      const cycle = seconds + rest;
      $("gapValue").textContent = secondsText(rest);
      gap.setAttribute("aria-valuetext", secondsText(rest));
      $("gapScale").textContent = numeric(0.1) + " - " + secondsText(Number(gap.max) / 10);
      $("wideText").textContent = t("Up to ", "До ") + secondsText(extended);
      $("pulseInfo").textContent =
        secondsText(seconds) +
        " + " +
        secondsText(rest) +
        " = " +
        secondsText(cycle) +
        " · ≈ " +
        numeric((60 * amount) / cycle) +
        t(" tk/min", " ток/мин");
      $("pulseCost").textContent = infinite
        ? continuousCost(amount) +
          t(" · Until stopped or limit reached", " · До остановки или лимита")
        : valid
          ? amount +
            " × " +
            n +
            " = " +
            tokenCount(amount * n) +
            (amount * n > (profile?.limit ?? 0) ? t(" · confirm", " · с подтверждением") : "")
          : invalid;
      if (active?.tip.pulse && active.sentAt !== undefined && !active.sending) {
        const previous = active.interval;
        active.interval = pulseInterval(active.lastSeconds);
        // Keep a signed remainder while tuning a paused run. Restoring
        // the old gap must restore its deadline. Resume applies the floor.
        if (active.paused) active.left += active.interval - previous;
        else active.due += active.interval - previous;
      }
    }
    const pulseInterval = (seconds = selected.seconds) => seconds * 1000 + gap.valueAsNumber * 100;
    gap.oninput = (e) => {
      if (!e.isTrusted || !selected) return;
      gapRatio = gap.valueAsNumber / (10 * selected.seconds);
      updatePulse();
    };
    wide.oninput = (e) => {
      if (!e.isTrusted || !selected) return;
      if (!wide.checked) gapRatio = Math.min(1, gapRatio);
      updatePulse();
    };
    count.oninput = batchCount.oninput = updatePulse;
    const noTimedEffect = t(
      "Choose a room with timed effects",
      "Нужны реакции с фиксированным временем",
    );
    const gapText = () => t("Gap ", "Пауза ") + secondsText(gap.valueAsNumber / 10);
    function showPulse() {
      if (!selected) return status(noTimedEffect);
      if (batch)
        return status(
          selected.label + " · " + batchCost(selected.amount, batchCount.valueAsNumber),
        );
      status(
        selected.label +
          " · " +
          (infinite
            ? continuousCost(selected.amount)
            : selected.amount +
              " × " +
              count.valueAsNumber +
              " = " +
              tokenCount(selected.amount * count.valueAsNumber)) +
          " · " +
          gapText(),
      );
    }
    function togglePulseMode(quick) {
      if (!selected || active || busy || machine?.pending || resolvePrompt) return;
      batch = quick && !batch;
      infinite = !quick && !infinite;
      mouseMenu = null;
      drawReactionButtons();
      if (padPulse) showPulse();
      else if (mouse) mouseStatus();
    }
    const toggleBatch = () => togglePulseMode(true);
    const toggleInfinite = () => togglePulseMode(false);
    $("pulseTimed").onclick = (e) => {
      if (trustedMouse(e) && (batch || infinite)) togglePulseMode(batch);
    };
    $("batchToggle").onclick = (e) => {
      if (trustedMouse(e)) toggleBatch();
    };
    $("pulseInfinite").onclick = (e) => {
      if (trustedMouse(e)) toggleInfinite();
    };
    function togglePadPulse() {
      if (!profile || busy || active || mouse || resolvePrompt || machine?.pending) return;
      selectMode(false, !padPulse);
      if (padPulse && !selected) stop(noTimedEffect);
    }
    click("padPulseTab", togglePadPulse);
    function pulsePlan(rule) {
      const n = infinite ? 1 : countField().valueAsNumber;
      if (!rule?.seconds || (!infinite && (!whole(n, 100) || n < 2))) return;
      return {
        label: rule.label,
        infinite,
        batch,
        live,
        quick:
          infinite && rules.some((r) => r.seconds && r !== rule && r.amount <= profile?.limit)
            ? profile.limit
            : 0,
        remaining: prefsControl.limit ? Math.max(0, prefsControl.limit - spent) : null,
        amount: rule.amount * n,
        steps: Array.from({ length: n }, () => ({ amount: rule.amount })),
        pulse: true,
        rule,
        menu: menuId,
        interval: batch ? 0 : pulseInterval(),
      };
    }
    function selectEffect(rule) {
      if (active?.tip.infinite) {
        const ticks = gap.valueAsNumber;
        carriedTicks = ticks;
        gapRatio = ticks / (10 * rule.seconds);
        if (ticks > Math.min(60, rule.seconds) * 10) wide.checked = true;
      } else carriedTicks = 0;
      selected = rule;
      for (const b of $("mouseGrid").children) {
        const picked = Number(b.dataset.amount) === rule.amount;
        b.setAttribute("aria-pressed", String(picked));
        if (picked && padPulse && !active && !main.hidden) b.scrollIntoView({ block: "nearest" });
      }
      updatePulse();
      if (active) return;
      if (padPulse) showPulse();
      else if (mouse) mouseStatus();
    }
    function padAction(index) {
      if (!index) return pulsePlan(selected);
      return {
        onHold: index === 3 ? toggleInfinite : index === 1 ? toggleBatch : null,
        holdHint:
          index === 3
            ? t("Release to toggle ∞", "Отпустите для переключения ∞")
            : t("Release to toggle quick batch", "Отпустите для переключения пакета"),
        adjust: () => {
          if (!selected) return status(noTimedEffect);
          if (index === 3) {
            if (infinite) return toggleInfinite();
            const picks = batch ? [2, 5, 10, 20, 30, 50, 100] : [2, 5, 10, 20, 50, 100];
            const field = countField();
            field.value = picks.find((n) => n > field.valueAsNumber) ?? picks[0];
            updatePulse();
            showPulse();
            return;
          }
          const timed = rules.filter((r) => r.seconds);
          const delta = index === 1 ? 1 : -1;
          selectEffect(timed[(timed.indexOf(selected) + timed.length + delta) % timed.length]);
        },
      };
    }
    // Read each axis once per animation frame. The independent pre-send
    // guards also poll buttons, but must never advance the adjustment.
    function tuneStick(now, pad) {
      if (batch || !selected || pressedButtons(pad.buttons).length) return stick.reset();
      const ticks = stick.step(now, pad.axes, selected.seconds);
      if (!ticks) return;
      const limit = Math.max(Math.min(300, selected.seconds * 5) * 10, carriedTicks);
      const value = Math.min(limit, Math.max(1, gap.valueAsNumber + ticks));
      if (value === gap.valueAsNumber) return;
      if (value > Number(gap.max)) wide.checked = true;
      gapRatio = value / (10 * selected.seconds);
      updatePulse();
      if (!active) showPulse();
    }
    function showMoreEffects() {
      const grid = $("mouseGrid");
      const info = $("moreEffects");
      info.hidden = !grid.clientHeight || grid.scrollHeight <= grid.clientHeight + 1;
      if (info.hidden) return;
      const more = grid.scrollTop + grid.clientHeight < grid.scrollHeight - 1;
      const label =
        (more ? "↓ " : "↑ ") +
        t("Scroll for more effects", "Ещё реакции при прокрутке") +
        " · " +
        rules.length;
      if (info.textContent !== label) info.textContent = label;
    }
    const gridObserver = new ResizeObserver(showMoreEffects);
    gridObserver.observe($("mouseGrid"));
    $("mouseGrid").onscroll = showMoreEffects;
    function drawReactionButtons() {
      $("padPulseTab").hidden = !profile || (!padPulse && !rules.some((r) => r.seconds));
      if (!mouse && !padPulse) return;
      const pulsing = padPulse || pulse;
      const key = JSON.stringify([menuId, pulse, padPulse, profile?.limit]);
      if (mouseMenu === key) return;
      mouseMenu = key;
      $("onceTab").setAttribute("aria-pressed", String(!pulse));
      $("pulseTab").setAttribute("aria-pressed", String(pulse));
      const timed = rules.filter((r) => r.seconds > 0);
      if (!timed.includes(selected)) {
        selected = timed.find((r) => selected && sameRules([r], [selected])) ?? timed[0];
        carriedTicks = 0;
      }
      const grid = $("mouseGrid");
      grid.replaceChildren();
      for (const rule of rules) {
        const button = document.createElement("button");
        button.dataset.amount = rule.amount;
        button.classList.toggle("ask", rule.amount > (profile?.limit ?? 0));
        button.innerHTML = "<b></b><small></small>";
        button.firstChild.textContent = rule.amount;
        button.lastChild.textContent =
          rule.label + (rule.seconds ? " · " + durationText(rule.seconds) : "");
        button.setAttribute(
          "aria-label",
          tokenCount(rule.amount) + " · " + button.lastChild.textContent,
        );
        if (pulsing) {
          button.disabled = !rule.seconds;
          button.setAttribute("aria-pressed", String(rule === selected));
        }
        button.onclick = (event) => {
          if (
            !trustedMouse(event) ||
            key !== mouseMenu ||
            !rules.includes(rule) ||
            machine?.pending
          )
            return;
          if (!pulsing) return void mouseTip(rule);
          if (!rule.seconds) return;
          selectEffect(rule);
        };
        grid.append(button);
      }
      $("mouseHint").textContent = !rules.length
        ? t(
            "Waiting for a menu. You can paste one in Toys.",
            "Ждём меню. Его можно вставить в «Игрушках».",
          )
        : !profile
          ? t(
              "Test only · save a room profile in Toys",
              "Только тест · сохраните профиль в «Игрушках»",
            )
          : pulsing && !selected
            ? t(
                "Pulse needs an effect with a fixed duration.",
                "Для пульсации нужна фиксированная длительность.",
              )
            : batch
              ? t(
                  "No effect delay. Confirm the full batch before sending.",
                  "Без ожидания реакции. Подтвердите всю сумму перед отправкой.",
                )
              : padPulse
                ? t(
                    "Either stick · ↑ shorter gap · ↓ longer gap",
                    "Любой стик · ↑ пауза короче · ↓ длиннее",
                  )
                : pulse
                  ? t(
                      "Estimated timing · network and queue can shift the gap.",
                      "Пауза расчётная. На неё влияют сеть и очередь.",
                    )
                  : t(
                      "One click per tip · check the amount first.",
                      "Один клик - одни чаевые. Проверьте сумму.",
                    );
      updatePulse();
      const picked = grid.querySelector('[aria-pressed="true"]');
      if (
        picked &&
        (picked.offsetTop < grid.scrollTop ||
          picked.offsetTop + picked.offsetHeight > grid.scrollTop + grid.clientHeight)
      )
        grid.scrollTop = picked.offsetTop;
      showMoreEffects();
    }
    function trustedMouse(event) {
      return (
        event.isTrusted &&
        event.detail <= 1 &&
        (mouse || padPulse) &&
        !disposed &&
        !busy &&
        (!arming || live) &&
        !resolvePrompt &&
        !active &&
        usable() &&
        view.canArm() &&
        visible(event.currentTarget)
      );
    }
    root.addEventListener("keydown", (e) => {
      if (e.repeat && e.target.matches("button")) e.preventDefault();
    });
    $("startPulse").onclick = (e) => {
      if (mouse && trustedMouse(e) && pulse && selected) void mouseTip(selected);
    };
    async function mouseTip(rule) {
      if (performance.now() < cooldown || !rules.includes(rule)) return;
      const { amount, label } = rule;
      const tip = pulse ? pulsePlan(rule) : { amount, label };
      if (!tip) return;
      const ticket = epoch;
      try {
        refreshToys();
        if (epoch !== ticket || !rules.includes(rule)) return;
        if (!live) return void submit(tip);
        checkBudget(tip.amount);
        if (pulse) {
          checkAutoTip();
          const hold = sequenceHold();
          if (hold) return status(hold);
        }
        const warning = repeatWarning(tip);
        const needsConfirmation = !!(
          tip.batch ||
          tip.infinite ||
          warning ||
          tip.amount > profile.limit
        );
        if (needsConfirmation) {
          const details =
            warning +
            label +
            " · " +
            (tip.infinite || tip.batch
              ? describe(tip)
              : (pulse ? amount + " × " + tip.steps.length + " = " : "") + tokenCount(tip.amount)) +
            (pulse ? " · " + $("pulseInfo").textContent : "");
          signal("request");
          if (!(await askToEnable(details, null, true))) return;
          if (ticket !== epoch || !live || !mouse || !usable() || !view.canArm()) return;
          refreshToys();
          if (ticket !== epoch || !rules.includes(rule)) return;
        }
        if (!live || ticket !== epoch) return;
        void submit(tip, null, needsConfirmation);
      } catch (e) {
        stop(e.message);
      }
    }
    function drawRules() {
      const table = JSON.stringify([menuId, layout.type, profile?.slots, language]);
      if (lastTable === table) return;
      lastTable = table;
      const body = $("toyRules");
      body.replaceChildren();
      $("toyHeader").hidden = !rules.length;
      const bindings = rules.map(() => []);
      const other = [];
      profile?.slots.forEach(([amount], i) => {
        if (!amount) return;
        const r = ruleAt(rules, amount);
        const bank = i < 4 ? "" : layout.rows[Math.floor(i / 4)] + " + ";
        const key = bank + layout.keys[i % 4];
        if (!r) {
          other.push(key + " " + amount);
          return;
        }
        const slot = document.createElement("span");
        slot.className = amount > profile.limit ? "ask" : "";
        slot.textContent = key + (r.end !== r.start ? " (" + amount + ")" : "");
        bindings[rules.indexOf(r)].push(slot);
      });
      $("toyUnmatched").hidden = !other.length;
      $("toyUnmatched").textContent =
        t("Also active outside the menu · ", "Действуют и вне меню · ") + other.join(" · ");
      let marked = false;
      for (const [i, r] of rules.entries()) {
        const peers = rules.filter((b) => b.label === r.label && b.rate);
        const best = r.rate && peers.length > 1 && peers.every((b) => b.rate >= r.rate);
        marked ||= !!best;
        const row = document.createElement("div");
        row.className = "toyLine toyRule" + (best ? " best" : "");
        row.innerHTML =
          '<b></b><span></span><span class="mapping"></span><span class="price"></span>';
        const [price, label, key, cost] = row.children;
        price.textContent =
          String(r.start) + (r.end === r.start ? "" : r.end === 999999 ? "+" : "–" + r.end);
        if (r.amount !== r.start) {
          const use = document.createElement("small");
          use.textContent = "→ " + r.amount;
          price.append(use);
        }
        const bounds = randomBounds(r.label);
        label.textContent = bounds ? r.label.slice(0, r.label.lastIndexOf(" ") + 1) : r.label;
        const sub = document.createElement("small");
        sub.textContent = bounds
          ? r.label.slice(r.label.lastIndexOf(" ") + 1)
          : r.seconds
            ? durationText(r.seconds)
            : t("Variable", "Случайно");
        label.append(sub);
        if (bindings[i].length) key.append(...bindings[i]);
        else key.textContent = "–";
        cost.textContent = r.rate
          ? (best ? "★ " : "") + (r.rate < 0.01 ? "<0.01" : Number(r.rate.toFixed(2)))
          : "–";
        body.append(row);
      }
      $("toyHint").textContent = !rules.length
        ? t(
            "Waiting for a room menu. You can paste one below.",
            "Ждём меню комнаты. Можно вставить его ниже.",
          )
        : (marked
            ? t("★ Lowest cost for the same effect. ", "★ Выгоднее для этой реакции. ")
            : "") +
          t(
            "Estimated at the first available amount, with no pauses.",
            "Расчёт по первой доступной сумме без пауз.",
          );
    }
    function updateClock() {
      const left = estimated && Math.ceil((estimated.until - Date.now()) / 1000);
      if (!left || left <= 0) estimated = null;
      $("toyClock").hidden = !estimated;
      const text = estimated
        ? (estimated.real ? t("Estimate", "Расчёт") : t("Test estimate", "Тестовый расчёт")) +
          " · " +
          estimated.rule.label +
          " · " +
          durationText(left)
        : "";
      if ($("toyClock").textContent !== text) $("toyClock").textContent = text;
      const activeRule = estimated && rules.indexOf(estimated.rule);
      for (let i = 0; i < $("toyRules").children.length; i++) {
        const row = $("toyRules").children[i];
        if (row.classList.contains("active") !== (activeRule === i)) {
          row.classList.toggle("active", activeRule === i);
          if (activeRule === i && !$("toys").hidden)
            $("toyRules").scrollTop = Math.max(
              0,
              row.offsetTop - $("toyRules").firstChild.offsetTop - 40,
            );
        }
      }
    }
    function estimate(amount, real) {
      const rule = ruleAt(rules, amount);
      estimated =
        rule?.seconds && (!real || lastDevice !== "off")
          ? { real, rule, until: Date.now() + rule.seconds * 1000 }
          : null;
      updateClock();
    }
    // Keep the last menu independently of online status. A menu is safe
    // to reuse as a mapping, but cannot prove a device is still connected.
    let cached;
    if (!demo) {
      try {
        cached = cachedRooms().get(name);
      } catch {
        /* render() reports storage errors. */
      }
    }
    let recentMenu,
      previousChat,
      candidate = "",
      candidateSince = 0,
      saveFailed = false;
    function observeWidget(widget, now) {
      // An explicit command-only menu supersedes cached amounts. An unloaded
      // widget does not. Never let a new Pause/Clear inherit an old binding.
      if ((!widget?.rules.length && !widget?.onlyCommands) || name === starter) {
        candidate = "";
        return;
      }
      const slots = widget.rules.map(({ amount, label, seconds }) => [amount, label, seconds]);
      const entry = { at: now, slots, names: widget.names };
      const signature = JSON.stringify([slots, entry.names]);
      const different =
        profile?.vibe && JSON.stringify(profile.slots) !== JSON.stringify(menuSlots(widget.rules));
      if (different && (live || arming || active || machine?.pending)) {
        stop(
          t(
            "VibeMate menu changed · check your buttons",
            "Меню VibeMate изменилось · проверьте кнопки",
          ),
        );
      }
      // Wait for a second, stable sample. Room navigation and opening a
      // VibeMate tab can briefly expose incomplete or changing rule sets.
      if (signature !== candidate) {
        candidate = signature;
        candidateSince = now;
        saveFailed = false;
        return;
      }
      if (now - candidateSince < 400 || !widget.complete) return;
      if (ignoredRooms.has(name)) return;
      compareMenus((recentMenu || cached)?.slots, slots, profile?.vibe);
      recentMenu = slots.length ? entry : undefined;
      if (!slots.length && !cached && !profile?.vibe) return;
      if (
        saveFailed ||
        busy ||
        live ||
        arming ||
        active ||
        machine?.pending ||
        !$("editor").hidden ||
        !$("designer").hidden ||
        $("config").open ||
        $("toyPaste").open ||
        manualRules ||
        $("panel").hidden ||
        document.hidden ||
        disposed ||
        !receiver(name)
      )
        return;
      if (
        cached &&
        JSON.stringify([cached.slots, cached.names]) === signature &&
        now - cached.at < 3600000 &&
        profile &&
        !different
      )
        return;
      try {
        const existing = load().get(name);
        if (existing && !existing.vibe && (!profile || profile.vibe)) {
          render();
          return;
        }
        const update = roomUpdate(name, recentMenu);
        if (recentMenu) {
          const settings = snapshotConfig();
          const manual = new Map(manualEntries(settings.profiles));
          for (const [key, entry] of update[1])
            if (!manual.has(key)) manual.set(key, automaticProfile(entry, settings.autoLimit));
          configFile({ ...settings, profiles: manual });
        }
        saveConfig([update]);
        cached = recentMenu;
        if (!profile || different) render();
      } catch {
        saveFailed = true;
      }
    }

    function refreshToys() {
      const now = Date.now();
      const oldDiff = $("menuDiff").firstChild;
      const previewing = !live && !arming && !active && !busy && !machine?.pending;
      const eligible = !demo && receiver(name);
      const chat = eligible ? readChatMenu(now) : { rules: [] };
      const contexts = eligible ? roomWidgets() : { roots: [], widgets: [] };
      const widget = widgetMenu(name, contexts);
      displayAutoTip(runningAutoTip(name, contexts));
      observeWidget(widget, now);
      const memory = recentMenu || cached;
      const widgetRules =
        widget?.rules.length && widget.complete && now - candidateSince >= 400 && candidate
          ? widget.rules
          : null;
      const storedMenu = !widgetRules && memory && (recentMenu || !chat.rules.length);
      const cacheLabel = t("Saved menu", "Сохранённое меню");
      if (profile?.vibe) {
        const confirmed =
          widgetRules && JSON.stringify(menuSlots(widgetRules)) === JSON.stringify(profile.slots);
        const label =
          t("Auto profile · VibeMate", "Автопрофиль · VibeMate") +
          (confirmed ? "" : " · " + cacheLabel);
        $("autoProfile").classList.toggle("cached", !confirmed);
        if ($("autoProfile").textContent !== label) $("autoProfile").textContent = label;
      }
      const age = (at) => {
        const s = Math.max(0, Math.floor((now - at) / 1000));
        if (s >= 86400) return Math.floor(s / 86400) + t(" d ago", " дн. назад");
        if (s >= 3600) return Math.floor(s / 3600) + t(" h ago", " ч назад");
        if (s >= 60) return Math.floor(s / 60) + t(" min ago", " мин назад");
        return s + t(" s ago", " с назад");
      };
      const vm = widget?.loading || widget?.offline || widget?.names.length;
      const device = vm ? widget : chat.device;
      const deviceState = widget?.loading
        ? "loading"
        : device?.offline
          ? "off"
          : device
            ? "on"
            : "unknown";
      const names = device?.names.join(", ");
      const description =
        (device && !vm ? t("Reported · ", "По сообщению · ") : "") +
        (deviceState === "loading"
          ? t("Checking toys…", "Проверка устройств…")
          : deviceState === "off"
            ? t("Disconnected", "Отключено")
            : device
              ? t("Connected", "Подключено")
              : t("Unknown", "Статус неизвестен")) +
        (names ? " · " + names : "");
      const fromChat = t("Room chat", "Чат комнаты");
      const reported = vm ? "VibeMate" : device ? fromChat + " · " + age(device.at) : "";
      const badge = $("roomDevice");
      badge.hidden = !(device || wasOnline || memory?.names.length);
      const deviceText = (vm ? "VibeMate · " : "") + description;
      if (badge.textContent !== deviceText) badge.textContent = deviceText;
      if (badge.className !== deviceState) badge.className = deviceState;
      if (!widgetRules && !storedMenu && chat.rules.length) {
        const slots = chat.rules.map((r) => [
          r.start === r.end ? r.start : r.start + "-" + r.end,
          r.label,
          r.seconds,
        ]);
        compareMenus(previousChat, slots);
        previousChat = slots;
      }
      const autoRules = widgetRules || (storedMenu ? cachedRules(memory) : chat.rules);
      const saved = () =>
        menuRules(
          (profile?.slots || [])
            .filter(([n, label, s]) => n && label && (s || randomBounds(label)))
            .map(([n, label, s]) => ({
              start: n,
              end: n,
              label,
              seconds: /random|рандом|случайн/i.test(label) ? 0 : s,
            })),
        );
      const next = manualRules || (autoRules.length ? autoRules : saved());
      sourceKind = manualRules
        ? "manual"
        : widgetRules
          ? "widget"
          : storedMenu
            ? "cache"
            : chat.rules.length
              ? "chat"
              : next.length
                ? "saved"
                : "";
      const menuSource = {
        manual: t("Pasted", "Вставлено"),
        widget: "VibeMate",
        cache:
          "VibeMate · " +
          cacheLabel +
          (memory ? " · " + age(memory.at) : "") +
          (!device && memory?.names.length
            ? t(" · Previously ", " · Ранее ") + memory.names.join(", ")
            : ""),
        chat: fromChat + " · " + age(chat.menuAt),
        saved: t("Profile", "Профиль"),
      }[sourceKind];
      const info =
        reported && reported === menuSource
          ? reported
          : [reported, menuSource && t("Menu · ", "Меню · ") + menuSource]
              .filter(Boolean)
              .join("  /  ");
      if ($("toyState").textContent !== description) $("toyState").textContent = description;
      if ($("toySource").textContent !== info) $("toySource").textContent = info;
      $("toyState").classList.toggle("connected", deviceState === "on");
      const automatic = JSON.stringify(autoRules);
      if (lastAutomatic && !autoRules.length) {
        changed = true;
        lastAutomatic = "";
      }
      if (autoRules.length) {
        if (lastAutomatic && lastAutomatic !== automatic) changed = true;
        lastAutomatic = automatic;
      }
      const key = JSON.stringify([sourceKind === "cache" ? "widget" : sourceKind, next]);
      const newMenu = key !== menuId;
      if (newMenu) {
        if ((mouse || padPulse) && (live || arming || active || machine?.pending))
          stop(t("Menu changed · check the amounts", "Меню изменилось · проверьте суммы"));
        estimated = null;
        rules = next;
        menuId = key;
      }
      if (
        (mouse || padPulse) &&
        (live || arming) &&
        (deviceState === "off" ||
          deviceState === "loading" ||
          (lastDevice === "on" && deviceState !== "on"))
      )
        stop(t("Check the toy connection", "Проверьте подключение устройства"));
      if (deviceState === "on") wasOnline = true;
      if ((deviceState === "off" || deviceState === "loading") && estimated?.real) estimated = null;
      lastDevice = deviceState;
      const warning = [
        widget && !widget.complete && !widget.loading && !widget.offline
          ? t(
              "Incomplete menu. Check the room before sending.",
              "Меню неполное. Проверьте комнату перед отправкой.",
            )
          : "",
        saveFailed
          ? t(
              "VibeMate menu could not be saved. Check storage.",
              "Меню VibeMate не сохранено. Проверьте хранилище.",
            )
          : "",
        deviceState === "off"
          ? t(
              "Toy reported offline. Tips may still cost tokens.",
              "Сообщение об отключении. Чаевые могут списываться.",
            )
          : wasOnline && !device
            ? t("Toy status no longer available.", "Статус устройства больше недоступен.")
            : "",
        changed && $("menuChanges").hidden
          ? t("Menu changed. Review your buttons.", "Меню изменилось. Проверьте кнопки.")
          : "",
      ]
        .filter(Boolean)
        .join(" ");
      $("toyWarning").hidden = !warning;
      if ($("toyWarning").textContent !== warning) $("toyWarning").textContent = warning;
      $("toyCreate").disabled = !rules.length || sourceKind === "saved" || !!busy;
      const change = $("menuDiff").firstChild;
      if (
        change &&
        change !== oldDiff &&
        view.hiddenPanel() &&
        !active &&
        !machine?.pending &&
        !busy &&
        !arming
      )
        status(t("Menu changed · ", "Меню изменилось · ") + change.textContent);
      drawRules();
      drawReactionButtons();
      if (newMenu && previewing && !$("panel").hidden && !view.hiddenPanel()) {
        if (padPulse) showPulse();
        else if (mouse) mouseStatus();
      }
      updateClock();
    }
    click("toysTab", () => {
      if (busy || active) return;
      if (mouse) switchMouse(false);
      const open = $("toys").hidden;
      // Entering or leaving the menu invalidates even a held button.
      // Gamepad presses here can only preview single tips.
      stop();
      if (profile) selectMode(false);
      toggleToys(open);
      refreshToys();
      if (open) status(t("Test · preview effects only", "Тест · только просмотр реакций"));
      else if (!profile) status(t("No profile for this room", "Нет профиля для этой комнаты"));
    });
    $("toyPaste").ontoggle = () => {
      if ($("toyPaste").open)
        stop(
          t(
            "Test · close the paste box to use the controller",
            "Тест · закройте ввод меню для работы с геймпадом",
          ),
        );
      else if (!live && !$("toys").hidden && !$("panel").hidden)
        status(t("Test · single tips", "Тест · одиночные чаевые"));
    };
    click("toyRead", () => {
      stop();
      const lines = $("toyText")
        .value.trim()
        .split(/\r?\n/)
        .filter((v) => v.trim());
      const rows = lines.map(parseRule);
      const parsed = rows.every((r) => r && !r.excluded) ? menuRules(rows) : [];
      if (!parsed.length || lines.length > 64 || $("toyText").value.length > 8192) {
        $("toyError").textContent = t(
          "Check every line, amount and duration. Avoid overlapping ranges.",
          "Проверьте строки, суммы и время. Диапазоны не должны пересекаться.",
        );
        return;
      }
      manualRules = parsed;
      $("toyError").textContent = "";
      refreshToys();
    });
    click("toyReset", () => {
      stop();
      manualRules = null;
      $("toyText").value = $("toyError").textContent = "";
      refreshToys();
    });
    click("toyCreate", () => {
      const previous = menuId;
      refreshToys();
      if (previous !== menuId || $("toyCreate").disabled || $("toys").hidden) return;
      stop();
      try {
        profiles = load();
      } catch (e) {
        status(e.message);
        return;
      }
      const old = profiles.get(name);
      const proposal = {
        limit: old?.limit ?? 0,
        patterns: old ? patternsFor(old, name) : [null, null, null, null],
        slots: menuSlots(rules),
      };
      if (!valid(proposal)) return;
      draft = {
        proposal,
        key: menuId,
        fromWidget: sourceKind === "widget" || sourceKind === "cache",
      };
      $("toyPaste").open = false;
      $("panel").hidden = $("view").hidden = $("compact").hidden = $("collapse").hidden = true;
      $("editor").hidden = false;
      $("list").replaceChildren(new Option(name, name));
      $("list").closest(".row").hidden = true;
      $("toyProposal").hidden = false;
      $("toyProposal").textContent =
        t("Review all 12 buttons for ", "Проверьте 12 кнопок для ") +
        name +
        t(
          ". Save replaces all bindings. Unused buttons are disabled.",
          ". Сохранение заменит все назначения. Лишние кнопки будут отключены.",
        ) +
        (rules.length > 12
          ? t(" Only the first 12 amounts fit.", " Войдут только первые 12 сумм.")
          : "");
      edit(name);
      $("remove").hidden = true;
    });
    function design(i) {
      stop();
      dirtyEditor = false;
      editingSlot = i;
      const item = patternsFor(profile, name)[i];
      main.classList.remove("compact");
      $("view").hidden = $("panel").hidden = $("compact").hidden = $("collapse").hidden = true;
      $("designer").hidden = false;
      $("patternKey").textContent = layout.keys[i] + " · " + name;
      $("patternName").value = item?.name ?? t("Sequence ", "Серия ") + (i + 1);
      $("steps").value = item?.line ?? "";
      $("spacing").value = item?.seconds ?? 1;
      $("cycles").value = item?.repeat ?? 1;
      $("erase").disabled = !item;
      preview();
      main.scrollTop = 0;
      $("patternName").focus({ preventScroll: true });
    }
    function preview() {
      const pattern = {
        name: $("patternName").value.trim(),
        line: $("steps").value.trim(),
        seconds: $("spacing").valueAsNumber,
        repeat: $("cycles").valueAsNumber,
      };
      $("cost").textContent =
        $("length").textContent =
        $("flow").textContent =
        $("invalid").textContent =
          "";
      try {
        const tip = plan(pattern);
        $("store").disabled = false;
        $("cost").textContent =
          tokenCount(tip.amount) +
          " · " +
          (tip.amount > profile.limit
            ? t("confirmation required", "с подтверждением")
            : t("no confirmation", "без подтверждения"));
        $("length").textContent =
          t(tipCount(tip.steps.length), "Отправок " + tip.steps.length) +
          t(" · scheduled time ", " · по таймеру ") +
          durationText(tip.duration);
        $("flow").textContent = tip.steps
          .map(
            (s, i) =>
              s.amount + (i < tip.steps.length - 1 ? " → " + s.wait + t(" s → ", " с → ") : ""),
          )
          .join("");
        return pattern;
      } catch (e) {
        $("store").disabled = true;
        $("invalid").textContent = e.message;
      }
    }
    function savePattern(item) {
      const patterns = [...patternsFor(profile, name)];
      patterns[editingSlot] = item;
      write(name, { limit: profile.limit, slots: profile.slots, patterns });
    }
    $("designer").addEventListener("input", preview);
    click("discard", closeEditor);
    click("store", () => {
      const item = preview();
      if (item) savePattern(item);
    });
    click("erase", () => {
      if (confirm(t("Disable this sequence?", "Отключить эту серию?"))) savePattern(null);
    });
    for (const [tab, next] of [
      ["singleTab", false],
      ["seriesTab", true],
    ])
      click(tab, () => {
        if (busy || active) return;
        if (mouse) switchMouse(false);
        selectMode(next);
      });
    function openProfiles(create = false) {
      stop();
      try {
        profiles = load();
      } catch (e) {
        status(e.message);
        return;
      }
      $("panel").hidden = true;
      $("view").hidden = $("compact").hidden = $("collapse").hidden = true;
      $("editor").hidden = false;
      $("list").replaceChildren(...[...profiles.keys()].map((key) => new Option(key, key)));
      $("list").value = profiles.has(name) ? name : starter;
      edit($("list").value, create);
    }
    click("settings", () => openProfiles());
    click("setupRoom", () => openProfiles(true));
    $("list").onchange = () => edit($("list").value);
    click("copy", () => edit($("list").value, true));
    click("back", closeEditor);
    click("remove", () => {
      const key = $("list").value;
      if (key !== starter && confirm(t("Delete profile ", "Удалить профиль ") + key + "?"))
        write(key, null);
    });
    click("save", () => {
      const key = $("name").value.trim().toLowerCase();
      const copy = !$("name").readOnly;
      if (!roomOK(key) || (copy && profiles.has(key))) {
        $("error").textContent = t(
          "Enter a unique room name using letters A-Z, numbers and underscores.",
          "Укажите уникальное имя комнаты из латинских букв, цифр и _.",
        );
        return;
      }
      if (draft) {
        refreshToys();
        const current = draft.fromWidget ? widgetMenu(name) : null;
        if (
          draft.key !== menuId ||
          key !== name ||
          (current &&
            (!current.complete || current.onlyCommands || !sameRules(current.rules, rules)))
        ) {
          $("error").textContent = t(
            "Menu changed. Reopen the preview.",
            "Меню изменилось. Откройте просмотр заново.",
          );
          return;
        }
      }
      const base = draft?.proposal || profiles.get($("list").value);
      const slots = [...$("entries").children]
        .filter((el) => el.matches(".entry"))
        .map((row) => {
          const [num, desc, duration] = row.querySelectorAll("input");
          return [num.valueAsNumber, desc.value.trim(), duration.valueAsNumber];
        });
      const p = {
        limit: $("limit").valueAsNumber,
        slots,
        patterns: patternsFor(base, $("list").value),
      };
      if (!valid(p)) {
        $("error").textContent = t(
          "Use whole amounts and thresholds from 0 to 999999 and durations from 0 to 86400 s.",
          "Укажите целые суммы и порог от 0 до 999999, длительность от 0 до 86400 с.",
        );
        return;
      }
      write(key, p);
    });
    const view = panelView(
      main,
      $,
      () => {
        gesture.reset();
        activation.reset();
        if (live || arming || active || busy || machine?.pending)
          stop(t("Test · controls reset", "Тест · управление сброшено"));
        else machine?.reset();
      },
      click,
      fullscreenChanged,
    );
    const selector = $("language");
    click("applyAutoLimit", async () => {
      const input = $("autoLimit");
      const button = $("applyAutoLimit");
      if ($("appearance").hidden || live || busy || button.disabled) return;
      const value = input.valueAsNumber;
      if (!validLimit(value)) {
        $("autoError").textContent = t(
          "Enter a whole number from 0 to 999999.",
          "Введите целое число от 0 до 999999.",
        );
        input.focus();
        return;
      }
      const previous = Number(input.defaultValue);
      button.disabled = input.disabled = true;
      try {
        await session.exclusive(() => {
          if (
            disposed ||
            room() !== name ||
            $("appearance").hidden ||
            !focused() ||
            live ||
            busy ||
            previous !== readAutoLimit()
          )
            throw Error(
              t(
                "Reopen settings and check the threshold.",
                "Откройте настройки заново и проверьте порог.",
              ),
            );
          saveConfig([[autoLimitKey, value, previous]]);
        });
        if (disposed) return;
        view.settings(false);
        render();
        $("view").focus({ preventScroll: true });
        status(
          t("Auto profile threshold saved · ", "Порог автопрофилей сохранён · ") +
            tokenCount(value),
        );
      } catch (e) {
        $("autoError").textContent = e.message;
      } finally {
        button.disabled = input.disabled = false;
      }
    });
    selector.value = language;
    selector.onchange = (event) => {
      const next = selector.value;
      if (
        !event.isTrusted ||
        disposed ||
        room() !== name ||
        $("appearance").hidden ||
        (next !== "en" && next !== "ru") ||
        next === language
      )
        return;
      stop();
      try {
        saveConfig([[languageKey, next, readLanguage()]]);
      } catch (e) {
        selector.value = language;
        $("languageError").textContent = e.message;
        return;
      }
      replacePanel(name, { reopenSettings: true });
    };
    const config = $("config");
    let pendingImport,
      importId = 0;
    function resetImport() {
      importId++;
      pendingImport = undefined;
      $("transferError").textContent = $("preview").textContent = "";
      $("replaceRow").hidden = $("applyYaml").disabled = true;
      $("replaceYaml").checked = false;
      $("yamlFile").value = "";
    }
    function snapshotConfig() {
      const autoLimit = readAutoLimit();
      return {
        language: readLanguage(),
        autoLimit,
        profiles: load(autoLimit),
        controls: loadControls(),
        layout: preference(GM_getValue(layoutKey, "auto")),
        panel: { ...defaultView, ...GM_getValue("panelView.v1", view.current()) },
      };
    }
    click("transfer", () => {
      if (busy || active || config.open) return;
      stop(t("Test · transfer settings", "Тест · перенос настроек"));
      gesture.reset();
      resetImport();
      config.showModal();
    });
    config.onclose = resetImport;
    click("closeYaml", () => config.close());
    click("exportYaml", () => {
      if (!config.open) return;
      try {
        const file = configFile(snapshotConfig());
        const link = document.createElement("a");
        link.href = URL.createObjectURL(file);
        link.download = "TipPad-" + new Date().toISOString().slice(0, 10) + ".yaml";
        config.append(link);
        try {
          link.click();
        } finally {
          link.remove();
          setTimeout(() => URL.revokeObjectURL(link.href), 30000);
        }
      } catch (e) {
        $("transferError").textContent = e.message;
      }
    });
    click("pickYaml", () => {
      resetImport();
      $("yamlFile").click();
    });
    $("yamlFile").onchange = async () => {
      const file = $("yamlFile").files[0];
      resetImport();
      if (!file || !config.open) return;
      const id = importId;
      try {
        if (!/\.ya?ml$/i.test(file.name) || file.size > configLimit)
          throw Error(
            t("Choose a .yaml or .yml file up to 1 MiB", "Выберите файл .yaml или .yml до 1 МиБ"),
          );
        const bytes = await file.arrayBuffer();
        if (id !== importId || !config.open || disposed || room() !== name) return;
        const incoming = readConfig(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
        const before = snapshotConfig();
        const preview = [];
        if (incoming.language)
          preview.push(t("Language · ", "Язык · ") + languageNames[incoming.language]);
        let replace = false;
        if (incoming.autoLimit !== undefined) {
          if (incoming.autoLimit > before.autoLimit) replace = true;
          preview.push(
            t("Auto profiles · no confirmation up to ", "Автопрофили · без подтверждения до ") +
              tokenCount(before.autoLimit) +
              " → " +
              tokenCount(incoming.autoLimit),
          );
        }
        if (incoming.controls) {
          const { limit, strength } = incoming.controls;
          if (before.controls.limit && (!limit || limit > before.controls.limit)) replace = true;
          preview.push(
            t("Session limit · ", "Лимит сеанса · ") +
              (limit ? tokenCount(limit) : t("unlimited", "без ограничения")) +
              t("\nVibration · ", "\nВибрация · ") +
              strength +
              t("%\nThe session total will be kept", "%\nСчётчик сеанса сохранится"),
          );
        }
        if (incoming.layout)
          preview.push(
            t("Button layout · ", "Раскладка · ") +
              { auto: t("Auto", "Авто"), xbox: "Xbox", ps: "PlayStation" }[incoming.layout],
          );
        if (incoming.panel) {
          const p = incoming.panel;
          // Backups made before 1.6 do not override this local preference.
          if (p.fullscreen === undefined) p.fullscreen = before.panel.fullscreen === true;
          preview.push(
            t("Panel · scale ", "Панель · масштаб ") +
              p.scale +
              t("% · opacity ", "% · непрозрачность ") +
              p.opacity +
              "% · " +
              (p.collapsed
                ? t("collapsed", "свёрнута")
                : p.compact
                  ? t("compact", "мини")
                  : t("full", "полная")) +
              t("\nFullscreen player · ", "\nВ полноэкранном плеере · ") +
              (p.fullscreen ? t("show", "показывать") : t("hide", "скрывать")),
          );
        }
        for (const [key, p] of incoming.profiles) {
          const old = before.profiles.get(key);
          const changed =
            old &&
            writeConfig({ profiles: new Map([[key, old]]) }) !==
              writeConfig({ profiles: new Map([[key, p]]) });
          if (changed || old?.vibe) replace = true;
          preview.push(
            (old?.vibe
              ? t("Replace auto profile with manual", "Заменить автопрофиль ручным")
              : changed
                ? t("Replace", "Заменить")
                : old
                  ? t("Unchanged", "Без изменений")
                  : t("Add", "Добавить")) +
              " · " +
              key +
              t("\nSend without confirmation up to ", "\nБез подтверждения до ") +
              tokenCount(p.limit) +
              "\n" +
              p.slots.map(([amount]) => amount).join(" · ") +
              t("\nSequence totals in tokens · ", "\nСерии, всего токенов · ") +
              p.patterns.map((entry) => (entry ? plan(entry).amount : "–")).join(" / "),
          );
        }
        $("preview").textContent = preview.join("\n\n");
        $("preview").scrollTop = 0;
        $("replaceRow").hidden = !replace;
        $("applyYaml").disabled = replace;
        pendingImport = { incoming, before, replace };
      } catch (e) {
        if (id === importId) $("transferError").textContent = e.message;
      }
    };
    $("replaceYaml").onchange = () => {
      $("applyYaml").disabled =
        !pendingImport || (pendingImport.replace && !$("replaceYaml").checked);
    };
    click("applyYaml", async () => {
      if (!config.open || !pendingImport || (pendingImport.replace && !$("replaceYaml").checked))
        return;
      stop();
      const { incoming, before } = pendingImport;
      const id = importId;
      try {
        await session.exclusive(() => {
          if (
            disposed ||
            room() !== name ||
            !config.open ||
            id !== importId ||
            (pendingImport.replace && !$("replaceYaml").checked)
          )
            throw Error(t("Import cancelled", "Импорт отменён"));
          if (writeConfig(snapshotConfig()) !== writeConfig(before))
            throw Error(
              t(
                "Settings changed in another tab. Choose the file again.",
                "Настройки изменились в другой вкладке. Выберите файл заново.",
              ),
            );
          const updates = [];
          if (incoming.language) updates.push([languageKey, incoming.language, before.language]);
          if (incoming.autoLimit !== undefined)
            updates.push([autoLimitKey, incoming.autoLimit, before.autoLimit]);
          if (incoming.controls) updates.push([controlsKey, incoming.controls, before.controls]);
          if (incoming.layout) updates.push([layoutKey, incoming.layout, before.layout]);
          if (incoming.panel) updates.push(["panelView.v1", incoming.panel, before.panel]);
          const merged = new Map(before.profiles);
          for (const [key, p] of incoming.profiles) merged.set(key, p);
          // A merge must still fit into a single restorable backup.
          configFile({
            profiles: merged,
            language: incoming.language ?? before.language,
            autoLimit: incoming.autoLimit ?? before.autoLimit,
            controls: incoming.controls ?? before.controls,
            panel: incoming.panel ?? before.panel,
            layout: incoming.layout ?? before.layout,
          });
          updates.push([storage, manualEntries(merged), manualEntries(before.profiles)]);
          saveConfig(updates);
        });
        refreshBudget();
      } catch (e) {
        if (id !== importId || !config.open) return;
        resetImport();
        $("transferError").textContent = e.message;
        return;
      }
      config.close();
      if (incoming.language && incoming.language !== language)
        return replacePanel(name, { importedCount: incoming.profiles.size });
      if (incoming.panel) view.restore(incoming.panel);
      if (incoming.layout) {
        choice = incoming.layout;
        padKey = undefined;
        layout = chooseLayout(choice);
        refreshLabels();
      }
      render();
      showImported(incoming.profiles.size);
    });
    function showImported(count) {
      status(
        t(
          "Import complete · TEST · profiles in file ",
          "Импорт выполнен · ТЕСТ · профилей в файле ",
        ) + count,
      );
    }

    let padIssue = "";
    // A Keychron receiver can expose a joystick alongside its keyboard interfaces.
    const keychron = /keychron|\b(?:vendor\s*:\s*|vid[_:=\s]+)(?:0x)?3434\b|^3434[-:][\da-f]{4}\b/i;
    const compatible = (p) =>
      p.mapping === "standard" && p.buttons.length >= 16 && !keychron.test(p.id);
    function connectedPads() {
      try {
        return [...navigator.getGamepads()].filter((p) => p?.connected);
      } catch {
        return [];
      }
    }
    function readPad(connected = connectedPads()) {
      const pads = connected.filter(compatible);
      if (pads.length === 1) return pads[0];
      if (pads.length > 1)
        padIssue = t(
          "Keep only one compatible controller connected",
          "Оставьте подключённым один совместимый геймпад",
        );
      else if (!connected.length)
        padIssue = t(
          "Connect a controller and press any button",
          "Подключите геймпад и нажмите любую кнопку",
        );
      else if (connected.every((p) => keychron.test(p.id)))
        padIssue = t(
          "Keychron ignored · connect a controller and press any button",
          "Keychron пропущен · подключите геймпад и нажмите любую кнопку",
        );
      else
        padIssue = t(
          "No controller with a standard Gamepad API layout and at least 16 buttons",
          "Нет стандартной раскладки Gamepad API с 16 кнопками или более",
        );
      return null;
    }
    const identity = (pad) => pad && JSON.stringify([pad.index, pad.id, pad.buttons.length]);
    function signal(event) {
      try {
        const pad = readPad();
        if (pad && identity(pad) === padKey) void vibrate(pad, event);
      } catch {
        // Input may become unavailable before an optional signal.
      }
    }
    // Feedback is optional. A blocked, unplugged or unsupported actuator must
    // never delay a controller action or change its outcome.
    function rumble(pad) {
      try {
        const motor = pad.vibrationActuator;
        if (
          typeof motor?.playEffect === "function" &&
          (!motor.effects?.length || motor.effects.includes("dual-rumble"))
        ) {
          return (strength, duration) =>
            motor.playEffect("dual-rumble", {
              duration,
              startDelay: 0,
              weakMagnitude: strength,
              strongMagnitude: strength * 0.7,
            });
        }
        const pulse = typeof motor?.pulse === "function" ? motor : pad.hapticActuators?.[0];
        if (typeof pulse?.pulse === "function")
          return (strength, duration) => pulse.pulse(strength, duration);
      } catch {
        // Some browsers block access to the vibration API.
      }
      return null;
    }
    const cues = { request: [85, 0.6], confirm: [145, 1], stop: [260, 0.8], test: [180, 1] };
    async function vibrate(pad, event) {
      try {
        if (!pad?.connected || !compatible(pad) || !whole(prefsControl.strength, 100)) return false;
        if (event !== "test" && prefsControl[event] !== true) return false;
        const play = rumble(pad);
        if (!play) return false;
        const [duration, factor] = cues[event];
        const result = await play((prefsControl.strength / 100) * factor, duration);
        return result === "complete" || result === true;
      } catch {
        return false;
      }
    }

    function shortDeviceName(pad) {
      if (keychron.test(pad.id))
        return /keychron link/i.test(pad.id) ? "Keychron Link" : "Keychron";
      // Omit the hardware suffix, serial-like strings and directional controls.
      const title = (pad.id || "")
        .replace(/^(?:[\da-f]{4}[-:]){2}/i, "")
        .split(/\(|\b(?:vid|pid|serial|vendor|product)[:=_\s]/i)[0]
        .replace(/(?:[\da-f]{2}[:-]){5}[\da-f]{2}|\b[\da-f]{10,}\b/gi, "")
        .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "")
        .trim();
      return title.length > 48 ? title.slice(0, 47) + "…" : title || t("Controller", "Контроллер");
    }
    let deviceSnapshot = "",
      vibrationCheck = 0;
    function refreshDiagnostics() {
      const test = $("testVibration");
      let devices = [],
        chosen = null;
      try {
        devices = connectedPads();
        chosen = readPad(devices);
      } catch {
        padIssue = t(
          "Browser access to controllers is unavailable",
          "Браузер не предоставил доступ к геймпадам",
        );
      }
      const rows = devices.map((pad) => {
        const reason = keychron.test(pad.id)
          ? t("Ignored · Keychron", "Пропущен · Keychron")
          : pad.mapping !== "standard"
            ? t("Ignored · nonstandard layout", "Пропущен · нестандартная раскладка")
            : pad.buttons.length < 16
              ? t("Ignored · requires at least 16 buttons", "Пропущен · нужно минимум 16 кнопок")
              : pad === chosen
                ? t("Selected", "Выбран")
                : t(
                    "Conflict · multiple compatible controllers",
                    "Конфликт · несколько подходящих геймпадов",
                  );
        return {
          selected: pad === chosen,
          title: "#" + pad.index + " · " + shortDeviceName(pad),
          reason,
          info:
            (pad.mapping === "standard" ? "standard" : t("Other layout", "Другая раскладка")) +
            t(" · buttons ", " · кнопок ") +
            pad.buttons.length +
            (rumble(pad)
              ? t(" · vibration available", " · есть вибрация")
              : t(" · no vibration", " · без вибрации")),
        };
      });
      const hint = !chosen
        ? padIssue
        : !rumble(chosen)
          ? t("Vibration is unavailable in this browser", "Вибрация недоступна в браузере")
          : !prefsControl.strength
            ? t("Vibration is off in Session", "Вибрация выключена в разделе «Сеанс»")
            : "";
      const snapshot = JSON.stringify([rows, hint, prefsControl.strength]);
      if (snapshot !== deviceSnapshot) {
        deviceSnapshot = snapshot;
        ++vibrationCheck;
        const list = $("deviceList");
        list.replaceChildren();
        for (const row of rows) {
          const li = document.createElement("li");
          if (row.selected) li.className = "selected";
          for (const [tag, text] of [
            ["b", row.title],
            ["span", row.reason],
            ["small", row.info],
          ]) {
            const element = document.createElement(tag);
            element.textContent = text;
            li.append(element);
          }
          list.append(li);
        }
        $("deviceIssue").hidden = !!chosen;
        $("deviceIssue").textContent = chosen ? "" : hint;
        $("deviceButtons").hidden = !chosen;
        test.disabled = !!hint;
        $("vibrationResult").textContent = !chosen
          ? ""
          : hint || t("Vibration strength · ", "Сила вибрации · ") + prefsControl.strength + "%";
      }
      if (!chosen) return;
      const keys = pressedButtons(chosen.buttons);
      const labels = chooseLayout(choice, chosen.id).buttons;
      const text = keys.length
        ? t("Pressed · ", "Нажато · ") + keys.map((i) => labels[i] || "№" + i).join(" + ")
        : t("Buttons released", "Кнопки отпущены");
      if ($("deviceButtons").textContent !== text) $("deviceButtons").textContent = text;
    }
    function showTools(section, open) {
      if (open && (busy || active || $("panel").hidden)) return;
      stop(t("Test · release the controller buttons", "Тест · отпустите кнопки геймпада"));
      $(section).hidden = !open;
      $("view").hidden = $("panel").hidden = $("compact").hidden = $("collapse").hidden = open;
      main.classList.toggle(
        "compact",
        !open && $("compact").getAttribute("aria-pressed") === "true",
      );
      main.scrollTop = 0;
      return true;
    }
    function displayStrength() {
      $("strengthValue").value = $("strength").valueAsNumber
        ? $("strength").value + "%"
        : t("Off", "Выключена");
    }
    $("strength").oninput = displayStrength;
    click("session", () => {
      if (!showTools("sessionEditor", true)) return;
      $("sessionError").textContent = "";
      try {
        refreshBudget();
        $("sessionLimit").value = prefsControl.limit;
        $("strength").value = prefsControl.strength;
        displayStrength();
        $("vibRequest").checked = prefsControl.request;
        $("vibConfirm").checked = prefsControl.confirm;
        $("vibStop").checked = prefsControl.stop;
        $("sessionLimit").focus({ preventScroll: true });
      } catch (e) {
        $("sessionError").textContent = e.message;
      }
    });
    function closeSession() {
      showTools("sessionEditor", false);
      $("session").focus({ preventScroll: true });
    }
    click("closeSession", closeSession);
    async function editSession(reset) {
      const editor = $("sessionEditor");
      if (editor.hidden || live || busy || $("saveSession").disabled) return;
      const next = {
        limit: $("sessionLimit").valueAsNumber,
        strength: $("strength").valueAsNumber,
        request: $("vibRequest").checked,
        confirm: $("vibConfirm").checked,
        stop: $("vibStop").checked,
      };
      if (!reset && !validControls(next)) {
        $("sessionError").textContent = t(
          "Enter a whole number from 0 to 999999999",
          "Укажите целое число от 0 до 999999999",
        );
        return;
      }
      if (
        reset &&
        !confirm(
          t(
            "Start a new session and reset the counter for all rooms? Counted ",
            "Начать новый сеанс и обнулить счётчик во всех комнатах? Учтено ",
          ) +
            tokenCount(spent) +
            t(". This will not reverse any payments.", " Это не отменяет платежи."),
        )
      )
        return;
      const ticket = epoch;
      $("sessionError").textContent = "";
      $("saveSession").disabled = $("resetSession").disabled = true;
      try {
        await session.exclusive(() => {
          if (disposed || ticket !== epoch || editor.hidden || !focused())
            throw Error(t("Action cancelled", "Действие отменено"));
          if (readSpend() !== spent || !sameControls())
            throw Error(
              t(
                "The session changed in another tab. Reopen settings.",
                "Сеанс изменился в другой вкладке. Откройте настройки заново.",
              ),
            );
          if (reset) writeSpend(0);
          else saveConfig([[controlsKey, next, prefsControl]]);
        });
        refreshBudget();
        if (!reset) closeSession();
      } catch (e) {
        $("sessionError").textContent = e.message;
      } finally {
        $("saveSession").disabled = $("resetSession").disabled = false;
      }
    }
    click("saveSession", () => editSession(false));
    click("resetSession", () => editSession(true));
    function setDiagnostics(open) {
      if (!showTools("diagnostics", open)) return;
      if (open) refreshDiagnostics();
      else {
        ++vibrationCheck;
        deviceSnapshot = "";
        $("deviceList").replaceChildren();
        $("deviceButtons").textContent = "";
      }
      $(open ? "doneDiagnostics" : "devices").focus({ preventScroll: true });
    }
    click("devices", () => setDiagnostics(true));
    click("doneDiagnostics", () => setDiagnostics(false));
    click("testVibration", async () => {
      if ($("diagnostics").hidden || live || busy || !focused()) return;
      refreshDiagnostics();
      if ($("testVibration").disabled) return;
      const ticket = ++vibrationCheck;
      $("vibrationResult").textContent = t("Testing vibration…", "Проверка вибрации…");
      let ok = false;
      try {
        ok = await vibrate(readPad(), "test");
      } catch {
        // Access can be revoked between the diagnostic read and the click.
      }
      if (ticket === vibrationCheck && !disposed)
        $("vibrationResult").textContent = ok
          ? t("Command completed · check the vibration", "Команда выполнена · проверьте отклик")
          : t("The browser did not confirm vibration", "Браузер не подтвердил вибрацию");
    });
    function usable(allowCollapsed = false) {
      return (
        focused() &&
        $("editor").hidden &&
        $("designer").hidden &&
        $("appearance").hidden &&
        $("diagnostics").hidden &&
        $("sessionEditor").hidden &&
        !$("toyPaste").open &&
        !$("config").open &&
        !main.classList.contains("dragging") &&
        (allowCollapsed || !main.classList.contains("mini")) &&
        !document.querySelector("dialog[open]") &&
        !document.activeElement?.matches(
          "input,textarea,select,[contenteditable]:not([contenteditable=false])",
        )
      );
    }
    function sameControls() {
      return JSON.stringify(prefsControl) === JSON.stringify(loadControls());
    }
    function unchanged() {
      const needsMenu = mouse || padPulse || profile?.vibe;
      const widget = needsMenu ? widgetMenu(name) : null;
      // A new activation may use a saved menu. Do not silently downgrade
      // an existing approval from an observed widget to cached amounts.
      if (widget) widgetSeen = true;
      else if (needsMenu && widgetSeen) return false;
      if ((mouse || padPulse) && !reactionMenuReady(widget)) return false;
      if (profile?.vibe) {
        if (
          widget &&
          (!widget.complete ||
            widget.onlyCommands ||
            widget.offline ||
            JSON.stringify(menuSlots(widget.rules)) !== JSON.stringify(profile.slots))
        )
          return false;
      }
      return sameControls() && snapshot === JSON.stringify(load().get(name));
    }
    function sameRules(left, right) {
      const values = (rows) => JSON.stringify(rows.map((r) => [r.amount, r.label, r.seconds]));
      return values(left) === values(right);
    }
    function reactionMenuReady(current = widgetMenu(name)) {
      if (
        !rules.length ||
        (padPulse && !selected) ||
        lastDevice === "off" ||
        lastDevice === "loading" ||
        (mouse && !view.canArm())
      )
        return false;
      if (current && (!current.complete || current.offline || current.onlyCommands)) return false;
      if (current?.rules.length) {
        if (sourceKind === "manual") {
          // Pasted ranges can use aliases (Low/Gentle) but cannot substitute
          // a different reaction at the same price and duration.
          const canonical = (label) =>
            label.startsWith("Random")
              ? label
              : (effects.find(([, pattern]) => pattern.test(label))?.[0] ?? label);
          if (
            rules.some((r) => {
              const offered = ruleAt(current.rules, r.amount);
              return (
                !offered ||
                offered.seconds !== r.seconds ||
                canonical(offered.label) !== canonical(r.label)
              );
            })
          )
            return false;
        } else if (!sameRules(current.rules, rules)) return false;
      }
      return true;
    }
    if (demo || name === starter) {
      $("probe").hidden = $("arm").hidden = true;
      $("safety").textContent = t(
        "Practice · live tips unavailable",
        "Тренировка · отправка недоступна",
      );
    }
    // Browser alerts may be suppressed behind a fullscreen player. A modal
    // inside our shadow root also works above native video in the top layer.
    function finishPrompt(accepted) {
      const resolve = resolvePrompt;
      if (!resolve) return;
      clearInterval(promptTimer);
      padConfirmation = undefined;
      resolvePrompt = undefined;
      if (prompt.open) prompt.close();
      resolve(accepted && (!paymentDeadline || performance.now() < paymentDeadline));
      paymentDeadline = 0;
    }
    click("cancelLive", () => finishPrompt(false));
    const canActivate = (fromPad) =>
      view.canArm() || (fromPad && view.hiddenPanel() && view.controlsReady());
    function termsVisible(last) {
      const dialog = prompt.getBoundingClientRect();
      const top = $("liveTitle").getBoundingClientRect().top;
      const bottom = $(last).getBoundingClientRect().bottom;
      return top >= Math.max(0, dialog.top) && bottom <= Math.min(innerHeight, dialog.bottom);
    }
    click("confirmLive", () => {
      if (!termsVisible("liveTerms")) {
        prompt.scrollTop = 0;
        $("cancelLive").focus({ preventScroll: true });
        return;
      }
      finishPrompt(prompt.open && visible(prompt) && canActivate(!!padConfirmation) && focused());
    });
    prompt.oncancel = (e) => {
      e.preventDefault();
      finishPrompt(false);
    };
    prompt.onclose = () => {
      if (!prompt.open) finishPrompt(false);
    };
    function confirmOnPad(now, pad) {
      // A controller must never confirm a scrolled-out recipient or threshold.
      if (!termsVisible("padPrompt")) return abort();
      const { step, bumper, start } = padConfirmation;
      const state = step(now, pad.buttons);
      if (state === "cancel") return stop(t("Activation cancelled", "Включение отменено"));
      if (state === "accept") return finishPrompt(true);
      const key = layout.buttons[bumper];
      const message =
        state === "release"
          ? t("Release both buttons", "Отпустите обе кнопки")
          : state === "ready"
            ? t(
                "To enable, hold " + key + " alone for 1 s",
                "Для включения держите только " + key + " 1 с",
              )
            : t("Keep holding " + key, "Держите " + key);
      const line = message + " · " + Math.ceil((10000 - (now - start)) / 1000) + t(" s", " с");
      if ($("padPrompt").textContent !== line) $("padPrompt").textContent = line;
    }
    function askToEnable(limit, bumper, payment = false) {
      $("liveQuestion").textContent = payment
        ? t("Send to ", "Отправить в ")
        : t("Enable real tips for ", "Включить реальные чаевые для ");
      $("liveWarning").textContent = mouse
        ? t(
            "TipPad sends /tip in public chat. Only mouse controls are active.",
            "TipPad отправляет /tip в общий чат. Геймпад отключён.",
          )
        : t(
            "TipPad sends /tip in public chat. The controller stays active with the panel hidden in fullscreen.",
            "TipPad отправляет /tip в общий чат. В полном экране геймпад работает и при скрытой панели.",
          );
      $("liveWarning").textContent +=
        batch && (padPulse || (mouse && pulse))
          ? t(" Quick batches always require confirmation.", " Пакет всегда требует подтверждения.")
          : infinite && (padPulse || (mouse && pulse))
            ? prefsControl.limit
              ? t(
                  " ∞ repeats until you stop or the session limit or balance runs out.",
                  " ∞ работает до остановки, исчерпания лимита сеанса или баланса.",
                )
              : t(
                  " ∞ can spend your entire balance unless you stop it.",
                  " Без лимита ∞ может израсходовать весь баланс.",
                )
            : t(" The threshold applies to the full sequence.", " Порог действует на всю серию.");
      $("liveExit").textContent = mouse
        ? t(
            "Press Esc or switch browser tabs to turn off live tips.",
            "Нажмите Esc или смените вкладку браузера, чтобы выключить отправку.",
          )
        : t(
            "Double-click a stick or switch browser tabs to turn off live tips.",
            "Дважды нажмите стик или смените вкладку браузера, чтобы выключить отправку.",
          );
      $("confirmLive").textContent = payment ? t("Send", "Отправить") : t("Enable", "Включить");
      $("confirmLive").disabled = payment;
      $("liveExit").hidden = payment;
      $("expires").hidden = !payment;
      $("liveRoom").textContent = name;
      $("liveLimit").textContent = limit;
      $("liveBudget").textContent = $("budget").textContent;
      $("padPrompt").hidden = !bumper;
      if (bumper) {
        const start = performance.now();
        padConfirmation = { bumper, start, step: activationConfirmation(bumper, start) };
        $("padPrompt").textContent = t("Release both buttons", "Отпустите обе кнопки");
      }
      prompt.showModal();
      prompt.scrollTop = 0;
      $("cancelLive").focus({ preventScroll: true });
      return new Promise((resolve) => {
        resolvePrompt = resolve;
        if (payment) {
          const start = performance.now();
          paymentDeadline = start + 10000;
          const tick = () => {
            const elapsed = performance.now() - start;
            if (elapsed >= 10000) return finishPrompt(false);
            $("confirmLive").disabled = elapsed < 400;
            const label =
              t("Cancels in ", "Отмена через ") + durationText(Math.ceil((10000 - elapsed) / 1000));
            if ($("expires").textContent !== label) $("expires").textContent = label;
          };
          tick();
          promptTimer = setInterval(tick, 100);
        }
      });
    }
    async function toggleLive(bumper) {
      if (demo || name === starter || !$("toys").hidden || !canActivate(!!bumper)) return;
      $("updates").open = false;
      if (live) return stop(t("Live tips disabled", "Отправка выключена"));
      if (arming) return;
      activation.reset();
      gesture.reset();
      machine?.reset();
      arming = true;
      try {
        if ((mouse || padPulse) && !reactionMenuReady())
          return status(t("Check the toy connection and menu", "Проверьте устройство и меню"));
        if (busy || !machine || (!mouse && !padKey) || !focused() || !receiver(name) || !usable())
          return status(
            t(
              "Check the room, controller and input focus.",
              "Проверьте комнату, геймпад и фокус ввода.",
            ),
          );
        snapshot = JSON.stringify(profile);
        widgetSeen = false;
        refreshBudget();
        if (prefsControl.limit && spent >= prefsControl.limit)
          return status(
            t("Session limit reached · open Session", "Лимит исчерпан · откройте «Сеанс»"),
          );
        if (!unchanged()) {
          render();
          return status(t("Check the updated menu and settings", "Проверьте меню и настройки"));
        }
        const ticket = epoch,
          key = padKey,
          total = spent,
          settings = prefsControl;
        if (series || padPulse || (mouse && pulse)) {
          try {
            balance();
          } catch (e) {
            return status(
              e.message + t(" · live sequences unavailable", " · отправка серий недоступна"),
            );
          }
        }
        const fixedApproval = (padPulse || (mouse && pulse)) && (infinite || batch);
        const limit = fixedApproval
          ? $("pulseCost").textContent +
            t(" · Always confirm the start.", " · Запуск всегда с подтверждением.")
          : profile.limit
            ? t("No confirmation for tips up to ", "Сразу до ") +
              tokenCount(profile.limit) +
              t(".", " включительно.")
            : t("Every amount requires confirmation.", "Каждая сумма требует подтверждения.");
        const chat = inspectChat();
        if (!(await askToEnable(limit, bumper)) || disposed || ticket !== epoch) return;
        await session.exclusive(() => {
          const current = inspectChat();
          if (
            disposed ||
            ticket !== epoch ||
            busy ||
            padKey !== key ||
            !machine ||
            !canActivate(!!bumper) ||
            !usable() ||
            !unchanged() ||
            readSpend() !== total ||
            JSON.stringify(settings) !== JSON.stringify(prefsControl) ||
            current.field !== chat.field ||
            current.send !== chat.send ||
            current.box !== chat.box ||
            !receiver(name) ||
            (!mouse && (!padKey || identity(readPad()) !== padKey))
          )
            return stop(t("Check the room and controller", "Проверьте комнату и контроллер"));
          ++epoch;
          live = true;
          stoppedRun = false;
          gesture.reset();
          machine.reset();
          lastFrame = performance.now();
          main.classList.add("live");
          $("mode").textContent = t("LIVE", "ТОКЕНЫ");
          $("arm").textContent = t("Disable live tips", "Выключить отправку");
          status(t("Live tips · ", "Реальные чаевые · ") + name);
          return true;
        });
      } catch (e) {
        if (!disposed) stop(e.message);
      } finally {
        arming = false;
      }
    }
    click("arm", toggleLive);
    const receiptStatus = (run) =>
      (run.paused ? t("Paused · ", "Пауза · ") : "") + t("Checking balance", "Проверяем баланс");
    function pauseSeries() {
      const run = active;
      if (!run) return;
      if (run.sending && !run.tip.batch)
        return stop(t("Step cancelled before sending", "Шаг отменён до отправки"));
      const now = performance.now();
      if (run.paused) {
        run.due = run.tip.batch ? now : now + Math.max(500, run.left);
        run.paused = false;
      } else {
        run.paused = true;
        run.left = run.due - now;
      }
      $("freeze").textContent = run.paused ? t("Resume", "Продолжить") : t("Pause", "Пауза");
      if (run.awaiting && !run.change) status(receiptStatus(run));
    }
    // Pause on press so holding the pointer cannot send more tips. The
    // matching click must not resume, even after a slow balance update.
    const freeze = $("freeze");
    let resumeRun;
    freeze.onpointerdown = (e) => {
      if (!e.isTrusted || e.button !== 0 || !active?.tip.batch) return;
      resumeRun = active.paused ? active : null;
      if (!active.paused) pauseSeries();
    };
    freeze.onkeydown = (e) => {
      if (e.repeat) e.preventDefault();
    };
    freeze.onclick = (e) => {
      if (!e.isTrusted || disposed || room() !== name || e.detail > 1) return;
      if (active?.tip.batch && e.detail && (resumeRun !== active || !active.paused)) return;
      resumeRun = null;
      pauseSeries();
    };
    const halt = () => {
      if (active) stop(t("Sequence stopped", "Серия остановлена"));
    };
    $("halt").addEventListener("pointerdown", (e) => {
      if (e.isTrusted) halt();
    });
    click("halt", halt);

    const switchButtons = [$("switchPrev"), $("switchNext"), $("switchConfirm")];
    const direction = (id) => (id === 14 || id === 2 ? -1 : id === 15 || id === 1 ? 1 : 0);
    function drawSwitcher(run) {
      const choices = run.choices;
      $("switcher").hidden = choices.length < 2;
      if (choices.length < 2) return;
      const pending = run.change;
      const index = choices.indexOf(selected);
      $("switchCurrent").textContent =
        (pending ? t("Current · ", "Сейчас · ") : t("Next · ", "Далее · ")) +
        selected.label +
        " · " +
        tokenCount(selected.amount) +
        " · " +
        secondsText(selected.seconds);
      for (const [i, id] of [
        [-1, "switchPrev"],
        [1, "switchNext"],
      ]) {
        const rule = choices[index + i];
        const button = $(id);
        button.hidden = !!pending;
        button.disabled = !rule;
        const key = i < 0 ? "←" : "→";
        const prefix = key + (padPulse ? " / " + layout.buttons[i < 0 ? 2 : 1] : "");
        button.textContent = prefix + (rule ? " · " + rule.label + " " + rule.amount : "");
      }
      $("switchConfirm").hidden = !pending;
      if (pending) {
        $("switchConfirm").textContent =
          t("Confirm ", "Подтвердить ") +
          pending.rule.label +
          " · " +
          tokenCount(pending.rule.amount) +
          t(" per tip", " за шаг");
        $("switchConfirm").disabled = true;
      }
      $("switchHint").textContent = pending
        ? t("Confirm to start the next step", "Следующий шаг ждёт подтверждения")
        : t("Switch for the next tip · same gap", "Смена со следующего шага · пауза сохраняется");
    }
    function changeEffect(run, delta, button = null) {
      if (!run?.tip.infinite || active !== run || run.change || run.tip.menu !== menuId) return;
      const rule = run.choices[run.choices.indexOf(selected) + delta];
      if (!rule) return;
      if (run.real) {
        checkBudget(rule.amount);
        const warning = repeatWarning(rule, run.awaiting ? run.record : undefined);
        if (warning || (rule.amount > run.tip.quick && !run.approved.has(rule.amount))) {
          run.change = { rule, button, warning, since: performance.now() };
          signal("request");
          drawSwitcher(run);
          return;
        }
      }
      selectEffect(rule);
      drawSwitcher(run);
    }
    function confirmChange(run) {
      const change = run?.change;
      if (!change || active !== run || run.tip.menu !== menuId) return;
      const elapsed = performance.now() - change.since;
      if (elapsed < 400 || elapsed >= 7000) return;
      if (change.button !== null && !priceVisible()) return stop(clippedPrice);
      checkBudget(change.rule.amount);
      run.approved.add(change.rule.amount);
      run.change = null;
      selectEffect(change.rule);
      drawSwitcher(run);
      signal("confirm");
    }
    for (const [index, control] of switchButtons.entries()) {
      control.onclick = (event) => {
        const run = active;
        if (
          !event.isTrusted ||
          event.detail > 1 ||
          !run?.tip.infinite ||
          run.held !== null ||
          !usable() ||
          !visible(control) ||
          control.disabled
        )
          return;
        try {
          if (index === 2) confirmChange(run);
          else changeEffect(run, index === 0 ? -1 : 1);
        } catch (e) {
          stop(e.message);
        }
      };
      control.onkeydown = (e) => {
        if (e.repeat) e.preventDefault();
      };
    }
    function scanRun(run, pad) {
      const down = [];
      pad.buttons.forEach((b, i) => {
        if (b.pressed || b.value > 0.12) down.push(i);
      });
      if (!down.length) {
        const held = run.held;
        run.held = null;
        if (run.tip.infinite && direction(held)) {
          const duration = performance.now() - run.heldSince;
          try {
            if (run.change) {
              if (held === run.change.button && duration >= 1000) confirmChange(run);
            } else if (duration >= 25) changeEffect(run, direction(held), held);
          } catch (e) {
            stop(e.message);
          }
        }
        return;
      }
      if (down.length === 1 && down[0] === run.held) {
        if (performance.now() - run.heldSince > 2000)
          stop(
            t("Button not released · sequence cancelled", "Кнопка не отпущена · серия отменена"),
          );
        return;
      }
      if (run.held === null && down.length === 1 && [4, 5].includes(down[0])) {
        run.held = down[0];
        run.heldSince = performance.now();
        pauseSeries();
        return;
      }
      if (
        run.tip.infinite &&
        run.held === null &&
        down.length === 1 &&
        direction(down[0]) &&
        (!run.change || run.change.button === down[0])
      ) {
        run.held = down[0];
        run.heldSince = performance.now();
        return;
      }
      stop(t("Stopped with the controller", "Остановлено с геймпада"));
    }
    async function play(tip, held) {
      const run = {
        tip,
        choices: tip.infinite ? rules.filter((r) => r.seconds) : [],
        approved: new Set([tip.amount]),
        held,
        done: 0,
        spent: 0,
        paused: false,
        sending: false,
        awaiting: false,
        due: performance.now(),
        heldSince: performance.now(),
        real: live,
        key: padKey,
        epoch,
      };
      stoppedRun = false;
      active = run;
      busy = true;
      main.classList.add("running");
      main.scrollTop = 0;
      $("run").hidden = false;
      drawSwitcher(run);
      $("progress").hidden = !!tip.infinite;
      $("progress").max = tip.steps.length;
      $("progress").value = 0;
      $("freeze").textContent = t("Pause", "Пауза");
      $("freeze").disabled = false;
      const guard = () => {
        if (disposed || active !== run || epoch !== run.epoch) throw Error(t("Cancel", "Отмена"));
        if (tip.infinite && (tip.menu !== menuId || !run.choices.includes(selected)))
          throw Error(t("Menu changed · check the amounts", "Меню изменилось · проверьте суммы"));
        if (run.change && performance.now() - run.change.since >= 7000)
          throw Error(t("Switch confirmation timed out", "Время подтверждения смены истекло"));
        if (run.real) {
          checkAutoTip();
          checkBudget();
        }
        const pad = mouse ? null : readPad();
        if (
          !focused() ||
          live !== run.real ||
          (!mouse && (!pad || identity(pad) !== run.key)) ||
          performance.now() - lastFrame > 300 ||
          (run.real && !receiver(name))
        )
          throw Error(
            t(
              "Check the tab, controller and settings",
              "Проверьте вкладку, контроллер и настройки",
            ),
          );
        if (!mouse) scanRun(run, pad);
        if (active !== run) throw Error(t("Cancel", "Отмена"));
      };
      const showRun = (text) => {
        const change = run.change;
        if (change) {
          const age = performance.now() - change.since;
          $("switchConfirm").disabled = age < 400;
          const holding =
            change.button !== null &&
            change.button === run.held &&
            performance.now() - run.heldSince >= 1000;
          text =
            change.warning +
            continuousCost(change.rule.amount) +
            " · " +
            (change.button === null
              ? t("Confirm", "Подтвердите")
              : holding
                ? t("Release to confirm", "Отпустите для подтверждения")
                : t("Hold ", "Держите ") + layout.buttons[change.button] + t(" for 1 s", " 1 с")) +
            " · " +
            Math.ceil((7000 - age) / 1000) +
            t(" s", " с");
        }
        const label =
          change?.rule.label ??
          (tip.infinite ? (run.awaiting ? run.lastLabel : selected.label) : tip.label);
        status(
          (run.real ? "" : t("Test · ", "Тест · ")) +
            (tip.batch ? t("Quick batch · ", "Пакет · ") : tip.infinite && !change ? "∞ · " : "") +
            label +
            " · " +
            text +
            (padPulse && !tip.batch ? " · " + gapText() : ""),
        );
        const summary =
          t("Steps ", "Шагов ") +
          run.done +
          (tip.infinite ? " / ∞" : "/" + tip.steps.length) +
          " · " +
          (tip.infinite
            ? tokenCount(run.spent)
            : run.spent + t(" of ", " из ") + tokenCount(tip.amount)) +
          (run.real ? "" : t(" · no charge", " · без списаний"));
        if ($("remaining").textContent !== summary) $("remaining").textContent = summary;
      };
      try {
        guard();
        let expected = run.real ? balance() : tip.amount;
        if (!tip.infinite && expected < tip.amount)
          throw Error(
            t("Insufficient tokens for the full sequence", "Недостаточно токенов на всю серию"),
          );
        while (tip.infinite || run.done < tip.steps.length) {
          // No queued timeouts. A paused, stalled or cancelled run cannot catch up.
          let step;
          for (;;) {
            guard();
            step = nextStep(tip, run.done, selected);
            if (tip.infinite && run.real) {
              if (step.amount > tip.quick && !run.approved.has(step.amount))
                throw Error(t("Unconfirmed price", "Цена не подтверждена"));
              if (prefsControl.limit && prefsControl.limit - spent < step.amount)
                return stop(
                  t("Session limit · remaining ", "Лимит сеанса · осталось ") +
                    tokenCount(prefsControl.limit - spent),
                );
              if (expected < step.amount)
                return stop(
                  t("Insufficient balance for the next tip", "Не хватает баланса на следующий шаг"),
                );
            }
            const now = performance.now();
            // Prepare just before the target click. A slow balance update
            // delays the step, never shortens the following cycle.
            const until = run.due - now - (tip.pulse && run.real ? prepareMs : 0);
            if (!run.paused && !run.change && run.held === null && until <= 0) break;
            if (run.paused) showRun(t("Pause", "Пауза"));
            else if (run.held !== null) showRun(t("Release the button", "Отпустите кнопку"));
            else
              showRun(
                tokenCount(step.amount) +
                  t(" in ", " через ") +
                  Math.ceil((run.due - now) / 1000) +
                  t(" s", " с"),
              );
            await pause(tip.pulse && until > 0 ? Math.min(60, Math.ceil(until)) : 60);
          }
          // Once chat preparation begins, this local step owns the debit,
          // receipt and duration. New selections only affect the next step.
          if (!usable())
            throw Error(t("An input field or dialog is active", "Активно поле ввода или диалог"));
          const checkStep = () => {
            guard();
            if (!usable())
              throw Error(t("An input field or dialog is active", "Активно поле ввода или диалог"));
            if (run.real && balance() !== expected)
              throw Error(t("Balance changed", "Баланс изменился"));
          };
          run.sending = true;
          $("freeze").disabled = !tip.batch;
          showRun(t("Step ", "Шаг ") + (run.done + 1) + " · " + tokenCount(step.amount));
          if (run.real) {
            run.sentAt = await sendChatTip(
              step.amount,
              checkStep,
              () => {
                run.record = accountAttempt(step.amount).record;
                run.awaiting = true;
              },
              tip.batch
                ? [$("freeze")]
                : tip.pulse
                  ? [
                      gap,
                      wide,
                      $("wideLabel"),
                      $("wideText"),
                      ...(tip.infinite ? switchButtons : []),
                    ]
                  : null,
              tip.batch ? () => run.paused || run.held !== null : null,
            );
            guard();
            if (run.sentAt === null) {
              run.sending = false;
              continue;
            }
          } else run.sentAt = performance.now();
          estimate(step.amount, run.real);
          if (tip.pulse && !tip.batch) {
            const sent = tip.infinite ? step : tip.rule;
            run.lastSeconds = sent.seconds;
            run.lastLabel = sent.label;
          }
          // A real batch is paced by the exact debit below. Test mode has
          // no receipts, so yield between simulated steps for Pause and Stop.
          run.interval = tip.batch
            ? run.real
              ? 0
              : 100
            : tip.pulse
              ? pulseInterval(run.lastSeconds)
              : step.wait * 1000;
          run.due = run.sentAt + run.interval;
          run.sending = false;
          $("freeze").disabled = false;
          if (run.real) {
            for (;;) {
              guard();
              showRun(receiptStatus(run));
              const current = balance();
              if (current !== expected && current !== expected - step.amount)
                throw Error(t("Unexpected balance change", "Неожиданное изменение баланса"));
              if (performance.now() - run.sentAt > 5000)
                throw Error(t("No confirmation from the site", "Нет подтверждения на странице"));
              if (current === expected - step.amount) break;
              await pause(75);
            }
            matchedAttempt(run.record);
            run.awaiting = false;
          }
          if (run.real) expected -= step.amount;
          run.spent += step.amount;
          run.done++;
          if (!tip.infinite) $("progress").value = run.done;
        }
        active = null;
        main.classList.remove("running");
        $("run").hidden = true;
        reportAttempt(
          (run.real
            ? t("Balance change matched · ", "Изменение баланса совпало · ")
            : t("Test complete · ", "Тест завершён · ")) + describe(tip),
        );
      } catch (e) {
        if (active === run) stop(t("Stopped · ", "Стоп · ") + e.message);
      } finally {
        busy = false;
        machine?.reset();
      }
    }
    async function submit(tip, held = null, confirmed = false) {
      if (busy || !focused()) return;
      stoppedRun = false;
      if (
        tip.pulse &&
        (tip.rule !== selected ||
          tip.menu !== menuId ||
          tip.live !== live ||
          tip.infinite !== infinite ||
          tip.batch !== batch ||
          (!tip.infinite && tip.steps.length !== countField().valueAsNumber) ||
          (!tip.batch && tip.interval !== pulseInterval()))
      )
        return stop(
          t("Pulse changed · check the settings", "Пульсация изменилась · проверьте настройки"),
        );
      if (live) {
        try {
          checkBudget(tip.amount);
          if (tip.steps) {
            checkAutoTip();
            const hold = sequenceHold();
            if (hold) return status(hold);
          }
          if (
            held === null &&
            !confirmed &&
            (tip.batch || tip.infinite || tip.amount > profile.limit || repeatWarning(tip))
          )
            return stop(t("Check the previous attempt", "Проверьте предыдущую попытку"));
        } catch (e) {
          return stop(e.message);
        }
      }
      if (tip?.steps) return play(tip, held);
      if (!live) {
        estimate(tip.amount, false);
        return status(
          t("Test · ", "Тест · ") +
            tokenCount(tip.amount) +
            " · " +
            tip.label +
            t(" · no charge", " · без списания"),
        );
      }
      busy = true;
      const startEpoch = epoch,
        key = padKey;
      const guard = () => {
        const current = mouse ? null : readPad();
        checkBudget(tip.amount);
        if (
          disposed ||
          epoch !== startEpoch ||
          !focused() ||
          performance.now() - lastFrame > 300 ||
          !receiver(name) ||
          !usable() ||
          !live ||
          (!mouse && (!key || identity(current) !== key || stickPressed(current)))
        )
          throw Error(
            t(
              "Recipient, settings or controller changed",
              "Получатель, настройки или контроллер изменились",
            ),
          );
      };
      let attempt;
      try {
        await sendChatTip(tip.amount, guard, () => {
          // Settle the prior single before taking a new balance snapshot.
          // A delayed debit from any room (or Auto Tip) could otherwise
          // look like this tip's receipt. Decide before the click, even
          // if the older attempt expires while waiting for the balance.
          checkSingleBalance();
          attempt = accountAttempt(tip.amount, {
            single: true,
            approved: confirmed || held !== null,
          });
        });
        if (epoch !== startEpoch) return;
        if (attempt.before !== undefined) {
          receipt = { ...attempt, epoch };
          checkSingleBalance();
        }
        estimate(tip.amount, true);
        reportAttempt(
          t("Sent /tip to chat · ", "Команда /tip передана в чат · ") +
            tokenCount(tip.amount) +
            t(" · check the result on the site", " · проверьте результат на сайте"),
        );
      } catch (e) {
        if (epoch === startEpoch)
          stop(
            (attempt
              ? t("Check chat and balance", "Проверьте чат и баланс")
              : t("Stopped before sending", "Остановлено до отправки")) +
              " · " +
              e.message,
          );
      } finally {
        busy = false;
        machine?.reset();
      }
    }
    click("probe", () => {
      if (live || busy || arming || demo) return;
      stop();
      try {
        if (!focused() || !receiver(name)) throw Error(t("Check the room", "Проверьте комнату"));
        inspectChat();
        status(t("Chat ready · nothing typed or sent", "Чат готов · без ввода и отправки"));
      } catch (e) {
        status(e.message);
      }
    });
    const abort = () => {
      activation.reset();
      gesture.reset();
      if (stoppedRun && !active && !live && !arming) {
        machine?.reset();
        return;
      }
      stop(t("Test · controls reset", "Тест · управление сброшено"));
    };
    const cancel = (e) => {
      if (e.key === "Escape") {
        const dialog = prompt.open || $("config").open;
        abort();
        if (dialog || !e.isTrusted || e.repeat || main.hidden) return;
        if (!$("diagnostics").hidden) setDiagnostics(false);
        else if (!$("sessionEditor").hidden) {
          if (!$("saveSession").disabled) closeSession();
        } else if (!$("appearance").hidden) {
          view.settings(false);
          $("view").focus();
        } else if (!$("editor").hidden || !$("designer").hidden) {
          if (dirtyEditor) $($("editor").hidden ? "discard" : "back").focus();
          else closeEditor();
        } else if ($("toyPaste").open) {
          $("toyPaste").open = false;
          $("toyPaste").querySelector("summary").focus();
        }
      }
      if (
        e.isTrusted &&
        !e.repeat &&
        e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.shiftKey &&
        e.code === "KeyY" &&
        document.fullscreenElement &&
        view.canArm() &&
        !prompt.open &&
        !$("panel").hidden &&
        (live || (!arming && usable() && !$("arm").disabled))
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        void toggleLive();
      }
    };
    const disconnect = ({ gamepad }) => {
      if (mouse) return;
      if (gamepad && !compatible(gamepad) && identity(gamepad) !== padKey) return;
      padKey = undefined;
      abort();
    };
    const blur = (e) => {
      if (e.target === window) abort();
    };
    const manual = (e) => {
      if (!busy || !e.isTrusted || e.target === host) return;
      abort();
    };
    const events = [
      [window, "blur", blur],
      [document, "visibilitychange", abort],
      [window, "pagehide", abort],
      [window, "gamepaddisconnected", disconnect],
      [window, "gamepadconnected", disconnect],
      [window, "keydown", cancel],
      [window, "popstate", abort],
      [window, "pointerdown", manual],
      [window, "keydown", manual],
    ];
    for (const [target, type, fn] of events) target.addEventListener(type, fn, true);
    function stickPressed(pad) {
      return [10, 11].some((id) => pad.buttons[id].pressed || pad.buttons[id].value > 0.12);
    }
    function frame(now) {
      if (disposed) return;
      try {
        view.refreshTarget();
        if (
          resolvePrompt &&
          (!focused() || !canActivate(!!padConfirmation) || !receiver(name) || !visible(prompt))
        )
          abort();
        const screenChange = transitioned;
        transitioned = false;
        if (!notice.hidden && now >= noticeUntil && !busy && !machine?.pending)
          notice.hidden = true;
        if (now >= nextRefresh) {
          nextRefresh = now + 500;
          try {
            if (live) {
              checkBudget();
              checkSingleBalance();
              refreshHold();
            } else if (!arming && $("sessionEditor").hidden) {
              refreshBudget();
              if (
                profile?.vibe &&
                profile.limit !== readAutoLimit() &&
                !$("panel").hidden &&
                !$("config").open &&
                !$("toyPaste").open &&
                !busy
              )
                render();
            }
          } catch (e) {
            stop(e.message);
            $("budget").textContent = e.message;
          }
        }
        if (!$("diagnostics").hidden) refreshDiagnostics();
        const pad = mouse ? undefined : readPad();
        const current = identity(pad);
        if (current !== padKey) {
          activation.reset();
          gesture.reset();
          if (padKey || live) abort();
          else machine?.reset();
          padKey = current;
          const next = chooseLayout(choice, pad?.id);
          if (next !== layout) {
            layout = next;
            refreshLabels();
          }
        }
        // Fullscreen animations may delay one frame. Input has already been
        // reset and must return to neutral before any new selection.
        if (
          (live || active) &&
          (!focused() || now - lastFrame > (screenChange ? 1500 : 300) || (live && !receiver(name)))
        )
          abort();
        lastFrame = now;
        if (active && pad) scanRun(active, pad);
        else if (busy && live && pad && stickPressed(pad))
          stop(t("Stopped · check chat and balance", "Стоп · проверьте чат и баланс"));
        const info = !pad
          ? padIssue
          : layout.title +
            " · " +
            (pad.buttons
              .map((b, i) => (b.pressed ? layout.buttons[i] || "№" + i : ""))
              .filter(Boolean)
              .join(" + ") || t("ready", "готов"));
        if ($("device").textContent !== info) $("device").textContent = info;
        $("device").classList.toggle("issue", !pad);
        const controlsAvailable = !busy && profile && $("toys").hidden && view.canArm();
        $("arm").disabled =
          !live && (arming || (mouse ? !rules.length : !pad) || !controlsAvailable);
        $("probe").disabled = live || !controlsAvailable;
        if (mouse && live && !busy && !resolvePrompt && !usable()) abort();
        const canRead = pad && !busy && !active && (!arming || live);
        const available = canRead && now >= cooldown;
        const canToggle = canRead && usable(true);
        const ready = available && canToggle;
        const padInput =
          ready &&
          machine &&
          !machine.pending &&
          $("toys").hidden &&
          !main.classList.contains("mini");
        if (padPulse && pad && (active?.tip.pulse || padInput)) tuneStick(now, pad);
        else stick.reset();
        if (!padInput) pulseChord.reset();
        else {
          const wasHolding = pulseChord.holdingSince !== undefined;
          const entered = pulseChord.step(now, pad.buttons);
          if (entered || pulseChord.holdingSince !== undefined || wasHolding) {
            gesture.reset();
            activation.reset();
            machine.reset();
            stick.reset();
            if (entered) togglePadPulse();
            else if (pulseChord.holdingSince !== undefined)
              status(
                (padPulse ? t("Exit pulse", "Выйти из пульсации") : t("Pulse", "Пульсация")) +
                  " · " +
                  Math.floor((now - pulseChord.holdingSince) / 8) +
                  "%",
              );
            else
              stop(t("Mode change cancelled · test mode", "Переключение отменено · включён тест"));
            requestAnimationFrame(frame);
            return;
          }
        }
        if (resolvePrompt && padConfirmation) {
          if (!pad || !usable()) abort();
          else confirmOnPad(performance.now(), pad);
        }
        if (
          !ready ||
          live ||
          demo ||
          name === starter ||
          !$("toys").hidden ||
          !machine ||
          machine.pending ||
          main.classList.contains("mini") ||
          !canActivate(true)
        )
          activation.reset();
        else {
          const holding = activation.holdingSince !== undefined;
          const bumper = activation.step(now, pad.buttons);
          if (activation.holdingSince !== undefined) {
            gesture.reset();
            machine.reset();
            const percent = Math.floor((now - activation.holdingSince) / 120) * 10;
            status(
              t("Hold to review live tips · ", "Держите для проверки отправки · ") + percent + "%",
            );
            requestAnimationFrame(frame);
            return;
          }
          if (bumper) {
            status(t("Check the room and threshold", "Проверьте комнату и порог"));
            void toggleLive(bumper);
            requestAnimationFrame(frame);
            return;
          }
          if (holding) status(t("Activation cancelled", "Включение отменено"));
        }
        // Stopping live mode must also work during a pending confirmation
        // and during the short cooldown immediately after a tip.
        if (!canToggle || (!live && (machine?.pending || !available))) gesture.reset();
        else if (gesture.step(now, pad.buttons)) {
          if (view.hiddenPanel()) stop(t("Live tips disabled", "Отправка выключена"));
          else view.collapse();
        }
        if (!machine || !available || main.classList.contains("mini")) machine?.reset();
        else if (!ready) {
          machine.reset();
          if (live)
            stop(
              t(
                "Test · leave the input field or dialog",
                "Тест · выйдите из поля ввода или диалога",
              ),
            );
          else if (focused() && pad.buttons.some((b) => b.pressed))
            status(t("Leave the input field or dialog", "Выйдите из поля ввода или диалога"));
        } else if (live && machine.pending && !priceVisible(true)) stop(clippedPrice);
        else machine.step(now, pad.buttons);
        main.classList.toggle("attention", Boolean(machine?.pending || busy || now < cooldown));
      } catch {
        stop(t("Cannot access the Gamepad API or chat", "Нет доступа к Gamepad API или чату"));
      }
      requestAnimationFrame(frame);
    }
    const refresh = () => {
      if (!disposed && room() === name && !document.hidden) {
        try {
          refreshToys();
        } catch {
          estimated = null;
          rules = [];
          menuId = lastTable = "";
          if (mouse || padPulse || profile?.vibe) {
            stop(t("Menu unavailable", "Меню недоступно"));
            drawReactionButtons();
          }
          $("toyRules").replaceChildren();
          $("toyClock").hidden = true;
          $("toyState").textContent = t("Unknown", "Статус неизвестен");
          $("toyState").classList.remove("connected");
          $("roomDevice").hidden = true;
          $("toySource").textContent = t("Menu unavailable", "Меню недоступно");
          $("toyCreate").disabled = true;
        }
      }
    };
    refreshLabels();
    render();
    refresh();
    const menuTimer = setInterval(refresh, 750);
    if (reopenSettings) {
      view.settings(true);
      selector.focus({ preventScroll: true });
    }
    if (importedCount !== undefined) showImported(importedCount);
    requestAnimationFrame(frame);
    return () => {
      clearInterval(menuTimer);
      gridObserver.disconnect();
      disposed = true;
      stop();
      view.dispose();
      for (const [target, type, fn] of events) target.removeEventListener(type, fn, true);
      host.remove();
    };
  }
  let current, dispose;
  // Rebuild from saved settings, with fresh input state and no live session.
  function replacePanel(next, options) {
    dispose?.();
    if (current !== next) ignoredRooms.clear();
    current = next;
    dispose = next ? mount(next, options) : null;
  }
  function route() {
    const candidate = room();
    const next =
      candidate && (current === candidate || receiver(candidate)) ? candidate : undefined;
    if (next === current) return;
    replacePanel(next);
  }
  route();
  setInterval(route, 400);
})();
