import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { waitFor } from "../about-test/shared.mjs";
import { waitForAccessibility } from "../about-test/macos.mjs";

const viewports = [
  { name: "phone", width: 390, height: 844 },
  { name: "compact desktop", width: 640, height: 600 },
  { name: "icon menu boundary", width: 760, height: 768 },
  ...Array.from({ length: 21 }, (_, index) => ({
    name: `menu overflow regression ${761 + index}px`,
    width: 761 + index,
    height: 768,
  })),
  { name: "menu overflow upper boundary", width: 782, height: 768 },
  { name: "tablet", width: 768, height: 1000 },
  { name: "compact menu boundary", width: 960, height: 768 },
  { name: "labeled menu boundary", width: 961, height: 768 },
  { name: "compact header boundary", width: 1180, height: 768 },
  { name: "expanded header boundary", width: 1181, height: 768 },
  { name: "notebook", width: 1366, height: 768 },
  { name: "large monitor", width: 1600, height: 900 },
];

const labels = {
  workspaces: ["Workspaces", "ワークスペース", "工作区"],
  environments: ["Environments", "Ambientes", "Environnements", "Entornos", "環境", "环境"],
  newWorkspace: ["New Workspace...", "Novo Workspace...", "Nouveau workspace...", "Nuevo workspace...", "新規ワークスペース...", "新建工作区..."],
  newEnvironment: ["New Environment...", "Novo Ambiente...", "Nouvel environnement...", "Nuevo entorno...", "新規環境...", "新建环境..."],
  create: ["Create", "Criar", "Créer", "Crear", "作成", "创建"],
};

const workspaceName = `Layout Workspace ${randomUUID().slice(0, 8)} ${"Workspace".repeat(8)}`;
const environmentName = `Layout Environment ${randomUUID().slice(0, 8)} ${"Environment".repeat(8)}`;

function trace(log, message) {
  log(`[selectors] ${message}`);
}

