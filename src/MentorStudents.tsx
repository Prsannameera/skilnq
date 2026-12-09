import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api } from './api';
import { studentCourseName } from './learningCatalog';

type Enrollment = { studentId: number; fullName: string; email: string; courseSlug: string; enrolledAt: string };
const studentsPath = '/dashboard/mentor/students';

export default function MentorStudents() {
  const selectedId = new URLSearchParams(window.location.search).get('student');
  const [enrollments, setEnrollments] = useState<Enrollment[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    api<{ enrollments: Enrollment[] }>('/learning/assigned-students', { signal: controller.signal })
      .then(result => setEnrollments(result.enrollments))
      .catch(failure => {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Could not load assigned students.');
      });
    return () => controller.abort();
  }, []);

  const students = new Map<number, Enrollment[]>();
  for (const item of enrollments ?? []) {
    const courses = students.get(item.studentId) ?? [];
    courses.push(item);
    students.set(item.studentId, courses);
  }
  const selectedCourses = students.get(Number(selectedId));
  const selected = selectedCourses?.[0];

  return <div className="dash-content">
    <div className="dash-page-heading">
      <h1>{selected?.fullName ?? (selectedId ? 'Student details' : 'Assigned students')}</h1>
      {selected && <p>{selected.email}</p>}
    </div>
    <section className="dash-panel">
      {error ? <p role="alert">{error}</p> : !enrollments ? <p role="status">Loading assigned students…</p> :
        selectedId ? selectedCourses ? <>
          <h2>Assigned courses</h2>
          {selectedCourses.map(course => <div className="dash-list-row" key={course.courseSlug}>
            <span><b>{studentCourseName(course.courseSlug)}</b><br/><small>Enrolled {new Date(course.enrolledAt).toLocaleDateString('en-IN')}</small></span>
          </div>)}
        </> : <p>This student isn’t assigned to you.</p> : students.size ? [...students.values()].map(([student, ...otherCourses]) =>
          <a className="dash-list-row dash-student-link" key={student.studentId} href={`${studentsPath}?student=${student.studentId}`}>
            <span><b>{student.fullName}</b><br/><small>{student.email} · {otherCourses.length + 1} assigned course{otherCourses.length ? 's' : ''}</small></span>
            <ArrowRight size={17} aria-hidden="true"/>
          </a>
        ) : <p>No students have been assigned to you yet.</p>}
    </section>
  </div>;
}
