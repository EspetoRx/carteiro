import assert from "node:assert/strict";
import path from "node:path";
import { action, error, expect, section } from "./shared.mjs";

async function proxy(a, url = "http://proxy.example.com:8080") {
  await a.fill("settings-proxy-name", "Carteiro public-example test");
  await a.fill("settings-proxy-url", url);
}
async function clearProfile(a, kind) {
  if ((await a.read(`settings-${kind}-delete-0`)).exists) await a.click(`settings-${kind}-delete-0`);
}
async function stored(a, kind) {
  if (!a.storage) return;
  const settings = (await a.storage()).settings;
  return settings[kind === "proxy" ? "proxyProfiles" : "certificateProfiles"];
}

export const proxyActions = [
  action("proxy-profile", "proxy", async a => {
    try {
      await proxy(a);
      await a.click("settings-proxy-save");
      await expect(a, "settings-proxy-name-0", "text", "Carteiro public-example test");
      await expect(a, "settings-proxy-active", "value", "Carteiro public-example test");
      if (a.storage) assert.equal((await stored(a, "proxy"))[0].url, "http://proxy.example.com:8080/");
      await a.select("settings-proxy-active", 0);
      if (a.storage) assert.equal((await a.storage()).settings.activeProxyId, null);
      await a.select("settings-proxy-active", 1);
      await a.click("settings-proxy-edit-0");
      await expect(a, "settings-proxy-name", "value", "Carteiro public-example test");
      await a.fill("settings-proxy-name", "Discarded edit");
      await a.click("settings-proxy-cancel");
      await expect(a, "settings-proxy-name-0", "text", "Carteiro public-example test");
      await a.click("settings-proxy-edit-0");
      await a.fill("settings-proxy-name", "Edited proxy");
      await a.fill("settings-proxy-url", "socks5h://proxy.example.com:1080");
      await a.click("settings-proxy-save");
      await expect(a, "settings-proxy-name-0", "text", "Edited proxy");
      await section(a, "general");
      await section(a, "proxy");
      await expect(a, "settings-proxy-url-0", "text", "socks5h://proxy.example.com:1080");
    } finally {
      await clearProfile(a, "proxy");
    }
    if (a.storage) {
      assert.deepEqual(await stored(a, "proxy"), []);
      assert.equal((await a.storage()).settings.activeProxyId, null);
    }
  }),
  ...["http", "https", "socks5", "socks5h"].map(protocol => action(`proxy-${protocol}`, "proxy", async a => {
    const url = `${protocol}://proxy.example.com:8080`;
    try {
      await proxy(a, url);
      await a.click("settings-proxy-save");
      await expect(a, "settings-proxy-url-0", "text", new URL(url).toString());
    } finally {
      await clearProfile(a, "proxy");
    }
  })),
  action("proxy-validation", "proxy", async a => {
    await a.click("settings-proxy-save");
    await error(a, "settings-proxy-error", /name.*URL|nome.*URL|required|obrigat|informe/i);
    for (const [url, pattern] of [
      ["ftp://proxy.example.com:21", /http|socks5/i],
      ["http://user:password@proxy.example.com:8080", /username|password|credential|credencia|usuário|senha/i],
    ]) {
      await proxy(a, url);
      await a.click("settings-proxy-save");
      await error(a, "settings-proxy-error", pattern);
      assert.equal((await a.read("settings-proxy-row-0")).exists, false);
    }
  }),
  action("proxy-authentication", "proxy", async a => {
    await proxy(a);
    await a.click("settings-proxy-auth");
    await expect(a, "settings-proxy-auth", "checked", true);
    await a.click("settings-proxy-save");
    await error(a, "settings-proxy-error", /username|usuário/i);
    await a.fill("settings-proxy-username", "public-test-user");
    await a.click("settings-proxy-save");
    await error(a, "settings-proxy-error", /password|senha/i);
    if (!a.desktop) {
      await a.fill("settings-proxy-password", "synthetic-test-password");
      await a.click("settings-proxy-save");
      await error(a, "settings-proxy-error", /keyring|desktop|native|nativ/i);
      assert.equal((await a.read("settings-proxy-row-0")).exists, false);
      assert.ok(!JSON.stringify(await a.storage()).includes("synthetic-test-password"));
    }
    await a.click("settings-proxy-auth");
    await expect(a, "settings-proxy-password", "exists", false);
  }),
];

