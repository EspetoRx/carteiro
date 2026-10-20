import assert from "node:assert/strict";
import { waitFor } from "../about-test/shared.mjs";

export const sections = ["general", "proxy", "certificates", "appearance", "language", "shortcuts"];
export const themes = [
  "light-default", "light-monochrome", "light-pastel", "catppuccin-latte", "vs-code-light",
  "dark-default", "dark-monochrome", "dark-pastel", "catppuccin-frappe", "catppuccin-macchiato",
  "catppuccin-mocha", "nord", "vs-code-dark", "system",
];
export const languages = ["en", "pt-BR", "es", "fr", "zh-CN", "ja"];

export async function section(adapter, name) {
  await adapter.click(`settings-tab-${name}`);
  await waitFor(async () => (await adapter.read(`settings-panel-${name}`)).exists, `${name} panel`);
  assert.equal((await adapter.read(`settings-tab-${name}`)).pressed, true, `${name} is the selected tab`);
  if (adapter.storage) {
    for (const other of sections.filter(id => id !== name)) {
      assert.equal((await adapter.read(`settings-panel-${other}`)).exists, false, `${other} must not remain mounted`);
    }
  }
}

export async function expect(adapter, id, property, expected) {
  let observed;
  try {
    await waitFor(async () => {
      observed = await adapter.read(id);
      return observed[property] === expected;
    }, `${id}.${property} = ${JSON.stringify(expected)}`);
  } catch (cause) {
    throw new Error(
      `Failed waiting for ${id}.${property} = ${JSON.stringify(expected)}; last observed state: ${JSON.stringify(observed)}.`,
      { cause },
    );
  }
}

export async function activeChoice(adapter, prefix, choices) {
  for (const choice of choices) if ((await adapter.read(`${prefix}${choice}`)).pressed) return choice;
  throw new Error(`No selected choice for ${prefix}`);
}

export async function error(adapter, id, pattern) {
  await waitFor(async () => {
    const state = await adapter.read(id);
    return state.exists && pattern.test(state.text);
  }, `${id} reports ${pattern}`);
}

export function action(id, section, run) {
  return { id, section, run };
}
