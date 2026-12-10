const tailwindcss = require('tailwindcss');
const autoprefixer = require('autoprefixer');
const themeColors = require('./scripts/helpers/hd-theme-colors.cjs');

module.exports = { plugins: [tailwindcss(), themeColors(), autoprefixer()] };
