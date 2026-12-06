# cz-conventional-changelog

Status:
[![npm version](https://img.shields.io/npm/v/cz-conventional-changelog.svg?style=flat-square)](https://www.npmjs.org/package/cz-conventional-changelog)
[![npm downloads](https://img.shields.io/npm/dm/cz-conventional-changelog.svg?style=flat-square)](http://npm-stat.com/charts.html?package=cz-conventional-changelog&from=2015-08-01)
[![CI](https://github.com/commitizen/cz-conventional-changelog/actions/workflows/ci.yml/badge.svg)](https://github.com/commitizen/cz-conventional-changelog/actions/workflows/ci.yml)

Part of the [commitizen](https://github.com/commitizen/cz-cli) family. Prompts for [conventional changelog](https://github.com/conventional-changelog/conventional-changelog) standard.

Requires Node.js 22.23.5+, 24.22.3+ or 26.13.1+: the November 2026 security
releases, which also include the fix for Node2Shell (CVE-2026-111497). Tested
against Node.js 22, 24 and 26. Use the latest release of your line.

The package is an ES module. CommonJS code can still load it with `require()`,
which returns `{ prompter }` as before, and `require('cz-conventional-changelog/engine')`
still returns the engine function.

commitizen 5.1 and later run the adapter as its own program through the
[adapter protocol](https://github.com/commitizen/cz-cli#writing-an-adapter), and
it asks its questions with [`@inquirer/prompts`](https://github.com/SBoudrias/Inquirer.js).
Older commitizen versions call `prompter` with their own Inquirer.js 8, as
before. The questions and the commit message are the same either way.

## Installing

Install commitizen and the adapter together, then point commitizen at the
adapter (`commitizen init` does all of this for you):

```sh
npx commitizen init cz-conventional-changelog --save-dev --save-exact
```

Since version 6, installing the adapter no longer installs commitizen. It reads
its settings with [`@commitizen/config`](https://github.com/commitizen/config)
instead. If your project ran `cz` or `git-cz` without listing `commitizen` in
its own `devDependencies`, add it: `npm install --save-dev commitizen`.

## Configuration

### package.json

Like commitizen, you specify the configuration of cz-conventional-changelog through the package.json's `config.commitizen` key.

```json5
{
// ...  default values
    "config": {
        "commitizen": {
            "path": "./node_modules/cz-conventional-changelog",
            "disableScopeLowerCase": false,
            "disableSubjectLowerCase": false,
            "maxHeaderWidth": 100,
            "maxLineWidth": 100,
            "defaultType": "",
            "defaultScope": "",
            "defaultSubject": "",
            "defaultBody": "",
            "defaultIssues": "",
            "types": {
              ...
              "feat": {
                "description": "A new feature"
              },
              ...
            }
        }
    }
// ...
}
```

`types` maps each commit type to the `description` shown next to it in the
prompt. The adapter reads only `description`. Other fields, such as the `title`
in [conventional-commit-types](https://github.com/commitizen/conventional-commit-types),
are ignored. Setting `types` replaces the default list, so include every type
you want to offer.

### Environment variables

The following environment variables can be used to override any default configuration or package.json based configuration.

* CZ_TYPE = defaultType
* CZ_SCOPE = defaultScope
* CZ_SUBJECT = defaultSubject
* CZ_BODY = defaultBody
* CZ_ISSUES = defaultIssues
* CZ_MAX_HEADER_WIDTH = maxHeaderWidth
* CZ_MAX_LINE_WIDTH = maxLineWidth

### Commitlint

If using the [commitlint](https://github.com/conventional-changelog/commitlint) js library, the "maxHeaderWidth" configuration property will default to the configuration of the "header-max-length" rule instead of the hard coded value of 100.  This can be ovewritten by setting the 'maxHeaderWidth' configuration in package.json or the CZ_MAX_HEADER_WIDTH environment variable.

## Development

You need the latest Node.js 22, 24 or 26, and [pnpm 12](https://pnpm.io/installation).
The exact pnpm version is pinned in the `packageManager` field of `package.json`.

```sh
pnpm install
pnpm test
```

## Releasing

Releases are automated with [semantic-release](https://github.com/semantic-release/semantic-release),
but nothing reaches npm without a maintainer's approval:

1. Every push to `master` runs the release workflow. If there are `fix`, `feat`
   or breaking-change commits since the last release, it tags the new version,
   creates a **draft** GitHub release, and **stages** the package on npm with
   `npm stage publish`. A staged version can't be installed yet.
2. A maintainer reviews the staged version and approves it, which prompts for 2FA:

   ```sh
   npm stage list cz-conventional-changelog
   npm stage download <stage-id>   # optional: inspect the tarball
   npm stage approve <stage-id>
   ```

   To discard it instead, run `npm stage reject <stage-id>`, then delete the
   tag and the draft GitHub release.
3. Nothing else to do. The "Publish approved releases" workflow checks npm every
   15 minutes and publishes the draft GitHub release once its version is on
   npm. To publish it right away, run
   `gh workflow run publish-approved-releases.yml -R commitizen/cz-conventional-changelog`.
