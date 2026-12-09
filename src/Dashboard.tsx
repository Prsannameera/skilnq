import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Bell, BookOpen, BriefcaseBusiness, Check, ChevronDown, ChevronRight, CircleHelp, ClipboardCheck, Code2, GraduationCap, LayoutDashboard, LogOut, Menu, Play, Plus, Radio, Search, Trash2, UserRound, Users, Video, X } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { accountDestination, api, post, type AccountUser } from './api';
import AssignmentsPage from './AssignmentsPage';
import LearningSupportPage from './LearningSupportPage';
import StudentOverview from './StudentOverview';
import StudentRecordings from './StudentRecordings';
import StudentCourses from './StudentCourses';
import MentorStudents from './MentorStudents';
import './Dashboard.css';

type Role = 'student' | 'mentor';
type View = 'overview' | 'courses' | 'recordings' | 'assignments' | 'doubts' | 'live-sessions' | 'students';
type Recording = { id: number; title: string; courseSlug: string; youtubeId: string; addedAt: string; completed?: boolean | number };
type CourseTask = { id: number; title: string; courseSlug: string; status?: string | null; dueAt?: string | null };
type LiveSession = { id: number; title: string; courseSlug: string; startsAt: string; meetingUrl: string };

const courses = [{ slug: 'full-stack', name: 'Full Stack Development' }, { slug: 'full-stack-ai', name: 'Full Stack + AI, ML & DL' }, { slug: 'full-stack-fabric-power-bi', name: 'Full Stack + Fabric + Power BI' }, { slug: 'forward-deployed-engineer', name: 'Forward Deployed Engineer' }];
const courseName = (slug: string) => courses.find(item => item.slug === slug)?.name || slug;

function getYoutubeId(input: string): string | null {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const host = url.hostname.toLowerCase();
    const id = host === 'youtu.be' ? url.pathname.split('/')[1] :
      ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com', 'youtube-nocookie.com'].includes(host)
        ? url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1]
        : null;
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}

function DashboardBrand() {
  return <a href="/" className="brand dash-brand" aria-label="SkilnQ home"><span className="brand-symbol"><img src="/assets/skilnq-brand.png" alt="" /></span><span className="brand-word">SkilnQ</span></a>;
}

function Sidebar({ role, view, onClose }: { role: Role; view: View; onClose: () => void }) {
  const root = `/dashboard/${role}`;
  return <><div className="dash-sidebar-top"><DashboardBrand /><button className="dash-sidebar-close" type="button" onClick={onClose} aria-label="Close menu"><X size={20} /></button></div><div className="dash-sidebar-label">{role === 'student' ? 'LEARNER SPACE' : 'MENTOR SPACE'}</div><nav className="dash-nav" aria-label={`${role} dashboard navigation`}>
    <a className={view === 'overview' ? 'is-active' : ''} href={root}><LayoutDashboard size={18} /> Overview</a>
    {role === 'student' ? <>
      <a className={view === 'courses' ? 'is-active' : ''} href={`${root}/courses`}><BookOpen size={18} /> My courses</a>
      <a className={view === 'recordings' ? 'is-active' : ''} href={`${root}/recordings`}><Video size={18} /> Recorded classes</a>
      <a className={view === 'assignments' ? 'is-active' : ''} href={`${root}/assignments`}><ClipboardCheck size={18} /> Assignments & tasks</a>
      <a className={view === 'doubts' ? 'is-active' : ''} href={`${root}/doubts`}><CircleHelp size={18} /> Doubt enquiries</a>
      <a className={view === 'live-sessions' ? 'is-active' : ''} href={`${root}/live-sessions`}><Radio size={18} /> Live sessions</a>
    </> : <>
      <a className={view === 'students' ? 'is-active' : ''} href={`${root}/students`}><Users size={18} /> Assigned students</a>
      <a className={view === 'recordings' ? 'is-active' : ''} href={`${root}/recordings`}><Video size={18} /> Recordings</a>
      <a className={view === 'assignments' ? 'is-active' : ''} href={`${root}/assignments`}><ClipboardCheck size={18} /> Assignments & tasks</a>
      <a className={view === 'doubts' ? 'is-active' : ''} href={`${root}/doubts`}><CircleHelp size={18} /> Doubt enquiries</a>
      <a className={view === 'live-sessions' ? 'is-active' : ''} href={`${root}/live-sessions`}><Radio size={18} /> Live sessions</a>
    </>}
  </nav><div className="dash-sidebar-bottom">
    <a href="/">Back to website <ArrowRight size={15} /></a></div></>;
}

