/**
 * The items of the pages asked for so far. One added or moved between two requests shifts the
 * pages, and an item may come in both: it stands where the later page has it.
 */
export function itemsOf<Item extends { id: string }>(pages: Item[][]): Item[] {
  const items = new Map<string, Item>();
  for (const item of pages.flat()) {
    items.delete(item.id);
    items.set(item.id, item);
  }
  return [...items.values()];
}
