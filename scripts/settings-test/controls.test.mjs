import assert from "node:assert/strict";
import { test } from "node:test";
import { X509Certificate } from "node:crypto";
import { readFileSync } from "node:fs";
import { createWeb } from "../about-test/about.test.mjs";
import { createSettingsAdapter, exerciseSettings, settingsActions } from "./scenario.mjs";
import { expect, section } from "./shared.mjs";

test("public CA fixture is the official ISRG Root X1, not a private credential", () => {
  const cert = new X509Certificate(readFileSync(new URL("./fixtures/isrgrootx1.pem", import.meta.url)));
  assert.match(cert.subject, /CN=ISRG Root X1/);
  assert.equal(cert.fingerprint256, "96:BC:EC:06:26:49:76:F3:74:60:77:9A:CF:28:C5:A7:CF:E8:A3:C0:AA:E1:1A:8F:FC:EE:05:C0:BD:DF:08:C6");
  assert.equal(cert.ca, true);
});

test("language selectors share the correct country flag for each locale", async () => {
  const runtime = await createWeb();
  try {
    const flags = await runtime.page.evaluate(async () => {
      const { SUPPORTED_LOCALES } = await import("/src/i18n/index.ts");
      return Object.fromEntries(SUPPORTED_LOCALES.map(locale => [locale.code, locale.flag]));
    });
    assert.deepEqual(flags, {
      en: "flag:us-4x3",
      "pt-BR": "flag:br-4x3",
      es: "flag:es-4x3",
      fr: "flag:fr-4x3",
      "zh-CN": "flag:cn-4x3",
      ja: "flag:jp-4x3",
    });
  } finally {
    await runtime.dispose();
  }
});

test("active profile selects stay synchronized when options are added, renamed and removed", async () => {
  const runtime = await createWeb();
  try {
    const adapter = createSettingsAdapter(runtime);
    await adapter.open("header");
    for (const kind of ["proxy", "certificate"]) {
      await section(adapter, kind === "proxy" ? "proxy" : "certificates");
      const prefix = `settings-${kind}`;
      const name = `Dynamic ${kind}`;
      const disabledLabel = (await adapter.read(`${prefix}-active`)).value;
      await adapter.fill(`${prefix}-name`, name);
      if (kind === "proxy") await adapter.fill(`${prefix}-url`, "http://proxy.example.com:8080");
      await adapter.click(`${prefix}-save`);
      await expect(adapter, `${prefix}-active`, "value", name);
      const profileId = await runtime.page.locator(`#${prefix}-active`).inputValue();
      assert.ok(profileId, "The newly saved profile is selected, not the disabled option");

      await adapter.select(`${prefix}-active`, 0);
      await expect(adapter, `${prefix}-active`, "value", disabledLabel);
      const activeKey = kind === "proxy" ? "activeProxyId" : "activeCertificateId";
      assert.equal((await adapter.storage()).settings[activeKey], null);
      await adapter.select(`${prefix}-active`, 1);
      assert.equal((await adapter.storage()).settings[activeKey], profileId);

      await adapter.click(`${prefix}-edit-0`);
      await adapter.fill(`${prefix}-name`, `${name} renamed`);
      await adapter.click(`${prefix}-save`);
      await expect(adapter, `${prefix}-active`, "value", `${name} renamed`);
      assert.equal(await runtime.page.locator(`#${prefix}-active`).inputValue(), profileId);

      await adapter.click(`${prefix}-delete-0`);
      await expect(adapter, `${prefix}-active`, "value", disabledLabel);
      assert.equal(await runtime.page.locator(`#${prefix}-active`).inputValue(), "");
      assert.equal((await adapter.storage()).settings[activeKey], null);
    }
  } finally {
    await runtime.dispose();
  }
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
