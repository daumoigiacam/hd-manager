import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { jsxAttribute, jsxLiteral, parseJsx, walkJsxTree } from '../../../../../scripts/design/jsx.mjs';

const canonicalSource = fileURLToPath(new URL('../../src/', import.meta.url)).replaceAll('\\', '/');
const primitiveSource = canonicalSource + 'design-system/HDPrimitives.jsx';
const nativePrimitives = new Map([
  ['header', 'Header'], ['footer', 'Footer'], ['nav', 'Navigation'], ['main', 'Main'],
  ['button', 'Button'], ['input', 'Input'], ['select', 'Select'], ['textarea', 'Textarea'],
]);

function sharedPrimitive(opening) {
  const tag = opening.name.name;
  const role = jsxLiteral(jsxAttribute(opening, 'role'));
  const classes = jsxLiteral(jsxAttribute(opening, 'className'));
  if (tag === 'button') {
    if (role === 'tab') return 'Tab';
    if (/\b[\w-]*(?:chip|pill)\b/.test(classes)) return 'Chip';
  }
  if (nativePrimitives.has(tag)) return nativePrimitives.get(tag);
  if (tag === 'dialog' || role === 'dialog' || role === 'alertdialog') return 'Dialog';
  if (role === 'status' || role === 'alert') return 'Status';
  if (['article', 'section', 'div'].includes(tag) && /\b[\w-]*(?:card|sheet)\b/.test(classes)) return 'Surface';
  return null;
}

export function designChrome() {
  return {
    name: 'hd-shared-design-primitives',
    enforce: 'pre',
    transform(code, id) {
      const file = id.replaceAll('\\', '/');
      if (!file.startsWith(canonicalSource) || !/\.[jt]sx$/.test(file) || file === primitiveSource) return;
      const edits = [];
      walkJsxTree(parseJsx(code, file), node => {
        if (node.type !== 'JSXElement' || node.openingElement.name.type !== 'JSXIdentifier') return;
        const { openingElement, closingElement } = node;
        const primitive = sharedPrimitive(openingElement);
        if (!primitive) return;
        const tag = '__HDManagerUI.' + primitive;
        const keepTag = ['Dialog', 'Status', 'Surface'].includes(primitive);
        edits.push({
          start: openingElement.name.start,
          end: openingElement.name.end,
          text: tag + (keepTag ? ' as="' + openingElement.name.name + '"' : ''),
        });
        if (closingElement) edits.push({ start: closingElement.name.start, end: closingElement.name.end, text: tag });
      });
      if (edits.length === 0) return;
      for (const edit of edits.sort((a, b) => b.start - a.start)) {
        code = code.slice(0, edit.start) + edit.text + code.slice(edit.end);
      }
      // Import follows the original declarations to preserve directive prologues.
      return { code: code + '\nimport { HDUI as __HDManagerUI } from ' + JSON.stringify(primitiveSource) + ';\n', map: null };
    },
  };
}

export function designGate() {
  const checker = fileURLToPath(new URL('../../../../../scripts/check-design', import.meta.url));
  return {
    name: 'hd-design-build-gate',
    apply: 'build',
    buildStart() {
      const check = spawnSync(process.execPath, [checker], { encoding: 'utf8', windowsHide: true });
      if (check.error) this.error(check.error.message);
      if (check.status !== 0) this.error((check.stdout || '') + (check.stderr || ''));
      console.log(check.stdout.trim());
    },
  };
}
