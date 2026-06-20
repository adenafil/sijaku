export type ScheduleEditSaveResult =
  | { ok: true; warning?: string }
  | { ok: false; error: string }
