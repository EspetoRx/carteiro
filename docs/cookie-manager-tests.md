# Cookie Manager Test Workspace

Import `cookie-manager-tests.cwsk` from the Workspaces menu. The workspace contains five requests in the `Cookie capture sequence` folder. An internet connection is required; all calls use HTTPS endpoints on httpbin.org.

Run the requests in order:

1. **Capture session cookie** calls `/response-headers` and returns `carteiro_session=demo-session-42` with `HttpOnly` and `SameSite=Lax`.
2. **Capture secure preference cookie** returns `carteiro_theme=dark` with `Secure`, `SameSite=None`, and a one-hour `Max-Age`.
3. **Inspect cookies sent to server** calls `/cookies`. Its JSON response should contain both cookies. The cookie shortcut beside Params/Headers/Auth should show the jar count; open it to inspect each cookie's domain and attributes.
4. **Expire session cookie** returns the same cookie name with `Max-Age=0`, which should remove it from the jar.
5. **Confirm session cookie expired** calls `/cookies` again. Only `carteiro_theme` should remain.

Use the Cookie Manager to edit a value or disable a cookie, run the inspection request again, and confirm the response changes. Re-enable it afterward. Cookies are stored locally by the app and are not part of the `.cwsk` workspace file.
