import { parse } from '@babel/parser';

export function parseJsx(source, file) {
  return parse(source, {
    sourceType: 'unambiguous',
    sourceFilename: file,
    plugins: ['jsx', ...(/\.tsx?$/.test(file) ? ['typescript'] : [])],
  });
}

export function walkJsxTree(node, visit, parent = null) {
  if (!node || typeof node.type !== 'string') return;
  visit(node, parent);
  for (const [key, value] of Object.entries(node)) {
    if (['loc', 'start', 'end', 'extra', 'leadingComments', 'innerComments', 'trailingComments'].includes(key)) continue;
    if (Array.isArray(value)) {
      for (const child of value) walkJsxTree(child, visit, node);
    } else {
      walkJsxTree(value, visit, node);
    }
  }
}

export function jsxAttribute(element, name) {
  return element.attributes.find(attribute => attribute.type === 'JSXAttribute' && attribute.name.name === name);
}

export function jsxLiteral(attribute) {
  const value = attribute?.value;
  if (value?.type === 'StringLiteral') return value.value;
  if (value?.expression?.type === 'StringLiteral') return value.expression.value;
  return '';
}

export function jsxName(element) {
  const name = element.name;
  if (name.type === 'JSXMemberExpression') return name.object.name + '.' + name.property.name;
  return name.name;
}
