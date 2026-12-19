# Developing TipPad

[Русский](../ru/development-standard.md) · [Project overview](../../README.md) · [Rules](../../.standards/rules.en.md)

TipPad is an experimental userscript. The [repository policy](../../.repo-policy.json) selects the web and integration profiles of standard 0.4.0. Its adoption status is `adopting`. The installable file is `TipPad.user.js`. It needs no build step. Keep `demo.html` beside it for offline practice.

## Set up a checkout

Use Git, Node.js 24.18.0, npm, tar and a POSIX shell. From the repository root, install the pinned checker and its local hook.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm ci --prefix .standards --ignore-scripts --no-audit --no-fund
node .standards/install-gitleaks.mjs
node .standards/install-hooks.mjs
```

The installer verifies the Gitleaks download. The hook checks staged content and preserves existing hooks. If the checkout has multiple worktrees, add `node .standards/check.mjs staged` to the existing pre-commit hook manually. Keep the shared hook configuration intact.

## Check a change

Start with a clean working tree. Review the formatting diff before staging changes.

```sh
npm run format
npm run check
npm test
```

The check covers repository structure and syntax. The tests exercise controller inputs and tip plans. For browser changes, install the test dependencies and Chromium, then run the offline browser suite.

```sh
npx playwright install chromium
npm run test:browser
```

Use synthetic rooms and balances. Check both hands, keyboard focus, narrow windows, long labels, confirmation of the full series amount, and cancellation when the recipient changes or the controller disconnects. Verify that the demo cannot send tips. Record hardware and live site compatibility separately. Never spend tokens during automated tests.

## Prepare an update

Start from the target branch. Use a higher version for each published change to `TipPad.user.js`. For example, run `npm version 1.4.0-beta.1 --no-git-tag-version` for a PR into `develop`, or `npm version 1.4.0 --no-git-tag-version` for a PR into `main`. Pick one command for the intended channel. The npm version hook updates both userscript URLs and the version from `package.json`. Run `node channel.cjs` if lifecycle scripts were disabled. Review the diff and repeat all checks. CI verifies the channel against the target branch.

Keep the original `@name` and `@namespace` on both branches. Check that replacement keeps a synthetic profile, including when returning to an older Stable. Never publish a lower version to roll back an automatic update. Restore the reviewed code with a higher version through a PR.

## Submit a pull request

Use `main` by default. For Beta, substitute `develop` for `main` in the comparison below. The strict documentation policy requires meaningful updates to both [English](../../README.md) and [Russian](../../README.ru.md) READMEs and at least one corresponding Markdown page in each of `docs/en` and `docs/ru` in the same pull request. Keep both languages consistent. Include the tested revision, checks, limitations and rollback steps in the review.

Fetch the base branch and run the full comparison with complete commit IDs. Scan the entire publishable history before the first public push and whenever moving code into a public repository.

```sh
git fetch origin main
node .standards/check.mjs ci "$(git rev-parse origin/main)" "$(git rev-parse HEAD)"
.standards/bin/gitleaks git . --log-opts=--all --redact --no-banner --config .standards/gitleaks.toml
```

The `repository-standard` workflow checks the proposed change, including formatting, documentation and Gitleaks. The `controller-tests` job checks product behavior. Review both results for the latest commit. The maintainer merges the pull request and can make the checks required after the workflow reaches `main` and runs successfully there. Verify the branch rules separately.

## Roll back

Disable the userscript and reload open room tabs. Restore the previous reviewed version if necessary. Revert published code through a pull request. To disconnect the local hook, restore the previous `core.hooksPath` from `repository-standard-hook.json` in the Git directory. If it was empty, run `git config --local --unset core.hooksPath`.
