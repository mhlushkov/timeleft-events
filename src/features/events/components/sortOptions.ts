import type { MaterialIconName, SymbolName } from '@/components/Icon';

import type { SortKey } from '../types';

export interface SortMenuProps {
  sort: SortKey;
  /** Called only when the user picks a different sort; it applies straight away. */
  onChange: (sort: SortKey) => void;
}

export const SORT_OPTIONS: readonly { key: SortKey; label: string; symbol: SymbolName; fallback: MaterialIconName }[] = [
  { key: 'date', label: 'Soonest', symbol: 'clock', fallback: 'schedule' },
  { key: 'spotsLeft', label: 'Most spots', symbol: 'person.2', fallback: 'group' },
  { key: 'popularity', label: 'Most popular', symbol: 'flame', fallback: 'local-fire-department' },
];

export const sortLabel = (sort: SortKey): string => SORT_OPTIONS.find((o) => o.key === sort)?.label ?? 'Soonest';
