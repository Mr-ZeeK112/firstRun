# FirstRun 0.4.0 beta

Check the setup instructions in a Node.js or Python project before a new contributor tries them. The default scan reads files without running the downloaded project. No account, paid API or npm dependencies are needed.

## Test the beta

Open [the demo](https://mr-zeek112.github.io/firstRun/) in a browser and press **Test FirstRun**. Expect **3 of 3 passed**. No account or terminal is required. These three checks run offline on sample files. The saved results for 100 public repositories include separate Linux installation and startup attempts.

[Report a problem](https://github.com/Mr-ZeeK112/firstRun/issues/new). Please include what you expected and what happened.

FirstRun found local instructions to check in 71 of the same 100 repositories, up from 45. The other 29 had only workflow or configuration evidence. In a prepared environment, all 100 installation commands completed, including an alternate Poetry dependency. The 90 successful startup checks covered imports, command help and a source file. None of nine server apps was confirmed ready. See [all 100 outcomes](benchmark/RUNS.md) and [test conditions](benchmark/README.md).

## More ways to use the phone demo

1. Download the standalone demo HTML or open `docs/index.html` from the extracted project in a browser with JavaScript enabled. A file preview may only display the text.
2. Tap **Fixed example**. Type **npm run dev** into **Check a command**, then tap **Check**. Change dev to missing and check again. The first matches a script, the second reports its absence.
3. Tap **Python example** and try **python app.py**. Then try **pip install -r missing.txt**. The instructions are checked against the selected files and never run.
4. To check a real public project, paste its GitHub home link into the top box. Try https://github.com/expressjs/express or https://github.com/psf/requests and tap **Scan GitHub**. Wait for the project name and revision in the report. A failed request leaves the previous result visible.
5. **Explore 100 saved test results offline** opens the recorded comparison. This does not change the live project in the editor.
6. Tap **Save report** for a readable text file, **Save JSON** for developer data or **Save badge** for a small SVG status image. On Android, look in Downloads.

For private projects choose **Select files**. Pick the guide and settings together, plus relevant filenames such as package-lock.json, app.py or requirements.txt. On some phones, long-press one file before selecting the others. Use **Other files in this project** to correct missing file indicators. The browser reads named guides and settings. It only checks the names of scripts, lockfiles and environment templates. Avoid selecting secrets. Local edits are in memory only. Re-selecting an example discards edits.

## Commands on a computer

Extract the ZIP. Open a terminal in the folder containing src and package.json. Use Node.js 22 or newer. Run one command at a time. The first two examples require internet.

~~~sh
node src/cli.js --repo https://github.com/expressjs/express
node src/cli.js --repo psf/requests --json
node src/cli.js examples/fixed
node src/cli.js examples/python
node src/cli.js "../my project" --report setup.txt --badge firstrun.svg
node src/cli.js --file examples/fixed/app.js
node src/cli.js --file examples/python/app.py
node src/cli.js --file examples/fixed/package.json
node src/cli.js --file examples/fixed/README.md
~~~

Replace the sample path with your folder or file. A folder checks the instructions against the whole set of recognized files. A single JavaScript (.js, .mjs, .cjs), Python (.py) or JSON file gets a syntax check only. Python syntax checking requires python3. A recognized guide passed to --file is checked with the settings in its own folder. Use the project root for guides inside docs. Arbitrary files, private GitHub URLs, subfolder URLs and links to individual GitHub files are outside the URL scanner.

Use --strict to fail on warnings. Use --github for workflow annotations. Choose either --report output.txt or --report output.json to create a new report. Existing output files are protected from overwrites. A badge shows the documentation status for this scan and never certifies an installation.

## What gets checked

- Root README, CONTRIBUTING, INSTALL, installation, development, getting started, quickstart, setup, index, usage and building guides, including Markdown, text and common reStructuredText layouts. Includes selected nested documentation in docs, doc and .github, up to six workflow files and six workspace manifests. The checker does not follow external documentation links.
- Common npm, pnpm, Yarn and Bun scripts, lockfile requirements, named template copies, package name matches and some Node.js version requirements. Other directories and generated projects may be skipped.
- Python requirements references, editable installs, common pip, uv, Poetry, PDM and Pipenv commands, simple Python file names, and basic package metadata in pyproject.toml or setup.cfg. Name checks are heuristic. FirstRun does not resolve every dependency, parse all TOML, evaluate setup.py or validate arbitrary shell syntax.
- The URL scanner reads the public default branch, pins the listed files to one revision and sends no token. A large file, truncated tree, browser network restriction or GitHub rate limit can stop the request. The limits are 2 MiB per text file, 6 MiB combined, 32 remote text files and a 12 MiB tree response. Try a local folder if blocked.

**Matched** only covers the recognized instructions. **Partial** means some commands were skipped. **Project files checked only** means no local guide step was verified, but a workflow or configuration reference was matched to a project file. This check uses simple command patterns and does not validate YAML, flags or overall workflow correctness. **Unassessed** means even that supporting evidence was absent. A matched package name by itself is insufficient. The denominator in coverage is the number of detected commands, including repeated mentions. Unrecognized commands are outside that denominator.

| Exit | Meaning |
| --- | --- |
| 0 | No blocking finding. Partial results are possible. |
| 1 | Error or warning in strict mode |
| 2 | Invalid input, file error or failed request |
| 3 | No local setup steps assessed |
| 4 | Incomplete isolated runtime test |

## Installed package checks

The new --probe option installs a trusted local package in a clean consumer directory. Pass import:package for Node, import:MODULE for Python, cli:NAME for an installed command's help or app:SCRIPT for an npm app. Python needs a wheel directory with the build and runtime dependencies. Node accepts a prepared npm _cacache directory. Only provide a dedicated cache of public dependencies. npm may need substantial space for the disposable copy. This option records runtime and documentation results independently, including when a guide is incorrect. It cannot be combined with remote URLs, --file or --start.

~~~sh
node src/cli.js ../library --probe import:package --cache-dir ../npm-cache/_cacache
node src/cli.js ../mypackage --probe import:mypackage --cache-dir ../wheels
node src/cli.js ../mycli --probe cli:mycli --cache-dir ../wheels
~~~

The runner checks imports and process exits. It cannot verify full application behavior or readiness of a network service. A successful installation can still have missing build output. A project with no local guide steps returns code 3 even if a runtime test passed.

## Isolated installation and startup

Only use runtime checks on **trusted local folders**. They require Linux with user namespaces, Bubblewrap, libseccomp, Python 3.10+ with pip, Node.js and npm. Some hosted runners disable these features. If unavailable, FirstRun stops the probe. It does not fall back to executing the project on the host.

~~~sh
node src/cli.js examples/fixed --sandbox
node src/cli.js examples/fixed --start dev
node src/cli.js examples/python --start app.py
~~~

Use --sandbox for installation only. --start also requests installation and takes one npm script name or a root-level .js, .cjs, .mjs or .py filename. --version-probe appends --version for a compatible entry point. The runner never turns a README command into a shell command. Static errors block --sandbox and --start checks. Runtime results are reported separately from documentation findings.

The Linux runner copies regular files to a disposable workspace, omitting hidden files, symbolic links, common key files and existing dependency directories. It binds system runtimes read-only, clears the environment, restricts network syscalls and uses CPU, file and time limits. This is a development smoke test. Installed system packages remain visible. Do not use this as a service for untrusted code or give it secrets.

The test is offline. npm uses a lockfile when present and disables install scripts. Uncached registry packages may prevent installation. For Python it uses requirements.txt when present, otherwise the local package, with local wheels from wheelhouse if available. Build tools must already be present. Installing from a local Python package may run its build code. For --start, a startup check passes when the selected process exits successfully within 12 seconds. This does not test long-running servers, open ports or background services. An offline failure can reflect missing dependencies.

The older --verify-install option is a separate npm-only operation for trusted local inputs. It may contact registries. It disables lifecycle scripts and uses a temporary directory without OS-level isolation. Prefer --sandbox for isolation.

## GitHub badges and checks

To display the downloaded badge, save it as firstrun.svg at the root of your repository and add this line to your README. Regenerate it as the code changes.

~~~markdown
![FirstRun documentation status](./firstrun.svg)
~~~

To check another project without publishing the action first, copy action.yml and src into .github/actions/firstrun in that project. Create .github/workflows/firstrun.yml with the contents below. It needs no secrets or write access.

~~~yaml
name: FirstRun
on: [push, pull_request]
permissions:
  contents: read
jobs:
  setup:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
        with:
          persist-credentials: false
      - uses: actions/setup-node@v6
        with:
          node-version: 24
          package-manager-cache: false
      - uses: ./.github/actions/firstrun
~~~

For a live GitHub workflow badge, replace OWNER and REPO with the actual repository values after publishing that workflow. The badge records the workflow outcome. A partial check can still pass.

~~~markdown
[![FirstRun](https://github.com/OWNER/REPO/actions/workflows/firstrun.yml/badge.svg)](https://github.com/OWNER/REPO/actions/workflows/firstrun.yml)
~~~

## Development

Run **node --test** from the root. Regenerate the demo with **node tools/build-demo.js**. See [the 100-project test kit](benchmark/README.md) for recorded evidence, [contribution guidance](CONTRIBUTING.md) and [MIT license](LICENSE).
