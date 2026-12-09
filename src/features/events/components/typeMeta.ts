import type { MaterialIconName, SymbolName } from '@/components/Icon';
import type { TypeKey } from '@/constants/Colors';

export const TYPE_META: Record<TypeKey, { label: string; plural: string; symbol: SymbolName; fallback: MaterialIconName }> = {
  dinner: { label: 'Dinner', plural: 'Dinners', symbol: 'fork.knife', fallback: 'restaurant' },
  drink: { label: 'Drinks', plural: 'Drinks', symbol: 'wineglass', fallback: 'wine-bar' },
  run: { label: 'Run', plural: 'Runs', symbol: 'figure.run', fallback: 'directions-run' },
  brunch: { label: 'Brunch', plural: 'Brunches', symbol: 'cup.and.saucer', fallback: 'free-breakfast' },
  other: { label: 'Event', plural: 'Events', symbol: 'sparkles', fallback: 'auto-awesome' },
};

/** Types from the API are free text (already lowercased). Unknown ones get the neutral style. */
export function toTypeKey(type: string): TypeKey {
  return type in TYPE_META ? (type as TypeKey) : 'other';
}
