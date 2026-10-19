import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { waitFor } from "../about-test/shared.mjs";
import { waitForAccessibility } from "../about-test/macos.mjs";

const viewports = [
  { name: "phone", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1000 },
  { name: "notebook", width: 1366, height: 768 },
  { name: "large monitor", width: 1600, height: 900 },
];

const labels = {
  workspaces: ["Workspaces", "ワークスペース", "工作区"],
  environments: ["Environments", "Ambientes", "Environnements", "Entornos", "環境", "环境"],
  newWorkspace: ["New Workspace...", "Novo Workspace...", "Nouveau workspace...", "Nuevo workspace...", "新規ワークスペース...", "新建工作区..."],
  newEnvironment: ["New Environment...", "Novo Ambiente...", "Nouvel environnement...", "Nuevo entorno...", "新規環境...", "新建环境..."],
  create: ["Create", "Criar", "Créer", "Crear", "作成", "创建"],
  close: ["Close", "Fechar", "Fermer", "Cerrar", "閉じる", "关闭"],
};

const workspaceName = `Layout Workspace ${randomUUID().slice(0, 8)} ${"Workspace".repeat(8)}`;
const environmentName = `Layout Environment ${randomUUID().slice(0, 8)} ${"Environment".repeat(8)}`;

function trace(log, message) {
  log(`[selectors] ${message}`);
}

async function createLongNamesInDom(runtime) {
  const { page } = runtime;
  if (page) {
    await page.getByTestId("header-workspaces-menu").click();
    await page.locator(".app-header .app-menu:has(> [data-testid='header-workspaces-menu']) .dropdown-item").first().click();
    await page.locator(".workspace-create-input").fill(workspaceName);
    await page.locator(".workspace-create-body").locator("xpath=..").locator(".save-choice-primary").click();
    await page.locator(".create-request-dialog .base-modal-close").click();

    await page.getByTestId("header-environments-menu").click();
    await page.locator(".app-header .app-menu:has(> [data-testid='header-environments-menu']) .dropdown-item").first().click();
    await page.locator(".env-modal-input").fill(environmentName);
    await page.locator(".save-choice-modal:has(.env-modal-input) .save-choice-primary").click();
    return;
  }

  const execute = (script, args = []) =>
    runtime.command("POST", "/execute/sync", { script, args });
  const click = selector =>
    execute("document.querySelector(arguments[0]).click()", [selector]);
  const setInput = (selector, value) => execute(`
    const input = document.querySelector(arguments[0]);
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(input, arguments[1]);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  `, [selector, value]);

  await click('[data-testid="header-workspaces-menu"]');
  await click(".app-header .app-menu:has(> [data-testid='header-workspaces-menu']) .dropdown-item");
  await waitFor(() => execute("return !!document.querySelector('.workspace-create-input')"), "workspace creation modal");
  await setInput(".workspace-create-input", workspaceName);
  await click(".workspace-create-body ~ .save-choice-actions .save-choice-primary");
  await waitFor(() => execute("return !!document.querySelector('.create-request-dialog')"), "new request modal");
  await click(".create-request-dialog .base-modal-close");

  await click('[data-testid="header-environments-menu"]');
  await click(".app-header .app-menu:has(> [data-testid='header-environments-menu']) .dropdown-item");
  await waitFor(() => execute("return !!document.querySelector('.env-modal-input')"), "environment creation modal");
  await setInput(".env-modal-input", environmentName);
  await click(".save-choice-modal:has(.env-modal-input) .save-choice-primary");
  await waitFor(() => execute("return !document.querySelector('.env-modal-input')"), "environment creation modal to close");
}

function appleString(value) {
  return JSON.stringify(value);
}

async function clickMacButton(runtime, candidates) {
  const condition = candidates.map(name => `name of uiElement contains ${appleString(name)}`).join(" or ");
  await waitForAccessibility(async () => {
    const names = await runtime.appleScript(`
      set uiElements to entire contents of front window
      repeat with uiElement in uiElements
        if role of uiElement is "AXButton" then
          try
            if ${condition} then return "available"
          end try
        end if
      end repeat
      return "missing"
    `);
    return names === "available";
  }, `button ${candidates.join(" / ")} to be available`);
  await runtime.clickButton(condition);
}

