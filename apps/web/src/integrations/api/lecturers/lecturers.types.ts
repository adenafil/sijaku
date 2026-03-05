export interface Lecturer {
  id: string;
  code: string;
  name: string;
  prodiId: string;
  nidn?: string | null;
  transitTime: number;
  maxDailyPeriods: number;
  preferredRoom: string | null;
  createdAt: Date;
  updatedAt: Date;
  programStudi?: {
    id: string;
    name: string;
    code: string;
  };
  courses?: Array<{
    id: string;
    course: {
      id: string;
      code: string;
      name: string;
    };
    lecturerType: string;
  }>;
  researchDays?: Array<{
    id: string;
    day: string;
  }>;
  preferredTimes?: Array<{
    id: string;
    day: string;
    startTime: string;
    endTime: string;
    priority: number;
  }>;
}

export interface CreateLecturerDto {
  code: string;
  name: string;
  prodiId: string;
  transitTime?: number;
  maxDailyPeriods?: number;
  preferredRoom?: string;
}

export interface UpdateLecturerDto {
  code?: string;
  name?: string;
  prodiId?: string;
  transitTime?: number;
  maxDailyPeriods?: number;
  preferredRoom?: string;
}

export interface AddResearchDayDto {
  day: string;
}

export interface AddPreferredTimeDto {
  day: string;
  startTime: string;
  endTime: string;
  priority?: number;
}