function DashboardHeader({ role, view, onMenu, onLogout, user }: { role: Role; view: View; onMenu: () => void; onLogout: () => Promise<void>; user: AccountUser }) {
  const [accountOpen, setAccountOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!accountOpen) return;
    const closeOutside = (event: PointerEvent) => { if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false); };
    const closeEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setAccountOpen(false); triggerRef.current?.focus(); } };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => { document.removeEventListener('pointerdown', closeOutside); document.removeEventListener('keydown', closeEscape); };
  }, [accountOpen]);
  async function handleLogout() {
    if (signingOut) return;
    setSigningOut(true);
    await onLogout();
    setSigningOut(false);
    setAccountOpen(false);
  }
  return <header className="dash-header"><div className="dash-header-left"><button className="dash-menu-button" type="button" onClick={onMenu} aria-label="Open menu"><Menu size={21} /></button><span className="dash-breadcrumb">{role === 'student' ? 'Student workspace' : 'Mentor workspace'} <ChevronRight size={15} /> <b>{view === 'overview' ? 'Overview' : view === 'students' ? 'Assigned students' : view === 'courses' ? 'My courses' : view === 'assignments' ? 'Assignments & tasks' : view === 'doubts' ? 'Doubt enquiries' : view === 'live-sessions' ? 'Live sessions' : 'Recorded classes'}</b></span></div><div className="dash-header-actions"><div className="dash-profile" ref={accountRef}><button className="dash-profile-trigger" ref={triggerRef} type="button" onClick={() => setAccountOpen(open => !open)} aria-label={`Account menu for ${user.fullName}`} aria-expanded={accountOpen} aria-controls="dash-account-menu"><span className="dash-demo-badge">{user.fullName}</span><span className="dash-avatar" aria-hidden="true">{user.fullName.charAt(0).toUpperCase()}</span><ChevronDown className="dash-profile-chevron" size={15}/></button>{accountOpen && <div className="dash-profile-dropdown" id="dash-account-menu"><div className="dash-profile-identity"><strong>{user.fullName}</strong><span>{role === 'student' ? 'Student account' : 'Mentor account'}</span></div><button type="button" onClick={() => void handleLogout()} disabled={signingOut}><LogOut size={17}/>{signingOut ? 'Logging outâ€¦' : 'Log out'}</button></div>}</div></div></header>;
}

function StatCard({ icon: Icon, value, label, href, accent = 'violet' }: { icon: typeof BookOpen; value: string; label: string; href: string; accent?: string }) {
  return <a href={href} className={`dash-stat dash-stat-${accent} dash-stat-link`}><span className="dash-stat-icon"><Icon size={22} /></span><strong>{value}</strong><span>{label}</span></a>;
}

function MentorOverview({ recordingCount, studentCount }: { recordingCount: number; studentCount: number }) {
  return <div className="dash-content"><div className="dash-intro"><div><span className="dash-kicker">YOUR MENTOR SPACE</span><h1>Guide the work.<br/><em>Grow the talent.</em></h1><p>Share your recorded classes with enrolled learners.</p></div><div className="dash-intro-mark" aria-hidden="true"><GraduationCap size={36}/></div></div><div className="dash-stats"><StatCard icon={GraduationCap} value={String(studentCount)} label="Assigned students" href="/dashboard/mentor/students" accent="pink"/><StatCard icon={Video} value={String(recordingCount)} label="Recorded classes" href="/dashboard/mentor/recordings"/></div><section className="dash-panel dash-mentor-highlight"><span className="dash-kicker">SHARE WHAT YOU TEACH</span><div className="dash-mentor-highlight-icon"><Video size={30}/></div><h2>Manage recorded classes</h2><p>Add a YouTube lesson for students enrolled in its course. You can remove a recording any time.</p><a className="dash-action" href="/dashboard/mentor/recordings">Manage recordings <ArrowRight size={17}/></a></section></div>;
}