async function saveCertificate(a, name) {
  await a.fill("settings-certificate-name", name);
  await a.click("settings-certificate-save");
  await expect(a, "settings-certificate-name-0", "text", name);
}

export const certificateActions = [
  action("certificates-profile", "certificates", async a => {
    try {
      await saveCertificate(a, "Test system trust");
      await expect(a, "settings-certificate-active", "value", "Test system trust");
      await a.select("settings-certificate-active", 0);
      if (a.storage) assert.equal((await a.storage()).settings.activeCertificateId, null);
      await a.select("settings-certificate-active", 1);
      await a.click("settings-certificate-edit-0");
      await a.fill("settings-certificate-name", "Discarded certificate edit");
      await a.click("settings-certificate-cancel");
      await expect(a, "settings-certificate-name-0", "text", "Test system trust");
      await a.click("settings-certificate-edit-0");
      await saveCertificate(a, "Edited trust");
      await section(a, "general");
      await section(a, "certificates");
      await expect(a, "settings-certificate-name-0", "text", "Edited trust");
    } finally {
      await clearProfile(a, "certificate");
    }
    if (a.storage) assert.deepEqual(await stored(a, "certificate"), []);
  }),
  action("certificates-validation", "certificates", async a => {
    await a.click("settings-certificate-save");
    await error(a, "settings-certificate-error", /name|nome/i);
    assert.equal((await a.read("settings-certificate-row-0")).exists, false);
  }),
  action("certificates-ca", "certificates", async (a, fixtures) => {
    try {
      await a.chooseFile("settings-ca-add", fixtures.ca);
      assert.ok((await a.read("settings-ca-path-0")).text.endsWith(path.basename(fixtures.ca)));
      await a.chooseFile("settings-ca-add", fixtures.ca);
      // Native paths deduplicate; conventional browser imports may get new handles.
      if (a.desktop) assert.equal((await a.read("settings-ca-path-1")).exists, false);
      await a.click("settings-ca-remove-0");
      while ((await a.read("settings-ca-remove-0")).exists) await a.click("settings-ca-remove-0");
      await expect(a, "settings-ca-path-0", "exists", false);
      await a.chooseFile("settings-ca-add", fixtures.ca);
      await saveCertificate(a, "ISRG Root X1 test");
      await a.click("settings-certificate-edit-0");
      assert.ok((await a.read("settings-ca-path-0")).text.endsWith("isrgrootx1.pem"));
      if (a.storage) assert.equal((await stored(a, "certificate"))[0].caCertificatePaths.length, 1);
    } finally {
      await clearProfile(a, "certificate");
    }
  }),
  action("certificates-client-pair", "certificates", async (a, fixtures) => {
    try {
      await a.fill("settings-certificate-name", "Synthetic client pair");
      await a.chooseFile("settings-client-choose", fixtures.client);
      await a.click("settings-certificate-save");
      await error(a, "settings-certificate-error", /pair|together|both|junt|chave/i);
      await a.chooseFile("settings-key-choose", fixtures.key);
      assert.ok((await a.read("settings-key-path")).text.endsWith("client.key"));
      await a.click("settings-certificate-save");
      await expect(a, "settings-certificate-name-0", "text", "Synthetic client pair");
      await a.click("settings-certificate-edit-0");
      assert.ok((await a.read("settings-client-path")).text.endsWith("client.pem"));
      assert.ok((await a.read("settings-key-path")).text.endsWith("client.key"));
      await a.click("settings-client-clear");
      await expect(a, "settings-client-clear", "exists", false);
      await a.click("settings-certificate-save");
      if (a.storage) {
        const profile = (await stored(a, "certificate"))[0];
        assert.equal(profile.clientCertificatePath, "");
        assert.equal(profile.clientPrivateKeyPath, "");
      }
    } finally {
      await clearProfile(a, "certificate");
    }
  }),
  action("certificates-cancel-picker", "certificates", async a => {
    const before = await a.read("settings-client-path");
    await a.chooseFile("settings-ca-add", null);
    await expect(a, "settings-ca-path-0", "exists", false);
    await a.chooseFile("settings-client-choose", null);
    assert.equal((await a.read("settings-client-path")).text, before.text);
    await a.chooseFile("settings-key-choose", null);
    await expect(a, "settings-client-clear", "exists", false);
  }),
];
