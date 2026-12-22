// Serialise saves, coalescing intermediate edits. Never retry against a newer revision.
export function writer(revision, send, status) {
  let pending = null,
    running = null,
    conflict = false;
  async function drain() {
    while (pending !== null && !conflict) {
      const snapshot = pending;
      status("saving");
      try {
        const row = await send(snapshot, revision);
        if (!row) {
          conflict = true;
          status("conflict");
          return;
        }
        revision = row.revision;
        if (snapshot === pending) pending = null;
      } catch {
        status("error");
        return;
      }
    }
    if (!conflict) status("saved");
  }
  function flush() {
    if (!running)
      running = drain().finally(() => {
        running = null;
      });
    return running;
  }
  return {
    save(value) {
      pending = value;
      return flush();
    },
    flush,
    dirty: () => pending !== null,
  };
}
