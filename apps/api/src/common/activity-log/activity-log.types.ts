export type SupportedActivityResource = 'courses' | 'lecturers' | 'rooms';
export type ActivityActionKind = 'create' | 'update' | 'delete';

export type CourseActivitySnapshot = {
  id: string;
  code?: string | null;
  name?: string | null;
  kelas?: string | null;
  sks?: number | null;
  prodi?: { id?: string; code?: string; name?: string | null } | null;
  lecturers?: Array<{
    lecturer: { id?: string; code?: string | null; name?: string | null };
  }>;
};

export type LecturerActivitySnapshot = {
  id: string;
  code?: string | null;
  name?: string | null;
  preferredRoom?: string | null;
  maxDailyPeriods?: number | null;
  prodi?: { id?: string; code?: string; name?: string | null } | null;
};

export type RoomActivitySnapshot = {
  id: string;
  code?: string | null;
  name?: string | null;
  location?: string | null;
  type?: string | null;
  capacity?: number | null;
};

export type ActivityBeforeSnapshot =
  | CourseActivitySnapshot
  | LecturerActivitySnapshot
  | RoomActivitySnapshot
  | null;
