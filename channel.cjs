// npm version --no-git-tag-version updates package.json and the lockfile first.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

function channel(version) {
  assert.match(version, /^\d+\.\d+\.\d+(-beta\.[1-9]\d*)?$/, "Use X.Y.Z or X.Y.Z-beta.N");
  return version.includes("-beta.") ? "develop" : "main";
}

function stamp(source, version) {
  const url = `https://raw.githubusercontent.com/nd4y/TipPad/${channel(version)}/TipPad.user.js`;
  const end = source.indexOf("// ==/UserScript==");
  assert(end > 0, "Missing metadata block");
  let header = source.slice(0, end);
  for (const [key, value] of Object.entries({ version, updateURL: url, downloadURL: url })) {
    const line = new RegExp(`^(// @${key} +).+$`, "gm");
    assert.equal(header.match(line)?.length, 1, `Expected a single @${key}`);
    header = header.replace(line, (_, prefix) => prefix + value);
  }
  return header + source.slice(end);
}

if (require.main === module) {
  const { version } = require("./package.json");
  const file = path.join(__dirname, "TipPad.user.js");
  const source = fs.readFileSync(file, "utf8");
  const updated = stamp(source, version);
  if (process.argv[2] === "--check") {
    const target = process.env.TIPPAD_TARGET;
    if (target === "main" || target === "develop") {
      assert.equal(channel(version), target, "Wrong update channel for the target branch");
    }
    assert(source === updated, "Userscript metadata is out of date. Run node channel.cjs");
  } else {
    assert.equal(process.argv.length, 2, "Unexpected argument");
    fs.writeFileSync(file, updated);
  }
}

module.exports = { stamp };
