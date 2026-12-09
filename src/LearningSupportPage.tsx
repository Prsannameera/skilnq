import { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, CheckCircle2, CircleHelp, ExternalLink, Plus, Send, Video } from 'lucide-react';
import { api, post } from './api';
import './LearningSupportPage.css';

type Role = 'student' | 'mentor';
type View = 'doubts' | 'live-sessions';
type Doubt = { id: number; courseSlug: string; question: string; answer: string | null; status: 'OPEN' | 'ANSWERED'; createdAt: string; answeredAt: string | null; mentorName?: string; studentName?: string };
type LiveSession = { id: number; title: string; description: string | null; courseSlug: string; startsAt: string; durationMinutes: number; meetingUrl: string; status: 'SCHEDULED' | 'CANCELLED'; mentorName?: string };
const names: Record<string,string> = { 'full-stack': 'Full Stack Development', 'full-stack-ai': 'Full Stack + AI, ML & DL', 'full-stack-fabric-power-bi': 'Full Stack + Fabric + Power BI', 'forward-deployed-engineer': 'Forward Deployed Engineer' };
const courseName = (slug: string) => names[slug] || slug;
const when = (value: string) => new Date(value.replace(' ', 'T') + (/Z|[+-]\d\d:\d\d$/.test(value) ? '' : 'Z')).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export default function LearningSupportPage({ role, view, courses }: { role: Role; view: View; courses: Array<{ courseSlug: string }> }) {
  const [doubts, setDoubts] = useState<Doubt[]>([]);
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [courseSlug, setCourseSlug] = useState('');
  const [question, setQuestion] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [meetingUrl, setMeetingUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const endpoint = view === 'doubts' ? '/doubts' : '/live-sessions';
  useEffect(() => { if (!courseSlug && courses[0]) setCourseSlug(courses[0].courseSlug); }, [courseSlug, courses]);
  useEffect(() => {
    setLoading(true);
    api<{ doubts?: Doubt[]; sessions?: LiveSession[] }>(endpoint).then(result => {
      if (view === 'doubts') setDoubts(result.doubts || []); else setSessions(result.sessions || []);
    }).catch(failure => setError(failure instanceof Error ? failure.message : 'Could not load this page.')).finally(() => setLoading(false));
  }, [endpoint, view]);
  async function reload() {
    if (view === 'doubts') setDoubts((await api<{ doubts: Doubt[] }>('/doubts')).doubts);
    else setSessions((await api<{ sessions: LiveSession[] }>('/live-sessions')).sessions);
  }
  async function sendDoubt(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try { await post('/doubts', { courseSlug, question }); await reload(); setQuestion(''); setNotice('Your question has been sent to your mentor.'); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not send your question.'); }
    finally { setBusy(false); }
  }
  async function answerDoubt(event: React.FormEvent<HTMLFormElement>, id: number) {
    event.preventDefault(); const form = event.currentTarget; const answer = new FormData(form).get('answer'); setBusy(true); setError('');
    try { await api(`/doubts/${id}/answer`, { method: 'PATCH', body: JSON.stringify({ answer }) }); await reload(); setNotice('Answer saved for the student.'); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not save the answer.'); }
    finally { setBusy(false); }
  }
  async function schedule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try { await post('/live-sessions', { title, courseSlug, description, startsAt: new Date(startsAt).toISOString(), durationMinutes, meetingUrl }); await reload(); setTitle(''); setDescription(''); setStartsAt(''); setMeetingUrl(''); setNotice('Live session scheduled for your students.'); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not schedule the session.'); }
    finally { setBusy(false); }
  }
  async function cancel(id: number) {
    setBusy(true); setError('');
    try { await api(`/live-sessions/${id}/cancel`, { method: 'PATCH' }); await reload(); setNotice('Session cancelled.'); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not cancel the session.'); }
    finally { setBusy(false); }
  }
  const courseOptions = courses.map(item => <option value={item.courseSlug} key={item.courseSlug}>{courseName(item.courseSlug)}</option>);
  return <div className="dash-content learning-support-page"><div className="dash-page-heading"><span className="dash-kicker">{role === 'student' ? 'YOUR LEARNING SPACE' : 'YOUR MENTOR SPACE'}</span><h1>{view === 'doubts' ? <>Doubt <em>enquiries.</em></> : <>Live <em>sessions.</em></>}</h1><p>{view === 'doubts' ? role === 'student' ? 'Ask your mentor about anything in your course and return for their answer.' : 'Answer questions from the students assigned to you.' : role === 'student' ? 'Join live classes scheduled by your mentor.' : 'Schedule a live class for students assigned to your course.'}</p></div>
    {error && <p className="support-message support-error" role="alert">{error}</p>}{notice && <p className="support-message" role="status">{notice}</p>}
    {view === 'doubts' && role === 'student' && <section className="dash-panel support-form-panel"><div className="dash-panel-heading"><div><span className="dash-kicker">ASK YOUR MENTOR</span><h2>New doubt enquiry</h2></div><CircleHelp size={22}/></div>{courses.length ? <form className="support-form" onSubmit={sendDoubt}><label>Course<select required value={courseSlug} onChange={event => setCourseSlug(event.target.value)}>{courseOptions}</select></label><label>Your question<textarea required minLength={10} maxLength={5000} rows={4} value={question} onChange={event => setQuestion(event.target.value)} placeholder="Describe where you are stuck and what you have tried" /></label><button className="dash-action" type="submit" disabled={busy}>Send question <Send size={16}/></button></form> : <p className="dash-support-copy">Your enrolled course will appear here after enrollment is confirmed.</p>}</section>}
    {view === 'doubts' && <section className="support-list"><div className="support-list-heading"><span className="dash-kicker">{role === 'student' ? 'YOUR QUESTIONS' : 'STUDENT QUESTIONS'}</span><span className="dash-count-pill">{doubts.length}</span></div>{loading ? <p className="dash-support-copy">Loading questions…</p> : doubts.length ? doubts.map(item => <article className="dash-panel support-item" key={item.id}><div className="support-item-top"><span className="dash-kicker">{courseName(item.courseSlug)}</span><span className={`support-status ${item.status === 'ANSWERED' ? 'is-done' : ''}`}>{item.status === 'ANSWERED' ? 'ANSWERED' : 'AWAITING ANSWER'}</span></div><h2>{role === 'student' ? 'Your question' : item.studentName}</h2><p className="support-body">{item.question}</p><div className="support-item-meta">{role === 'student' ? `Mentor: ${item.mentorName}` : 'Student enquiry'} · {when(item.createdAt)}</div>{item.answer && <div className="support-answer"><span><CheckCircle2 size={17}/> Mentor answer</span><p>{item.answer}</p></div>}{role === 'mentor' && <form className="support-form support-answer-form" onSubmit={event => void answerDoubt(event, item.id)}><label>{item.answer ? 'Update your answer' : 'Answer this question'}<textarea name="answer" key={`${item.id}-${item.answer || ''}`} defaultValue={item.answer || ''} required minLength={2} maxLength={5000} rows={3} placeholder="Give a clear explanation or next step" /></label><button className="dash-action" disabled={busy}>Save answer <Send size={16}/></button></form>}</article>) : <div className="dash-panel support-empty"><CircleHelp size={32}/><h2>No questions yet</h2><p>{role === 'student' ? 'Send your first question above.' : 'Questions from your assigned students will appear here.'}</p></div>}</section>}
    {view === 'live-sessions' && role === 'mentor' && <section className="dash-panel support-form-panel"><div className="dash-panel-heading"><div><span className="dash-kicker">PLAN A CLASS</span><h2>Schedule a live session</h2></div><CalendarDays size={22}/></div>{courses.length ? <form className="support-form support-session-form" onSubmit={schedule}><label>Session title<input required minLength={3} maxLength={200} value={title} onChange={event => setTitle(event.target.value)} placeholder="e.g. React project walkthrough" /></label><label>Course<select required value={courseSlug} onChange={event => setCourseSlug(event.target.value)}>{courseOptions}</select></label><label>Date and time<input type="datetime-local" required value={startsAt} min={new Date().toISOString().slice(0,16)} onChange={event => setStartsAt(event.target.value)} /></label><label>Duration (minutes)<input type="number" min={15} max={480} required value={durationMinutes} onChange={event => setDurationMinutes(Number(event.target.value))} /></label><label className="support-wide">Meeting link<input type="url" required maxLength={1000} value={meetingUrl} onChange={event => setMeetingUrl(event.target.value)} placeholder="https://meet.google.com/..." /><small>Google Meet, Teams, Zoom, Webex or Jitsi HTTPS links.</small></label><label className="support-wide">What will you cover? (optional)<textarea maxLength={1000} rows={3} value={description} onChange={event => setDescription(event.target.value)} placeholder="Topics or preparation for students" /></label><button className="dash-action" disabled={busy}>Schedule session <Plus size={16}/></button></form> : <p className="dash-support-copy">Students must be assigned to one of your courses before you can schedule a session.</p>}</section>}
    {view === 'live-sessions' && <section className="support-list"><div className="support-list-heading"><span className="dash-kicker">{role === 'student' ? 'YOUR LIVE CLASSES' : 'SCHEDULED CLASSES'}</span><span className="dash-count-pill">{sessions.length}</span></div>{loading ? <p className="dash-support-copy">Loading sessions…</p> : sessions.length ? sessions.map(item => <article className="dash-panel support-item" key={item.id}><div className="support-item-top"><span className="dash-kicker">{courseName(item.courseSlug)}</span><span className={`support-status ${item.status === 'CANCELLED' ? 'is-cancelled' : ''}`}>{item.status}</span></div><h2>{item.title}</h2><p className="support-body">{item.description || 'Join your mentor for a live learning session.'}</p><div className="support-session-meta"><span><CalendarDays size={16}/> {when(item.startsAt)}</span><span><Video size={16}/> {item.durationMinutes} minutes</span>{role === 'student' && <span>With {item.mentorName}</span>}</div><div className="support-session-actions">{item.status === 'SCHEDULED' && <a className="dash-action" href={item.meetingUrl} target="_blank" rel="noopener noreferrer">Open meeting <ExternalLink size={16}/></a>}{role === 'mentor' && item.status === 'SCHEDULED' && <button type="button" className="support-cancel" disabled={busy} onClick={() => void cancel(item.id)}>Cancel session</button>}</div></article>) : <div className="dash-panel support-empty"><CalendarDays size={32}/><h2>No live sessions yet</h2><p>{role === 'student' ? 'Your mentor’s upcoming classes will appear here.' : 'Schedule your first class above.'}</p></div>}</section>}
  </div>;
}
