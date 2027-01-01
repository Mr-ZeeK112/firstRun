# Contributing to FirstRun

Try the CLI on a Node.js or Python project you maintain. If it misses a broken instruction or flags a valid one, share a minimal README block, the relevant package.json fields, the FirstRun version and the expected result. Replace private paths, tokens, company names and environment values with examples.

## Working on a change

1. Use Node.js 22 or newer with npm. Run `npm test` from the repository root.
2. Add a small failing test under `test/`. Include both a valid case and a failure when introducing a rule.
3. Keep the checker in `src/markdown.js` and `src/check.js` free of filesystem, network and process calls. The CLI and browser both use it.
4. Run `npm run demo` after editing the checker, sample files or demo template. Commit the generated `docs/index.html` with your change.
5. Run `npm test` and `node src/cli.js . --strict`. Explain what a new contributor would have experienced before the change.

The test suite runs npm against local fixtures with no third-party dependencies. Use a trusted checkout. To check the demo manually, compare both examples, edit a script name, toggle a companion file, and save the JSON report.

## Where help would be useful

- Collect small examples of valid installation instructions that the current parser skips.
- Improve Python metadata handling and Node.js version comparisons.
- Improve offline dependency support for the isolated runner.

Keep static analysis separate from execution. Avoid putting raw file contents or install logs into reports.
