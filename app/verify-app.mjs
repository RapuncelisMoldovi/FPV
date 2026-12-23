import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";
import { PerspectiveCamera, Vector3 } from "three";
import { DRONE_PART_LABELS, DRONE_PART_LAYOUT, HARNESS_IDS, HARNESS_MARKER_HEIGHT, HARNESS_ROUTES, MOTOR_PART_IDS, MOTOR_SPIN, getHarnessHandleHome } from "../features/free-assembly/free-assembly.ts";
import { droneTargetKey, getDroneWireDefinitions } from "./src/config/drone-wiring.ts";
import { QUIZ_TESTS, getComponentQuiz, getQuizTestQuestions } from "./src/config/component-quiz.ts";
import { FLIGHT_STACKS, resolveBoardConnection } from "./src/config/flight-stacks.ts";

const root = process.cwd();
const artifacts = path.join(root, ".verification");
await mkdir(artifacts, { recursive: true });
const serverPath = path.join(root, "node_modules", "vite", "bin", "vite.js");
const server = spawn(process.execPath, [serverPath, "preview", "--host", "127.0.0.1", "--port", "4173"], {
  cwd: root,
  stdio: "ignore",
});

let browser;
const consoleErrors = [];
const failedResponses = [];
const checks = [];

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch("http://127.0.0.1:4173/");
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Static server did not start");
}

function check(name, condition, details = "") {
  checks.push({ name, passed: Boolean(condition), details });
  if (!condition) throw new Error(`Verification failed: ${name} ${details}`);
}

