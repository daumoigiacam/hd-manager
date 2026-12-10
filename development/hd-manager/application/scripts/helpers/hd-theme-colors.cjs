
/* Translate the legacy component and Tailwind colors at build time. SVG files,
   raster assets and generated documents retain their own palettes. */
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const referenceFile = join(__dirname, '../../../../../hd-theme/web/hd-theme.css');
const referenceCss = readFileSync(referenceFile, 'utf8');
const palette = new Map([...referenceCss.matchAll(/--hd-([\w-]+): #([\da-f]{6});/gi)]
  .map(([, name, hex]) => [hex.match(/../g).map(channel => parseInt(channel, 16)).join(' '), name]));
const channelsByName = new Map([...palette].map(([channels, name]) => [name, channels]));
// Legacy information tokens keep their meaning and use the light green theme.
const informationAliases = {blue: 'green-text', 'blue-bg': 'tint'};
for (const [alias, token] of Object.entries(informationAliases)) {
  channelsByName.set(alias, channelsByName.get(token));
}

const colorPattern = /url\([^)]*\)|#[\da-f]{8}\b|#[\da-f]{6}\b|#[\da-f]{4}\b|#[\da-f]{3}\b|\brgba?\(\s*\d+[^)]*\)/gi;

function readColor(value) {
  if (value.startsWith('#')) {
    let hex = value.slice(1);
    if (hex.length < 5) hex = [...hex].map(letter => letter.repeat(2)).join('');
    const [red, green, blue, alpha] = hex.match(/../g).map(channel => parseInt(channel, 16));
    return [red, green, blue, alpha === undefined ? '' : String(Number((alpha / 255).toFixed(4)))];
  }
  const channels = value.slice(value.indexOf('(') + 1, -1).trim().split(/[\s,/]+/);
  if (!/^\d+$/.test(channels[0]) || channels.slice(0, 3).some(channel => !/^\d+$/.test(channel))) return null;
  return [...channels.slice(0, 3).map(Number), channels[3] || ''];
}

function tokenForColor([red, green, blue], property, selector) {
  const high = Math.max(red, green, blue);
  const low = Math.min(red, green, blue);
  const chroma = high - low;
  const lightness = (high + low) / 2;
  const isText = /^(?:color|fill|stroke|placeholder-color)$|(?:^|-)(?:ink|text|muted|hint|fg|on-primary)(?:-|$)/.test(property);
  const isBorder = /border|outline|ring|divider|(?:^|-)(?:line|edge)(?:-|$)/.test(property);
  const isGray = chroma <= 18;
  const isRed = red === high && green < red * .68;
  const isAmber = red === high && blue < green * .79;
  const isBlue = blue >= green && blue > red + 18;
  const isInfo = /(?:info|pending-delivery|in-transit|sky|cyan|leave|transit|trial|processing)/i.test(selector + ' ' + property);
  const isPage = /(?:root|html|body|app-shell|workspace|(?:^|[-.])page)(?:\s*[,.#:[{]|\s*$)/i.test(selector)
    || /canvas|(?:^|-)(?:page|bg|background)$/.test(property);
  const isField = /(?:^|[-. :])(?:input|field|select|textarea|search)(?:[.:[\s-]|$)/i.test(selector) || /(?:field|input)/.test(property);

  const exactToken = palette.get([red, green, blue].join(' '));
  if (exactToken && (!isText || !exactToken.endsWith('-bg'))) return exactToken;
  if (/placeholder|hint/.test(selector + ' ' + property) && isText) return 'hint';
  if (/shadow|overlay|scrim/.test(property)) return 'ink';
  if (isBorder) {
    if (lightness < 155 && !isGray) return isRed ? 'red' : isAmber ? 'amber' : 'primary';
    return isField ? 'input-line' : 'line';
  }
  if (isText) {
    if (isGray || lightness < 36 || (isBlue && chroma <= 40)) return lightness < 66 ? 'ink' : 'muted';
    if (isRed) return 'red';
    if (isAmber) return 'amber';
    if (isBlue) return isInfo ? 'blue' : 'primary';
    if (green >= red && green >= blue) return lightness > 180 ? 'muted' : 'green-text';
    return 'muted';
  }
  if (lightness > 246) return isField ? 'field' : isPage ? 'page' : 'surface';
  if (lightness >= 184) {
    if (isRed || (red === high && blue >= green && red - green > 12)) return 'red-bg';
    if (isAmber || (red === high && green > blue + 12)) return 'amber-bg';
    if (isInfo && isBlue) return 'blue-bg';
    if (isPage) return 'page';
    if (isField) return 'field';
    return chroma >= 15 ? 'tint' : 'line';
  }
  if (isRed) return 'red';
  if (isAmber) return 'amber';
  if (isInfo && isBlue) return 'blue';
  return 'primary';
}

function themeColors() {
  return {
    postcssPlugin: 'hd-theme-colors',
    OnceExit(root, { result }) {
      const file = (result.opts.from || '').replaceAll('\\', '/');
      if (!file.includes('/src/')) return;
      if (file.endsWith('/src/design-system/hd-theme.css')) {
        const tokens = root.nodes.find(node => node.type === 'rule' && node.selector === ':root');
        if (!tokens) throw Error('HD Manager theme root is missing');
        tokens.prepend(...[...channelsByName].map(([name, channels]) => ({
          prop: '--hd-' + name + '-rgb',
          value: channels,
        })));
        result.messages.push({type: 'dependency', plugin: 'hd-theme-colors', file: referenceFile, parent: file});
        return;
      }
      root.walkDecls(declaration => {
        if (/^(?:-webkit-)?backdrop-filter$/.test(declaration.prop)) {
          declaration.value = 'none';
          return;
        }
        if (!/[#(]/.test(declaration.value)) return;
        const selector = declaration.parent.selector || '';
        if (/(?:qr-code|qr-canvas|bank-brand|brand-logo)/i.test(selector)) return;
        for (let parent = declaration.parent; parent; parent = parent.parent) {
          if (parent.name === 'media' && /\bprint\b/.test(parent.params)) return;
        }
        declaration.value = declaration.value.replace(colorPattern, value => {
          if (/^url\(/i.test(value)) return value;
          const channels = readColor(value);
          if (!channels) return value;
          const token = tokenForColor(channels, declaration.prop, selector);
          const alpha = channels[3];
          return alpha && alpha !== '1'
            ? 'rgb(var(--hd-' + token + '-rgb) / ' + alpha + ')'
            : 'rgb(var(--hd-' + token + '-rgb))';
        });
      });
    },
  };
}

module.exports = themeColors;
