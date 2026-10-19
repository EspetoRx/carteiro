import { waitFor } from "./shared.mjs";

export async function waitForWebDriverAppReady(command) {
  await waitFor(() => command("POST", "/execute/sync", {
    script: `
      const header = document.querySelector('.app-header button[aria-label="Carteiro application menu"]');
      const backdrop = document.querySelector(".app-loading-backdrop");
      return Boolean(header && header.getClientRects().length) &&
        !(backdrop && backdrop.getClientRects().length);
    `,
    args: [],
  }), "desktop app header and loading screen to be ready", 30_000);
}

export async function clickWebDriverElement(command, elementId) {
  if (process.platform !== "linux") {
    await command("POST", `/element/${elementId}/click`, {});
    return;
  }

  const rect = await command("GET", `/element/${elementId}/rect`);
  const viewport = await command("POST", "/execute/sync", {
    script: "return { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight }",
    args: [],
  });
  const x = Math.round(rect.x + rect.width / 2);
  const y = Math.round(rect.y + rect.height / 2);
  if (x < 0 || y < 0 || x >= viewport.width || y >= viewport.height) {
    throw new Error(`WebDriver click target is outside the viewport: rect=${JSON.stringify(rect)}, viewport=${JSON.stringify(viewport)}.`);
  }
  await command("POST", "/actions", {
    actions: [{
      type: "pointer", id: "mouse", parameters: { pointerType: "mouse" },
      actions: [
        { type: "pointerMove", duration: 0, origin: "viewport", x, y },
        { type: "pointerDown", button: 0 },
        { type: "pointerUp", button: 0 },
      ],
    }],
  });
  await command("DELETE", "/actions");
}

export async function clickWebDriverSelector(command, selector) {
  await command("POST", "/execute/sync", {
    script: "document.querySelector(arguments[0])?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })",
    args: [selector],
  });
  const elements = await command("POST", "/elements", { using: "css selector", value: selector });
  const elementId = "element-6066-11e4-a52e-4f735466cecf";
  if (elements.length !== 1) {
    throw new Error(`Expected one WebDriver element for ${selector}, found ${elements.length}.`);
  }
  await clickWebDriverElement(command, elements[0][elementId]);
}
