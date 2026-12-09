/** Deterministic UUID-shaped ids: 00000000-0000-4000-8000-000000000001, ...002, ... */
export function createSequentialIds(): () => string {
  let n = 0;
  return () => {
    n += 1;
    return `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
  };
}