async function closeRequestDialogAfterWorkspaceCreation(page, log) {
  const closeButton = page.locator(".create-request-dialog .base-modal-close").first();
  if (process.platform !== "darwin" && process.platform !== "win32") {
    await closeButton.click();
    return;
  }

  const timeoutAt = Date.now() + 5_000;
  while (Date.now() < timeoutAt) {
    if (await closeButton.isVisible()) {
      await closeButton.click();
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  trace(log, `request dialog not shown on ${process.platform} after workspace creation; continuing`);
}

async function createLongNamesInDom(runtime, log) {
  const { page } = runtime;
  if (page) {
    trace(log, "open workspace menu and choose workspace creation");
    await page.getByTestId("header-workspaces-menu").click();
    await page.locator(".app-header .app-menu:has(> [data-testid='header-workspaces-menu']) .dropdown-item").first().click();
    trace(log, "enter and save the long workspace name");
    await page.locator(".workspace-create-input").fill(workspaceName);
    await page.locator(".workspace-create-body").locator("xpath=..").locator(".save-choice-primary").click();
    await page.locator(".workspace-create-input").waitFor({ state: "detached" });
    await waitFor(() => page.getByTestId("header-workspace-selector").textContent()
      .then(text => text.includes(workspaceName)), "created workspace to be selected");
    assert.equal(await page.locator(".create-request-dialog").count(), 0,
      "Creating a workspace must not prompt for a request.");

    trace(log, "open environment menu and choose environment creation");
    await page.getByTestId("header-environments-menu").click();
    await page.locator(".app-header .app-menu:has(> [data-testid='header-environments-menu']) .dropdown-item").first().click();
    trace(log, "enter and save the long environment name");
    await page.locator(".env-modal-input").fill(environmentName);
    await page.locator(".save-choice-modal:has(.env-modal-input) .save-choice-primary").click();
    await page.locator(".env-modal-input").waitFor({ state: "detached" });
    await waitFor(() => page.getByTestId("header-environment-selector").textContent()
      .then(text => text.includes(environmentName)), "created environment to be selected");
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

  trace(log, "open workspace menu and choose workspace creation");
  await click('[data-testid="header-workspaces-menu"]');
  await click(".app-header .app-menu:has(> [data-testid='header-workspaces-menu']) .dropdown-item");
  await waitFor(() => execute("return !!document.querySelector('.workspace-create-input')"), "workspace creation modal");
  trace(log, "enter and save the long workspace name");
  await setInput(".workspace-create-input", workspaceName);
  await click(".workspace-create-body ~ .save-choice-actions .save-choice-primary");
  await waitFor(() => execute("return !document.querySelector('.workspace-create-input')"), "workspace creation modal to close");
  await waitFor(() => execute(
    "return document.querySelector('[data-testid=\"header-workspace-selector\"]')?.textContent.includes(arguments[0])",
    [workspaceName],
  ), "created workspace to be selected");
  assert.equal(await execute("return !!document.querySelector('.create-request-dialog')"), false,
    "Creating a workspace must not prompt for a request.");

  trace(log, "open environment menu and choose environment creation");
  await click('[data-testid="header-environments-menu"]');
  await click(".app-header .app-menu:has(> [data-testid='header-environments-menu']) .dropdown-item");
  await waitFor(() => execute("return !!document.querySelector('.env-modal-input')"), "environment creation modal");
  trace(log, "enter and save the long environment name");
  await setInput(".env-modal-input", environmentName);
  await click(".save-choice-modal:has(.env-modal-input) .save-choice-primary");
  await waitFor(() => execute("return !document.querySelector('.env-modal-input')"), "environment creation modal to close");
  await waitFor(() => execute(
    "return document.querySelector('[data-testid=\"header-environment-selector\"]')?.textContent.includes(arguments[0])",
    [environmentName],
  ), "created environment to be selected");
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
  const hasButton = async () => {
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
  };
  await waitForAccessibility(hasButton, `dialog button ${candidates.join(" / ")} to be available`);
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
  return true;
}

async function waitForMacDialogClosed(runtime) {
  await waitForAccessibility(async () => await runtime.appleScript(`
    set uiElements to entire contents of front window
    repeat with uiElement in uiElements
      if role of uiElement is "AXGroup" and subrole of uiElement is "AXApplicationDialog" then
        return "open"
      end if
    end repeat
    return "closed"
  `) === "closed", "creation dialog to close without prompting for a request");
}

async function createLongNamesOnMac(runtime, log) {
  trace(log, "open workspace menu and choose workspace creation");
  await clickMacButton(runtime, labels.workspaces);
  await clickMacButton(runtime, labels.newWorkspace);
  trace(log, "enter and save the long workspace name");
  await fillMacDialog(runtime, workspaceName);
  await clickMacDialogButton(runtime, labels.create);
  await waitForMacDialogClosed(runtime);

  trace(log, "open environment menu and choose environment creation");
  await clickMacButton(runtime, labels.environments);
  await clickMacButton(runtime, labels.newEnvironment);
  trace(log, "enter and save the long environment name");
  await fillMacDialog(runtime, environmentName);
  await clickMacDialogButton(runtime, labels.create);
  await waitForMacDialogClosed(runtime);
}

async function domMetrics(runtime) {
  const evaluate = script => runtime.page
    ? runtime.page.evaluate(script)
    : runtime.command("POST", "/execute/sync", { script: `return (${script.toString()})();`, args: [] });
  return evaluate(() => {
    const header = document.querySelector(".app-header");
    const selectors = [
      { id: "header-workspace", wrapper: '[data-testid="header-workspace-selector"]', maxWidth: 240 },
      { id: "header-environment", wrapper: '[data-testid="header-environment-selector"]', maxWidth: 240 },
      { id: "status-workspace", wrapper: '[data-testid="status-workspace-selector"]', maxWidth: 220 },
      { id: "status-environment", wrapper: '[data-testid="status-environment-selector"]', maxWidth: 220 },
    ];
    return {
      innerWidth,
      innerHeight,
      header: {
        left: header.getBoundingClientRect().left,
        right: header.getBoundingClientRect().right,
        top: header.getBoundingClientRect().top,
        bottom: header.getBoundingClientRect().bottom,
      },
      headerButtons: [...header.querySelectorAll(
        ".brand-menu-trigger, .app-menu-bar > .app-menu > .icon-menu-btn, " +
        ".workspace-selector-menu > .real-action-button, .window-control",
      )].map(button => {
        const rect = button.getBoundingClientRect();
        return {
          label: button.getAttribute("aria-label") || button.textContent.trim(),
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
          unobstructed: button.contains(document.elementFromPoint(
            rect.left + rect.width / 2,
            rect.top + rect.height / 2,
          )),
        };
      }),
      windowControls: [...document.querySelectorAll(".window-controls .window-control")].map(button => {
        const rect = button.getBoundingClientRect();
        const style = getComputedStyle(button);
        const hitPoints = [
          [rect.left + rect.width / 2, rect.top + rect.height / 2],
          [rect.left + 3, rect.top + rect.height / 2],
          [rect.right - 3, rect.top + rect.height / 2],
        ];
        return {
          label: button.getAttribute("aria-label"),
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
          display: style.display,
          visibility: style.visibility,
          opacity: Number(style.opacity),
          unobstructed: hitPoints.every(([x, y]) => button.contains(document.elementFromPoint(x, y))),
        };
      }),
      selectors: selectors.map(({ id, wrapper, maxWidth }) => {
        const container = document.querySelector(wrapper);
        const button = container.matches("button") ? container : container.querySelector("button");
        const label = button.querySelector(".ws-name, .footer-selector-value");
        const rect = button.getBoundingClientRect();
        const parentRect = container.getBoundingClientRect();
        return {
          id,
          width: rect.width,
          top: rect.top,
          bottom: rect.bottom,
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

function assertHeaderButtonsLayout(metrics, viewport, log) {
  trace(log, `${viewport.name} (${metrics.innerWidth}px): check all header buttons for wrapping, overlap and overflow`);
  const height = metrics.header.bottom - metrics.header.top;
  const maxHeight = metrics.innerWidth <= 640 ? 41 : 49;
  assert.ok(height <= maxHeight + 1,
    `${viewport.name}: header height ${height}px exceeds the single-row limit of ${maxHeight}px`);
  assert.equal(metrics.headerButtons.length, 9 + metrics.windowControls.length,
    `${viewport.name}: expected the brand, six menus, two selectors and available window controls`);
  const centerY = (metrics.header.top + metrics.header.bottom - 1) / 2;
  const buttons = [...metrics.headerButtons].sort((left, right) => left.left - right.left);
  for (const [index, button] of buttons.entries()) {
    assert.ok(button.width > 0 && button.height > 0,
      `${viewport.name}: ${button.label} has no visible size`);
    assert.ok(Math.abs((button.top + button.bottom) / 2 - centerY) <= 1,
      `${viewport.name}: ${button.label} wrapped onto another row`);
    assert.ok(
      button.left >= Math.max(0, metrics.header.left) - 1 &&
      button.right <= Math.min(metrics.innerWidth, metrics.header.right) + 1 &&
      button.top >= metrics.header.top &&
      button.bottom <= metrics.header.bottom,
      `${viewport.name}: ${button.label} overflows the header`,
    );
    assert.equal(button.unobstructed, true, `${viewport.name}: ${button.label} is covered by another element`);
    if (index > 0) {
      assert.ok(buttons[index - 1].right <= button.left + 1,
        `${viewport.name}: ${buttons[index - 1].label} overlaps ${button.label}`);
    }
  }
}

function assertWindowControlsVisible(metrics, viewport, log, required = false) {
  if (metrics.windowControls.length === 0) {
    assert.equal(required, false, `${viewport.name}: window controls are missing`);
    return;
  }

  trace(log, `${viewport.name}: check minimize, maximize and close button visibility`);
  assert.equal(metrics.windowControls.length, 3, `${viewport.name}: expected all three window controls`);
  const expectedLabels = ["Minimize window", "Maximize window", "Close window"];
  for (const [index, control] of metrics.windowControls.entries()) {
    assert.equal(control.label, expectedLabels[index], `${viewport.name}: unexpected window control`);
    assert.ok(
      control.display !== "none" &&
      control.visibility !== "hidden" &&
      control.opacity > 0 &&
      control.width > 0 &&
      control.height > 0,
      `${viewport.name}: ${control.label} is not visible`,
    );
    assert.ok(
      control.left >= metrics.header.left - 1 &&
      control.right <= metrics.header.right + 1 &&
      control.top >= metrics.header.top - 1 &&
      control.bottom <= metrics.header.bottom + 1 &&
      control.left >= 0 &&
      control.right <= metrics.innerWidth + 1,
      `${viewport.name}: ${control.label} is clipped or outside the application header`,
    );
    assert.equal(
      control.unobstructed,
      true,
      `${viewport.name}: ${control.label} is covered by another element and cannot receive pointer clicks`,
    );
    if (index > 0) {
      assert.ok(
        metrics.windowControls[index - 1].right <= control.left,
        `${viewport.name}: window controls overlap`,
      );
    }
  }
  assert.ok(
    metrics.header.right - metrics.windowControls.at(-1).right <= 24,
    `${viewport.name}: window controls are not anchored at the right side of the header`,
  );
  trace(log, `${viewport.name}: all window controls are visible and inside the header`);
}

async function assertDomLayout(runtime, viewport, log) {
  const metrics = await domMetrics(runtime);
  assert.ok(metrics.innerWidth <= viewport.width + 2, `${viewport.name}: viewport is wider than requested`);
  assertHeaderButtonsLayout(metrics, viewport, log);
  assertWindowControlsVisible(metrics, viewport, log, !runtime.page);
  assert.equal(metrics.selectors.length, 4);
  for (const selector of metrics.selectors) {
    assert.ok(selector.top >= 0 && selector.bottom <= metrics.innerHeight + 1,
      `${viewport.name}: ${selector.id} is clipped vertically or outside the viewport`);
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
      `${viewport.name}: ${selector.id} container has horizontal overflow ` +
      `(scroll=${selector.wrapperScrollWidth}px, client=${selector.wrapperClientWidth}px)`,
    );
    if (!runtime.page && viewport.width <= 1180 && selector.id.startsWith("header-")) {
      assert.equal(selector.labelVisible, false, `${viewport.name}: ${selector.id} label must be hidden in compact mode`);
    }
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
    trace(log, `prepare long workspace/environment names for ${process.platform}`);
    if (runtime.appleScript) await createLongNamesOnMac(runtime, log);
    else await createLongNamesInDom(runtime, log);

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

    if (!runtime.page && !runtime.appleScript) {
      trace(log, "resize desktop window to the 320x480 minimum supported size");
      await runtime.setWindowRect({
        x: screenRect.x,
        y: screenRect.y,
        width: 320,
        height: 480,
      });
      await new Promise(resolve => setTimeout(resolve, 250));
      const metrics = await domMetrics(runtime);
      assert.ok(metrics.innerWidth <= 322, "minimum desktop window: expected a 320px viewport");
      assertHeaderButtonsLayout(metrics, { name: "minimum desktop window" }, log);
      assertWindowControlsVisible(
        metrics,
        { name: "minimum desktop window", width: 320 },
        log,
        true,
      );
    }
  } finally {
    trace(log, "restore the original window size");
    if (originalRect) await runtime.setWindowRect(originalRect);
    if (originalViewport) await runtime.page.setViewportSize(originalViewport);
  }
}