async function fillMacDialog(runtime, value) {
  await waitForAccessibility(async () => {
    await runtime.appleScript(`
      set uiElements to entire contents of front window
      repeat with uiElement in uiElements
        if role of uiElement is "AXGroup" and subrole of uiElement is "AXApplicationDialog" then
          set dialogElements to entire contents of uiElement
          repeat with dialogElement in dialogElements
            if role of dialogElement is "AXTextField" then
              set focused of dialogElement to true
              set value of dialogElement to ${appleString(value)}
              key code 124 using {command down}
              keystroke " "
              key code 51
              return "filled"
            end if
          end repeat
        end if
      end repeat
      error "The dialog text field was not found."
    `);
    return true;
  }, `dialog field to accept ${value}`);
}

async function clickMacDialogButton(runtime, candidates) {
  const condition = candidates.map(name => `name of dialogElement contains ${appleString(name)}`).join(" or ");
  await waitForAccessibility(async () => {
    const result = await runtime.appleScript(`
      set uiElements to entire contents of front window
      repeat with uiElement in uiElements
        if role of uiElement is "AXGroup" and subrole of uiElement is "AXApplicationDialog" then
          set dialogElements to entire contents of uiElement
          repeat with dialogElement in dialogElements
            if role of dialogElement is "AXButton" then
              try
                if ${condition} then return "available"
              end try
            end if
          end repeat
        end if
      end repeat
      return "missing"
    `);
    return result === "available";
  }, `dialog button ${candidates.join(" / ")} to be available`);
  await runtime.appleScript(`
    set uiElements to entire contents of front window
    repeat with uiElement in uiElements
      if role of uiElement is "AXGroup" and subrole of uiElement is "AXApplicationDialog" then
        set dialogElements to entire contents of uiElement
        repeat with dialogElement in dialogElements
          if role of dialogElement is "AXButton" then
            try
              if ${condition} then
                click dialogElement
                return "clicked"
              end if
            end try
          end if
        end repeat
      end if
    end repeat
    error "The dialog button was not found."
  `);
}

async function createLongNamesOnMac(runtime) {
  await clickMacButton(runtime, labels.workspaces);
  await clickMacButton(runtime, labels.newWorkspace);
  await fillMacDialog(runtime, workspaceName);
  await clickMacDialogButton(runtime, labels.create);
  await clickMacDialogButton(runtime, labels.close);

  await clickMacButton(runtime, labels.environments);
  await clickMacButton(runtime, labels.newEnvironment);
  await fillMacDialog(runtime, environmentName);
  await clickMacDialogButton(runtime, labels.create);
}

async function domMetrics(runtime) {
  const evaluate = script => runtime.page
    ? runtime.page.evaluate(script)
    : runtime.command("POST", "/execute/sync", { script: `return (${script.toString()})();`, args: [] });
  return evaluate(() => {
    const selectors = [
      { id: "header-workspace", wrapper: '[data-testid="header-workspace-selector"]', maxWidth: 240 },
      { id: "header-environment", wrapper: '[data-testid="header-environment-selector"]', maxWidth: 240 },
      { id: "status-workspace", wrapper: '[data-testid="status-workspace-selector"]', maxWidth: 220 },
      { id: "status-environment", wrapper: '[data-testid="status-environment-selector"]', maxWidth: 220 },
    ];
    return {
      innerWidth,
      selectors: selectors.map(({ id, wrapper, maxWidth }) => {
        const container = document.querySelector(wrapper);
        const button = container.matches("button") ? container : container.querySelector("button");
        const label = button.querySelector(".ws-name, .footer-selector-value");
        const rect = button.getBoundingClientRect();
        const parentRect = container.getBoundingClientRect();
        return {
          id,
          width: rect.width,
          right: rect.right,
          parentRight: parentRect.right,
          maxWidth,
          wrapperClientWidth: container.clientWidth,
          wrapperScrollWidth: container.scrollWidth,
          labelVisible: !!label && getComputedStyle(label).display !== "none",
          labelClientWidth: label?.clientWidth ?? 0,
          labelScrollWidth: label?.scrollWidth ?? 0,
          labelTextOverflow: label ? getComputedStyle(label).textOverflow : "",
        };
      }),
    };
  });
}

