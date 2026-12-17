# Visible

[![Code Checks](https://img.shields.io/github/actions/workflow/status/AdobeDrago/visible/main.yaml?branch=main&event=push&label=Code%20Checks&style=for-the-badge)](https://github.com/AdobeDrago/visible/actions/workflows/main.yaml)
[![Drago | Standards](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FAdobeDrago%2Fvisible%2Fbadges%2Fstandards.json&label=Drago%20%7C%20Standards&style=for-the-badge)](https://github.com/AdobeDrago/visible/actions/workflows/main.yaml?query=branch%3Amain)
[![DragoScore](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FAdobeDrago%2Fvisible%2Fdragoscore-results%2Fdragoscore.json&query=%24.badgeMessage&label=DragoScore&color=blue&style=for-the-badge)](https://github.com/AdobeDrago/visible/actions/workflows/dragoscore.yml)
[![Conventional Commits 1.0.0](https://img.shields.io/badge/Conventional%20Commits-1.0.0-yellow?style=for-the-badge)](https://www.conventionalcommits.org/en/v1.0.0/)

Visible runs on Adobe Edge Delivery Services (EDS). The migrated home page is the current audit scope.

| Environment | Home page |
| --- | --- |
| EDS preview | [main--visible--adobedrago.aem.page/m/home](https://main--visible--adobedrago.aem.page/m/home) |
| EDS live | [main--visible--adobedrago.aem.live/m/home](https://main--visible--adobedrago.aem.live/m/home) |
| Production reference | [www.visible.com/m/home](https://www.visible.com/m/home) |

## Local development

Use Node.js 24 and npm. Run `npm ci` in the clone to install development dependencies and Git hooks. No build step is required. Start the [AEM CLI](https://www.aem.live/developer/cli-reference) with `npx -y @adobe/aem-cli up` and open [the local preview](http://localhost:3000/m/home). See the [EDS developer tutorial](https://www.aem.live/developer/tutorial) and [project guidance](AGENTS.md) for block conventions. Merging to `main` deploys code. Authors publish content separately.

## Code Checks

Pushes and pull requests run [Code Checks](.github/workflows/main.yaml). The pre-commit hook checks staged files, including the exact staged runtime and dependency manifest. CI checks the entire checkout. The commit-msg hook and CI share [Commitlint rules](commitlint.config.mjs).

| Command | What it checks |
| --- | --- |
| `npm run check` or `npm run lint` | All three blocking checks below |
| `npm run lint:js` | Airbnb Base and security rules, explicit local JS extensions, LF endings, zero warnings and no unused disable directives |
| `npm run lint:css` | Stylelint standard CSS, zero warnings and no needless or invalid disables |
| `npm run lint:project` | SHA-256 of the vendored `scripts/aem.js`, development-only dependencies, merge markers, LF endings and local or generated files |
| `npm run lint:fix` | Apply available automatic JavaScript and CSS fixes |
| `npm run lint:staged` | Run the pre-commit checks against the index |
| `npm run prepare` | Reinstall Husky and set the [commit template](.github/.gitmessage) if no template is configured |
| `npx --no-install commitlint --strict --last` | Validate the latest commit |
| `GITHUB_EVENT_PATH=/path/to/event.json npm run check:pr` | Validate the title and branch link from a GitHub pull request event |
| `npm run standards` | Print the advisory Drago Standards report |
| `npm test` | Run all infrastructure tests, including the Chromium fixture |
| `npm run test:dragoscore` | Run the scoring, library, browser and visual tests |

Use [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/) with a lowercase subject and a header of at most 72 characters, including type and optional scope. For example, `fix(tabs-plan-pricing): keep annual price on one line`. PR titles must also fit after GitHub appends ` (#123)` for a squash merge. Include an HTTPS preview URL for the head branch in the description, for example [the code-checks preview](https://code-checks--visible--adobedrago.aem.page/m/home). The check lowercases branch names and converts runs of punctuation to hyphens. Editing the description or title reruns it.

## Drago Standards

The report is **non-blocking** at every grade. Each rule measures the fraction of applicable blocks that pass. The weighted mean is rounded to a percentage. Grades start at 90 (A), 80 (B), 70 (C) and 60 (D), with F below 60.

| Weight | Rules |
| --- | --- |
| 3 | `no-hardcoded-color`, `block-scope` |
| 2 | `no-important-or-id`, `rem-sizing`, `default-decorate` |
| 1 | `js-import-extensions`, `block-files` |

For a deliberate exception, name the rule and give a reason on the affected line or the line immediately above it. For example, `/* drago-allow no-hardcoded-color -- fixed color in the approved logo */`. This affects only the standards report. The Actions summary lists findings by block, file and line. Use `npm run standards -- --json /tmp/standards.json` to inspect the badge payload locally.

## DragoScore v2

[DragoScore](.github/workflows/dragoscore.yml) audits a clean `main` checkout on pushes to `main`, every day at 07:27 UTC and on manual dispatch. The [31 checks and evidence rules](tools/lint/dragoscore/EVIDENCE.md) cover 90 points for EDS capabilities and 5 for page demonstration. Editorial matches contribute the final 5 points. Pixelmatch only illustrates visual differences.

During testing, pushes to `code-checks` run the branch's scorer against a clean `main` checkout. DragoScore compares only the [EDS preview](https://main--visible--adobedrago.aem.page/m/home) with [Visible production](https://www.visible.com/m/home) on desktop and mobile. Code Checks still validates any open PR against its own branch preview and saves the standards badge payload as an artifact.

Run the commands below from the branch containing the scorer. Set `site` to a separate clean checkout matching `origin/main` with dependencies installed. Use a new capture directory for each run.

```sh
npx --no-install playwright-core install chromium --only-shell
npm test
site=../visible-main
audit_dir=$(mktemp -d)
npm run dragoscore -- "$site" "$audit_dir/dragoscore.json" "$audit_dir/visuals"
npm run dragoscore:visual -- "$audit_dir/visuals/audit.json" "$audit_dir/visuals"
```

The Actions summary links to the `dragoscore` JSON and `dragoscore-visuals` archive. Extract the visual archive and open `index.html` to compare desktop and mobile screenshots. An asterisk marks missing production comparisons. If no desktop reference is available, the report shows a subtotal out of 95. A failed preview audit leaves the previous published result in place.

The Code Checks badge tracks pushes to `main`. Only Actions running on `main` can update the two score badges. The generated branches are `badges` for `standards.json` and `dragoscore-results` for `dragoscore.json`. They require Actions write access and appear after the first publication. Local commands never publish results.
