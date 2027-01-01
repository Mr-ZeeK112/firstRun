# FirstRun 0.4.0 benchmark

On 31 December 2026, FirstRun checked the exact 100 revisions recorded for 0.3.0. The sample includes 50 JavaScript and 50 Python projects. It was used to develop the scanner. It cannot establish accuracy for other projects.

## Results

| What was checked | Outcome |
| --- | --- |
| Documentation | 276 guides, 479 local checks, 144 package names, 563 skipped candidates |
| Local steps in a guide | 71 projects, up from 45 |
| No supported local guide steps | 29 projects with separate evidence from 28 workflows and one configuration |
| Original 55 without local checks | 26 gained guide checks, 29 had file evidence only, 54 passed a startup check |
| Installation processes | 100 completed after preparation and retries, including an alternate dependency for Poetry |
| Installed library imports | 64 of 64 passed |
| Installed commands with --help | 25 of 26 exited successfully |
| TypeScript source file | 1 of 1 loaded with tsx |
| Application starts | 0 of 9 confirmed ready |
| All startup attempts | 90 passed, 7 failed, 2 timed out, 1 unconfirmed |

Of 71 projects with guide checks, 64 were partial, four matched every detected command, two had warnings and one had an error. Skipped candidates include repeated commands. Unsupported syntax may be missed. A tool configuration check only verifies the corresponding settings file. A workflow check identifies one supporting file for a shell line without executing the workflow. A project may still have missing or unclear setup instructions.

The date-fns guide's lint command exists in pkgs/core. The report suggests clarifying that working directory. Quart's CONTRIBUTING.md line 55 asks users to install a missing requirements/dev.txt. The package installed from its build metadata independently.

Each of 100 separate guide copies received one deliberately missing script or requirements file in three formats. All 300 controls were detected. These are targeted regression checks.

## Installation and launch conditions

The runner used Linux x86-64, Node 24.24.0, npm 11.21.3 and Python 3.12.16, with Python 3.13.5 for Quart. Network downloads were staged before running project code. Bubblewrap and seccomp isolated each run, denying network sockets and limiting process time. Installation here means that the selected npm or pip command exited successfully. This is a prepared offline test. A first-time user may see different results.

Node projects were installed as local packages in a clean consumer with npm install --install-links, no lifecycle scripts, production dependencies and legacy peer resolution. Apps used their checkout and the installed dependencies. Fourteen projects needed explicit compilation or bundling with staged development tools. Helmet used npm ci and tsx. Date-fns used its core workspace with a TypeScript loader. jQuery used jsdom. Highlight.js used its generated ESM package.

Python tests installed the local source into a separate target with dependencies from a staged wheel directory. Imports checked the loaded module path with global site packages disabled. Fourteen source archives that rely on Git tags used commit-derived snapshot version metadata. Poetry used a released poetry-core because Git access was unavailable inside the runner. Its exact upstream Git dependency remains untested. Babel used checksum-verified CLDR data, aiohttp used its supported pure Python build, and python-dotenv included its CLI extra.

The nine app checks ran the actual start scripts. The sandbox prevents a live listening endpoint. A clean exit alone cannot prove readiness. A failed probe may reflect missing setup, offline restrictions or prerequisites. It does not prove a bug in the upstream project. The ten incomplete checks are listed in [the run table](RUNS.md).

## Files

- projects.json and baseline.json identify revisions and the prior local counts.
- results.json contains the documentation results and controls.
- runtime.json records each launch mode, entry, special settings, stage exit codes and notes. The last two stages are installation and startup for this run. Earlier stages cover required preparation. A null exit means timeout.
- inputs.json records the staged top-level Node dependency versions, Python wheel hashes and CLDR checksums. Node transitive versions may change on a new resolution. Packages, downloaded source trees and caches are excluded from the ZIP.

## Repeat the documentation checks

Use a fresh workspace with Python 3.12, Node 22 or newer and curl. From the FirstRun directory run these commands. The first command downloads the pinned archives. The other commands operate locally.

~~~sh
python3 benchmark/prepare.py ../archives ../trees --download
node benchmark/snapshot.js ../trees ../snapshots
node benchmark/run.js ../snapshots ../new-results.json
python3 benchmark/verify-cli.py ../snapshots
~~~

The checker and browser were compared on the 100 saved source snapshots with replayed GitHub responses. The mobile layout was exercised in Chromium at 320 and 360 pixels, plus 1280 pixels on desktop. A separate live command-line scan used Express.

## Repeat the runtime checks

This section is for maintainers with a fresh disposable Linux machine and reviewed source trees. It downloads several GB of dependencies and executes third-party builds. Keep credentials out of the workspace. Use the runtimes above including /usr/bin/python3.13, Bubblewrap, libseccomp, git and standard build tools. Review all inputs. Provisioning only downloads distribution files and populates dependencies with npm lifecycle scripts disabled. It requires network access. The second command runs offline. To test a subset append zero-based indices from projects.json. Compare the new JSON records under ../runs4 with the original runtime.json. The inputs were prepared in batches for this release. The combined network provisioning helper has not been replayed end-to-end.

~~~sh
python3 benchmark/provision.py --download
python3 benchmark/runtime.py --run-reviewed
~~~

The release assembly script combine.py attaches notes reviewed for this specific run. Update the notes and verify the stage outcomes before assembling a different release.
