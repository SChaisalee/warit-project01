// Where "เรียนต่อ" on the course map leads.

/** The lesson a student opened last, and when (ms). */
export type LastOpened = { id: string; at: number };

// Leaving a lesson saves its video position a moment after the next one opens,
// so another record must be newer than this device's by more than that to win.
const SLACK_MS = 5000;

/** This device's record, unless another device has clearly been used since. */
export function newerOpened(local: LastOpened | null, server: LastOpened | null): LastOpened | null {
  if (!local || !server) return local ?? server;
  return server.at > local.at + SLACK_MS ? server : local;
}

/**
 * Index of the lesson to continue with: the last opened one, or once that is
 * finished the next unfinished after it, else the first unfinished in the
 * course. null = everything is finished.
 */
export function resumeIndex(
  lessons: { id: string }[],
  completed: Record<string, true>,
  last: LastOpened | null
): number | null {
  const open = (i: number) => !completed[lessons[i].id];
  const from = last ? lessons.findIndex((l) => l.id === last.id) : -1;
  for (let i = Math.max(from, 0); i < lessons.length; i++) if (open(i)) return i;
  for (let i = 0; i < from; i++) if (open(i)) return i;
  return null;
}