function MentorRecordings({ recordings, setRecordings }: { recordings: Recording[]; setRecordings: (items: Recording[]) => void }) {
  const [title, setTitle] = useState('');
  const [course, setCourse] = useState(courses[0].slug);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  async function addRecording(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const videoId = getYoutubeId(url);
    if (!videoId) { setError('Enter a valid YouTube video link.'); return; }
    setPending(true);
    try { const result = await post<{ recording: Recording }>('/recordings', { title: title.trim(), courseSlug: course, youtubeId: videoId }); setRecordings([result.recording, ...recordings]); setTitle(''); setUrl(''); setError(''); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not save the recording.'); }
    finally { setPending(false); }
  }
  async function removeRecording(id: number) {
    try { await api(`/recordings/${id}`, { method: 'DELETE' }); setRecordings(recordings.filter(item => item.id !== id)); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not remove the recording.'); }
  }
  return <div className="dash-content"><div className="dash-page-heading"><span className="dash-kicker">MENTOR RESOURCE LIBRARY</span><h1>Share recorded <em>classes.</em></h1><p>Add a lesson from YouTube for students to watch inside their SkilnQ dashboard.</p></div><div className="dash-recording-grid"><section className="dash-panel dash-add-panel"><div className="dash-panel-heading"><div><span className="dash-kicker">NEW LESSON</span><h2>Add a YouTube recording</h2></div><span className="dash-add-icon"><Plus size={21} /></span></div><form className="dash-recording-form" onSubmit={addRecording}><label>Lesson title<input value={title} onChange={event => setTitle(event.target.value)} required maxLength={100} placeholder="e.g. Building your first React component" /></label><label>Course<select value={course} onChange={event => setCourse(event.target.value)}>{courses.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label><label>YouTube video URL<input value={url} onChange={event => setUrl(event.target.value)} required type="url" placeholder="https://www.youtube.com/watch?v=..." /></label><p>Supported links: YouTube videos, Shorts, live recordings, and youtu.be links.</p>{error && <p className="dash-form-error" role="alert">{error}</p>}<button className="dash-action" type="submit" disabled={pending}>{pending ? 'Savingâ€¦' : 'Add recording'} <Plus size={17} /></button></form></section><section className="dash-panel dash-manage-panel"><div className="dash-panel-heading"><div><span className="dash-kicker">SHARED WITH STUDENTS</span><h2>Recorded lessons</h2></div><span className="dash-count-pill">{recordings.length}</span></div><div className="dash-manage-list">{recordings.length ? recordings.map(item => <div className="dash-manage-row" key={item.id}><span className="dash-list-icon"><Play size={18} /></span><span><b>{item.title}</b><small>{courseName(item.courseSlug)} Â· Added {item.addedAt}</small></span><a href={`https://www.youtube.com/watch?v=${item.youtubeId}`} target="_blank" rel="noreferrer" aria-label={`Open ${item.title} on YouTube`}><ArrowRight size={17} /></a><button type="button" onClick={() => removeRecording(item.id)} aria-label={`Remove ${item.title}`} title="Remove recording"><Trash2 size={17} /></button></div>) : <div className="dash-manage-empty"><Video size={29} /><h3>No recordings yet</h3><p>Add your first YouTube link to populate the student library.</p></div>}</div></section></div></div>;
}

export default function Dashboard({ role, view = 'overview' }: { role: Role; view?: View }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [assignments, setAssignments] = useState<CourseTask[]>([]);
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [enrollments, setEnrollments] = useState<Array<{ courseSlug: string }>>([]);
  const [studentCount, setStudentCount] = useState(0);
  const [loadError, setLoadError] = useState('');
  const reduceMotion = useReducedMotion();
  useEffect(() => { document.title = `${role === 'student' ? 'Student' : 'Mentor'} ${view === 'overview' ? 'dashboard' : view} | SkilnQ`; }, [role, view]);
  useEffect(() => {
    let mounted = true;
    api<{ user: AccountUser }>('/auth/me').then(async result => {
      if (result.user.role !== role) { window.location.replace(accountDestination(result.user.role)); return; }
      const [recordingData, summaryData, assignmentData, sessionData] = await Promise.all([
        api<{ recordings: Recording[] }>('/recordings'),
        api<{ enrollments: Array<{ courseSlug: string }>; studentCount: number }>('/learning/summary'),
        role === 'student' ? api<{ assignments: CourseTask[] }>('/assignments') : Promise.resolve({ assignments: [] as CourseTask[] }),
        role === 'student' ? api<{ sessions: LiveSession[] }>('/live-sessions') : Promise.resolve({ sessions: [] as LiveSession[] }),
      ]);
      if (mounted) { setUser(result.user); setRecordings(recordingData.recordings); setAssignments(assignmentData.assignments); setSessions(sessionData.sessions); setEnrollments(summaryData.enrollments); setStudentCount(summaryData.studentCount); }
    }).catch(error => { if (mounted) setLoadError(error instanceof Error ? error.message : 'Could not load your dashboard.'); });
    return () => { mounted = false; };
  }, [role]);
  const studentDetail = view === 'students' && new URLSearchParams(window.location.search).has('student');
  async function logout() { try { await post('/auth/logout', {}); window.location.assign('/login'); } catch (error) { setLoadError(error instanceof Error ? error.message : 'Could not sign out.'); } }
  if (loadError) return <div className="dash-app dash-gate"><div><DashboardBrand /><h1>We could not open your dashboard.</h1><p>{loadError}</p><a className="dash-action" href="/login">Sign in again <ArrowRight size={17} /></a></div></div>;
  if (!user) return <div className="dash-app dash-gate"><p>Opening your dashboardâ€¦</p></div>;
  return <div className="dash-app"><aside className={`dash-sidebar ${menuOpen ? 'is-open' : ''}`}><Sidebar role={role} view={view} onClose={() => setMenuOpen(false)} /></aside>{menuOpen && <button className="dash-sidebar-scrim" type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu" />}<div className="dash-workspace"><DashboardHeader role={role} view={view} onMenu={() => setMenuOpen(true)} onLogout={logout} user={user} /><motion.main key={`${role}-${view}`} initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .38 }}>
        {view !== 'overview' && <div className="dash-back-row"><a className="dash-text-link" href={studentDetail ? '/dashboard/mentor/students' : `/dashboard/${role}`}><ArrowLeft size={16}/> {studentDetail ? 'Back to assigned students' : 'Back to overview'}</a></div>}
        {view === 'students' && role === 'mentor' ? <MentorStudents/> : view === 'assignments' ? <AssignmentsPage role={role} courses={enrollments} /> : view === 'doubts' || view === 'live-sessions' ? <LearningSupportPage role={role} view={view} courses={enrollments} /> : role === 'student' ? (view === 'recordings' ? <StudentRecordings recordings={recordings} onProgressChange={(id, completed) => setRecordings(items => items.map(item => item.id === id ? { ...item, completed } : item))} /> : view === 'courses' ? <StudentCourses user={user} recordings={recordings} assignments={assignments} enrollments={enrollments} /> : <StudentOverview firstName={user.fullName.split(/\s+/)[0]} recordings={recordings} assignments={assignments} enrollments={enrollments} sessions={sessions} />) : (view === 'recordings' ? <MentorRecordings recordings={recordings} setRecordings={setRecordings} /> : <MentorOverview recordingCount={recordings.length} studentCount={studentCount} />)}</motion.main></div></div>;
}
