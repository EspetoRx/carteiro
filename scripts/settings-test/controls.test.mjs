import assert from "node:assert/strict";
import { test } from "node:test";
import { X509Certificate } from "node:crypto";
import { readFileSync } from "node:fs";
import { createWeb } from "../about.test.mjs";
import { createSettingsAdapter, exerciseSettings, settingsActions } from "./scenario.mjs";

test("public CA fixture is the official ISRG Root X1, not a private credential", () => {
  const cert = new X509Certificate(readFileSync(new URL("./fixtures/isrgrootx1.pem", import.meta.url)));
  assert.match(cert.subject, /CN=ISRG Root X1/);
  assert.equal(cert.fingerprint256, "96:BC:EC:06:26:49:76:F3:74:60:77:9A:CF:28:C5:A7:CF:E8:A3:C0:AA:E1:1A:8F:FC:EE:05:C0:BD:DF:08:C6");
  assert.equal(cert.ca, true);
});

for (const action of settingsActions) {
  test(`Settings ${action.section}: ${action.id}`, async () => {
    const runtime = await createWeb();
    const errors = [];
    runtime.page.on("pageerror", error => errors.push(error.message));
    try {
      await exerciseSettings(createSettingsAdapter(runtime), [action], () => {});
      assert.deepEqual(errors, []);
    } finally {
      await runtime.dispose();
    }
  });
}
