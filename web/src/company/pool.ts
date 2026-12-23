/** Come Promise.allSettled, ma con al massimo `size` richieste aperte insieme. */
export async function settleInPool<T, R>(items: T[], size: number, run: (item: T) => Promise<R>): Promise<PromiseSettledResult<R>[]> {
  const out: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      [out[i]] = await Promise.allSettled([run(items[i]!)]);
    }
  }));
  return out;
}
