import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import ts from "typescript";
import { parse } from "vue/compiler-sfc";

const root = fileURLToPath(new URL("../../", import.meta.url));
const areas = new Set([
  "app", "common", "developer-tools", "documentation", "environments",
  "files", "flows", "git", "history", "requests", "settings", "workspaces",
]);

function filesIn(directory) {
  return fs.readdirSync(directory, { withFileTypes: true })
    .filter(entry => !entry.name.startsWith("."))
    .flatMap(entry => {
      const filename = path.join(directory, entry.name);
      return entry.isDirectory() ? filesIn(filename) : [filename];
    });
}

test("components contain no standalone TypeScript modules", () => {
  const modules = filesIn(path.join(root, "src/components"))
    .filter(filename => filename.endsWith(".ts"));
  assert.deepEqual(modules, []);
});

test("composables, utilities and types are grouped by application area", () => {
  for (const directory of ["composables", "utils", "types"]) {
    const base = path.join(root, "src", directory);
    for (const filename of filesIn(base)) {
      if (!filename.endsWith(".ts")) continue;
      const parts = path.relative(base, filename).split(path.sep);
      assert.ok(parts.length > 1, `${filename} must belong to an area`);
      assert.ok(areas.has(parts[0]), `${filename} has an unknown area`);
      if (directory === "composables") {
        assert.match(path.basename(filename), /^use[A-Z].*\.ts$/);
      }
    }
  }
});

test("local imports, exports, styles and lazy component paths resolve after relocation", () => {
  const failures = [];
  let checked = 0;
  function verify(filename, specifier) {
    if (!specifier?.startsWith(".")) return;
    const target = path.resolve(path.dirname(filename), specifier.split(/[?#]/)[0]);
    const candidates = [
      target, `${target}.ts`, `${target}.js`, `${target}.vue`,
      path.join(target, "index.ts"), path.join(target, "index.js"),
    ];
    const resolved = candidates.some(candidate =>
      fs.existsSync(candidate) && fs.statSync(candidate).isFile());
    if (!resolved) failures.push(`${path.relative(root, filename)} -> ${specifier}`);
    checked++;
  }
  function inspectScript(filename, content) {
    const source = ts.createSourceFile(filename, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    function visit(node) {
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        if (node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier)) {
          verify(filename, node.moduleSpecifier.text);
        }
      } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)
        && ts.isStringLiteralLike(node.argument.literal)) {
        verify(filename, node.argument.literal.text);
      } else if (ts.isCallExpression(node)) {
        const dynamicImport = node.expression.kind === ts.SyntaxKind.ImportKeyword;
        const lazyGlob = node.expression.getText(source) === "import.meta.glob";
        if (dynamicImport || lazyGlob) {
          const argument = node.arguments[0];
          const paths = argument && ts.isArrayLiteralExpression(argument) ? argument.elements : [argument];
          for (const item of paths) {
            if (item && ts.isStringLiteralLike(item)) verify(filename, item.text);
          }
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  for (const filename of filesIn(path.join(root, "src"))) {
    if (!/\.(?:ts|js|vue)$/.test(filename)) continue;
    const content = fs.readFileSync(filename, "utf8");
    if (filename.endsWith(".vue")) {
      const { descriptor, errors } = parse(content, { filename });
      assert.deepEqual(errors, [], filename);
      for (const script of [descriptor.script, descriptor.scriptSetup]) {
        if (script) inspectScript(filename, script.content);
      }
      for (const style of descriptor.styles) {
        if (style.src) verify(filename, style.src);
      }
    } else {
      inspectScript(filename, content);
    }
  }
  assert.deepEqual(failures, []);
  assert.ok(checked > 500, `Expected to check the full source tree, checked ${checked} paths`);
});
