// The three ways a vote can count. The keys match `choice` and `myVote.status` in section 6 of
// ../liquid-democracy-server/docs/api-contract.md. Each has one colour, the same everywhere.
export const VOTES = {
  FOR: { label: 'בעד', dot: 'bg-emerald', stroke: 'stroke-emerald' },
  AGAINST: { label: 'נגד', dot: 'bg-rose', stroke: 'stroke-rose' },
  NOT_COUNTED: { label: 'טרם נספרו', dot: 'bg-uncounted', stroke: 'stroke-uncounted' },
}
