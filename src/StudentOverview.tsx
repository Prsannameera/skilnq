import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, CirclePlay, ClipboardCheck, Code2, ExternalLink, Play } from 'lucide-react';
import { studentCourseName, studentCourseProgress, studentRecordingUrl } from './learningCatalog';
import './StudentOverview.css';

type Recording = { id: number; title: string; courseSlug: string; completed?: boolean | number };
type Task = { id: number; title: string; courseSlug: string; status?: string | null; dueAt?: string | null };
type Session = { id: number; title: string; courseSlug: string; startsAt: string; meetingUrl: string };
type Enrollment = { courseSlug: string };

function sessionDate(value: string) {
  const normalized = value.replace(' ', 'T');
  return new Date(normalized + (/Z|[+-]\d\d:\d\d$/.test(normalized) ? '' : 'Z'));
}

export default function StudentOverview({ firstName, enrollments, recordings, assignments, sessions }: {
  firstName: string;
  enrollments: Enrollment[];
  recordings: Recording[];
  assignments: Task[];
  sessions: Session[];
}) {
  const completedLessons = recordings.filter(item => Boolean(item.completed)).length;
  const completedTasks = assignments.filter(item => item.status === 'COMPLETED').length;
  const pendingTasks = assignments.filter(item => item.status !== 'COMPLETED');
  const totalActivities = recordings.length + assignments.length;
  const overallPercent = totalActivities ? Math.round((completedLessons + completedTasks) / totalActivities * 100) : 0;
  const nextRecording = recordings.find(item => !item.completed) || recordings[0];
  const nextProgress = nextRecording ? studentCourseProgress(nextRecording.courseSlug, recordings, assignments) : null;
  const upcoming = sessions.filter(item => sessionDate(item.startsAt).getTime() >= Date.now()).sort((a,b) => sessionDate(a.startsAt).getTime() - sessionDate(b.startsAt).getTime());

  return <div className="dash-content student-overview">
    <div className="student-overview-heading"><div><span className="dash-kicker">YOUR LEARNING SPACE</span><h1>Hi {firstName || 'Learner'}! <span aria-hidden="true">👋</span></h1><p>Continue learning and build your skills.</p></div><span className="student-overview-date">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>

    <div className="student-dashboard-stats">
      <a href="/dashboard/student/courses" className="student-dashboard-stat"><span className="student-stat-icon violet"><BookOpen size={23}/></span><span><strong>{enrollments.length}</strong><small>Enrolled courses</small></span></a>
      <a href={studentRecordingUrl()} className="student-dashboard-stat"><span className="student-stat-icon mint"><CheckCircle2 size={23}/></span><span><strong>{completedLessons}</strong><small>Lessons completed</small></span></a>
      <a href="/dashboard/student/courses#course-detail" className="student-dashboard-stat"><span className="student-stat-icon blue"><span className="student-bars" aria-hidden="true"><i/><i/><i/></span></span><span><strong>{overallPercent}%</strong><small>Overall progress</small></span></a>
      <a href="/dashboard/student/assignments" className="student-dashboard-stat"><span className="student-stat-icon pink"><ClipboardCheck size={23}/></span><span><strong>{pendingTasks.length}</strong><small>Pending assignments</small></span></a>
    </div>

    <div className="student-dashboard-grid">
      <section className="dash-panel student-overview-panel student-continue"><div className="student-panel-heading"><h2>Continue learning</h2><a href={studentRecordingUrl()}>See all <ArrowRight size={15}/></a></div>
        {nextRecording ? <a className="student-continue-body" href={studentRecordingUrl(nextRecording.id)}><span className="student-continue-art"><Code2 size={40}/><span><Play size={17} fill="currentColor"/></span></span><span className="student-continue-info"><small>{studentCourseName(nextRecording.courseSlug)}</small><strong>{nextRecording.title}</strong><em>{nextRecording.completed ? 'Watch again' : 'Continue this recorded lesson'}</em><span className="student-overview-progress"><i style={{ width: `${nextProgress?.percent || 0}%` }}/></span><span className="student-continue-percent">{nextProgress?.total ? `${nextProgress.percent}% of available activities` : 'Ready to begin'}</span></span><ArrowRight className="student-continue-arrow" size={18}/></a> : <div className="student-overview-empty"><CirclePlay size={27}/><p>Your mentor’s first recorded class will appear here.</p><a href="/dashboard/student/courses">View my courses <ArrowRight size={15}/></a></div>}
      </section>

      <section className="dash-panel student-overview-panel"><div className="student-panel-heading"><h2>Upcoming live sessions</h2><a href="/dashboard/student/live-sessions">See all <ArrowRight size={15}/></a></div>
        {upcoming.length ? <div className="student-overview-rows">{upcoming.slice(0,2).map(item => <div className="student-session-row" key={item.id}><span className="student-row-icon"><CalendarDays size={19}/></span><span className="student-row-copy"><strong>{item.title}</strong><small>{studentCourseName(item.courseSlug)} · {sessionDate(item.startsAt).toLocaleString('en-IN', { day:'numeric', month:'short', hour:'numeric', minute:'2-digit' })}</small></span><a href={item.meetingUrl} target="_blank" rel="noreferrer" aria-label={`Join ${item.title}`}>Join <ExternalLink size={13}/></a></div>)}</div> : <div className="student-overview-empty"><CalendarDays size={26}/><p>No upcoming live sessions yet.</p><a href="/dashboard/student/live-sessions">View live sessions <ArrowRight size={15}/></a></div>}
      </section>

      <section className="dash-panel student-overview-panel"><div className="student-panel-heading"><h2>My courses</h2><a href="/dashboard/student/courses">See all <ArrowRight size={15}/></a></div>
        {enrollments.length ? <div className="student-overview-rows">{enrollments.slice(0,3).map(item => { const progress = studentCourseProgress(item.courseSlug, recordings, assignments); return <a className="student-my-course-row" href={`/dashboard/student/courses?course=${encodeURIComponent(item.courseSlug)}`} key={item.courseSlug}><span className="student-row-icon"><BookOpen size={19}/></span><span className="student-row-copy"><strong>{studentCourseName(item.courseSlug)}</strong><small>{progress.total ? `${progress.completed} of ${progress.total} activities complete` : 'Enrolled · Waiting for activities'}</small><span className="student-overview-progress"><i style={{ width: `${progress.percent}%` }}/></span></span><span className="student-my-course-percent">{progress.total ? `${progress.percent}%` : 'NEW'} <ArrowRight size={15}/></span></a>; })}</div> : <div className="student-overview-empty"><BookOpen size={26}/><p>Your enrolled courses will appear here.</p><a href="/dashboard/student/courses">Explore courses <ArrowRight size={15}/></a></div>}
      </section>

      <section className="dash-panel student-overview-panel"><div className="student-panel-heading"><h2>Your tasks</h2><a href="/dashboard/student/assignments">See all <ArrowRight size={15}/></a></div>
        {pendingTasks.length ? <div className="student-overview-rows">{pendingTasks.slice(0,3).map(item => <a className="student-task-row" href="/dashboard/student/assignments" key={item.id}><span className="student-row-icon"><ClipboardCheck size={19}/></span><span className="student-row-copy"><strong>{item.title}</strong><small>{studentCourseName(item.courseSlug)}</small></span><span className="student-task-status">{item.status === 'NEEDS_REVISION' ? 'Revise' : item.dueAt ? `Due ${sessionDate(item.dueAt).toLocaleDateString('en-IN', { day:'numeric', month:'short' })}` : 'To do'}</span></a>)}</div> : <div className="student-overview-empty"><CheckCircle2 size={26}/><p>All caught up. New tasks from your mentor will appear here.</p><a href="/dashboard/student/assignments">Open assignments <ArrowRight size={15}/></a></div>}
      </section>
    </div>
  </div>;
}
