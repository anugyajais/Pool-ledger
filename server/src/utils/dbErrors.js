/** True when MongoDB refused a write because a unique index already holds that value. */
export function isDuplicateKeyError(err) {
  return err?.code === 11000;
}
