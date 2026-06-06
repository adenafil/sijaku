export interface OptimizationMasterDataSummary {
  courses: number;
  lecturers: number;
  rooms: number;
  courseLecturers: number;
  courseRooms: number;
}

type OptimizationMasterDataInput = {
  courses: Array<Record<string, unknown> & {
    lecturers?: unknown[];
    rooms?: unknown[];
  }>;
  lecturers: unknown[];
  rooms: unknown[];
};

export function summarizeOptimizationMasterData(
  data: OptimizationMasterDataInput,
): OptimizationMasterDataSummary {
  return {
    courses: data.courses.length,
    lecturers: data.lecturers.length,
    rooms: data.rooms.length,
    courseLecturers: data.courses.reduce(
      (total, course) => total + (course.lecturers?.length ?? 0),
      0,
    ),
    courseRooms: data.courses.reduce(
      (total, course) => total + (course.rooms?.length ?? 0),
      0,
    ),
  };
}

export function hasOptimizationMasterData(
  summary: OptimizationMasterDataSummary,
): boolean {
  return (
    summary.courses > 0 &&
    summary.lecturers > 0 &&
    summary.rooms > 0 &&
    summary.courseLecturers > 0
  );
}

export function buildOptimizationMasterDataUnavailableMessage(
  summary: OptimizationMasterDataSummary,
): string {
  return `Master data unavailable for optimization: courses=${summary.courses}, lecturers=${summary.lecturers}, rooms=${summary.rooms}, courseLecturers=${summary.courseLecturers}, courseRooms=${summary.courseRooms}`;
}
