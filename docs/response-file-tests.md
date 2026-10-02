# Response Files Test Workspace

Import `response-file-tests.cwsk` from the Workspaces menu. The workspace uses public HTTPS endpoints and includes individual requests plus a flow. Internet access is required.

## Individual Requests

1. **PNG image preview**: `https://httpbin.org/image/png`. Expect MIME `image/png`, a binary badge/size, inline preview in the Preview tab, and a downloaded PNG.
2. **JPEG image preview**: `https://httpbin.org/image/jpeg`. Expect inline image preview and a valid JPEG download.
3. **WebP image preview**: `https://httpbin.org/image/webp`. Expect inline image preview and a valid WebP download.
4. **SVG image preview**: Wikimedia Commons' public logo SVG. Expect an inline image preview and SVG download.
5. **PDF preview and download**: W3C's public `dummy.pdf` test fixture. Expect an inline PDF viewer where the platform webview supports it and a valid PDF download.
6. **Generic binary download**: `https://httpbin.org/bytes/512?seed=11`. Expect `application/octet-stream`, a binary file label, and a `.bin` download. The file is deterministic for the same seed.
7. **JSON text response regression**: `https://httpbin.org/json`. Confirm JSON is still displayed as text and formatted in Body.
8. **HTML preview regression**: `https://httpbin.org/html`. Confirm the existing HTML Preview tab still renders the response.

## Flow Test

Open **Response File Downloads** from the Flows panel and run it. Each step should show its HTTP status, MIME type, byte size, and a **Download response** button. Raster images and SVG should preview inline, the PDF should open in the embedded PDF viewer if supported, and the generic binary response should show its filename/type. Use each step's download button to save the returned file.

## What to Verify

- The Response header reports the expected status and MIME type.
- Binary responses are not shown as corrupted text or copied as text.
- Image and PDF previews render; other binary payloads show a file/download state.
- Downloads preserve the original bytes and use the response filename when `Content-Disposition` provides one, otherwise a MIME-derived extension.
- Text/JSON and HTML preview behavior remains unchanged.
- Repeat the binary downloads from the Flow results, not only the manual request panel.

PDF inline viewing depends on the operating system's WebView support. The download remains available if the embedded PDF viewer is unavailable.
