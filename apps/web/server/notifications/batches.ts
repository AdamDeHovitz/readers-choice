/** Ids to delete go in the URL, which has a length limit. */
const DELETE_BATCH = 100;

/** Split what a delete's `in()` lists, so each request's URL stays short. */
export function deleteBatches(ids: string[]): string[][] {
  const batches: string[][] = [];
  for (let i = 0; i < ids.length; i += DELETE_BATCH) {
    batches.push(ids.slice(i, i + DELETE_BATCH));
  }
  return batches;
}
