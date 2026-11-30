// Store each cell in its own Firestore field so concurrent edits to different
// cells also merge in the REST fallback and the local cache.
const prefix = 'todayPriceCell_';
const toFieldPart = (value) => Array.from(value, letter => letter.codePointAt(0).toString(16)).join('_');

export const todayPriceCellKey = (groupKey, columnKey) => prefix + toFieldPart(groupKey) + '__' + toFieldPart(columnKey);
export const isTodayPriceCellField = (key) => key.startsWith(prefix);

export function applyTodayPriceCellOverrides(groups, columns, config) {
  if (!Object.keys(config).some(isTodayPriceCellField)) return groups;

  return groups.map(group => ({
    ...group,
    cells: group.cells.map((cell, index) => {
      const key = todayPriceCellKey(group.groupKey, columns[index].key);
      if (!Object.hasOwn(config, key)) return cell;
      const override = config[key];
      const price = override?.price;
      const overridePrice = Number.isSafeInteger(price) && price > 0 ? price : null;
      const hidden = override?.hidden === true;
      return {
        ...cell,
        automaticPrice: cell.price,
        overridePrice,
        hidden,
        price: hidden ? 0 : overridePrice ?? cell.price,
      };
    }),
  }));
}
