import type { SymbolName } from '@/components/Icon';
import type { TypeKey } from '@/constants/Colors';

export const TYPE_META: Record<TypeKey, { label: string; plural: string; symbol: SymbolName; fallback: string }> = {
  dinner: { label: 'Dinner', plural: 'Dinners', symbol: 'fork.knife', fallback: '🍽️' },
  drink: { label: 'Drinks', plural: 'Drinks', symbol: 'wineglass', fallback: '🍷' },
  run: { label: 'Run', plural: 'Runs', symbol: 'figure.run', fallback: '🏃' },
  brunch: { label: 'Brunch', plural: 'Brunches', symbol: 'cup.and.saucer', fallback: '☕️' },
  other: { label: 'Event', plural: 'Events', symbol: 'sparkles', fallback: '✨' },
};

/** Types from the API are free text (already lowercased). Unknown ones get the neutral style. */
export function toTypeKey(type: string): TypeKey {
  return type in TYPE_META ? (type as TypeKey) : 'other';
}