async function assertDomLayout(runtime, viewport, log) {
  const metrics = await domMetrics(runtime);
  assert.ok(metrics.innerWidth <= viewport.width + 2, `${viewport.name}: viewport is wider than requested`);
  assert.equal(metrics.selectors.length, 4);
  for (const selector of metrics.selectors) {
    assert.ok(
      selector.width <= selector.maxWidth + 1,
      `${viewport.name}: ${selector.id} width ${selector.width}px exceeds ${selector.maxWidth}px`,
    );
    assert.ok(
      selector.right <= selector.parentRight + 1,
      `${viewport.name}: ${selector.id} overflows its container`,
    );
    assert.ok(
      selector.wrapperScrollWidth <= selector.wrapperClientWidth + 1,
      `${viewport.name}: ${selector.id} container has horizontal overflow`,
    );
    if (viewport.width >= 1280 && selector.labelVisible) {
      assert.equal(selector.labelTextOverflow, "ellipsis", `${viewport.name}: ${selector.id} does not truncate long names`);
      assert.ok(
        selector.labelScrollWidth > selector.labelClientWidth,
        `${viewport.name}: ${selector.id} long name did not reach the truncation behavior`,
      );
    }
  }
  trace(log, `${viewport.name} ${metrics.innerWidth}px: bounded selectors and no horizontal overflow`);
}

async function assertMacLayout(runtime, viewport, log) {
  const window = await runtime.windowRect();
  for (const [name, widthLimit] of [
    [workspaceName, 240],
    [environmentName, 240],
  ]) {
    const bounds = await runtime.selectorBounds(name);
    assert.equal(bounds.length, 2, `${viewport.name}: expected header and status-bar selector for ${name}`);
    const [header, status] = bounds.sort((left, right) => left.y - right.y);
    assert.ok(header.width <= widthLimit + 1, `${viewport.name}: header selector exceeds ${widthLimit}px`);
    assert.ok(status.width <= 220 + 1, `${viewport.name}: status selector exceeds 220px`);
    for (const rect of [header, status]) {
      assert.ok(rect.x >= window.x - 3 && rect.x + rect.width <= window.x + window.width + 3,
        `${viewport.name}: selector is outside the application window`);
    }
  }
  trace(log, `${viewport.name} ${window.width}px: accessible header/status selectors stay within configured bounds`);
}

export async function exerciseResponsiveSelectors(runtime, log = console.log) {
  const originalRect = runtime.page ? undefined : await runtime.windowRect();
  const screenRect = runtime.page ? undefined : await runtime.screenRect();
  const originalViewport = runtime.page?.viewportSize();

  try {
    if (runtime.page) await runtime.page.setViewportSize({ width: 1280, height: 900 });
    trace(log, `create long workspace/environment names for ${process.platform}`);
    if (runtime.appleScript) await createLongNamesOnMac(runtime);
    else await createLongNamesInDom(runtime);

    for (const viewport of viewports) {
      trace(log, `resize to ${viewport.name} (${viewport.width}x${viewport.height})`);
      if (runtime.page) {
        await runtime.page.setViewportSize({ width: viewport.width, height: viewport.height });
      } else {
        const width = Math.min(viewport.width, screenRect.width);
        const height = Math.min(viewport.height, screenRect.height);
        await runtime.setWindowRect({
          x: Math.max(screenRect.x, Math.min(originalRect.x, screenRect.x + screenRect.width - width)),
          y: Math.max(screenRect.y, Math.min(originalRect.y, screenRect.y + screenRect.height - height)),
          width,
          height,
        });
      }
      await new Promise(resolve => setTimeout(resolve, 250));
      if (runtime.appleScript) await assertMacLayout(runtime, viewport, log);
      else await assertDomLayout(runtime, viewport, log);
    }
  } finally {
    if (originalRect) await runtime.setWindowRect(originalRect);
    if (originalViewport) await runtime.page.setViewportSize(originalViewport);
  }
}
