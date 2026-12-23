export type FacetValue = { value: string; label: string; count: number }

/**
 * Every reference option with its count in the current results (0 when none), plus any counted
 * value the reference does not know (an archive record's own program label, say). Options with
 * results come first, most results first; the rest keep the reference order.
 */
export function withCounts(
  reference: Array<{ value: string; label: string }>,
  counted: Array<FacetValue>
): Array<FacetValue> {
  const counts = new Map(counted.map((c) => [c.value, c]))
  const known = new Set(reference.map((r) => r.value))
  const all = [
    ...reference.map((r) => ({ ...r, count: counts.get(r.value)?.count ?? 0 })),
    ...counted.filter((c) => !known.has(c.value)),
  ]
  return [
    ...all.filter((o) => o.count > 0).sort((a, b) => b.count - a.count),
    ...all.filter((o) => o.count === 0),
  ]
}
