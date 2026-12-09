export const studentCourses = [
  { slug: 'full-stack', name: 'Full Stack Development', label: 'WEB DEVELOPMENT', description: 'Build complete web applications, from foundations to deployment.', icon: 'code' },
  { slug: 'full-stack-ai', name: 'Full Stack + AI, ML & DL', label: 'AI & DEVELOPMENT', description: 'Combine full stack engineering with applied AI and machine learning.', icon: 'brain' },
  { slug: 'full-stack-fabric-power-bi', name: 'Full Stack + Fabric + Power BI', label: 'DATA & DEVELOPMENT', description: 'Turn application data into useful insights and dashboards.', icon: 'chart' },
  { slug: 'forward-deployed-engineer', name: 'Forward Deployed Engineer', label: 'PRODUCT ENGINEERING', description: 'Design and deliver solutions for real customer needs.', icon: 'briefcase' },
] as const;

export const studentCourseName = (slug: string) => studentCourses.find(course => course.slug === slug)?.name || slug;
export const studentRecordingUrl = (id?: number) => `/dashboard/student/recordings${id ? `?lesson=${id}` : ''}`;
export const studentCourseProgress = (slug: string, recordings: Array<{ courseSlug: string; completed?: boolean | number }>, assignments: Array<{ courseSlug: string; status?: string | null }>) => {
  const courseRecordings = recordings.filter(item => item.courseSlug === slug);
  const courseTasks = assignments.filter(item => item.courseSlug === slug);
  const total = courseRecordings.length + courseTasks.length;
  const completed = courseRecordings.filter(item => Boolean(item.completed)).length + courseTasks.filter(item => item.status === 'COMPLETED').length;
  return { total, completed, remaining: total - completed, percent: total ? Math.round(completed / total * 100) : 0, recordings: courseRecordings.length, tasks: courseTasks.length };
};
