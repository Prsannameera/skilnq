import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, BookOpen, BrainCircuit, BriefcaseBusiness, ChartNoAxesCombined, CheckCircle2, CirclePlay, ClipboardCheck, Code2, Play, X } from 'lucide-react';
import EnquiryForm from './EnquiryForm';
import { studentCourses, studentCourseProgress, studentRecordingUrl } from './learningCatalog';
import './StudentCourses.css';

type Recording = { id: number; title: string; courseSlug: string; completed?: boolean | number };
type Task = { id: number; title: string; courseSlug: string; status?: string | null };
type Enrollment = { courseSlug: string };

const iconFor = (icon: string) => icon === 'brain' ? BrainCircuit : icon === 'chart' ? ChartNoAxesCombined : icon === 'briefcase' ? BriefcaseBusiness : Code2;

export default function StudentCourses({ user, enrollments, recordings, assignments }: {
  user: { fullName: string; email: string };
  enrollments: Enrollment[];
  recordings: Recording[];
  assignments: Task[];
}) {
  const [requestSlug, setRequestSlug] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState(() => new URLSearchParams(window.location.search).get('course') || '');
  const reduceMotion = useReducedMotion();
  const enrolled = new Set(enrollments.map(item => item.courseSlug));
  const activeSlug = enrolled.has(selectedSlug) ? selectedSlug : enrollments[0]?.courseSlug;
  const selectedCourse = studentCourses.find(item => item.slug === activeSlug);
  const requestedCourse = studentCourses.find(item => item.slug === requestSlug);
  const enrolledCourses = studentCourses.filter(item => enrolled.has(item.slug));
  const moreCourses = studentCourses.filter(item => !enrolled.has(item.slug));
  const selectedProgress = activeSlug ? studentCourseProgress(activeSlug, recordings, assignments) : null;

  useEffect(() => {
    if (!requestSlug) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setRequestSlug(null); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [requestSlug]);

  return <div className="dash-content student-courses-page"><div className="dash-page-heading"><span className="dash-kicker">YOUR LEARNING PATHS</span><h1>My <em>courses.</em></h1><p>Keep learning in your enrolled courses and explore what you can study next.</p></div>
    <section className="student-catalog-section"><div id="enrolled-courses" className="student-catalog-heading"><div><span className="dash-kicker">IN PROGRESS</span><h2>Enrolled courses <span>{enrolledCourses.length}</span></h2></div></div>
      {enrolledCourses.length ? <div className="student-catalog-grid">{enrolledCourses.map(course => { const Icon = iconFor(course.icon); const progress = studentCourseProgress(course.slug, recordings, assignments); return <article className={`student-catalog-card is-enrolled ${activeSlug === course.slug ? 'is-selected' : ''}`} key={course.slug}><div className="student-catalog-card-top"><span className="student-catalog-icon"><Icon size={28}/></span><span className="student-catalog-badge"><CheckCircle2 size={14}/> Enrolled</span></div><small>{course.label}</small><h3>{course.name}</h3><p>{course.description}</p><div className="student-catalog-progress"><div><span>{progress.total ? `${progress.completed} of ${progress.total} activities complete` : 'Activities coming soon'}</span><strong>{progress.total ? `${progress.percent}%` : 'NEW'}</strong></div><i><i style={{width:`${progress.percent}%`}}/></i></div><div className="student-catalog-actions"><a href="#course-detail" onClick={() => setSelectedSlug(course.slug)}>View details <ArrowRight size={16}/></a><a href={studentRecordingUrl()}>Continue learning <Play size={15}/></a></div></article>; })}</div> : <div className="dash-panel student-catalog-empty"><BookOpen size={29}/><h3>No enrolled courses yet</h3><p>When your enrollment is confirmed, your course will move here.</p></div>}
    </section>

    {selectedCourse && selectedProgress && <section id="course-detail" className="dash-panel student-course-detail"><a className="dash-text-link" href="#enrolled-courses">← Back to enrolled courses</a><div className="student-course-detail-intro"><div><span className="dash-kicker">YOUR COURSE</span><h2>{selectedCourse.name}</h2><p>{selectedCourse.description}</p></div><span className="student-catalog-badge"><CheckCircle2 size={14}/> Enrolled</span></div><div className="student-course-detail-stats"><span><strong>{selectedProgress.percent}%</strong><small>Available activities complete</small></span><span><strong>{selectedProgress.completed}</strong><small>Completed</small></span><span><strong>{selectedProgress.remaining}</strong><small>Remaining</small></span><span><strong>{selectedProgress.recordings}</strong><small>Recorded classes</small></span></div><p className="student-course-progress-note">Progress includes recordings you mark complete and assignments your mentor approves.</p><div className="student-course-detail-links"><div><h3><CirclePlay size={18}/> Recorded classes</h3>{recordings.filter(item => item.courseSlug === selectedCourse.slug).slice(0,3).map(item => <a href={studentRecordingUrl(item.id)} key={item.id}><span>{item.completed ? <CheckCircle2 size={16}/> : <Play size={16}/>}</span>{item.title}<ArrowRight size={15}/></a>)}{!selectedProgress.recordings && <p>Recordings from your mentor will appear here.</p>}</div><div><h3><ClipboardCheck size={18}/> Assignments</h3>{assignments.filter(item => item.courseSlug === selectedCourse.slug).slice(0,3).map(item => <a href="/dashboard/student/assignments" key={item.id}><span>{item.status === 'COMPLETED' ? <CheckCircle2 size={16}/> : <ClipboardCheck size={16}/>}</span>{item.title}<ArrowRight size={15}/></a>)}{!selectedProgress.tasks && <p>Tasks from your mentor will appear here.</p>}</div></div></section>}

    <section className="student-catalog-section student-more-courses"><div className="student-catalog-heading"><div><span className="dash-kicker">EXPLORE MORE</span><h2>More SkilnQ courses <span>{moreCourses.length}</span></h2></div></div><div className="student-catalog-grid">{moreCourses.map(course => { const Icon = iconFor(course.icon); return <article className="student-catalog-card" key={course.slug}><div className="student-catalog-card-top"><span className="student-catalog-icon"><Icon size={28}/></span><span className="student-catalog-available">OPEN FOR ENQUIRIES</span></div><small>{course.label}</small><h3>{course.name}</h3><p>{course.description}</p><div className="student-catalog-actions">    <button type="button" onClick={() => setRequestSlug(course.slug)}>Apply now <ArrowRight size={16}/></button></div></article>; })}</div></section>

    <AnimatePresence>{requestedCourse && <motion.div className="student-enroll-backdrop" role="presentation" initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduceMotion ? undefined : { opacity: 0 }} onMouseDown={event => { if (event.target === event.currentTarget) setRequestSlug(null); }}><motion.section className="student-enroll-modal" role="dialog" aria-modal="true" aria-labelledby="student-enroll-title" initial={reduceMotion ? false : { opacity: 0, y: 18, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduceMotion ? undefined : { opacity: 0, y: 12, scale: .98 }} transition={{ duration: .22 }}><button type="button" className="student-enroll-close" onClick={() => setRequestSlug(null)} aria-label="Close enrollment enquiry"><X size={19}/></button><span className="dash-kicker">ENROLLMENT ENQUIRY</span><h2 id="student-enroll-title">Start {requestedCourse.name}.</h2><p>Send your details and our training team will contact you about enrollment. Course access begins after enrollment is confirmed.</p><EnquiryForm key={requestedCourse.slug} courseSlug={requestedCourse.slug} courseTitle={requestedCourse.name} source="student-dashboard" initialName={user.fullName} initialEmail={user.email}/></motion.section></motion.div>}</AnimatePresence>
  </div>;
}
