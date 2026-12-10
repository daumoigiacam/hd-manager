import { readFileSync, writeFileSync } from 'node:fs';

export function nativeThemeValues() {
  const source = readFileSync(new URL('../../hd-theme/web/hd-theme.css', import.meta.url), 'utf8');
  const colors = Object.fromEntries([...source.matchAll(/--hd-([\w-]+): (#[\da-f]{6});/gi)].map(([, name, hex]) => [
    name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()),
    hex,
  ]));
  for (const required of ['page', 'surface', 'field', 'line', 'inputLine', 'ink', 'muted', 'primary', 'tint', 'red', 'redBg', 'amber']) {
    if (!colors[required]) throw Error('Missing native theme token ' + required);
  }
  return colors;
}

export const nativeThemeFile = new URL('../../ios-expo/hd-colors.generated.json', import.meta.url);
export const nativeThemeJson = () => JSON.stringify(nativeThemeValues(), null, 2) + '\n';
if (process.argv[1]?.endsWith('generate-native-colors.mjs')) writeFileSync(nativeThemeFile, nativeThemeJson());
