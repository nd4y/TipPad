# TipPad contributor guidelines

Read both READMEs, the [development instructions](docs/en/development-standard.md), the [repository policy](.repo-policy.json) and the [rules](.standards/rules.en.md). Apply the web and integration profiles. Submit changes on a branch through a pull request. The owner merges.

- Use Node.js 24.18.0. Bootstrap the locked toolkit and hooks as documented. Run `npm ci --ignore-scripts`, `npm run format`, `npm run check`, `npm test` and the offline browser suite. Review the diff and run the CI range check before pushing.
- Keep README.md, README.ru.md and the matching English and Russian guide pages current in the same change. Review screenshots for personal information. Use only synthetic profiles and fixtures.
- Never send a tip, operate an account, collect credentials or automate real sessions for a test. Keep live sending off by default. Preserve room and focus checks, total confirmation and cancellation. If an outcome is uncertain, stop without retrying.
- Update the toolkit only through a reviewed versioned export. Report missing checks, tested versions and rollback steps. Do not deploy or release as part of a source change.
