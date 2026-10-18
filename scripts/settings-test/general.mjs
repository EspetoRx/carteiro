import assert from "node:assert/strict";
import { action, expect, section } from "./shared.mjs";

export const generalActions = [
  action("general-http-version", "general", async a => {
    const before = (await a.read("settings-http-version")).value;
    try {
      for (const [index, expected] of [[0, "HTTP/1.1"], [1, "HTTP/2"]]) {
        await a.select("settings-http-version", index);
        await expect(a, "settings-http-version", "value", expected);
        if (a.storage) assert.equal((await a.storage()).settings.httpVersion, index ? "2" : "1.1");
        await section(a, "proxy");
        await section(a, "general");
        await expect(a, "settings-http-version", "value", expected);
      }
    } finally {
      await a.select("settings-http-version", before === "HTTP/1.1" ? 0 : 1);
    }
  }),
  ...[
    ["timeout", "requestTimeoutMs", [250, 0, 30000]],
    ["response-size", "maxResponseSizeMb", [1, 0, 8]],
  ].map(([id, property, values]) => action(`general-${id}`, "general", async a => {
    const control = `settings-${id}`;
    const before = (await a.read(control)).value;
    try {
      for (const value of values) {
        await a.fill(control, value);
        await expect(a, control, "value", String(value));
        if (a.storage) assert.equal((await a.storage()).settings[property], value);
      }
      for (const invalid of ["-1", "1.5", ""]) {
        await a.fill(control, invalid);
        await expect(a, control, "value", String(values.at(-1)));
        if (a.storage) assert.equal((await a.storage()).settings[property], values.at(-1));
      }
      await section(a, "proxy");
      await section(a, "general");
      await expect(a, control, "value", String(values.at(-1)));
    } finally {
      await a.fill(control, before);
    }
  })),
  action("general-ssl", "general", async a => {
    const before = (await a.read("settings-ssl")).checked;
    try {
      await a.click("settings-ssl");
      await expect(a, "settings-ssl", "checked", !before);
      if (a.storage) assert.equal((await a.storage()).settings.verifySslCertificate, !before);
      await section(a, "proxy");
      await section(a, "general");
      await expect(a, "settings-ssl", "checked", !before);
    } finally {
      if ((await a.read("settings-ssl")).checked !== before) await a.click("settings-ssl");
    }
  }),
];
