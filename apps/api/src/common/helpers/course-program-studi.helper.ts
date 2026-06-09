type CourseClassLike = {
  prodiId?: string;
  prodi?: {
    id?: string;
    code?: string;
    name?: string | null;
  } | null;
};

export function getCourseProgramStudis(course: { courseClasses?: CourseClassLike[] | null }) {
  const seen = new Set<string>();

  return (course.courseClasses ?? []).flatMap((courseClass) => {
    const prodi = courseClass.prodi;
    const key = prodi?.id ?? courseClass.prodiId ?? prodi?.code ?? prodi?.name ?? '';
    if (!prodi || !key || seen.has(key)) {
      return [];
    }

    seen.add(key);
    return [prodi];
  });
}

export function getCourseProgramStudiLabel(course: { courseClasses?: CourseClassLike[] | null }) {
  return getCourseProgramStudis(course)
    .map((prodi) => prodi.name ?? '')
    .filter((name) => name.length > 0)
    .join(', ');
}

export function getPrimaryCourseProgramStudi(course: { courseClasses?: CourseClassLike[] | null }) {
  return getCourseProgramStudis(course)[0] ?? null;
}
