# Documentation, search, and Downloadables tests

Documentation tests validate three layers: the written example files and their
catalog entries, the rendered in-app documentation, and the UI workflows for
opening/searching/downloading copies. Tests use local files and controlled
browser interactions; external services are not contacted by the automated
tests.

## Run

```sh
node --test scripts/documentation-test/documentation-examples.test.mjs scripts/documentation-test/documentation-view.test.mjs scripts/documentation-test/downloadables.test.mjs scripts/documentation-test/scenario.test.mjs scripts/documentation-test/search.test.mjs
pnpm test:documentation --target=web --topics=3 --search-for-words="HTTP,JSON"
pnpm test:downloadables --target=web --action=both
```

The first command intentionally lists the Node unit/UI test files and omits
`documentation-menu.test.mjs` and `downloadables-menu.test.mjs`, which are
interactive runners despite their `.test.mjs` names.

`test:documentation` accepts `--target=both|web|desktop`, positive
`--topics=N`, `--search-for-words=N|term,term|JSON-array`, and
`--downloadables-action=random|download|open|both`. `test:downloadables`
accepts `--target` and `--action`. When a platform cannot show a native save
dialog, the runner logs a `SKIP` and uses Open copy where appropriate.

Example:

```text
[web] PASS topic: Overview -> Authentication (article content changed)
[web] PASS Documentation: header, new DOC tab created and then reused.
[web] PASS search "HTTP": 4/14 topics
[web] PASS: documentation opened in a new DOC tab; 3 random topics verified.
```

Counts are illustrative and vary with the documentation catalogue and chosen
topics. Search always checks a known matching query and an absent query in
addition to the requested words.

## Test files

### `documentation-examples.test.mjs`

Checks that every distributable example is included exactly once in
`src/docs/downloads.ts`; each standalone `.creq` has the expected schema,
supported protocol, typed request fields, no frozen auto-generated headers,
and no unresolved variables. Each `.cwsk` is self-contained: unique request
IDs, valid folder/Flow/environment references, valid protocol configuration,
and no undefined variables. Standalone `.cflow` definitions must match their
counterparts in the Flow Runner workspace; the public `.cenv` contains unique,
enabled, nonempty values. Adding a Markdown article under `docs/markdown/`
therefore also requires a download-catalog entry.

### `documentation-view.test.mjs`

Mounts the actual DocumentationView and checks every page's title, section
count, paragraphs, lists, code samples, callouts, images, section anchors,
spacing, previous/next navigation, and page-change events. It changes among
English, Portuguese (Brazil), Spanish, French, Chinese, and Japanese, tests
search by downloadable filename and empty-result state, and verifies the
toolbar layout at desktop, tablet, and narrow widths. The Downloadables page
checks the catalog card count and the number of Open copy actions.

### `scenario.test.mjs`

Verifies unique random topic selection excludes the active topic and rejects
impossible counts; opening Documentation through each supported route creates
one reusable DOC tab; article navigation changes title and content without
adding tabs; Release Notes reuses that DOC tab; unsupported routes are logged
as `SKIP`; and opening content without creating the required tab cannot pass.

### `search.test.mjs`

Tests random unique term selection, boundary validation, comma-separated
phrases, Unicode and JSON arrays. The workflow verifies actual result titles
and article content, case-insensitive matches, absent-term empty states,
preservation of the total result count, clearing/restoring the catalogue, and
no extra tabs. It also verifies regression ordering is shuffled without
mutating inputs, each scenario runs once, and a failed scenario is never
reported as passing.

### `downloadables.test.mjs`

Tests random action selection and invalid flags; Windows/Linux native-dialog
limitations; all-file download cancellation, byte-for-byte save comparison,
and import of supported file types; random open excludes download-only
articles; cancellation cannot import a file; corrupted downloads, duplicate
filenames, and catalogues without importable files fail explicitly. It also
checks that visiting Downloadables from a topic triggers its hook without
mistaking intentional extra tabs for failures.

### Interactive runners

- `documentation-menu.test.mjs` runs topics, search, release-note reuse, and
  Downloadables against Web/desktop.
- `downloadables-menu.test.mjs` walks the entire catalog and exercises the
  selected action. It uses `--action=download|open|both|random`; the default is
  `both`.

## Example commands

```sh
pnpm test:documentation --target=web --topics=2 --search-for-words='["HTTP","日本語"]'
pnpm test:documentation --target=desktop --downloadables-action=open
pnpm test:downloadables --target=web --action=download
```

For a successful catalog check, expect one test for every listed `.creq` and
`.cwsk`, plus the environment and companion-Flow checks. If a documentation
file is added or renamed, update the file list and this catalog before
interpreting the failure as a parser problem.
