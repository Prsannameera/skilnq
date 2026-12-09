import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, ClipboardList, Download, Plus, Send } from 'lucide-react';
import { api, post } from './api';
import './AssignmentsPage.css';

type Role = 'student' | 'mentor';
type Assignment = { id: number; title: string; instructions: string; courseSlug: string; dueAt: string | null; createdAt: string; mentorName?: string; answer?: string | null; status?: string | null; feedback?: string | null; studentCount?: number; submittedCount?: number; submissionId?: number; attachmentName?: string | null };
type Submission = { id: number; answer: string; status: string; feedback: string | null; submittedAt: string; studentName: string; studentEmail: string; attachmentName?: string | null };

function AttachmentLink({ id, name }: { id: number; name: string }) {
  return <a className="dash-text-link" href={`/api/assignments/submissions/${id}/attachment`}><Download size={16}/> Download {name}</a>;
}

function readDocument(file: File) {
  if (file.size > 5 * 1024 * 1024 || !/\.(pdf|docx?)$/i.test(file.name)) {
    throw new Error('Choose a PDF or Word document up to 5 MB.');
  }
  return new Promise<{ name: string; data: string }>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the document. Try selecting it again.'));
    reader.onload = () => resolve({ name: file.name, data: String(reader.result).split(',')[1] });
    reader.readAsDataURL(file);
  });
}
const courseNames: Record<string,string> = { 'full-stack': 'Full Stack Development', 'full-stack-ai': 'Full Stack + AI, ML & DL', 'full-stack-fabric-power-bi': 'Full Stack + Fabric + Power BI', 'forward-deployed-engineer': 'Forward Deployed Engineer' };
const courseName = (slug: string) => courseNames[slug] || slug;
const stamp = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function AssignmentsPage({ role, courses }: { role: Role; courses: Array<{ courseSlug: string }> }) {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [courseSlug, setCourseSlug] = useState('');
  const [instructions, setInstructions] = useState('');
  const [dueAt, setDueAt] = useState('');
  useEffect(() => { api<{ assignments: Assignment[] }>('/assignments').then(result => setAssignments(result.assignments)).catch(failure => setError(failure.message)).finally(() => setLoading(false)); }, []);
  useEffect(() => { if (!courseSlug && courses[0]) setCourseSlug(courses[0].courseSlug); }, [courseSlug, courses]);
  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await post('/assignments', { title, courseSlug, instructions, dueAt: dueAt ? new Date(dueAt).toISOString() : null });
      const result = await api<{ assignments: Assignment[] }>('/assignments'); setAssignments(result.assignments);
      setTitle(''); setInstructions(''); setDueAt(''); setNotice('Task posted to your enrolled students.');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not post the task.'); }
    finally { setBusy(false); }
  }
  async function submit(event: React.FormEvent<HTMLFormElement>, id: number) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true); setError(''); setNotice('');
    try {
      const file = data.get('attachment');
      const attachment = file instanceof File && file.name ? await readDocument(file) : undefined;
      await api(`/assignments/${id}/submission`, { method: 'PUT', body: JSON.stringify({ answer: data.get('answer'), attachment }) });
      const fileInput = form.elements.namedItem('attachment');
      if (fileInput instanceof HTMLInputElement) fileInput.value = '';
      const result = await api<{ assignments: Assignment[] }>('/assignments'); setAssignments(result.assignments); setNotice('Your work was sent to your mentor.');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not submit your work.'); }
    finally { setBusy(false); }
  }
  async function openSubmissions(id: number) {
    if (selected === id) { setSelected(null); return; }
    try { const result = await api<{ submissions: Submission[] }>(`/assignments/${id}/submissions`); setSubmissions(result.submissions); setSelected(id); setError(''); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not load submissions.'); }
  }
  async function review(event: React.FormEvent<HTMLFormElement>, id: number) {
    event.preventDefault(); const data = new FormData(event.currentTarget); setBusy(true); setError('');
    try {
      await api(`/assignments/submissions/${id}`, { method: 'PATCH', body: JSON.stringify({ status: data.get('status'), feedback: data.get('feedback') }) });
      const result = await api<{ submissions: Submission[] }>(`/assignments/${selected}/submissions`); setSubmissions(result.submissions); setNotice('Review saved.');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not save the review.'); }
    finally { setBusy(false); }
  }
  return <div className="dash-content assignment-page"><div className="dash-page-heading"><span className="dash-kicker">{role === 'mentor' ? 'MENTOR WORKSPACE' : 'YOUR LEARNING SPACE'}</span><h1>Assignments <em>& tasks.</em></h1><p>{role === 'mentor' ? 'Set practical work and review each student’s progress.' : 'See your mentor’s tasks, submit your work, and read feedback.'}</p></div>
    {error && <p className="assignment-message assignment-error" role="alert">{error}</p>}{notice && <p className="assignment-message" role="status">{notice}</p>}
    {role === 'mentor' && <section className="dash-panel assignment-create"><div className="dash-panel-heading"><div><span className="dash-kicker">NEW TASK</span><h2>Post an assignment</h2></div><Plus size={20}/></div>{courses.length ? <form onSubmit={create}><label>Task title<input required minLength={3} maxLength={200} value={title} onChange={event => setTitle(event.target.value)} placeholder="e.g. Build a responsive portfolio" /></label><label>Course<select value={courseSlug} onChange={event => setCourseSlug(event.target.value)}>{courses.map(item => <option value={item.courseSlug} key={item.courseSlug}>{courseName(item.courseSlug)}</option>)}</select></label><label className="assignment-wide">Instructions<textarea required minLength={10} maxLength={5000} rows={4} value={instructions} onChange={event => setInstructions(event.target.value)} placeholder="Describe the deliverable and how to submit it" /></label><label>Due date (optional)<input type="datetime-local" value={dueAt} onChange={event => setDueAt(event.target.value)} /></label><button className="dash-action" disabled={busy}>Post task <Plus size={16}/></button></form> : <p className="dash-support-copy">Students must be assigned to one of your courses before you can post a task.</p>}</section>}
    <section className="assignment-list"><div className="assignment-list-heading"><span className="dash-kicker">{role === 'mentor' ? 'POSTED TASKS' : 'COURSE TASKS'}</span><span className="dash-count-pill">{assignments.length}</span></div>{loading ? <p className="dash-support-copy">Loading tasks…</p> : assignments.length === 0 ? <div className="dash-panel assignment-empty"><ClipboardList size={31}/><h2>No assignments yet</h2><p>{role === 'mentor' ? 'Post your first task above for your students.' : 'Tasks from your assigned mentor will appear here.'}</p></div> : assignments.map(item => <article className="dash-panel assignment-card" key={item.id}><div className="assignment-card-top"><span className="dash-kicker">{courseName(item.courseSlug)}</span><span className="assignment-meta">{item.dueAt ? `Due ${stamp(item.dueAt)}` : 'No due date'}</span></div><h2>{item.title}</h2><p className="assignment-instructions">{item.instructions}</p><div className="assignment-card-bottom"><span>{role === 'mentor' ? `${item.submittedCount || 0} of ${item.studentCount || 0} submitted` : `From ${item.mentorName}`}</span>{role === 'mentor' ? <button className="assignment-link" onClick={() => void openSubmissions(item.id)} type="button">{selected === item.id ? 'Hide submissions' : 'View submissions'} <ArrowRight size={16}/></button> : <span className={`assignment-status ${item.status ? `assignment-${item.status.toLowerCase()}` : ''}`}>{item.status ? item.status.replace('_', ' ') : 'TO DO'}</span>}</div>
      {role === 'student' && <div className="assignment-response">{item.submissionId && item.attachmentName && <AttachmentLink id={item.submissionId} name={item.attachmentName}/>} {item.feedback && <p className="assignment-feedback"><CheckCircle2 size={17}/> Mentor feedback: {item.feedback}</p>}{item.status !== 'COMPLETED' && <form onSubmit={event => void submit(event, item.id)}><label>Your answer or project link<textarea name="answer" key={`${item.id}-${item.answer || ''}`} defaultValue={item.answer || ''} minLength={3} maxLength={5000} rows={3} placeholder="Paste a project URL or describe your completed work" /></label><label>Attach PDF or Word (optional)<input name="attachment" type="file" accept=".pdf,.doc,.docx" disabled={busy}/><small>One file, up to 5 MB. Adding a new file replaces the previous attachment.</small></label><button className="dash-action" disabled={busy}>{item.status ? 'Resubmit work' : 'Submit work'} <Send size={16}/></button></form>}</div>}
      {role === 'mentor' && selected === item.id && <div className="assignment-submissions">{submissions.length ? submissions.map(submission => <div className="assignment-submission" key={submission.id}><div><strong>{submission.studentName}</strong><small>{submission.studentEmail} · {stamp(submission.submittedAt)} · {submission.status.replace('_',' ')}</small></div>{submission.answer && <p>{submission.answer}</p>}{submission.attachmentName && <AttachmentLink id={submission.id} name={submission.attachmentName}/>}<form onSubmit={event => void review(event, submission.id)}><label>Review<select name="status" defaultValue={submission.status === 'COMPLETED' ? 'COMPLETED' : 'NEEDS_REVISION'}><option value="NEEDS_REVISION">Needs revision</option><option value="COMPLETED">Completed</option></select></label><label>Feedback<textarea name="feedback" required minLength={2} maxLength={3000} rows={2} defaultValue={submission.feedback || ''} placeholder="Give specific feedback" /></label><button className="dash-action" disabled={busy}>Save review <CheckCircle2 size={16}/></button></form></div>) : <p className="dash-support-copy">No submissions for this task yet.</p>}</div>}</article>)}</section>
  </div>;
}
