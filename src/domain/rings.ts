/** Anelli della settimana: frazione fatta su prevista, tra 0 e 1. */
export function ringFraction(done: number, planned: number): number {
  if (!(planned > 0) || !(done > 0)) return 0;
  return Math.min(1, done / planned);
}