try {
  await waitForServer();
  browser = await chromium.launch({ headless: true, args: ["--use-angle=swiftshader", "--enable-webgl"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  await page.addInitScript(() => {
    const removeChild = Node.prototype.removeChild;
    Node.prototype.removeChild = function (child) {
      try {
        return removeChild.call(this, child);
      } catch (error) {
        console.error("removeChild diagnostics", {
          parent: `${this.nodeName}.${this.className}`,
          child: `${child.nodeName}.${child.className}`,
          text: child.textContent?.slice(0, 200),
          stack: new Error().stack,
        });
        throw error;
      }
    };
  });
  // The side panel shows one section at a time. Before acting on a control, open the section it lives in,
  // the way a user would with the section switcher.
  const locatorPrototype = Object.getPrototypeOf(page.locator("body"));
  const clickLocator = locatorPrototype.click;
  const revealSection = async (locator) => {
    const section = await locator.first().evaluate((element) => {
      const host = element.closest("[data-panel-section]");
      // A panel that is leaving stays in the page without `hidden` while it is inert.
      const closed = host && (host.hasAttribute("hidden") || host.inert);
      return closed ? host.getAttribute("data-panel-section") : null;
    }, undefined, { timeout: 1500 }).catch(() => null);
    if (section) await clickLocator.call(page.locator(`.panel-sections [data-section-tab="${section}"]`));
  };
  // Role queries skip hidden elements by default; controls of an inactive section must still be found,
  // both to read their state and to know which section to open.
  for (const prototype of [Object.getPrototypeOf(page), locatorPrototype]) {
    const getByRole = prototype.getByRole;
    prototype.getByRole = function (role, options = {}) {
      return getByRole.call(this, role, { includeHidden: true, ...options });
    };
  }
  for (const method of ["click", "hover"]) {
    const original = locatorPrototype[method];
    locatorPrototype[method] = async function (...args) {
      await revealSection(this);
      return original.apply(this, args);
    };
  }
  const chooseOption = async (locator, value) => {
    await revealSection(locator);
    const visibleContent = page.locator(".choice-select-content:visible");
    if (await visibleContent.count()) await visibleContent.last().waitFor({ state: "hidden" });
    await locator.click();
    const content = page.locator(".choice-select-content:visible").last();
    await content.waitFor({ state: "visible" });
    await content.locator(`[data-choice-value=${JSON.stringify(value)}]`).click();
    await content.waitFor({ state: "hidden" });
  };
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(`${message.text()} ${JSON.stringify(message.location())}`);
  });
  page.on("pageerror", (error) => consoleErrors.push(error.stack ?? error.message));
  page.on("response", (response) => {
    if (response.status() === 404) failedResponses.push(response.url());
  });
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Соберите комплект оборудования" }).waitFor();
  check("Free assembly is the initial workspace", await page.getByRole("link", { name: "Свободная сборка", exact: true }).getAttribute("aria-current") === "page");
  check("Skip link targets the main content", await page.getByRole("link", { name: "К содержимому" }).getAttribute("href") === "#main-content");
  check("Favicon is linked from the document head", (await page.locator('link[rel="icon"]').getAttribute("href"))?.includes("favicon.svg"));
  check("Favicon is served by the preview server", (await page.request.get(new URL(page.url()).origin + "/favicon.svg")).ok());
  check("Soldering lesson tab is hidden", await page.getByRole("button", { name: "Урок пайки", exact: true }).count() === 0);
  check("Free assembly, self-check, service, Betaflight and teacher tabs remain", await page.locator(".app-nav a").count() === 5);
  check("Production markup has no inspector attributes", await page.locator("[code-path]").count() === 0);
  check("Lesson interface is not rendered", await page.locator(".lesson-layout, .mode-switch").count() === 0);
  // A line comment written inside JSX is text: it showed up above the header of the published build.
  check("Nothing is rendered outside the app shell", await page.evaluate(() => {
    const root = document.getElementById("root");
    return root.childNodes.length === 1 && root.firstElementChild?.classList.contains("app-shell");
  }));
  await page.screenshot({ path: path.join(artifacts, "01-desktop-initial.png"), fullPage: true });
  check("Equipment setup opens before the 3D workbench", await page.locator("canvas").count() === 0);
  check("Equipment setup has eight peripheral categories", await page.locator(".equipment-group").count() === 8);
  await page.locator(".stack-option [data-slot='radio']").first().focus();
  await page.keyboard.press("ArrowRight");
  check("Stack radio group selects with arrow keys", await page.locator(".stack-option [data-slot='radio']").nth(1).getAttribute("aria-checked") === "true");
  await page.keyboard.press("ArrowLeft");
  check("Stack radio group restores selection with arrow keys", await page.locator(".stack-option [data-slot='radio']").first().getAttribute("aria-checked") === "true");
  const batteryGroup = page.locator(".equipment-group").filter({ has: page.locator("legend", { hasText: "Аккумулятор" }) });
  check("Equipment badge matches the default 6S battery", (await page.locator(".prototype-badge").textContent())?.includes("6S"));
  await batteryGroup.getByRole("radio", { name: /Tattu R-Line V3 4S/ }).click();
  check("Equipment badge follows a 4S battery", (await page.locator(".prototype-badge").textContent())?.includes("4S") && !(await page.locator(".prototype-badge").textContent())?.includes("6S"));
  await page.locator(".equipment-group").filter({ has: page.locator("legend", { hasText: "Аккумулятор" }) }).getByRole("radio", { name: /CNHL Black Series/ }).click();
  check("Equipment setup hides redundant global reset", await page.getByRole("button", { name: "Начать свободную сборку заново" }).count() === 0);
  await page.locator(".equipment-group").filter({ has: page.locator("legend", { hasText: "Рама" }) }).getByRole("radio", { name: /iFlight Nazgul5 V3/ }).click();
  await page.locator(".equipment-group").filter({ has: page.locator("legend", { hasText: "FPV-камера" }) }).getByRole("radio", { name: /Caddx Ratel 2/ }).click();
  await page.locator(".equipment-group").filter({ has: page.locator("legend", { hasText: "Антенна VTX" }) }).getByRole("radio", { name: /TrueRC Singularity/ }).click();
  await page.locator(".equipment-group").filter({ has: page.locator("legend", { hasText: "Конденсатор" }) }).getByRole("radio", { name: /1000 мкФ/ }).click();
  const motorGroup = page.locator(".equipment-group").filter({ has: page.locator("legend", { hasText: "Моторы" }) });
  check("Compatible default set has no warning", (await page.locator(".equipment-warning").textContent())?.trim() === "");
  await motorGroup.getByRole("radio", { name: /2400KV/ }).click();
  check("6S battery on 2400KV motors is flagged", (await page.locator(".equipment-warning").textContent())?.includes("3–4S"));
  await motorGroup.getByRole("radio", { name: /1700KV/ }).click();
  check("Warning clears with compatible motors", (await page.locator(".equipment-warning").textContent())?.trim() === "");
  await page.locator(".stack-option").filter({ hasText: "T-Motor" }).click();
  check("SmartAudio VTX on a Tramp stack is flagged", (await page.locator(".equipment-warning").textContent())?.includes("SmartAudio") && (await page.locator(".equipment-warning").textContent())?.includes("IRC Tramp"));
  await page.locator(".stack-option").filter({ hasText: "SpeedyBee" }).click();
  check("Matching VTX protocol clears the warning", (await page.locator(".equipment-warning").textContent())?.trim() === "");
  check("Training mode is chosen by default", await page.locator(".assembly-mode-option[data-mode='training'] [data-slot='radio']").getAttribute("aria-checked") === "true");
  check("Setup summary reflects selected equipment", (await page.locator(".equipment-summary").textContent())?.includes("Caddx Ratel 2") && (await page.locator(".equipment-summary").textContent())?.includes("iFlight Nazgul5 V3"));
  check("No equipment setup desktop overflow", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.locator(".propulsion-panel > summary").click();
  check("Propulsion calculator evaluates the default setup", await page.locator(".propulsion-panel").getAttribute("data-propulsion-status") === "ok" && (await page.locator(".propulsion-facts").textContent())?.includes("7,38 к 1"));
  await page.locator(".propulsion-panel > summary").click();
  const accentStart = page.getByRole("button", { name: "Начать сборку", exact: true });
  check("Primary action uses the bright accent button", await accentStart.evaluate((button) => {
    const style = getComputedStyle(button);
    return button.getAttribute("data-variant") === "accent"
      && style.backgroundColor === "rgb(182, 242, 74)"
      && style.color === "rgb(12, 20, 8)"
      && style.borderTopColor === "rgb(182, 242, 74)";
  }));
  await accentStart.hover();
  await page.waitForTimeout(150);
  check("Accent button hover lightens the fill", await accentStart.evaluate((button) => getComputedStyle(button).backgroundColor === "rgb(200, 248, 115)"));
  await accentStart.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await page.waitForTimeout(150);
  check("Accent button focus ring is visible", await accentStart.evaluate((button) => {
    const style = getComputedStyle(button);
    return button.matches(":focus-visible") && style.outlineStyle === "solid" && style.outlineWidth === "2px" && style.outlineColor === "rgb(217, 255, 143)";
  }));
  const accentBox = await accentStart.boundingBox();
  await page.mouse.move(accentBox.x + accentBox.width / 2, accentBox.y + accentBox.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(150);
  check("Accent button active state darkens the fill", await accentStart.evaluate((button) => getComputedStyle(button).backgroundColor === "rgb(158, 219, 53)"));
  await page.mouse.move(0, 0);
  await page.mouse.up();
  await accentStart.evaluate((button) => button.setAttribute("data-pending", ""));
  await page.waitForTimeout(150);
  check("Accent button pending state stays readable", await accentStart.evaluate((button) => {
    const style = getComputedStyle(button);
    return style.backgroundColor === "rgb(148, 196, 61)" && style.filter === "none" && style.cursor === "progress";
  }));
  await accentStart.evaluate((button) => button.removeAttribute("data-pending"));
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(artifacts, "19-equipment-setup.png"), fullPage: true });
  await accentStart.click();
  await page.getByRole("heading", { name: "Свободная сборка FPV-дрона" }).waitFor();
  await page.locator(".free-drone-scene .scene-poster.ready").waitFor();
  check("Workbench heading receives focus after starting a build", await page.evaluate(() => document.activeElement?.id === "free-assembly-title"));
  await page.getByRole("button", { name: "Мультиметр", exact: true }).click();
  await page.waitForFunction(() => document.activeElement?.id === "multimeter-panel");
  check("Header multimeter shortcut opens the instrument with focus", await page.evaluate(() => document.activeElement?.id === "multimeter-panel") && await page.locator(".multimeter").isVisible());
  await page.locator('.panel-sections [data-section-tab="parts"]').click();
  check("Free assembly opens without lesson modes", await page.locator(".mode-switch").count() === 0 && await page.locator(".quiz-panel").count() === 0);
  check("Free assembly starts without parts", (await page.locator(".free-parts-panel .mono-label").textContent())?.trim() === "0 / 24");
  check("Parts accordion sits at the top of the right sidebar", await page.locator(".free-assembly-sidebar .panel-section[data-panel-section='parts'] > .free-parts-panel").count() === 1 && await page.locator(".free-assembly-sidebar > .next-step:first-child").count() === 1 && await page.locator(".workspace > .free-parts-panel").count() === 0);
  check("Parts accordion shows selected models", (await page.locator('.assembly-part[data-part-id="frame.bottom"]').textContent())?.includes("Nazgul5") && (await page.locator('.assembly-part[data-part-id="motor.0"]').textContent())?.includes("ECO II") && (await page.locator('.assembly-part[data-part-id="camera"]').textContent())?.includes("Ratel 2") && (await page.locator('.assembly-part[data-part-id="battery"]').textContent())?.includes("1100 мА·ч") && (await page.locator('.assembly-part[data-part-id="vtx"]').getAttribute("title"))?.includes("Singularity"));
  const partsAccordionToggle = page.getByRole("button", { name: /Узлы дрона/ });
  await partsAccordionToggle.click();
  check("Parts accordion collapses", await partsAccordionToggle.getAttribute("aria-expanded") === "false" && await page.locator(".assembly-part-list").count() === 0);
  await partsAccordionToggle.click();
  check("Parts accordion expands", await partsAccordionToggle.getAttribute("aria-expanded") === "true" && await page.locator(".assembly-part").count() === 24);
  check("Side panel shows one of four sections at a time", await page.locator(".panel-sections button").count() === 4 && await page.locator(".panel-section:not([hidden])").count() === 1 && !(await page.locator(".wiring-panel").isVisible()));
  await page.locator('.panel-sections [data-section-tab="wiring"]').click();
  check("Section switcher opens the wiring panel and hides the parts list", await page.locator(".wiring-panel").isVisible() && !(await page.locator(".free-parts-panel").isVisible()) && await page.locator(".next-step").isVisible());
  await page.locator('.panel-sections [data-section-tab="parts"]').click();
  const partGroup = (label) => page.locator(`.assembly-part-group[aria-label="${label}"]`);
  const nextStep = async () => (await page.locator(".next-step").textContent()) ?? "";
  check("Next recommended step starts with the bottom plate", (await nextStep()).includes("Следующий рекомендуемый шаг") && (await nextStep()).includes("Нижняя пластина"));
  // Audit stage B: a step can be found and done from the keyboard, without dragging.
  const bottomPlate = page.locator('.assembly-part[data-part-id="frame.bottom"]');
  const stageCard = page.locator(".part-operation-card");
  check("Stage tracker lists eight stages and marks the frame as current", await page.locator(".stage-tracker button").count() === 8 && await page.locator('.stage-tracker [data-stage="frame"]').getAttribute("aria-current") === "step" && await page.locator(".stage-tracker [aria-current]").count() === 1);
  check("Parts on the table are marked in the list", await page.locator('.assembly-part[data-status="table"]').count() === 24 && (await bottomPlate.locator(".assembly-part-status").textContent())?.trim() === "На столе");
  await page.locator(".next-step-show").focus();
  await page.keyboard.press("Enter");
  check("Show button opens the card of the recommended part", await stageCard.getAttribute("data-part-id") === "frame.bottom");
  check("Recommended step moves focus into the part card", await page.evaluate(() => document.activeElement?.id === "part-operation-card"));
  await stageCard.locator('[data-install="own"]').focus();
  await page.keyboard.press("Enter");
  check("Part installs from its card with the keyboard", await bottomPlate.getAttribute("data-installed") === "true" && await bottomPlate.getAttribute("data-status") === "done" && (await bottomPlate.locator(".assembly-part-status").textContent())?.trim() === "Готово");
  await page.waitForFunction(() => document.activeElement?.id === "part-operation-card");
  check("Part card keeps focus after installing through the keyboard", await page.evaluate(() => document.activeElement?.id === "part-operation-card"));
  check("Stage tracker counts the installed part", (await page.locator('.stage-tracker [data-stage="frame"]').textContent())?.includes("1/7"));
  await page.locator('.part-label[data-part-label="frame.bottom"]').waitFor();
  check("Selected part is named in the scene", (await page.locator(".part-label.selected").textContent())?.trim() === "Нижняя пластина");
  check("Installed part cannot be removed while locked", await stageCard.locator(".part-remove").isDisabled() && await stageCard.locator("[data-install]").count() === 0);
  await stageCard.locator(".part-lock").focus();
  await page.keyboard.press("Enter");
  await stageCard.locator(".part-remove").focus();
  await page.keyboard.press("Enter");
  check("Unlocked part returns to the table from its card", await bottomPlate.getAttribute("data-installed") === "false" && await bottomPlate.getAttribute("data-status") === "table");
  await stageCard.getByRole("button", { name: "Закрыть карточку детали", exact: true }).click();
  await page.waitForFunction(() => document.activeElement?.matches('.assembly-part[data-part-id="frame.bottom"].assembly-part-select'));
  check("Closing the part card returns focus to its list entry", await page.evaluate(() => document.activeElement?.getAttribute("data-part-id") === "frame.bottom"));
  await page.getByRole("button", { name: "Отменить", exact: true }).click();
  check("Undo returns a removed part to the drone", await bottomPlate.getAttribute("data-installed") === "true");
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Свободная сборка FPV-дрона" }).waitFor();
  await page.locator(".free-drone-scene .scene-poster.ready").waitFor();
  check("Reload keeps the assembly", await bottomPlate.getAttribute("data-installed") === "true" && (await page.locator(".free-parts-panel .mono-label").textContent())?.trim() === "1 / 24");
  check("Reload keeps the drone switched off", (await page.locator(".free-drone-scene .scene-readout").textContent())?.includes("POWER OFF"));
  await page.getByRole("link", { name: "Самопроверка", exact: true }).click();
  await page.getByRole("heading", { name: "Самопроверка по устройству стека и сборке" }).waitFor();
  const pausedMs = await page.evaluate(() => JSON.parse(localStorage.getItem("fpv-free-assembly")).timer.elapsedMs);
  await page.waitForTimeout(300);
  check("Quiz pauses the assembly timer", await page.evaluate((expected) => JSON.parse(localStorage.getItem("fpv-free-assembly")).timer.elapsedMs === expected, pausedMs));
  await page.getByRole("link", { name: "Свободная сборка", exact: true }).click();
  await page.getByRole("heading", { name: "Свободная сборка FPV-дрона" }).waitFor();
  await page.locator('[data-section-tab="wiring"]').click();
  await page.waitForFunction((expected) => JSON.parse(localStorage.getItem("fpv-free-assembly")).timer.elapsedMs > expected, pausedMs);
  check("Returning to the workbench resumes the timer", await page.evaluate((expected) => JSON.parse(localStorage.getItem("fpv-free-assembly")).timer.elapsedMs > expected, pausedMs));
  const startOverButton = page.getByRole("button", { name: "Начать заново", exact: true });
  await startOverButton.click();
  const confirmDialog = page.getByRole("alertdialog");
  check("Starting over a non-empty assembly asks first", await confirmDialog.isVisible());
  const cancelReset = confirmDialog.getByRole("button", { name: "Отмена", exact: true });
  const confirmReset = confirmDialog.getByRole("button", { name: "Сбросить сборку", exact: true });
  check("Reset dialog starts with focus on cancel", await cancelReset.evaluate((element) => element === document.activeElement));
  await page.keyboard.press("Tab");
  check("Reset dialog reaches confirmation with Tab", await confirmReset.evaluate((element) => element === document.activeElement));
  await page.keyboard.press("Tab");
  check("Reset dialog keeps focus inside", await cancelReset.evaluate((element) => element === document.activeElement));
  await page.keyboard.press("Escape");
  await confirmDialog.waitFor({ state: "hidden" });
  check("Escape cancels reset and restores trigger focus", await startOverButton.evaluate((element) => element === document.activeElement) && await bottomPlate.getAttribute("data-installed") === "true");
  await startOverButton.click();
  await cancelReset.click();
  check("Cancelled start-over keeps the assembly", await bottomPlate.getAttribute("data-installed") === "true");
  await startOverButton.click();
  await confirmReset.click();
  check("Confirmed start-over empties the drone and keeps the workbench", (await page.locator(".free-parts-panel .mono-label").textContent())?.trim() === "0 / 24" && await page.getByRole("heading", { name: "Свободная сборка FPV-дрона" }).isVisible());
  await page.getByRole("button", { name: "Начать заново", exact: true }).click();
  check("Start-over without parts needs no confirmation", await confirmDialog.count() === 0);
  await page.locator('.stage-tracker [data-stage="wiring"]').click();
  check("Stage tracker opens the section of its stage", await page.locator(".wiring-panel").isVisible() && !(await page.locator(".free-parts-panel").isVisible()));
  await page.locator('.panel-sections [data-section-tab="parts"]').click();
  const smallFonts = await page.evaluate(() => {
    const found = [];
    const walk = (rules) => {
      for (const rule of rules) {
        if (rule.cssRules) walk(rule.cssRules);
        const size = rule.style?.fontSize;
        if (size && size.endsWith("px") && parseFloat(size) < 11) found.push(`${rule.selectorText}: ${size}`);
      }
    };
    for (const sheet of document.styleSheets) {
      try { walk(sheet.cssRules); } catch {}
    }
    return found;
  });
  check("No style sets text smaller than 11 px", smallFonts.length === 0, JSON.stringify(smallFonts));
  check("Part groups show their own counters", (await partGroup("Рама").locator(".assembly-group-count").textContent())?.trim() === "0 / 8" && (await partGroup("Пропеллеры").locator(".assembly-group-count").textContent())?.trim() === "0 / 4" && await page.locator(".assembly-part-group").count() === 6);
  await partGroup("Моторы").getByRole("button", { name: /Моторы/ }).click();
  check("A part group collapses on its own", await page.locator('.assembly-part[data-part-id="motor.0"]').count() === 0 && await page.locator('.assembly-part[data-part-id="frame.bottom"]').count() === 1 && await partGroup("Моторы").getByRole("button", { name: /Моторы/ }).getAttribute("aria-expanded") === "false");
  await partGroup("Моторы").getByRole("button", { name: /Моторы/ }).click();
  check("A collapsed part group expands again", await page.locator('.assembly-part[data-part-id="motor.0"]').count() === 1);
  check("Battery is blocked on empty drone", await page.getByRole("button", { name: "Подключить аккумулятор" }).isDisabled());
  await page.screenshot({ path: path.join(artifacts, "20-free-empty.png"), fullPage: true });

  const activeElementMatches = (selector) => page.evaluate((query) => document.activeElement?.matches(query) ?? false, selector);
  const tabTo = async (selector) => {
    for (let step = 0; step < 20; step += 1) {
      if (await activeElementMatches(selector)) return true;
      await page.keyboard.press("Tab");
    }
    return activeElementMatches(selector);
  };
  await page.locator('[data-part-id="frame.bottom"].assembly-part-select').focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(100);
  check("Keyboard selection moves focus into the part card", await activeElementMatches("#part-operation-card"));
  check("Focused part card shows a visible focus ring", await page.locator("#part-operation-card").evaluate((element) => getComputedStyle(element).outlineStyle !== "none"));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(100);
  check("Escape closes the card and returns focus to the part list", await page.locator("#part-operation-card").count() === 0 && await activeElementMatches('[data-part-id="frame.bottom"].assembly-part-select'));
  await page.keyboard.press("Enter");
  await page.waitForTimeout(100);
  check("Install action is reachable with Tab", await tabTo('#part-operation-card [data-install="own"]'));
  await page.keyboard.press("Enter");
  check("Part installs without a mouse", await page.locator('.assembly-part[data-part-id="frame.bottom"]').getAttribute("data-installed") === "true");
  await page.locator('.panel-sections [data-section-tab="parts"]').focus();
  await page.keyboard.press("ArrowRight");
  check("Panel sections switch from the keyboard", await page.locator(".wiring-panel").isVisible());
  await page.keyboard.press("ArrowLeft");
  check("Panel sections switch back with arrow keys", await page.locator(".free-parts-panel").isVisible());
  await page.getByRole("button", { name: "Начать заново", exact: true }).click();
  await confirmReset.click();

  await page.getByRole("button", { name: "Полный экран", exact: true }).click();
  await page.locator(".free-assembly-layout.fullscreen-active").waitFor();
  check("Free fullscreen scene fills the viewport", await page.locator(".free-drone-scene").evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    return Math.abs(bounds.width - window.innerWidth) < 2 && Math.abs(bounds.height - window.innerHeight) < 2;
  }));
  check("Free fullscreen keeps assembly interface", await page.locator(".free-assembly-layout .lesson-sidebar").isVisible() && await page.locator(".free-parts-panel").isVisible() && await page.locator(".panel-sections").isVisible());
  check("Fullscreen parts stay inside the right sidebar", await page.locator(".free-parts-panel").evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    const sidebar = element.closest(".lesson-sidebar").getBoundingClientRect();
    return bounds.left >= sidebar.left && bounds.right <= sidebar.right && bounds.right <= window.innerWidth;
  }));
  await page.screenshot({ path: path.join(artifacts, "20-free-fullscreen.png"), fullPage: true });
  await page.getByRole("button", { name: "Рабочие панели", exact: true }).click();
  check("Free panels and parts hide together", !(await page.locator(".free-assembly-layout .lesson-sidebar").isVisible()) && !(await page.locator(".free-parts-panel").isVisible()));
  await page.getByRole("button", { name: "Рабочие панели", exact: true }).click();
  check("Free assembly interface can be restored", await page.locator(".free-assembly-layout .lesson-sidebar").isVisible() && await page.locator(".free-parts-panel").isVisible());
  await page.getByRole("button", { name: "Полный экран", exact: true }).click();
  await page.locator(".free-assembly-layout:not(.fullscreen-active)").waitFor();
  check("Free assembly exits fullscreen cleanly", await page.locator(".free-assembly-layout .lesson-heading").isVisible() && await page.locator(".free-parts-panel").isVisible());

  const freeCanvas = page.locator(".free-drone-scene canvas");
  const overlayAt = (point) => page.evaluate(({ x, y }) => {
    const element = document.elementFromPoint(x, y);
    if (!element || element.tagName === "CANVAS") return null;
    const owner = element.closest("[id], [class]") ?? element;
    return owner.id ? `#${owner.id}` : `.${String(owner.getAttribute("class")).trim().split(/\s+/).join(".")}`;
  }, point);
  const readSceneState = async () => JSON.parse(await page.evaluate(() => window.render_scene_to_text?.() ?? "null"));
  const checkMotorDirections = async (fixMethod = "esc") => {
    for (const id of MOTOR_PART_IDS) {
      const actual = (await readSceneState()).motorDirections[id];
      await page.locator(`[data-motor-start="${id}"]`).click();
      check(`${id} starts individually in the scene`, (await readSceneState()).testingMotorId === id);
      await page.locator(`[data-motor-observe="${id}:${actual}"]`).click();
      if (actual !== MOTOR_SPIN[id]) {
        check(`${id} wrong direction is discovered`, await page.locator(`[data-motor-row="${id}"]`).getAttribute("data-checked") === "true" && (await page.locator(".assembly-feedback.error").textContent())?.includes("перевернётся"));
        if (fixMethod === "phases") {
          await page.getByRole("button", { name: "Отключить аккумулятор", exact: true }).click();
          await page.locator(`[data-motor-phases="${id}"]`).click();
          check(`${id} is corrected by swapping phases`, (await readSceneState()).motorDirections[id] === MOTOR_SPIN[id] && (await readSceneState()).motorDirectionChecks[id] === false);
          await runSafetyChecks();
          await page.getByRole("button", { name: "Подключить аккумулятор", exact: true }).click();
        } else {
          await page.locator(`[data-motor-esc="${id}"]`).click();
        }
        await page.locator(`[data-motor-start="${id}"]`).click();
        await page.locator(`[data-motor-observe="${id}:${MOTOR_SPIN[id]}"]`).click();
        check(`${id} is corrected and observed again`, (await readSceneState()).motorDirections[id] === MOTOR_SPIN[id]);
        if (fixMethod === "phases") {
          await checkMotorDirections();
          return;
        }
      }
      check(`${id} direction is confirmed`, (await readSceneState()).motorDirectionChecks[id] === true);
    }
    check("All motor checks complete the bench test", (await page.locator(".vtx-preview").textContent())?.includes("DISARMED"), JSON.stringify((await readSceneState()).motorDirectionChecks));
  };
  const createFreeProjector = async () => {
    const box = await freeCanvas.boundingBox();
    if (!box) throw new Error("Free assembly canvas bounds unavailable");
    let state = await readSceneState();
    if (!state) throw new Error("render_scene_to_text is unavailable: the 3D scene has not mounted");
    for (let attempt = 0; attempt < 30; attempt += 1) {
      await page.waitForTimeout(80);
      const next = await readSceneState();
      const settled = JSON.stringify(next.camera) === JSON.stringify(state.camera);
      state = next;
      if (settled) break;
    }
    const { position, quaternion, fov, near, far } = state.camera;
    const camera = new PerspectiveCamera(fov, box.width / box.height, near, far);
    camera.position.fromArray(position);
    camera.quaternion.fromArray(quaternion);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    return {
      camera,
      project(coordinates) {
        const point = new Vector3(...coordinates).project(camera);
        return {
          x: box.x + ((point.x + 1) / 2) * box.width,
          y: box.y + ((1 - point.y) / 2) * box.height,
        };
      },
    };
  };
  let freeProjector = await createFreeProjector();
  const initialSceneState = await readSceneState();
  check("Scene describes every part as text", Object.keys(initialSceneState.parts).length === 24 && Object.values(initialSceneState.parts).every((part) => part.installed === false && Number.isFinite(part.point.x)));
  check("Every part on the empty table is on screen and grabbable", Object.entries(initialSceneState.parts).every(([id, part]) => part.onScreen && part.coveredBy === null && part.topPart === id), JSON.stringify(Object.entries(initialSceneState.parts).filter(([id, part]) => !part.onScreen || part.coveredBy !== null || part.topPart !== id)));
  const freePartPoint = (id, installed) => {
    if (id === "camera" && installed) return [0, 1.28, -2.05];
    const layout = DRONE_PART_LAYOUT[id];
    const base = installed ? layout.target : layout.table;
    const scale = installed ? 1 : layout.tableScale;
    return layout.ghostCenter.map((value, axis) => base[axis] + (value - layout.target[axis]) * scale);
  };
  const partState = (id) => page.locator(`.assembly-part[data-part-id="${id}"]`);
  const dragFreePart = async (id, install = true, invalid = false, expectedResult = invalid ? false : install, mountId = id) => {
    await freeCanvas.scrollIntoViewIfNeeded();
    freeProjector = await createFreeProjector();
    const source = freeProjector.project(freePartPoint(id, !install));
    const cover = await overlayAt(source);
    if (cover) check(`${id} grab point is not covered by the interface`, false, `covered by ${cover}; scene: ${JSON.stringify((await readSceneState()).parts[id])}`);
    await page.mouse.move(source.x, source.y);
    await page.mouse.down();
    const scene = page.locator(".free-drone-scene");
    const started = await scene.getAttribute("data-dragging-part");
    const offsetX = Number(await scene.getAttribute("data-drag-offset-x")) || 0;
    const offsetZ = Number(await scene.getAttribute("data-drag-offset-z")) || 0;
    const base = install ? DRONE_PART_LAYOUT[mountId].target : DRONE_PART_LAYOUT[id].table;
    const dragPlaneY = (install ? DRONE_PART_LAYOUT[id].table[1] : DRONE_PART_LAYOUT[id].target[1]) + 0.35;
    const destinationPoint = invalid
      ? [6.6, dragPlaneY, 5.2]
      : [base[0] - offsetX, dragPlaneY, base[2] - offsetZ];
    const destination = freeProjector.project(destinationPoint);
    await page.mouse.move(destination.x, destination.y, { steps: 16 });
    const during = await page.locator(".free-drone-scene").getAttribute("data-dragging-part");
    await page.mouse.up();
    await page.waitForTimeout(180);
    const actual = await partState(id).getAttribute("data-installed");
    const expected = String(expectedResult);
    if (actual !== expected) {
      console.error("Drag diagnostics", { id, source, destination, started, during, actual, dragging: await page.locator(".free-drone-scene").getAttribute("data-dragging-part") });
      await page.screenshot({ path: path.join(artifacts, `drag-failed-${id}.png`), fullPage: true });
    }
    check(
      `${id} ${invalid ? "rejects invalid drop" : install ? expectedResult ? "installs by drag" : "respects mounting prerequisites" : "removes by drag"}`,
      actual === expected,
    );
  };

  const defaultWires = getDroneWireDefinitions(FLIGHT_STACKS[0]);
  const wiringNode = page.getByRole("combobox", { name: "Узел для подключения проводов" });
  const wiringError = async () => (await page.locator(".wiring-feedback.error").textContent()) ?? "";
  const harnessPanel = page.locator(".harness-panel");
  const harnessWorkspace = page.locator(".harness-workspace");
  const harnessSelect = page.getByRole("combobox", { name: "Жгут для укладки" });
  const harnessRouteSelect = page.getByRole("combobox", { name: "Маршрут жгута" });
  const goodRoute = (id) => HARNESS_ROUTES[id].find((route) => route.defect === null);
  const tieHarness = async (id) => {
    await page.getByRole("button", { name: "Закрепить стяжкой", exact: true }).click();
    check(`${id} harness is tied on its clean route`, await harnessWorkspace.getAttribute("data-tied") === "true" && await harnessWorkspace.getAttribute("data-route") === goodRoute(id).id);
  };
  const routeHarness = async (id) => {
    await chooseOption(harnessSelect, id);
    await chooseOption(harnessRouteSelect, goodRoute(id).id);
    await tieHarness(id);
  };
  const routeHarnesses = async (ids) => {
    for (const id of ids) await routeHarness(id);
    await chooseOption(harnessSelect, "");
  };
  // The drag point floats above the drone at marker height, either at its home or on the chosen route.
  const harnessHandlePoints = async (id, routeId) => {
    await freeCanvas.scrollIntoViewIfNeeded();
    freeProjector = await createFreeProjector();
    const current = await harnessWorkspace.getAttribute("data-route");
    const start = current ? HARNESS_ROUTES[id].find((route) => route.id === current).anchor : getHarnessHandleHome(id);
    const target = HARNESS_ROUTES[id].find((route) => route.id === routeId).anchor;
    return {
      from: freeProjector.project([start[0], HARNESS_MARKER_HEIGHT, start[2]]),
      to: freeProjector.project([target[0], HARNESS_MARKER_HEIGHT, target[2]]),
    };
  };
  const solderWire = async (wire) => {
    await chooseOption(wiringNode, wire.partId);
    await chooseOption(page.getByRole("combobox", { name: "Провод для подключения" }), wire.id);
    await chooseOption(page.getByRole("combobox", { name: "Площадка для подключения" }), droneTargetKey(wire.target));
    await page.getByRole("button", { name: `Припаять ${wire.signal}`, exact: true }).click();
  };
  const powerLead = page.locator(".power-lead-steps[aria-label='Разъём XT60 и термоусадка']");
  const solderXt60Leads = async () => {
    for (const [name, contact] of [["красный провод", "positive"], ["чёрный провод", "negative"]]) {
      await chooseOption(page.getByRole("combobox", { name: `Контакт XT60: ${name}`, exact: true }), contact);
      await page.getByRole("button", { name: `Припаять ${name} к XT60`, exact: true }).click();
    }
  };
  const insulateXt60 = () => page.getByRole("button", { name: "Закрыть контакты термоусадкой", exact: true }).click();
  const probeSelect = page.getByRole("combobox", { name: "Красный щуп", exact: true });
  const checkState = (id) => page.locator(`.preflight-status[data-check="${id}"]`);
  const probeRail = async (red, black) => {
    await chooseOption(probeSelect, red);
    await chooseOption(page.getByRole("combobox", { name: "Чёрный щуп", exact: true }), black);
    await page.locator("[data-probe]").click();
  };
  const runSafetyChecks = async () => {
    await probeRail("xt60.positive", "esc.positive");
    await probeRail("xt60.positive", "xt60.negative");
  };
  const prepareXt60 = async () => {
    await chooseOption(wiringNode, "xt60");
    if (await powerLead.getAttribute("data-insulated") === "true") return;
    await page.getByRole("button", { name: "Надеть термоусадку на провода", exact: true }).click();
    await solderXt60Leads();
    await insulateXt60();
    check("XT60 contacts are closed with heat-shrink", await powerLead.getAttribute("data-insulated") === "true");
  };
  const solderWires = async (wires) => {
    for (const wire of wires.filter((item) => item.partId !== "capacitor" && item.partId !== "xt60")) await solderWire(wire);
    const capacitorWires = wires.filter((item) => item.partId === "capacitor");
    if (capacitorWires.length > 0) {
      for (const wire of capacitorWires) await solderWire(wire);
      await page.getByRole("button", { name: "Изолировать выводы конденсатора", exact: true }).click();
    }
    const powerWires = wires.filter((item) => item.partId === "xt60");
    if (powerWires.length > 0) {
      await prepareXt60();
      for (const wire of powerWires) await solderWire(wire);
    }
  };

  const partCard = page.locator(".part-operation-card");
  const assemblyError = async () => (await page.locator(".assembly-feedback.error").textContent()) ?? "";
  const closePartCard = async () => {
    await partCard.getByRole("button", { name: "Закрыть карточку детали", exact: true }).click();
    check("Part card closes on request", await partCard.count() === 0);
  };
  const clickFreePart = async (id, installed) => {
    await freeCanvas.scrollIntoViewIfNeeded();
    freeProjector = await createFreeProjector();
    const point = freeProjector.project(freePartPoint(id, installed));
    await page.mouse.click(point.x, point.y);
    await page.waitForTimeout(120);
  };
  const installArm = async (id, dragPart) => {
    if (await partState(id).getAttribute("data-orientation") !== "0") {
      await page.getByRole("option", { name: new RegExp(`^${DRONE_PART_LABELS[id]}`) }).click();
      await partCard.getByRole("button", { name: "Развернуть луч на 180°", exact: true }).click();
      check(`${id} is turned the right way round`, await partState(id).getAttribute("data-orientation") === "0");
    }
    await dragPart(id);
    await partCard.getByRole("button", { name: "Установить крепёж луча", exact: true }).click();
    check(`${id} is fastened and its card closes`, await partState(id).getAttribute("data-fasteners") === "true" && await partCard.count() === 0);
  };

  const setStackFasteners = async (fastened) => {
    if (await partCard.count() === 0 || await partCard.getAttribute("data-part-id") !== "stack.fc") {
      await page.getByRole("option", { name: /^Полётный контроллер/ }).click();
    }
    await partCard.getByRole("button", { name: fastened ? "Установить крепёж стека" : "Снять крепёж стека", exact: true }).click();
    check(`Stack fastener set is ${fastened ? "installed" : "removed"}`, await partState("stack.fc").getAttribute("data-fasteners") === String(fastened));
    if (await partCard.count()) await closePartCard();
  };
  const attachAntenna = async () => {
    check("Installed VTX asks for its antenna", await partCard.getAttribute("data-part-id") === "vtx" && await partCard.getAttribute("data-operation") === "attach");
    await partCard.getByRole("button", { name: "Прикрутить антенну", exact: true }).click();
    check("Antenna is screwed on and the card closes", (await page.locator(".assembly-feedback.success").textContent())?.includes("Антенна прикручена") && await partCard.count() === 0);
  };
  const tightenPropellerNut = async (id) => {
    await partCard.getByRole("button", { name: "Затянуть гайку", exact: true }).click();
    check(`${id} nut is tightened and its card closes`, await partState(id).getAttribute("data-fasteners") === "true" && await partCard.count() === 0);
  };
  const installPropeller = async (id, dragPart) => {
    await dragPart(id);
    await tightenPropellerNut(id);
  };
  const strapBattery = async () => {
    await partCard.getByRole("button", { name: "Затянуть ремень", exact: true }).click();
    check("Strapped battery still needs its balance lead tucked", await partState("battery").getAttribute("data-fasteners") === "true" && (await page.locator(".preflight-readiness").textContent())?.includes("балансировочный"));
    await partCard.getByRole("button", { name: "Заправить балансировочный разъём", exact: true }).click();
    check("Tucked balance lead closes the battery card", await partCard.count() === 0);
  };
  const secureMotor = async (id) => {
    await partCard.getByRole("radio", { name: "M3×8 мм", exact: true }).click();
    await partCard.getByRole("button", { name: "Нанести фиксатор резьбы", exact: true }).click();
    await partCard.getByRole("button", { name: "Установить крепёж мотора", exact: true }).click();
    check(`${id} is fastened with fitting screws and its card closes`, await partState(id).getAttribute("data-fasteners") === "true" && await partState(id).getAttribute("data-screw-length") === "m3x8" && await partCard.count() === 0);
  };
  const installMotor = async (id, dragPart) => {
    if (await partState(id).getAttribute("data-orientation") !== "0") {
      await page.getByRole("option", { name: new RegExp(`^${DRONE_PART_LABELS[id]}`) }).click();
      await partCard.getByRole("button", { name: "Развернуть мотор на 180°", exact: true }).click();
      check(`${id} wires point to the frame centre`, await partState(id).getAttribute("data-orientation") === "0");
    }
    await dragPart(id);
    await secureMotor(id);
  };

  await dragFreePart("frame.bottom", true, true);
  check("Dragging parts does not open the part card", await partCard.count() === 0);
  await clickFreePart("frame.arm.0", false);
  check("Clicking a part on the table opens its card without lifting it", await partCard.getAttribute("data-part-id") === "frame.arm.0" && await partCard.getAttribute("data-operation") === "rotate" && await page.locator(".free-drone-scene").getAttribute("data-dragging-part") === "");
  check("Hovered part is highlighted in the scene and in the parts list", await page.locator(".free-drone-scene").getAttribute("data-hovered-part") === "frame.arm.0" && await page.locator('.assembly-part.hovered[data-part-id="frame.arm.0"]').count() === 1);
  check("Selected part is marked in the parts list", await page.locator('.assembly-part.active[data-part-id="frame.arm.0"]').count() === 1 && await page.locator(".assembly-part.active").count() === 1);
  await page.screenshot({ path: path.join(artifacts, "12-part-selected.png"), fullPage: true });
  await page.locator('.assembly-part[data-part-id="motor.2"].assembly-part-select').hover();
  check("Hovering a row in the parts list highlights that part in the scene", await page.locator(".free-drone-scene").getAttribute("data-hovered-part") === "motor.2");
  await page.mouse.move(5, 5);
  check("Highlight clears when the pointer leaves", await page.locator(".free-drone-scene").getAttribute("data-hovered-part") === "");
  check("Part card sits inside the 3D scene", await page.locator(".free-drone-scene > .part-operation-card").count() === 1);
  check("Arm without the bottom plate explains the block in its card", (await partCard.locator(".part-operation-reason").textContent())?.includes("Нижняя пластина"));
  await closePartCard();
  await dragFreePart("frame.bottom");
  await clickFreePart("frame.bottom", true);
  check("Clicking a locked part opens its card", await partCard.getAttribute("data-part-id") === "frame.bottom" && await partState("frame.bottom").getAttribute("data-installed") === "true");
  await closePartCard();
  await dragFreePart("motor.0", true, false, false);
  check("Missing arm explains why the motor returns to the table", (await page.locator(".assembly-feedback.error").textContent())?.includes("Луч 1"));
  const toastLayout = await page.evaluate(() => {
    const toast = document.querySelector(".assembly-feedback");
    const scene = document.querySelector(".free-drone-scene");
    const sidebar = document.querySelector(".lesson-sidebar");
    if (!toast || !scene || !sidebar) return null;
    const toastRect = toast.getBoundingClientRect();
    const sceneRect = scene.getBoundingClientRect();
    return {
      inScene: scene.contains(toast),
      outsideSidebar: !sidebar.contains(toast),
      centered: Math.abs((toastRect.left + toastRect.width / 2) - (sceneRect.left + sceneRect.width / 2)) < 2,
      insideViewport: toastRect.top >= sceneRect.top && toastRect.bottom <= sceneRect.bottom,
    };
  });
  check("Assembly toast is centered inside the scene and removed from the sidebar", toastLayout?.inScene && toastLayout.outsideSidebar && toastLayout.centered && toastLayout.insideViewport);
  await page.screenshot({ path: path.join(artifacts, "12-assembly-toast.png"), fullPage: true });
  check("Refused part keeps its reason in the part card", await partCard.getAttribute("data-part-id") === "motor.0" && (await partCard.locator(".part-operation-reason").first().textContent())?.includes("Луч 1"));
  await page.waitForTimeout(6400);
  check("Assembly message hides on its own while the card keeps the reason", await page.locator(".assembly-feedback").count() === 0 && (await partCard.locator(".part-operation-reason").first().textContent())?.includes("Луч 1"));
  await dragFreePart("frame.arm.0");
  check("Installed arm opens its card with the screw set", await partCard.getAttribute("data-part-id") === "frame.arm.0" && await partCard.getAttribute("data-operation") === "fasten");
  await dragFreePart("motor.0", true, false, false);
  check("Loose arm rejects its motor", (await assemblyError()).includes("закрепите"));
  await partCard.getByRole("button", { name: "Установить крепёж луча", exact: true }).click();
  check("Arm screw set closes the card", await partCard.count() === 0 && await partState("frame.arm.0").getAttribute("data-fasteners") === "true");
  check("Two arms start turned the wrong way round", await partState("frame.arm.1").getAttribute("data-orientation") === "180" && await partState("frame.arm.2").getAttribute("data-orientation") === "180");
  await dragFreePart("frame.arm.1", true, false, false);
  check("Reversed arm is rejected and offers rotation", (await assemblyError()).includes("развёрнут") && await partCard.getAttribute("data-part-id") === "frame.arm.1" && await partCard.getAttribute("data-operation") === "rotate");
  await partCard.getByRole("button", { name: "Развернуть луч на 180°", exact: true }).click();
  check("Rotation fixes the arm and closes the card", await partState("frame.arm.1").getAttribute("data-orientation") === "0" && await partCard.count() === 0);
  for (const arm of ["frame.arm.1", "frame.arm.2", "frame.arm.3"]) await installArm(arm, dragFreePart);
  await dragFreePart("frame.sides", true, false, false);
  check("Side plates need the standoffs", (await assemblyError()).includes("Стойки рамы"));
  await dragFreePart("frame.standoffs");
  await page.screenshot({ path: path.join(artifacts, "13-frame-partial.png"), fullPage: true });
  check("Frame group counts its installed parts", (await partGroup("Рама").locator(".assembly-group-count").textContent())?.trim() === "6 / 8" && await partGroup("Рама").getAttribute("data-installed-count") === "6");
  check("Next recommended step moves on to the motors", (await nextStep()).includes("Мотор 1"));
  check("Two motors start with their wires pointing outwards", await partState("motor.0").getAttribute("data-orientation") === "180" && await partState("motor.3").getAttribute("data-orientation") === "180");
  await dragFreePart("motor.0", true, false, false);
  check("Motor with outward wires is rejected and offers rotation", (await assemblyError()).includes("проводами наружу") && await partCard.getAttribute("data-part-id") === "motor.0" && await partCard.getAttribute("data-operation") === "rotate");
  await partCard.getByRole("button", { name: "Развернуть мотор на 180°", exact: true }).click();
  await dragFreePart("motor.1", true, false, false, "motor.0");
  check("Motor dropped on another mount names its own arm", (await assemblyError()).includes("Луч 2") && (await assemblyError()).includes("Мотор 1"));
  await dragFreePart("motor.0");
  check("Installed motor asks for a screw set", await partCard.getAttribute("data-part-id") === "motor.0" && await partCard.locator(".part-operation-choice [data-slot='radio']").count() === 2 && await partCard.locator(".part-operation-action").count() === 0);
  await partCard.getByRole("radio", { name: "M3×10 мм", exact: true }).click();
  await partCard.getByRole("button", { name: "Нанести фиксатор резьбы", exact: true }).click();
  await partCard.getByRole("button", { name: "Установить крепёж мотора", exact: true }).click();
  check("Too long screws are flagged as touching the winding", (await assemblyError()).includes("обмотку") && await partCard.getAttribute("data-operation") === "unfasten" && await partState("motor.0").getAttribute("data-screw-length") === "m3x10");
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(artifacts, "14-motor-long-screws.png"), fullPage: true });
  await partCard.getByRole("button", { name: "Снять крепёж мотора", exact: true }).click();
  check("Removing the screw set reopens the screw choice", await partState("motor.0").getAttribute("data-fasteners") === "false" && await partCard.locator(".part-operation-choice [data-slot='radio']").count() === 2);
  await secureMotor("motor.0");
  for (const motor of ["motor.1", "motor.2", "motor.3"]) await installMotor(motor, dragFreePart);
  await page.screenshot({ path: path.join(artifacts, "14-motors.png"), fullPage: true });
  await page.getByRole("option", { name: /^Луч 1/ }).click();
  await partCard.getByRole("button", { name: "Снять крепёж луча", exact: true }).click();
  check("Installed motor keeps the arm screw set in place", (await assemblyError()).includes("Мотор 1") && await partState("frame.arm.0").getAttribute("data-fasteners") === "true");
  await closePartCard();
  await dragFreePart("camera", true, false, false);
  check("Camera needs the side plates", (await assemblyError()).includes("Боковины"));
  await dragFreePart("stack.esc", true, false, false);
  check("ESC needs the dampers and insulating standoffs", (await assemblyError()).includes("Демпферы"));
  for (const part of ["receiver", "stack.hardware", "stack.esc", "vtx"]) await dragFreePart(part);
  await attachAntenna();
  for (const part of ["capacitor", "frame.sides", "camera"]) await dragFreePart(part);
  await dragFreePart("stack.fc", true, false, false);
  check("FC with its arrow backwards is rejected and offers rotation", (await assemblyError()).includes("стрелка") && await partCard.getAttribute("data-part-id") === "stack.fc" && await partCard.getAttribute("data-operation") === "rotate");
  check("FC card lists four mounting checks", await partCard.locator(".part-operation-checks li").count() === 4);
  await partCard.getByRole("button", { name: "Развернуть плату на 180°", exact: true }).click();
  await dragFreePart("stack.fc");
  check("Installed FC waits for the stack fastener set", await partCard.getAttribute("data-part-id") === "stack.fc" && await partCard.getAttribute("data-operation") === "fasten" && await partCard.locator(".part-operation-checks li[data-passed='true']").count() === 3);
  await page.screenshot({ path: path.join(artifacts, "15-stack-open.png"), fullPage: true });
  check("Eighteen internal and frame parts install independently", (await page.locator(".free-parts-panel .mono-label").textContent())?.trim() === "18 / 24");
  check("Installed parts are locked by default", await page.locator(".assembly-part[data-installed='true'][data-locked='true']").count() === 18);
  check("Part rows show a status instead of lock controls", await page.locator(".free-parts-panel .part-lock").count() === 0 && await page.locator(".free-parts-panel .assembly-part-status").count() === 24 && await partState("stack.fc").getAttribute("data-status") === "action" && await partState("camera").getAttribute("data-status") === "done");
  await dragFreePart("battery", true, false, false);
  check("Battery requires the closed top plate", (await page.locator(".assembly-feedback.error").textContent())?.includes("Верхняя пластина"));
  await dragFreePart("frame.top", true, false, false);
  check("Top plate requires mechanical stack fastening", (await page.locator(".assembly-feedback.error").textContent())?.includes("крепёж стека"));
  check("Installing parts does not attach wires", await page.locator(".wiring-panel").getAttribute("data-soldered-count") === "0");
  await probeRail("xt60.positive", "esc.positive");
  check("Meter reads an open circuit before the power wires are installed", (await page.locator("[data-probe-reading='success']").textContent())?.includes("проводимости нет") && await checkState("polarity").getAttribute("data-checked") === "false" && await checkState("continuity").getAttribute("data-checked") === "false");

  const cameraVideo = defaultWires.find((wire) => wire.id === "camera:2");
  await chooseOption(page.getByRole("combobox", { name: "Узел для подключения проводов" }), "camera");
  await chooseOption(page.getByRole("combobox", { name: "Провод для подключения" }), "camera:2");
  await chooseOption(page.getByRole("combobox", { name: "Площадка для подключения" }), droneTargetKey(cameraVideo.target));
  await page.getByRole("button", { name: `Припаять ${cameraVideo.signal}`, exact: true }).click();
  check("Unsecured stack blocks soldering", (await page.locator(".wiring-feedback.error").textContent())?.includes("крепёж стека"));
  await setStackFasteners(true);
  check("Stack mount panel is replaced by the part card", await page.locator(".stack-mount-panel").count() === 0);
  await page.screenshot({ path: path.join(artifacts, "15-stack-closed.png"), fullPage: true });
  check("Wire preparation controls are removed", await page.locator(".wire-preparation").count() === 0
    && await page.getByRole("button", { name: "Зачистить", exact: true }).count() === 0
    && await page.getByRole("button", { name: "Скрутить жилы", exact: true }).count() === 0
    && await page.getByRole("button", { name: "Залудить", exact: true }).count() === 0);
  check("Wiring has no preparation progress state", await page.locator(".wiring-panel").getAttribute("data-prepared-count") === null);
  await chooseOption(page.getByRole("combobox", { name: "Площадка для подключения" }), "fc:top:5V:0");
  await page.getByRole("button", { name: `Припаять ${cameraVideo.signal}`, exact: true }).click();
  check("Wrong pad is rejected with an explanation", await page.locator(".wiring-feedback.error").isVisible());
  check("Wrong pad does not create a connection", await page.locator(".wiring-panel").getAttribute("data-soldered-count") === "0");
  await page.screenshot({ path: path.join(artifacts, "20-wire-without-preparation.png"), fullPage: true });
  await freeCanvas.scrollIntoViewIfNeeded();
  freeProjector = await createFreeProjector();
  const cameraPad = resolveBoardConnection(FLIGHT_STACKS[0], cameraVideo.target);
  const cameraPadPoint = freeProjector.project([cameraPad[0] * 0.78, 1.18 + cameraPad[1] * 0.78 + 0.045, cameraPad[2] * 0.78]);
  await page.mouse.click(cameraPadPoint.x, cameraPadPoint.y);
  await page.waitForTimeout(200);
  const selectedCameraPad = await page.getByRole("combobox", { name: "Площадка для подключения" }).getAttribute("data-choice-value");
  if (selectedCameraPad !== droneTargetKey(cameraVideo.target)) {
    console.error("3D pad click diagnostics", { cameraPad, cameraPadPoint, selectedCameraPad, expected: droneTargetKey(cameraVideo.target) });
    await page.screenshot({ path: path.join(artifacts, "wiring-pad-click-failed.png"), fullPage: true });
  }
  check("3D pad click selects the requested connection", selectedCameraPad === droneTargetKey(cameraVideo.target));
  await page.getByRole("button", { name: `Припаять ${cameraVideo.signal}`, exact: true }).click();
  check("Wire solders after direct 3D pad selection", await page.locator(".wiring-panel").getAttribute("data-soldered-count") === "1");
  check("Soldered wire still needs routing", await page.locator(".wiring-panel").getAttribute("data-routed-count") === "0");
  await dragFreePart("frame.top", true, false, false);
  check("Unsoldered wires keep the frame open", (await page.locator(".assembly-feedback.error").textContent())?.includes("припаяйте все провода"));
  await chooseOption(wiringNode, "xt60");
  await chooseOption(page.getByRole("combobox", { name: "Контакт XT60: красный провод", exact: true }), "negative");
  await page.getByRole("button", { name: "Припаять красный провод к XT60", exact: true }).click();
  check("Swapped XT60 contact is accepted without a warning", await powerLead.locator("[data-lead='positive']").getAttribute("data-contact") === "negative" && await page.locator(".wiring-feedback.error").count() === 0);
  await page.getByRole("button", { name: "Отпаять провода от XT60", exact: true }).click();
  await solderXt60Leads();
  await insulateXt60();
  check("Forgotten heat-shrink blocks the insulation", (await wiringError()).includes("Термоусадка не надета") && await powerLead.getAttribute("data-insulated") === "false");
  await page.getByRole("button", { name: "Отпаять провода от XT60", exact: true }).click();
  check("Desoldering frees both XT60 contacts", await powerLead.locator("[data-soldered='false']").count() === 2);
  const powerWire = defaultWires.find((wire) => wire.id === "xt60:positive");
  await solderWire(powerWire);
  await chooseOption(harnessSelect, "power");
  check("Power harness cannot be laid before all its wires are soldered", (await page.locator(".harness-defect").textContent())?.includes("осталось") && await harnessRouteSelect.isDisabled());
  const capacitorWire = defaultWires.find((wire) => wire.id === "capacitor:positive");
  await solderWire(capacitorWire);
  check("Capacitor insulation waits for both leads", await page.getByRole("button", { name: "Изолировать выводы конденсатора", exact: true }).isDisabled());
  await solderWires(defaultWires.filter((wire) => !["camera:2", "xt60:positive", "capacitor:positive", "capacitor:negative", "xt60:negative"].includes(wire.id)));
  await solderWire(defaultWires.find((wire) => wire.id === "capacitor:negative"));
  await page.getByRole("button", { name: "Изолировать выводы конденсатора", exact: true }).click();
  await solderWire(defaultWires.find((wire) => wire.id === "xt60:negative"));
  check("Power harness waits for the XT60 connector", (await page.locator(".harness-defect").textContent())?.includes("разъёму XT60"));
  await prepareXt60();
  await page.screenshot({ path: path.join(artifacts, "16-power-wiring.png"), fullPage: true });
  check("All 27 wires are manually selected and soldered", await page.locator(".wiring-panel").getAttribute("data-soldered-count") === "27");
  const sceneInViewport = () => page.locator(".free-drone-scene canvas").evaluate((canvas) => {
    const bounds = canvas.getBoundingClientRect();
    return bounds.top >= 0 && bounds.bottom <= window.innerHeight && bounds.height >= 250;
  });
  check("Scene stays on screen while the wiring section is in use", await page.locator(".wiring-panel").isVisible() && await sceneInViewport());
  check("Secondary buttons use ui-sdk defaults", await page.getByRole("button", { name: "Отпаять провода от XT60", exact: true }).evaluate((button) => {
    const style = getComputedStyle(button);
    return style.borderTopStyle === "solid" && style.borderTopWidth === "1px" && parseFloat(style.height) >= 32 && style.fontWeight === "500" && style.borderRadius === "0px";
  }));
  check("Soldered wires are not laid yet", await page.locator(".wiring-panel").getAttribute("data-routed-count") === "0" && await harnessPanel.getAttribute("data-tied-count") === "0");
  check("Per-wire routing button is removed", await page.getByRole("button", { name: "Уложить и зафиксировать провод", exact: true }).count() === 0);
  await dragFreePart("frame.top", true, false, false);
  const routingBlockFeedback = await page.locator(".assembly-feedback.error").textContent();
  check("Unrouted wire keeps the frame open", routingBlockFeedback?.includes("уложите и закрепите стяжкой") && routingBlockFeedback.includes("Жгут камеры"), routingBlockFeedback ?? "No feedback");
  await chooseOption(harnessSelect, "motor.0");
  await chooseOption(harnessRouteSelect, "loop");
  check("Route into the propeller zone is flagged", (await page.locator(".harness-defect").textContent())?.includes("зону пропеллера") && await harnessWorkspace.getAttribute("data-defect") === "true");
  await page.locator(".harness-marker-label span.selected").waitFor();
  await harnessRouteSelect.click();
  const routeOptions = await page.locator(".choice-select-content:visible [data-choice-value]").allTextContents();
  await page.keyboard.press("Escape");
  check("Route markers are numbered like the route list", (await page.locator(".harness-marker-label span").allTextContents()).sort().join("") === "123" && await page.locator(".harness-marker-label span.selected").textContent() === "3" && routeOptions[3]?.startsWith("3. "), JSON.stringify({ labels: await page.locator(".harness-marker-label span").allTextContents(), options: routeOptions }));
  await page.getByRole("button", { name: "Закрепить стяжкой", exact: true }).click();
  check("Tie is refused on a defective route", (await harnessPanel.locator(".wiring-feedback.error").textContent())?.includes("Стяжка закрепит ошибку") && await harnessWorkspace.getAttribute("data-tied") === "false");
  await page.screenshot({ path: path.join(artifacts, "17-harness-routes.png"), fullPage: true });
  const motorDrag = await harnessHandlePoints("motor.0", "arm");
  await page.mouse.move(motorDrag.from.x, motorDrag.from.y);
  await page.mouse.down();
  check("Harness drag point starts a drag", await page.locator(".free-drone-scene").getAttribute("data-dragging-harness") === "motor.0");
  await page.mouse.move(motorDrag.to.x, motorDrag.to.y, { steps: 12 });
  await page.mouse.up();
  check("Dragging the point onto a marker lays the harness along that route", await harnessWorkspace.getAttribute("data-route") === "arm" && await page.locator(".free-drone-scene").getAttribute("data-dragging-harness") === "");
  await tieHarness("motor.0");
  await chooseOption(harnessSelect, "camera");
  const cameraMarker = (await harnessHandlePoints("camera", "short")).to;
  await page.mouse.click(cameraMarker.x, cameraMarker.y);
  check("Clicking a route marker lays the harness", await harnessWorkspace.getAttribute("data-route") === "short");
  await tieHarness("camera");
  await page.getByRole("button", { name: "Срезать стяжку", exact: true }).click();
  await chooseOption(harnessRouteSelect, "over");
  check("Cable under the top plate is flagged", (await page.locator(".harness-defect").textContent())?.includes("под верхнюю пластину"));
  await routeHarnesses(HARNESS_IDS.filter((id) => id !== "motor.0"));
  check("All 27 wires are routed and secured", await page.locator(".wiring-panel").getAttribute("data-routed-count") === "27" && await harnessPanel.getAttribute("data-tied-count") === "8");
  check("Complete wiring alone does not bypass the open-frame requirement", await page.getByRole("button", { name: "Подключить аккумулятор" }).isDisabled());
  await page.screenshot({ path: path.join(artifacts, "20-free-wired.png"), fullPage: true });

  check("Stack layers panel is removed", await page.locator(".stack-inspection-panel").count() === 0);
  check("Stack layer sliders are removed", await page.getByRole("slider", { name: /Высота .* платы/ }).count() === 0);
  await setStackFasteners(false);
  check("Stack fastener set comes off without losing wiring", await page.locator(".wiring-panel").getAttribute("data-soldered-count") === "27" && await page.locator(".wiring-panel").getAttribute("data-routed-count") === "27");

  await page.getByRole("radio", { name: "Сверху", exact: true }).click();
  await page.getByRole("radio", { name: "Общий вид", exact: true }).click();
  await page.waitForTimeout(500);
  await freeCanvas.scrollIntoViewIfNeeded();
  freeProjector = await createFreeProjector();
  const freeCamera = freeProjector.camera;
  const projectDockedPoint = freeProjector.project;
  const dockedEscTarget = projectDockedPoint([0, 0.868, 1.2948]);
  await page.mouse.click(dockedEscTarget.x, dockedEscTarget.y);
  check("Hidden ESC target does not receive clicks", await page.locator("#component-title").count() === 0);
  const dockedMcuTarget = projectDockedPoint([-0.3276, 1.3282, 0.0624]);
  await page.mouse.move(dockedMcuTarget.x, dockedMcuTarget.y);
  await page.waitForTimeout(200);
  check("Component hover shows a pointer cursor", await page.locator("body").evaluate((element) => element.style.cursor === "pointer"));
  check("Component hover does not open the card", await page.locator(".component-panel").count() === 0);
  await page.screenshot({ path: path.join(artifacts, "26-component-hover.png"), fullPage: true });
  await page.mouse.click(dockedMcuTarget.x, dockedMcuTarget.y);
  await page.waitForTimeout(200);
  const dockedComponent = await page.locator("#component-title").count() ? await page.locator("#component-title").textContent() : null;
  if (dockedComponent !== "Процессор STM32F405") {
    console.error("Component click diagnostics", { dockedMcuTarget, dockedComponent, dragging: await page.locator(".free-drone-scene").getAttribute("data-dragging-part"), componentDown: await page.locator("body").getAttribute("data-component-down"), componentClick: await page.locator("body").getAttribute("data-component-click") });
    await page.screenshot({ path: path.join(artifacts, "component-click-failed.png"), fullPage: true });
  }
  check("Upper FC remains clickable while docked", dockedComponent === "Процессор STM32F405");
  check("Component panels sit inside the 3D scene", await page.locator(".free-drone-scene > .component-panels").count() === 1);
  check("Component panels overlay the scene in normal mode", await page.locator(".component-panels").evaluate((element) => {
    const panel = element.getBoundingClientRect();
    const scene = element.closest(".free-drone-scene").getBoundingClientRect();
    return getComputedStyle(element).position === "absolute" && panel.top >= scene.top && panel.left >= scene.left && panel.right <= scene.right;
  }));
  check("Component panels are removed from the sidebar", await page.locator(".free-assembly-sidebar .component-panels").count() === 0);
  check("Visible component keeps its detailed card", await page.locator(".component-detail-panel").count() === 1 && await page.locator(".hidden-components-panel").count() === 0);
  await page.screenshot({ path: path.join(artifacts, "26-component-card.png"), fullPage: true });
  await page.getByRole("button", { name: "Скрыть компонент: Процессор STM32F405", exact: true }).click();
  check("Hidden component has no 3D marker", await page.locator(".hidden-component-marker").count() === 0);
  check("Hiding a component replaces its description with the hidden list", await page.locator(".component-detail-panel").count() === 0 && await page.locator(".hidden-components-panel li").count() === 1);
  check("Hidden list has names and eye buttons only", await page.locator(".hidden-components-panel p, .hidden-components-panel .component-close").count() === 0 && await page.locator(".hidden-components-panel .hidden-component-show svg").count() === 1 && !(await page.locator(".hidden-component-show").textContent()).includes("Показать"));
  check("Hidden component note is removed", await page.locator(".component-hidden-note").count() === 0 && !(await page.locator(".component-panels").textContent()).includes("Компонент скрыт"));
  await page.screenshot({ path: path.join(artifacts, "27-component-hidden.png"), fullPage: true });

  const dockedGyroTarget = projectDockedPoint([0.6084, 1.3087, 0.5616]);
  await page.mouse.click(dockedGyroTarget.x, dockedGyroTarget.y);
  await page.waitForTimeout(200);
  if (await page.locator("#component-title").count() === 0) {
    console.error("Component click diagnostics", { component: "gyroscope", target: dockedGyroTarget, hit: await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.outerHTML.slice(0, 180), dockedGyroTarget), dragging: await page.locator(".free-drone-scene").getAttribute("data-dragging-part"), componentDown: await page.locator("body").getAttribute("data-component-down"), componentClick: await page.locator("body").getAttribute("data-component-click") });
    await page.screenshot({ path: path.join(artifacts, "component-click-failed.png"), fullPage: true });
  }
  const gyroLabel = await page.locator("#component-title").textContent();
  check("Another component can be selected while the hidden list stays open", gyroLabel?.startsWith("Гироскоп ") && await page.locator(".hidden-components-panel li").count() === 1);
  await page.getByRole("button", { name: `Скрыть компонент: ${gyroLabel}`, exact: true }).click();
  check("All hidden components appear together in one list", await page.locator(".hidden-components-panel li").count() === 2 && (await page.locator(".hidden-components-panel").textContent()).includes("Процессор STM32F405") && (await page.locator(".hidden-components-panel").textContent()).includes(gyroLabel));
  check("Hidden list cannot be closed", await page.locator(".hidden-components-panel .component-close").count() === 0 && await page.locator(".component-panels").isVisible());
  await page.screenshot({ path: path.join(artifacts, "28-components-hidden-list.png"), fullPage: true });
  await page.getByRole("button", { name: "Показать компонент: Процессор STM32F405", exact: true }).click();
  check("Eye button restores only its own component", await page.locator(".hidden-components-panel li").count() === 1 && (await page.locator(".hidden-components-panel").textContent()).includes(gyroLabel) && !(await page.locator(".hidden-components-panel").textContent()).includes("Процессор STM32F405"));
  await page.getByRole("button", { name: `Показать компонент: ${gyroLabel}`, exact: true }).click();
  check("Hidden list disappears after the last component is restored", await page.locator(".component-panels").count() === 0);
  check("Restored components still have no markers", await page.locator(".hidden-component-marker").count() === 0);
  await page.waitForTimeout(200);
  await freeCanvas.scrollIntoViewIfNeeded();
  freeProjector = await createFreeProjector();
  const restoredMcuTarget = freeProjector.project([-0.3276, 1.3282, 0.0624]);
  await page.mouse.move(restoredMcuTarget.x, restoredMcuTarget.y);
  await page.waitForTimeout(200);
  await page.mouse.click(restoredMcuTarget.x, restoredMcuTarget.y);
  await page.getByRole("button", { name: "Закрыть описание компонента" }).click();
  check("Closing the visible card clears focus", await page.locator(".component-panels").count() === 0);

  const readStackLayer = async (layer) => (await page.locator(".free-drone-scene").getAttribute(layer === "upper" ? "data-stack-upper" : "data-stack-lower")).split(",").map(Number);
  const dragStackLayer = async (layer, target) => {
    await page.waitForTimeout(500);
    await freeCanvas.scrollIntoViewIfNeeded();
    freeProjector = await createFreeProjector();
    const position = await readStackLayer(layer);
    const point = freeProjector.project(layer === "upper"
      ? [1.2 + position[0] * 0.78, 1.18 + position[1] * 0.78, 1.15 + position[2] * 0.78]
      : [-1.15 + position[0] * 0.78, 0.706 + position[1] * 0.78, -0.2 + position[2] * 0.78]);
    await page.mouse.move(point.x, point.y);
    await page.mouse.down();
    const scene = page.locator(".free-drone-scene");
    const activeLayer = await scene.getAttribute("data-dragging-layer");
    if (activeLayer !== layer) {
      console.error("Layer drag diagnostics", { layer, activeLayer, point, position, upper: await scene.getAttribute("data-stack-upper"), lower: await scene.getAttribute("data-stack-lower") });
      await page.screenshot({ path: path.join(artifacts, `layer-${layer}-drag-failed.png`), fullPage: true });
    }
    check(`${layer} board starts direct mouse drag`, activeLayer === layer);
    const offsetX = Number(await scene.getAttribute("data-layer-offset-x"));
    const offsetZ = Number(await scene.getAttribute("data-layer-offset-z"));
    const planeY = Number(await scene.getAttribute("data-layer-plane-y"));
    const destination = freeProjector.project([(target[0] - offsetX) * 0.78, planeY, (target[1] - offsetZ) * 0.78]);
    await page.mouse.move(destination.x, destination.y, { steps: 18 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    check(`${layer} board drag ends cleanly`, await scene.getAttribute("data-dragging-layer") === "");
  };

  await dragStackLayer("upper", [2.3, 1.5]);
  const upperPosition = await readStackLayer("upper");
  check("Upper FC moves freely across the table", Math.hypot(upperPosition[0], upperPosition[2]) > 1 && upperPosition[1] === 0 && (await readStackLayer("lower")).every((value) => value === 0));
  check("Separated stack blocks electrical checks", await probeSelect.isDisabled());
  check("Separated stack blocks battery", await page.getByRole("button", { name: "Подключить аккумулятор" }).isDisabled());
  await dragStackLayer("lower", [-2.2, 1.8]);
  const lowerPosition = await readStackLayer("lower");
  check("Lower ESC moves freely across the table", Math.hypot(lowerPosition[0], lowerPosition[2]) > 1 && lowerPosition[1] === 0 && JSON.stringify(await readStackLayer("upper")) === JSON.stringify(upperPosition));
  await page.waitForTimeout(600);
  await freeCanvas.scrollIntoViewIfNeeded();
  freeProjector = await createFreeProjector();
  const separatedEscPoint = freeProjector.project([lowerPosition[0] * 0.78, 0.868 + lowerPosition[1] * 0.78, 1.2948 + lowerPosition[2] * 0.78]);
  await page.mouse.click(separatedEscPoint.x, separatedEscPoint.y);
  const separatedComponent = await page.locator("#component-title").textContent();
  check("ESC becomes clickable after direct separation", separatedComponent === "BLS 55A 4-in-1", separatedComponent ?? "No component selected");
  await page.screenshot({ path: path.join(artifacts, "25-free-layers-separated.png"), fullPage: true });
  await page.getByRole("button", { name: "Закрыть описание компонента" }).click();
  await dragStackLayer("upper", [0, 0]);
  await dragStackLayer("lower", [0, 0]);
  check("Both boards return and dock without panel controls", (await readStackLayer("upper")).every((value) => value === 0) && (await readStackLayer("lower")).every((value) => value === 0));
  await page.locator('.panel-sections [data-section-tab="parts"]').click();
  await page.getByRole("button", { name: "Развести платы", exact: true }).click();
  check("Layer control separates the boards from the keyboard", (await readStackLayer("upper"))[1] === 1.6 && await page.locator(".stack-layers-control").getAttribute("data-stack-layers") === "separated");
  await page.getByRole("button", { name: "Состыковать платы", exact: true }).click();
  check("Layer control docks the boards back", (await readStackLayer("upper")).every((value) => value === 0) && await readStackLayer("lower").then((values) => values.every((value) => value === 0)));
  const boardPicker = page.getByRole("combobox", { name: "Осмотр компонентов платы", exact: true });
  await chooseOption(boardPicker, "mcu");
  await page.waitForFunction(() => document.activeElement?.id === "component-detail-panel");
  check("Board component picker opens the details with keyboard focus", (await page.locator("#component-title").textContent())?.includes("Процессор"));
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.getElementById("component-detail-panel"));
  await page.waitForFunction(() => document.activeElement?.matches("#board-component-picker .choice-select-trigger"));
  check("Closing board component details returns focus to the picker", await page.evaluate(() => document.activeElement?.matches("#board-component-picker .choice-select-trigger")));
  await setStackFasteners(true);
  check("Stack is refastened after inspection", await partState("stack.fc").getAttribute("data-fasteners") === "true");
  await dragFreePart("frame.top");
  check("Top plate closes the completed drone", (await page.locator(".free-parts-panel .mono-label").textContent())?.trim() === "19 / 24");
  check("Installed top plate asks for its screws", await partCard.getAttribute("data-part-id") === "frame.top" && await partCard.getAttribute("data-operation") === "fasten");
  await dragFreePart("battery", true, false, false);
  check("Battery needs the fastened top plate", (await assemblyError()).includes("крепёж верхней пластины"));
  await partCard.getByRole("button", { name: "Установить крепёж верхней пластины", exact: true }).click();
  check("Top plate screws close the frame and the card", await partState("frame.top").getAttribute("data-fasteners") === "true" && await partCard.count() === 0);
  await page.getByRole("button", { name: "Верхняя пластина", exact: true }).click();
  check("Top plate can be hidden for inspection without dismantling", await page.locator(".free-drone-scene").getAttribute("data-top-plate-hidden") === "true" && await partState("frame.top").getAttribute("data-installed") === "true" && await page.locator(".wiring-panel").getAttribute("data-routed-count") === "27");
  await page.screenshot({ path: path.join(artifacts, "18-top-plate-hidden.png"), fullPage: true });
  await page.getByRole("button", { name: "Верхняя пластина", exact: true }).click();
  check("Hidden top plate is shown again", await page.locator(".free-drone-scene").getAttribute("data-top-plate-hidden") === "false");
  await page.screenshot({ path: path.join(artifacts, "18-frame-closed.png"), fullPage: true });
  await dragFreePart("battery");
  check("Battery installs on the closed frame", (await page.locator(".free-parts-panel .mono-label").textContent())?.trim() === "20 / 24");
  check("Unstrapped battery cannot be connected", await partCard.getAttribute("data-part-id") === "battery" && (await page.locator(".preflight-readiness").textContent())?.includes("ремень") && await page.getByRole("button", { name: "Подключить аккумулятор" }).isDisabled());
  await strapBattery();
  await page.screenshot({ path: path.join(artifacts, "21-free-battery.png"), fullPage: true });
  await dragFreePart("propeller.0", true, false, false);
  check("Propellers require a completed power test", (await page.locator(".assembly-feedback.error").textContent())?.includes("направление вращения моторов"));
  check("Meter remains available after complete assembly", await probeSelect.isEnabled());

  await page.getByRole("button", { name: "Подключить аккумулятор" }).click();
  check("Blind power-up is refused", (await page.locator(".assembly-feedback.error").textContent())?.includes("вслепую") && !(await page.locator(".free-drone-scene .scene-readout").textContent())?.includes("POWER ON"));
  await probeRail("xt60.positive", "esc.negative");
  check("A pair of points that settles nothing completes no check", await checkState("polarity").getAttribute("data-checked") === "false" && await checkState("continuity").getAttribute("data-checked") === "false");
  await probeRail("xt60.positive", "esc.positive");
  check("Polarity probe completes its check", await checkState("polarity").getAttribute("data-checked") === "true" && await checkState("continuity").getAttribute("data-checked") === "false" && await page.locator("[data-probe-reading='success']").count() === 1);
  await page.getByRole("button", { name: "Сопротивление", exact: true }).click();
  await probeRail("xt60.positive", "xt60.negative");
  check("Resistance mode reads an open circuit before the short check", (await page.locator("[data-probe-reading='success']").textContent())?.includes("OL (обрыв)"));
  await page.getByRole("button", { name: "Прозвонка", exact: true }).click();
  await probeRail("xt60.positive", "xt60.negative");
  check("Short-circuit probe completes its check", await checkState("continuity").getAttribute("data-checked") === "true");
  const powerButton = page.getByRole("button", { name: "Подключить аккумулятор" });
  check("Battery unlocks after assembly and checks", await powerButton.isEnabled());
  await powerButton.click();
  check("Power-on state appears in 3D readout", (await page.locator(".free-drone-scene .scene-readout").textContent())?.includes("POWER ON"));
  check("Power button becomes disconnect action", await page.getByRole("button", { name: "Отключить аккумулятор" }).isVisible());
  await page.getByRole("button", { name: "Напряжение", exact: true }).click();
  await probeRail("xt60.positive", "xt60.negative");
  check("Voltage mode reads the connected 6S battery", (await page.locator("[data-probe-reading='success']").textContent())?.includes("22,2 В"));
  await probeRail("fc.5v", "fc.gnd");
  check("Voltage mode reads the 5 V BEC pad", (await page.locator("[data-probe-reading='success']").textContent())?.includes("5 В"));
  await page.getByRole("button", { name: "Ток", exact: true }).click();
  await probeRail("xt60.positive", "esc.positive");
  check("Current mode reads idle current in a broken lead", (await page.locator("[data-probe-reading='success']").textContent())?.includes("0,35 А"));
  await page.getByRole("button", { name: "Прозвонка", exact: true }).click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(artifacts, "21-free-powered.png"), fullPage: true });
  check("Power-on asks for the motor spin check", (await page.locator(".preflight-readiness").textContent())?.includes("направление вращения моторов"));
  check("Powered drone shows the VTX picture with OSD", (await page.locator(".vtx-preview").textContent())?.includes("MOTOR TEST"));
  check("Motor direction hints are available in training", await page.getByRole("button", { name: "Направления моторов" }).isVisible());
  await page.locator(`[data-motor-start="${MOTOR_PART_IDS[0]}"]`).click();
  check("Motor test runs before leaving the workbench", (await readSceneState()).testingMotorId === MOTOR_PART_IDS[0]);
  await page.goBack();
  await page.getByRole("heading", { name: "Самопроверка по устройству стека и сборке" }).waitFor();
  check("Browser Back stops the motor test", await page.evaluate(() => JSON.parse(localStorage.getItem("fpv-free-assembly")).assembly.testingMotorId) === null);
  await page.goForward();
  await page.locator(".free-drone-scene .scene-poster.ready").waitFor();
  check("Browser Forward returns to the powered workbench with the motor stopped", (await page.locator(".free-drone-scene .scene-readout").textContent())?.includes("POWER ON") && (await readSceneState()).testingMotorId === null);
  await checkMotorDirections();
  await page.locator('[data-section-tab="wiring"]').click();
  await page.locator(".scheme-toggle").click();
  // The scene was mounted afresh after the navigation above, so its labels arrive with a later frame.
  await page.waitForFunction(() => {
    const labels = document.querySelectorAll("[data-solder-label]").length;
    return labels > 0 && labels === Number(document.querySelector(".wiring-panel").getAttribute("data-soldered-count"));
  }, null, { timeout: 10000 }).catch(async () => console.error("Scheme label diagnostics", { labels: await page.locator("[data-solder-label]").count(), soldered: await page.locator(".wiring-panel").getAttribute("data-soldered-count") }));
  check("Scheme labels every soldered pad", await page.locator("[data-solder-label]").count() === Number(await page.locator(".wiring-panel").getAttribute("data-soldered-count")));
  await page.locator(".scheme-toggle").click();
  check("Hidden scheme removes the pad labels", await page.locator("[data-solder-label]").count() <= 1);
  await page.locator('[data-section-tab="launch"]').click();
  if (await partCard.count() > 0) await closePartCard();
  await dragFreePart("propeller.0", true, false, false);
  check("Powered drone rejects propeller installation", (await page.locator(".assembly-feedback.error").textContent())?.includes("отключите аккумулятор"));
  await page.getByRole("button", { name: "Отключить аккумулятор", exact: true }).click();

  await page.getByRole("radio", { name: "Сверху", exact: true }).click();
  await page.getByRole("radio", { name: "Общий вид", exact: true }).click();
  await page.waitForTimeout(500);
  await freeCanvas.scrollIntoViewIfNeeded();
  freeProjector = await createFreeProjector();
  const lockedCameraPoint = freeProjector.project(freePartPoint("camera", true));
  await page.mouse.click(lockedCameraPoint.x, lockedCameraPoint.y);
  check("Locked part click does not start removal", await page.locator(".free-drone-scene").getAttribute("data-dragging-part") === "" && await partState("camera").getAttribute("data-installed") === "true");
  if (await partCard.count() === 0 || await partCard.getAttribute("data-part-id") !== "camera") await partState("camera").click();
  await partCard.getByRole("button", { name: "Замок детали: FPV-камера", exact: true }).click();
  check("Lock is switched in the part card", await partState("camera").getAttribute("data-locked") === "false");
  await closePartCard();
  await dragFreePart("camera", false);
  check("Power stays off during dismantling", (await page.locator(".free-drone-scene .scene-readout").textContent())?.includes("POWER OFF"));
  check("Removing a part clears only its three wires", await page.locator(".wiring-panel").getAttribute("data-soldered-count") === "24");
  check("Removing a part clears its routing", await page.locator(".wiring-panel").getAttribute("data-routed-count") === "24");
  check("Removing a part resets polarity check", await checkState("polarity").getAttribute("data-checked") === "false");
  check("Removing a part resets continuity check", await checkState("continuity").getAttribute("data-checked") === "false");
  check("Incomplete rebuilt drone cannot power on", await page.getByRole("button", { name: "Подключить аккумулятор" }).isDisabled());
  await dragFreePart("camera");
  await solderWires(defaultWires.filter((wire) => wire.partId === "camera"));
  check("Reinstalled part has to be laid again", await page.locator(".wiring-panel").getAttribute("data-routed-count") === "24");
  await routeHarnesses(["camera"]);
  check("Reinstalled part requires and accepts new manual wiring", await page.locator(".wiring-panel").getAttribute("data-soldered-count") === "27" && await page.locator(".wiring-panel").getAttribute("data-routed-count") === "27");
  await page.getByRole("button", { name: "Ограничитель тока", exact: true }).click();
  check("Current limiter is fitted", await page.getByRole("button", { name: "Ограничитель тока", exact: true }).getAttribute("aria-pressed") === "true");
  await page.getByRole("button", { name: "Подключить аккумулятор" }).click();
  check("Drone can be rebuilt and powered again", (await page.locator(".free-drone-scene .scene-readout").textContent())?.includes("POWER ON"));
  await checkMotorDirections();
  await page.getByRole("button", { name: "Отключить аккумулятор", exact: true }).click();
  check("Limiter removal is the next step after the bench test", (await nextStep()).includes("снять ограничитель тока"));
  await page.getByRole("button", { name: "Ограничитель тока", exact: true }).click();
  check("Current limiter is removed before propellers", await page.getByRole("button", { name: "Ограничитель тока", exact: true }).getAttribute("aria-pressed") === "false");
  check("Propellers are listed one by one with their spin direction", (await partState("propeller.0").textContent())?.includes("CW") && (await partState("propeller.1").textContent())?.includes("CCW"));
  await dragFreePart("propeller.0", true, false, false, "propeller.1");
  check("Propeller with the wrong spin direction is rejected", (await assemblyError()).includes("перевернётся") && await partState("propeller.0").getAttribute("data-installed") === "false");
  await closePartCard();
  await dragFreePart("propeller.0", true, false, true, "propeller.3");
  check("Propeller fits the other motor with its spin direction", await partState("propeller.0").getAttribute("data-mount") === "motor.3" && await partCard.getAttribute("data-part-id") === "propeller.0" && await partCard.getAttribute("data-operation") === "fasten");
  check("Bench power is blocked as soon as one propeller is on", await page.getByRole("button", { name: "Включение на столе запрещено", exact: true }).isDisabled() && await page.locator(".preflight-panel").getAttribute("data-flight-check-count") === "0");
  await tightenPropellerNut("propeller.0");
  await dragFreePart("propeller.3", true, false, false);
  check("Occupied motor refuses a second propeller", (await assemblyError()).includes("уже стоит"));
  await dragFreePart("propeller.3", true, false, true, "propeller.0");
  check("Flight checklist waits for every propeller nut", await page.locator(".flight-checklist").count() === 0 && (await page.locator(".preflight-readiness").textContent())?.includes("гаек"));
  await tightenPropellerNut("propeller.3");
  await installPropeller("propeller.1", dragFreePart);
  await partState("propeller.2").click();
  check("Propeller card offers only the free motors", await partCard.locator("[data-install]").count() === 1);
  await partCard.locator('[data-install="motor.2"]').click();
  check("Propeller installs on a chosen motor from its card", await partState("propeller.2").getAttribute("data-mount") === "motor.2" && await partCard.getAttribute("data-operation") === "fasten");
  await tightenPropellerNut("propeller.2");
  check("Propellers install after the repeated power test", (await page.locator(".free-parts-panel .mono-label").textContent())?.trim() === "24 / 24");
  check("Flight readiness requires the checklist", await page.locator(".preflight-panel").getAttribute("data-flight-ready") === "false" && await page.locator(".preflight-panel").getAttribute("data-flight-check-count") === "0");
  for (const label of ["Винты и гайки", "Аккумулятор и провода", "Управление и FPV", "Зона запуска"]) {
    await page.getByRole("checkbox", { name: new RegExp(`^${label}`) }).click();
  }
  check("All four flight checks unlock readiness", await page.locator(".preflight-panel").getAttribute("data-flight-ready") === "true" && await page.locator(".preflight-panel").getAttribute("data-flight-check-count") === "4");
  check("Flight checklist hides the limiter toggle", await page.getByRole("button", { name: "Ограничитель тока", exact: true }).count() === 0);
  check("Next recommended step reports the finished build", (await nextStep()).includes("сборка завершена") && await page.locator(".assembly-part-group.complete").count() === 6);
  const summary = page.getByRole("alertdialog");
  check("Finished build opens the summary with the mistake journal", await summary.isVisible() && (await summary.textContent())?.includes("Тренировка"));
  const summaryClose = summary.getByRole("button", { name: "Вернуться к дрону", exact: true });
  await page.waitForFunction(() => document.activeElement?.textContent?.trim() === "Вернуться к дрону");
  check("Summary starts with focus on return action", await summaryClose.evaluate((element) => element === document.activeElement));
  await summary.locator(".summary-journal > summary").click();
  check("Summary explains the chronology and remedy of each mistake", await summary.locator(".summary-journal li").count() > 0 && (await summary.locator(".summary-journal li").first().textContent())?.includes("Исправление:"));
  await summary.locator(".summary-journal > summary").click();
  await summary.locator(".summary-passport > summary").click();
  check("Summary offers Markdown and JSON build passports", (await summary.locator(".summary-passport-preview").textContent())?.includes("SpeedyBee F405 V4") && await summary.getByRole("button", { name: "Скачать .md", exact: true }).isVisible() && await summary.getByRole("button", { name: "Скачать .json", exact: true }).isVisible());
  await summary.locator(".summary-passport > summary").click();
  await page.screenshot({ path: path.join(artifacts, "22-free-summary.png"), fullPage: true });
  await page.keyboard.press("Escape");
  await summary.waitFor({ state: "hidden" });
  check("Summary closes with Escape and stays dismissed", await summary.count() === 0);
  const reopenSummary = page.getByRole("button", { name: "Показать итог сборки", exact: true });
  check("Dismissed summary can be reopened", await reopenSummary.isVisible());
  await reopenSummary.click();
  check("Summary reopens with the same result", await summary.isVisible() && (await summary.textContent())?.includes("Дрон собран"));
  await page.keyboard.press("Escape");
  await summary.waitFor({ state: "hidden" });
  await page.getByRole("checkbox", { name: /^Зона запуска/ }).click();
  check("Cancelling one flight check revokes readiness", await page.locator(".preflight-panel").getAttribute("data-flight-ready") === "false" && await page.locator(".preflight-panel").getAttribute("data-flight-check-count") === "3");
  await page.getByRole("checkbox", { name: /^Зона запуска/ }).click();
  check("Flight-ready state is shown after reconfirmation", await page.locator(".preflight-panel").getAttribute("data-flight-ready") === "true");
  await page.locator(".preflight-exam > summary").click();
  const examSteps = page.locator(".preflight-exam-step");
  const examStepCount = await examSteps.count();
  for (let index = 0; index < examStepCount; index += 1) {
    await examSteps.nth(index).getByRole("button", { name: "Проверить", exact: true }).click();
  }
  check("Preflight exam passes every stage on a ready build", examStepCount === 9 && await page.locator(".preflight-exam").getAttribute("data-exam-progress") === "9/9" && await page.locator(".preflight-exam-step.passed").count() === 9);
  await page.locator(".preflight-exam > summary").click();
  await page.locator(".battery-panel > summary").click();
  check("Battery panel evaluates a 6S LiPo", await page.locator(".battery-panel").getAttribute("data-battery-status") === "ok" && (await page.locator(".battery-pack").textContent())?.includes("22,8 В"));
  await page.getByRole("checkbox", { name: "Балансировочный разъём подключён" }).click();
  check("Battery panel blocks charging without the balance lead", await page.locator(".battery-panel").getAttribute("data-battery-status") === "error" && (await page.locator(".battery-issues").textContent())?.includes("Балансировочный разъём не подключён"));
  await page.getByRole("button", { name: "Сбросить параметры" }).click();
  await page.locator(".battery-panel > summary").click();
  await page.locator(".protection-panel > summary").click();
  check("Protection panel starts with safety errors", await page.locator(".protection-panel").getAttribute("data-protection-status") === "error" && await page.locator(".protection-panel").getAttribute("data-protection-coating") === "none" && (await page.locator(".protection-issues").textContent())?.includes("Дрон под питанием"));
  await chooseOption(page.getByRole("combobox", { name: "Тип покрытия" }), "acrylic");
  check("Protection coating marks the 3D stack as pending", await page.locator(".protection-panel").getAttribute("data-protection-coating") === "pending");
  await chooseOption(page.getByRole("combobox", { name: "Тип покрытия" }), "none");
  await page.getByRole("checkbox", { name: "Дрон обесточен" }).click();
  check("Protection panel updates after power-off", !(await page.locator(".protection-issues").textContent())?.includes("Дрон под питанием"));
  await page.locator(".protection-panel > summary").click();
  check("Power is blocked after propeller installation", await page.getByRole("button", { name: "Включение на столе запрещено", exact: true }).isDisabled());
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(artifacts, "22-free-flight-ready.png"), fullPage: true });

  const freeCameras = page.getByRole("toolbar", { name: "Камеры свободной сборки" });
  for (const camera of ["Сверху", "Общий вид"]) {
    const button = freeCameras.getByRole("radio", { name: camera, exact: true });
    await button.click();
    check(`Free camera ${camera}`, await button.getAttribute("aria-checked") === "true");
    if (camera === "Сверху") {
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(artifacts, "22-free-close.png"), fullPage: true });
    }
  }
  const cameraDistance = () => page.evaluate(() => {
    const state = JSON.parse(window.render_scene_to_text());
    const [x, y, z] = state.camera.position;
    return Math.hypot(x, y - 0.65, z - 0.45);
  });
  await freeCanvas.hover();
  await page.mouse.wheel(0, 12000);
  await page.waitForTimeout(350);
  check("Free camera zoom-out limit keeps the scene in view", await cameraDistance() <= 26.01);
  await page.mouse.wheel(0, -12000);
  await page.waitForTimeout(350);
  check("Free camera zoom-in limit prevents crossing the target", await cameraDistance() >= 4.99);
  await freeCameras.getByRole("radio", { name: "Сверху", exact: true }).click();
  await freeCameras.getByRole("radio", { name: "Общий вид", exact: true }).click();
  await page.getByRole("button", { name: "Комплектация", exact: true }).click();
  check("Leaving a built drone for setup asks first", await page.getByRole("alertdialog").isVisible());
  await page.getByRole("alertdialog").getByRole("button", { name: "Сбросить и выбрать оборудование", exact: true }).click();
  await page.getByRole("heading", { name: "Соберите комплект оборудования" }).waitFor();
  check("Reopening setup preserves peripheral choices", await page.getByRole("radio", { name: /Caddx Ratel 2/ }).getAttribute("aria-checked") === "true" && await page.getByRole("radio", { name: /TrueRC Singularity/ }).getAttribute("aria-checked") === "true");
  await page.locator(".stack-option").filter({ hasText: "T-Motor" }).click();
  await page.getByRole("button", { name: "Начать сборку", exact: true }).click();
  await page.locator(".free-drone-scene .scene-poster.ready").waitFor();
  check("Stack change works through equipment setup", (await page.locator(".free-heading-actions").textContent())?.includes("Velox F7 SE"));
  check("Stack change safely disconnects battery", (await page.locator(".free-drone-scene .scene-readout").textContent())?.includes("POWER OFF"));
  check("Stack change clears safety checks", await checkState("polarity").getAttribute("data-checked") === "false");
  check("Stack change requires wiring the new pinout again", await page.locator(".wiring-panel").getAttribute("data-soldered-count") === "0");
  await page.getByRole("button", { name: "Комплектация", exact: true }).click();
  check("Global reset returns to equipment setup", await page.getByRole("heading", { name: "Соберите комплект оборудования" }).isVisible());
  await page.locator(".stack-option").filter({ hasText: "SpeedyBee" }).click();
  await page.getByRole("button", { name: "Начать сборку", exact: true }).click();
  await page.locator(".free-drone-scene .scene-poster.ready").waitFor();
  check("Free reset removes every assembly", (await page.locator(".free-parts-panel .mono-label").textContent())?.trim() === "0 / 24");

  await page.waitForTimeout(400);
  freeProjector = await createFreeProjector();
  freeProjector = await createFreeProjector();
  const touchSession = await page.context().newCDPSession(page);
  const touchDragPart = async (id) => {
    await freeCanvas.scrollIntoViewIfNeeded();
    freeProjector = await createFreeProjector();
    const source = freeProjector.project(freePartPoint(id, false));
    await touchSession.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: source.x, y: source.y }] });
    await page.waitForTimeout(60);
    const scene = page.locator(".free-drone-scene");
    const started = await scene.getAttribute("data-dragging-part");
    const offsetX = Number(await scene.getAttribute("data-drag-offset-x")) || 0;
    const offsetZ = Number(await scene.getAttribute("data-drag-offset-z")) || 0;
    const base = DRONE_PART_LAYOUT[id].target;
    const dragPlaneY = DRONE_PART_LAYOUT[id].table[1] + 0.35;
    const destination = freeProjector.project([base[0] - offsetX, dragPlaneY, base[2] - offsetZ]);
    for (let step = 1; step <= 12; step += 1) {
      await touchSession.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: source.x + (destination.x - source.x) * step / 12, y: source.y + (destination.y - source.y) * step / 12 }],
      });
    }
    await touchSession.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(180);
    const actual = await partState(id).getAttribute("data-installed");
    if (actual !== "true") {
      await page.mouse.move(source.x, source.y);
      await page.waitForTimeout(60);
      console.error("Touch drag diagnostics", { id, source, destination, started, actual, canvas: await freeCanvas.boundingBox(), scrollY: await page.evaluate(() => window.scrollY), cursor: await page.locator("body").evaluate((element) => element.style.cursor), hitElement: await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.outerHTML.slice(0, 180), source) });
      await page.screenshot({ path: path.join(artifacts, `touch-failed-${id}.png`), fullPage: true });
    }
    check(`${id} installs by touch drag`, actual === "true");
  };
  await touchDragPart("frame.bottom");
  for (const arm of ["frame.arm.0", "frame.arm.1", "frame.arm.2", "frame.arm.3"]) await installArm(arm, touchDragPart);
  for (const motor of ["motor.0", "motor.1", "motor.2", "motor.3"]) await installMotor(motor, touchDragPart);
  for (const part of ["stack.hardware", "stack.esc"]) await touchDragPart(part);
  await page.getByRole("option", { name: /^Полётный контроллер/ }).click();
  await partCard.getByRole("button", { name: "Развернуть плату на 180°", exact: true }).click();
  await touchDragPart("stack.fc");
  await setStackFasteners(true);
  for (const part of ["frame.standoffs", "frame.sides", "camera", "vtx"]) await touchDragPart(part);
  await attachAntenna();
  for (const part of ["receiver", "capacitor"]) await touchDragPart(part);
  check("Assembly message stays visible inside the scene after touch drags", await page.locator(".assembly-feedback").evaluate((toast) => {
    const toastRect = toast.getBoundingClientRect();
    const sceneRect = toast.closest(".free-drone-scene").getBoundingClientRect();
    return Math.abs((toastRect.left + toastRect.width / 2) - (sceneRect.left + sceneRect.width / 2)) < 2
      && toastRect.top >= sceneRect.top && toastRect.top >= 0 && toastRect.bottom <= window.innerHeight;
  }));
  await page.screenshot({ path: path.join(artifacts, "23-free-touch-toast.png"), fullPage: true });
  check("Stack fastening works in the touch build", await partState("stack.fc").getAttribute("data-fasteners") === "true");
  await solderWires(defaultWires);
  await chooseOption(harnessSelect, "motor.1");
  const touchHarness = await harnessHandlePoints("motor.1", "arm");
  await touchSession.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [touchHarness.from] });
  await page.waitForTimeout(60);
  for (let step = 1; step <= 10; step += 1) {
    await touchSession.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: touchHarness.from.x + (touchHarness.to.x - touchHarness.from.x) * step / 10, y: touchHarness.from.y + (touchHarness.to.y - touchHarness.from.y) * step / 10 }],
    });
  }
  await touchSession.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(120);
  check("Harness is laid by a touch drag", await harnessWorkspace.getAttribute("data-route") === "arm");
  await tieHarness("motor.1");
  await routeHarnesses(HARNESS_IDS.filter((id) => id !== "motor.1"));
  await touchDragPart("frame.top");
  await partCard.getByRole("button", { name: "Установить крепёж верхней пластины", exact: true }).click();
  await touchDragPart("battery");
  await strapBattery();
  check("Touch build completes all manual wire connections and routing", await page.locator(".wiring-panel").getAttribute("data-soldered-count") === "27" && await page.locator(".wiring-panel").getAttribute("data-routed-count") === "27");
  await page.locator('.panel-sections [data-section-tab="wiring"]').click();
  await page.getByRole("combobox", { name: "Узел для подключения проводов" }).scrollIntoViewIfNeeded();
  check("Scene stays on screen while the wiring section is in use", await page.locator(".free-drone-scene canvas").evaluate((canvas) => {
    const bounds = canvas.getBoundingClientRect();
    return bounds.top >= 0 && bounds.bottom <= window.innerHeight && bounds.height >= 250;
  }));
  await runSafetyChecks();
  await page.getByRole("button", { name: "Подключить аккумулятор" }).click();
  check("Complete touch build powers on without propellers", (await page.locator(".free-drone-scene .scene-readout").textContent())?.includes("POWER ON"));
  check("No powered horizontal overflow", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.screenshot({ path: path.join(artifacts, "24-free-touch-powered.png"), fullPage: true });
  await checkMotorDirections("phases");
  await page.getByRole("button", { name: "Отключить аккумулятор", exact: true }).click();
  for (const id of ["propeller.0", "propeller.1", "propeller.2", "propeller.3"]) await installPropeller(id, touchDragPart);
  check("Touch build flight readiness requires the checklist", await page.locator(".preflight-panel").getAttribute("data-flight-ready") === "false" && await page.locator(".preflight-panel").getAttribute("data-flight-check-count") === "0" && (await page.locator(".free-parts-panel .mono-label").textContent())?.trim() === "24 / 24");
  for (const label of ["Винты и гайки", "Аккумулятор и провода", "Управление и FPV", "Зона запуска"]) {
    await page.getByRole("checkbox", { name: new RegExp(`^${label}`) }).click();
  }
  check("Touch build reaches flight-ready state after four checks", await page.locator(".preflight-panel").getAttribute("data-flight-ready") === "true" && await page.locator(".preflight-panel").getAttribute("data-flight-check-count") === "4");
  check("No flight-ready horizontal overflow", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  const touchSummary = page.getByRole("alertdialog");
  check("Summary fits the screen after the touch build", await touchSummary.isVisible() && await touchSummary.evaluate((element) => element.getBoundingClientRect().width <= window.innerWidth));
  check("Summary compares the previous completed attempt", await touchSummary.locator(".summary-comparison").isVisible() && (await touchSummary.locator(".summary-comparison").textContent())?.includes("Сравнение с предыдущей сборкой"));
  await page.screenshot({ path: path.join(artifacts, "24-free-touch-summary.png"), fullPage: true });
  await touchSummary.getByRole("button", { name: "Вернуться к дрону", exact: true }).click();
  await page.screenshot({ path: path.join(artifacts, "24-free-touch-flight-ready.png"), fullPage: true });

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("link", { name: "Самопроверка", exact: true }).click();
  await page.getByRole("heading", { name: "Самопроверка по устройству стека" }).waitFor();
  await page.waitForFunction(() => document.activeElement?.id === "quiz-workspace-title");
  check("Quiz navigation updates URL, title and focus", new URL(page.url()).pathname === "/quiz" && (await page.title()).includes("Самопроверка"));
  const quizPanel = page.locator(".quiz-panel");
  check("Quiz opens as a separate workspace", await quizPanel.isVisible());
  check("Quiz workspace has no 3D scene or lesson controls", await page.locator("canvas").count() === 0 && await page.locator(".mode-switch").count() === 0);
  await page.screenshot({ path: path.join(artifacts, "30-quiz-workspace.png"), fullPage: true });
  const quizQuestions = getComponentQuiz("speedybee-f405-v4");
  const solderingCount = quizQuestions.filter((question) => question.topic === "soldering").length;
  check("Quiz intro offers theory and mistake topics", await quizPanel.getByRole("group", { name: "Темы: Теория" }).isVisible() && await quizPanel.getByRole("group", { name: "Темы: Ошибки сборки" }).isVisible());
  await quizPanel.getByRole("button", { name: "Пайка и монтаж", exact: true }).click();
  check("Topic chip filters the quiz intro", (await quizPanel.locator(".quiz-selection-summary").textContent())?.includes(`${solderingCount} из ${quizQuestions.length}`) && await quizPanel.getByRole("button", { name: "Пайка и монтаж", exact: true }).getAttribute("aria-pressed") === "true");
  await page.waitForURL((url) => url.searchParams.get("topics") === "soldering");
  check("Topic chip is written to the address bar", new URL(page.url()).pathname === "/quiz" && new URL(page.url()).searchParams.get("topics") === "soldering");
  await page.goBack();
  await quizPanel.getByText(`Вопросов по выбору: ${quizQuestions.length} из ${quizQuestions.length}`).waitFor();
  check("Back navigation restores the unfiltered quiz", !new URL(page.url()).searchParams.has("topics") && await quizPanel.getByRole("button", { name: "Пайка и монтаж", exact: true }).getAttribute("aria-pressed") === "false");
  await page.goForward();
  await quizPanel.getByText(`Вопросов по выбору: ${solderingCount} из ${quizQuestions.length}`).waitFor();
  check("Forward navigation restores the chosen topics", new URL(page.url()).searchParams.get("topics") === "soldering" && await quizPanel.getByRole("button", { name: "Пайка и монтаж", exact: true }).getAttribute("aria-pressed") === "true");
  // Back in the same task as the click: the address and the quiz must still agree once the screen catches up.
  await quizPanel.getByRole("button", { name: "Пайка и монтаж", exact: true }).evaluate((chip) => {
    chip.click();
    history.back();
  });
  await quizPanel.getByText(`Вопросов по выбору: ${solderingCount} из ${quizQuestions.length}`).waitFor();
  check("Back right after a topic click restores the address and the choice", new URL(page.url()).searchParams.get("topics") === "soldering" && await quizPanel.getByRole("button", { name: "Пайка и монтаж", exact: true }).getAttribute("aria-pressed") === "true");
  await quizPanel.getByRole("button", { name: "Сбросить выбор", exact: true }).click();
  check("Clearing topics restores all questions", (await quizPanel.locator(".quiz-selection-summary").textContent())?.includes(`${quizQuestions.length} из ${quizQuestions.length}`));
  await page.waitForURL((url) => !url.searchParams.has("topics"));
  check("Clearing the topics clears the address bar", !new URL(page.url()).searchParams.has("topics"));
  await quizPanel.getByRole("button", { name: "Начать самопроверку" }).click();
  check("Quiz starts", await quizPanel.getByRole("heading", { name: "Какой компонент измеряет вращение дрона по трём осям?" }).isVisible());
  check("Quiz start moves focus to the question", await page.evaluate(() => document.activeElement?.tagName === "H3" && document.activeElement?.textContent?.includes("Какой компонент")));
  await quizPanel.getByRole("radio", { name: "Гироскоп", exact: true }).click();
  check("Quiz correct feedback", (await quizPanel.locator(".quiz-feedback").textContent())?.includes("Верно"));
  await page.waitForFunction(() => document.activeElement?.classList.contains("quiz-next"));
  check("Answering a quiz question moves focus to the next action", await page.evaluate(() => document.activeElement?.classList.contains("quiz-next")));
  await quizPanel.getByRole("button", { name: "Следующий вопрос" }).click();
  check("Quiz second question", await quizPanel.getByRole("heading", { name: "Какова основная задача платы ESC 4-in-1?" }).isVisible());
  check("Next question receives focus", await page.evaluate(() => document.activeElement?.tagName === "H3" && document.activeElement?.textContent?.includes("ESC 4-in-1")));
  await quizPanel.getByRole("radio", { name: "Управляет четырьмя моторами", exact: true }).click();
  await quizPanel.getByRole("button", { name: "Следующий вопрос" }).click();
  check("Quiz uses selected video pad", await quizPanel.getByRole("heading", { name: "На какую площадку укладывается видеопровод на F405 V4?" }).isVisible());
  await quizPanel.getByRole("radio", { name: "VO", exact: true }).click();
  let quizAnswered = 3;
  while (await quizPanel.getByRole("button", { name: "Следующий вопрос" }).count() > 0) {
    await quizPanel.getByRole("button", { name: "Следующий вопрос" }).click();
    const prompt = await quizPanel.locator(".quiz-question h3").textContent();
    const question = quizQuestions.find((item) => item.prompt === prompt);
    if (!question) throw new Error(`Unknown quiz question: ${prompt}`);
    await quizPanel.getByRole("radio", { name: question.answer, exact: true }).click();
    quizAnswered += 1;
  }
  check("Quiz covers every question in the full bank", quizAnswered === quizQuestions.length && quizQuestions.length >= 40);
  await quizPanel.getByRole("button", { name: "Показать результат" }).click();
  await page.waitForFunction(() => document.activeElement?.classList.contains("quiz-result"));
  check("Result receives focus after the last question", await page.evaluate(() => document.activeElement?.classList.contains("quiz-result")));
  check("Quiz score is calculated", (await quizPanel.locator(".quiz-result > strong").textContent()) === `${quizAnswered} / ${quizAnswered}`);
  await page.screenshot({ path: path.join(artifacts, "09-component-quiz.png"), fullPage: true });
  await quizPanel.getByRole("button", { name: "Пройти ещё раз" }).click();
  check("Quiz restart works", await quizPanel.getByRole("heading", { name: "Какой компонент измеряет вращение дрона по трём осям?" }).isVisible());
  await page.waitForFunction(() => document.activeElement?.tagName === "H3" && document.activeElement?.textContent?.includes("Какой компонент"));
  check("Quiz restart returns focus to the first question", await page.evaluate(() => document.activeElement?.tagName === "H3"));
  await quizPanel.getByRole("radio", { name: "MOSFET", exact: true }).click();
  check("Quiz wrong feedback", (await quizPanel.locator(".quiz-feedback").textContent())?.includes("правильный ответ: Гироскоп"));
  check("Soldering lesson stays hidden after quiz", await page.getByRole("button", { name: "Урок пайки", exact: true }).count() === 0);
  await page.locator(".stack-option").filter({ hasText: "Holybro" }).click();
  await page.waitForFunction(() => document.querySelector(".quiz-workspace-heading")?.textContent?.includes("Holybro Kakute H7 V2"));
  check("Quiz can study another stack", (await page.locator(".quiz-workspace-heading").textContent())?.includes("Holybro Kakute H7 V2"));
  check("Quiz stack is reflected in the URL", new URL(page.url()).searchParams.get("stack") === "holybro-kakute-h7");
  await page.goBack();
  await page.locator(".stack-option").filter({ hasText: "SpeedyBee" }).waitFor();
  check("Back navigation restores the previous quiz stack", new URL(page.url()).searchParams.get("stack") === null);
  await page.goForward();
  check("Forward navigation restores the selected quiz stack", new URL(page.url()).searchParams.get("stack") === "holybro-kakute-h7");
  await page.getByRole("link", { name: "Свободная сборка", exact: true }).click();
  check("Quiz stack selection leaves the assembly stack and result intact", (await page.locator(".free-heading-actions").textContent())?.includes("SpeedyBee") && await page.locator(".preflight-panel").getAttribute("data-flight-ready") === "true");

  const performance = await page.evaluate(async () => {
    const resources = performance.getEntriesByType("resource");
    const frameTimes = [];
    let previous = 0;
    await new Promise((resolve) => {
      const frame = (time) => {
        if (previous) frameTimes.push(time - previous);
        previous = time;
        if (frameTimes.length >= 60) resolve(undefined);
        else requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    return {
      requests: resources.length,
      transferBytes: resources.reduce((sum, entry) => sum + (entry.transferSize || 0), 0),
      averageFrameMs: frameTimes.reduce((sum, value) => sum + value, 0) / frameTimes.length,
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  check("No desktop horizontal overflow", !performance.horizontalOverflow);

  const reducedPage = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: "no-preference" });
  reducedPage.on("pageerror", (error) => consoleErrors.push(error.stack ?? error.message));
  await reducedPage.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await reducedPage.getByRole("button", { name: "Начать сборку", exact: true }).click();
  await reducedPage.locator(".free-drone-scene .scene-poster.ready").waitFor();
  await reducedPage.locator(".next-step-show").click();
  await reducedPage.locator("#part-operation-card [data-install=own]").click();
  check("Feedback animates without a reduced-motion preference", await reducedPage.locator(".assembly-feedback").evaluate((element) => getComputedStyle(element).animationName !== "none"));
  await reducedPage.emulateMedia({ reducedMotion: "reduce" });
  check("Reduced motion disables feedback animation", await reducedPage.locator(".assembly-feedback").evaluate((element) => getComputedStyle(element).animationName === "none"));
  await reducedPage.close();

  const readyPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const readyErrors = [];
  readyPage.on("pageerror", (error) => readyErrors.push(error.stack ?? error.message));
  readyPage.on("console", (message) => {
    if (message.type() === "error") readyErrors.push(message.text());
  });
  await readyPage.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await readyPage.getByRole("link", { name: "Самопроверка", exact: true }).click();
  await readyPage.getByRole("heading", { name: "Самопроверка по устройству стека и сборке" }).waitFor();
  check("Four ready-made self-check tests are offered", await readyPage.locator(".quiz-test-card").count() === 4 && QUIZ_TESTS.length === 4);
  const readyTest = QUIZ_TESTS[0];
  const readyFirstQuestion = getQuizTestQuestions("speedybee-f405-v4", readyTest.id)[0];
  await readyPage.getByRole("button", { name: new RegExp(readyTest.title) }).click();
  check("Ready-made test starts with its own question set", await readyPage.getByText(`Вопрос 1 / ${readyTest.questionIds.length}`).isVisible() && await readyPage.getByRole("heading", { name: readyFirstQuestion.prompt }).isVisible());
  await readyPage.evaluate(() => {
    const completedAt = Date.now() - 4 * 86_400_000;
    const entries = ["gyro", "esc"].map((questionId) => ({
      stackId: "speedybee-f405-v4",
      questionId,
      dueAt: completedAt + 3 * 86_400_000,
      intervalDays: 3,
      streak: 1,
      lapses: 0,
      lastReviewedAt: completedAt,
      lastCorrect: true,
    }));
    window.localStorage.setItem("fpv-quiz-review", JSON.stringify({ version: 1, entries }));
  });
  await readyPage.reload({ waitUntil: "networkidle" });
  await readyPage.getByRole("heading", { name: "Самопроверка по устройству стека и сборке" }).waitFor();
  check("Scheduled questions are offered for review", await readyPage.getByRole("heading", { name: "Повторение" }).isVisible() && await readyPage.getByRole("button", { name: "Повторить просроченные" }).isVisible());
  await readyPage.getByRole("button", { name: "Повторить просроченные" }).click();
  check("Due review starts only the scheduled questions", await readyPage.getByText("Вопрос 1 / 2").isVisible());
  check("Ready-made quiz page has no console errors", readyErrors.length === 0, readyErrors.join("\n"));
  await readyPage.close();

  const servicePage = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const serviceErrors = [];
  servicePage.on("pageerror", (error) => serviceErrors.push(error.stack ?? error.message));
  servicePage.on("console", (message) => {
    if (message.type() === "error") serviceErrors.push(message.text());
  });
  await servicePage.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await servicePage.getByRole("link", { name: "Сервис", exact: true }).click();
  await servicePage.getByRole("heading", { name: "Сервисный бокс", exact: true }).waitFor();
  check("Service box offers nine diagnostic cases", await servicePage.locator(".service-case-button").count() === 9 && await servicePage.getByRole("heading", { name: "Нет изображения", exact: true }).isVisible() && await servicePage.locator('[data-service-case="no-bind"]').isVisible());
  check("Service box shows the current build context", await servicePage.locator(".service-build-context").isVisible() && (await servicePage.locator(".service-build-context").textContent())?.includes("Текущая сборка"));
  check("Accent button has a readable disabled state", await servicePage.locator("[data-service-diagnose]").evaluate((button) => {
    const style = getComputedStyle(button);
    return button.disabled && button.getAttribute("data-variant") === "accent" && style.backgroundColor === "rgb(44, 56, 23)" && style.opacity === "1" && style.cursor === "not-allowed";
  }));
  await servicePage.getByRole("button", { name: "Осмотреть антенну и разъём VTX", exact: true }).click();
  check("Service test reveals a reading", (await servicePage.locator(".service-observation").textContent())?.includes("Антенна прикручена"));
  await servicePage.getByRole("radio", { name: "Антенна VTX не подключена", exact: true }).click();
  await servicePage.locator("[data-service-diagnose]").click();
  check("Wrong diagnosis is rejected with an explanation", (await servicePage.locator(".wiring-feedback.error").textContent())?.includes("Антенна на месте"));
  await servicePage.getByRole("radio", { name: "Каналы VTX и очков не совпадают", exact: true }).click();
  await servicePage.locator("[data-service-diagnose]").click();
  await servicePage.locator(".service-resolution").waitFor();
  check("Correct diagnosis shows the repair", (await servicePage.locator(".service-resolution").textContent())?.includes("Переключите очки на R7") && await servicePage.getByRole("heading", { name: "Что сделать" }).isVisible());
  check("Service box page has no console errors", serviceErrors.length === 0, serviceErrors.join("\n"));
  await servicePage.close();

  const betaflightPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const betaflightErrors = [];
  betaflightPage.on("pageerror", (error) => betaflightErrors.push(error.stack ?? error.message));
  betaflightPage.on("console", (message) => {
    if (message.type() === "error") betaflightErrors.push(message.text());
  });
  await betaflightPage.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await betaflightPage.getByRole("link", { name: "Betaflight", exact: true }).click();
  await betaflightPage.getByRole("heading", { name: "Betaflight-тренажёр", exact: true }).waitFor();
  check("Betaflight trainer opens with nine tabs", await betaflightPage.getByRole("tab").count() === 9 && await betaflightPage.locator(".betaflight-status").getAttribute("data-betaflight-ready") === "false");
  check("Betaflight signal path reflects the setup", await betaflightPage.locator('[data-signal-node="vtx"]').getAttribute("data-status") === "error");
  await betaflightPage.getByRole("tab", { name: /Приёмник/ }).click();
  check("Betaflight training shows the problem and the fix", (await betaflightPage.locator(".betaflight-issues").textContent())?.includes("Для ELRS нужен протокол CRSF") && (await betaflightPage.locator(".betaflight-issues").textContent())?.includes("Выберите CRSF"));
  await betaflightPage.getByText("Экзамен", { exact: true }).click();
  check("Betaflight exam hides hints and the signal path", await betaflightPage.locator(".betaflight-issues").count() === 0 && await betaflightPage.locator(".signal-path-hidden").isVisible());
  await betaflightPage.getByRole("button", { name: /Проверить настройки/ }).click();
  check("Betaflight exam reports the problem without the fix", (await betaflightPage.locator(".betaflight-issues").textContent())?.includes("Для ELRS нужен протокол CRSF") && await betaflightPage.getByText("Выберите CRSF в разделе «Приёмник».", { exact: true }).count() === 0);
  await betaflightPage.getByRole("tab", { name: /CLI/ }).click();
  await betaflightPage.getByRole("button", { name: "diff", exact: true }).click();
  await betaflightPage.getByRole("button", { name: "save", exact: true }).click();
  check("Betaflight CLI saves the setup", (await betaflightPage.locator(".betaflight-cli-status").textContent())?.includes("Настройки сохранены"));
  await betaflightPage.getByRole("tab", { name: /Прошивка/ }).click();
  check("Betaflight firmware tab lists six steps", await betaflightPage.locator("[data-firmware-step]").count() === 6 && await betaflightPage.locator('[data-firmware-step="backup"]').getAttribute("data-status") === "error");
  await betaflightPage.getByRole("checkbox", { name: "Резервная копия сохранена" }).click();
  check("Firmware backup step completes", await betaflightPage.locator('[data-firmware-step="backup"]').getAttribute("data-status") === "ok");
  check("Betaflight page has no console errors", betaflightErrors.length === 0, betaflightErrors.join("\n"));
  await betaflightPage.close();

  const teacherPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const teacherErrors = [];
  teacherPage.on("pageerror", (error) => teacherErrors.push(error.stack ?? error.message));
  teacherPage.on("console", (message) => {
    if (message.type() === "error") teacherErrors.push(message.text());
  });
  await teacherPage.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await teacherPage.getByRole("link", { name: "Преподаватель", exact: true }).click();
  await teacherPage.getByRole("heading", { name: "Режим преподавателя", exact: true }).waitFor();
  check("Teacher mode shows the current build and export", await teacherPage.locator("[data-teacher-current]").isVisible() && await teacherPage.getByRole("button", { name: /Скачать паспорт \.json/ }).isVisible());
  check("Teacher mode offers a group assignment", await teacherPage.locator("[data-teacher-assignment]").isVisible() && (await teacherPage.locator(".teacher-assignment-text").textContent())?.includes("Задание: свободная сборка FPV-дрона"));
  const studentPassport = JSON.stringify({
    mode: "training",
    modeLabel: "Тренировка",
    elapsedMs: 120000,
    elapsedLabel: "2:00",
    mistakesTotal: 1,
    generatedAt: "2026-12-23T10:00:00.000Z",
    stack: { brand: "SpeedyBee", model: "F405 V4" },
    progress: { flightReady: false, partsInstalled: 2, partsTotal: 24, wiresSoldered: 0, wiresTotal: 27 },
  });
  await teacherPage.getByLabel("JSON-паспорта учеников").setInputFiles({ name: "ivanov.json", mimeType: "application/json", buffer: Buffer.from(studentPassport) });
  await teacherPage.waitForFunction(() => document.querySelector("[data-teacher-result-count]")?.getAttribute("data-teacher-result-count") === "1");
  check("Teacher mode compares uploaded student passports", (await teacherPage.locator(".teacher-table").textContent())?.includes("ivanov") && (await teacherPage.locator(".teacher-group-facts").textContent())?.includes("1"));
  await teacherPage.reload({ waitUntil: "networkidle" });
  await teacherPage.getByRole("heading", { name: "Режим преподавателя", exact: true }).waitFor();
  check("Teacher mode restores the group after reload", await teacherPage.locator("[data-teacher-result-count]").getAttribute("data-teacher-result-count") === "1" && (await teacherPage.locator(".teacher-table").textContent())?.includes("ivanov"));
  await teacherPage.getByRole("button", { name: "Очистить группу" }).click();
  check("Teacher mode clears the saved group", await teacherPage.locator("[data-teacher-result-count]").getAttribute("data-teacher-result-count") === "0" && await teacherPage.evaluate(() => localStorage.getItem("fpv-teacher-group")) === null);
  check("Teacher page has no console errors", teacherErrors.length === 0, teacherErrors.join("\n"));
  await teacherPage.close();

  const noWebglPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await noWebglPage.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (typeof type === "string" && /webgl/i.test(type)) return null;
      return original.call(this, type, ...args);
    };
  });
  await noWebglPage.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await noWebglPage.getByRole("button", { name: "Начать сборку", exact: true }).click();
  await noWebglPage.getByRole("heading", { name: "Свободная сборка FPV-дрона" }).waitFor();
  await noWebglPage.locator(".scene-failure").waitFor();
  check("WebGL failure stays inside the scene", await noWebglPage.getByRole("heading", { name: "3D-сцена недоступна" }).isVisible() && await noWebglPage.locator(".free-parts-panel").isVisible() && await noWebglPage.locator(".scene-failure").getByRole("button", { name: "Повторить 3D", exact: true }).isVisible());
  await noWebglPage.locator(".next-step-show").click();
  await noWebglPage.locator("#part-operation-card [data-install=own]").click();
  check("Workbench stays usable without WebGL", (await noWebglPage.locator(".free-parts-panel .mono-label").textContent())?.trim() === "1 / 24");
  await noWebglPage.screenshot({ path: path.join(artifacts, "29-webgl-unavailable.png"), fullPage: true });
  await noWebglPage.close();

  check("Zero console errors", consoleErrors.length === 0, consoleErrors.join("\n"));
  check("Zero 404 responses", failedResponses.length === 0, failedResponses.join("\n"));
  const result = { checks, consoleErrors, failedResponses, performance };
  await writeFile(path.join(artifacts, "result.json"), JSON.stringify(result, null, 2), "utf8");
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error("Verification diagnostics", JSON.stringify({ consoleErrors, failedResponses }, null, 2));
  throw error;
} finally {
  if (browser) await browser.close();
  server.kill();
}
