# Request parsing, code generation, and panel tests

Request tests include deterministic parser/generator checks and Playwright
component tests. Snippet parsing does not execute the imported request or call
the public endpoint shown in the snippet; generated-code tests compare strings
and hashes, so changing formatting is an intentional behavior change.

## Run

```sh
pnpm test:private:requests
```

On Windows, run the isolated desktop file-dialog checks with:

```sh
pnpm test:private:requests:windows-dialogs
```

This Windows-only test imports two synthetic requests through the native Open
dialog, checks cancellation, exports the active request through the native Save
dialog, and exports both requests through the native folder picker. It validates
the resulting `.creq` data and removes its temporary files. Web request-file
operations continue to use the browser picker/file-system tests; the macOS and
Linux desktop dialog implementations remain in the shared native dialog helper.
The `requestsMenu` desktop regression also runs this Windows-specific file
workflow, while macOS and Linux keep their current regression coverage.

## `pasted-requests.test.mjs`

The parser is tested against 20 snippets. Each generated test verifies the
parsed HTTP method, URL, header values, body (or expected body fragment), and
detected language:

| # | Input example |
| --- | --- |
| 1 | cURL GET with Accept header |
| 2 | Fetch GET with query parameters and custom header |
| 3 | Python `requests` GET using a URL variable |
| 4 | Axios POST with JSON object and content type |
| 5 | PHP cURL POST using `http_build_query` form data |
| 6 | Python `requests` POST with `json=payload` |
| 7 | cURL PUT with JSON `-d` |
| 8 | Fetch PUT with `JSON.stringify` |
| 9 | Python `requests` PATCH with `json=payload` |
| 10 | cURL PATCH with Authorization and JSON body |
| 11-12 | Fetch and Python `requests` DELETE |
| 13-14 | cURL and Go `net/http` HEAD |
| 15-16 | cURL and Fetch OPTIONS |
| 17-18 | Python 404 and Fetch 500 response examples |
| 19 | cURL GET with a delay |
| 20 | Python `requests` GET with gzip response |

Example:

```text
✔ Snippet 1: curl GET with Accept header
✔ Snippet 2: fetch GET with query and custom header
...
ℹ tests 20
ℹ pass 20
ℹ fail 0
```

## `code-generators.test.mjs`

One test asserts a SHA-256 digest over 1,464 generated snippets and Flow
variants across 38 code-generation targets, HTTP methods GET/POST/HEAD/PATCH,
JSON/plain/empty bodies, variables, custom and generated headers, authentication,
and empty/populated Flows. A digest change indicates generated output changed;
review the generated diff before updating the expected hash. A second test
checks header resolution, enabled-state handling, API-key authentication,
filtering of transport-managed headers, and a fallback for an unknown target.

```sh
pnpm test:private:requests
```

## `request-settings-panels.test.mjs`

Three browser tests mount the real request, response, and settings panels with
Monaco substituted by a small test editor:

- **Request panel:** generated Host and Content-Length headers; visibility of
  generated headers; body type and UTF-8 byte count; model retention while
  changing tabs; environment-variable completion; GET body restrictions; Basic,
  API key (header/query), and Bearer auth; pre-request/post-request/test script
  editors and help references; Cookie Manager action; layout toggle; narrow
  panel tab overflow.
- **Response panel:** search within body, previews, headers, test/post-request
  assertion status and logs, and response download behavior.
- **Settings panel:** all sections, themes, languages, shortcut recording, and
  keyboard resizing of navigation.

The test fails on browser page errors and checks both rendered controls and the
state/events sent back to the parent.

## Importing a snippet by hand

The parser's fixtures suggest the supported shapes. For example:

```sh
pnpm test:private:requests
```

After a successful parse, expect the imported request model to contain
`method`, `url`, normalized `headerParams`, `reqBody`, and a language label.
No remote API result is part of this parser test.
