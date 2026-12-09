import { useState } from 'react';
import { ArrowRight, Check, CheckCircle2, ChevronRight, Play, Search } from 'lucide-react';
import { api } from './api';

type Recording = { id: number; title: string; courseSlug: string; youtubeId: string; addedAt: string; completed?: boolean | number };
const names: Record<string, string> = {
  'full-stack': 'Full Stack Development',
  'full-stack-ai': 'Full Stack + AI, ML & DL',
  'full-stack-fabric-power-bi': 'Full Stack + Fabric + Power BI',
  'forward-deployed-engineer': 'Forward Deployed Engineer',
};
const courseName = (slug: string) => names[slug] || slug;

export default function StudentRecordings({ recordings, onProgressChange }: {
  recordings: Recording[];
  onProgressChange: (id: number, completed: boolean) => void;
}) {
  const [selectedId, setSelectedId] = useState(() => Number(new URLSearchParams(window.location.search).get('lesson')) || 0);
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const selected = recordings.find(item => item.id === selectedId) || recordings[0];
  const filtered = recordings.filter(item => `${item.title} ${courseName(item.courseSlug)}`.toLowerCase().includes(query.toLowerCase()));

  async function toggleComplete() {
    if (!selected) return;
    const completed = !Boolean(selected.completed);
    setSaving(true); setError('');
    try {
      await api(`/recordings/${selected.id}/progress`, { method: 'PUT', body: JSON.stringify({ completed }) });
      onProgressChange(selected.id, completed);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not update lesson progress.'); }
    finally { setSaving(false); }
  }

  return <div className="dash-content"><div className="dash-page-heading"><span className="dash-kicker">YOUR LEARNING LIBRARY</span><h1>Recorded <em>classes.</em></h1><p>Watch lessons shared by your mentors and mark them complete to update your course progress.</p></div><div className="dash-video-layout"><section className="dash-panel dash-player-panel"><div className="dash-video-stage">{selected ? <iframe key={selected.id} title={selected.title} src={`https://www.youtube-nocookie.com/embed/${selected.youtubeId}`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : <div className="dash-video-empty"><span><Play size={36} fill="currentColor" /></span><h2>Lessons will appear here</h2><p>When a mentor adds a YouTube recording, you can watch it in this space.</p></div>}</div><div className="dash-player-details"><span className="dash-kicker">{selected ? courseName(selected.courseSlug) : 'RECORDED LEARNING'}</span><h2>{selected?.title || 'Your next recorded lesson'}</h2><p>{selected ? 'Watch at your own pace, then mark this lesson complete when you finish it.' : 'This page is ready for mentor added lessons from the SkilnQ YouTube channel.'}</p>{selected && <div className="dash-player-actions"><button className={`dash-completion-button ${selected.completed ? 'is-complete' : ''}`} type="button" onClick={() => void toggleComplete()} disabled={saving}>{selected.completed ? <CheckCircle2 size={18}/> : <Check size={18}/>} {saving ? 'Saving…' : selected.completed ? 'Completed · Undo' : 'Mark as completed'}</button><a className="dash-text-link" href={`https://www.youtube.com/watch?v=${selected.youtubeId}`} target="_blank" rel="noreferrer">Open on YouTube <ArrowRight size={16}/></a></div>}{error && <p className="dash-form-error" role="alert">{error}</p>}</div></section><aside className="dash-panel dash-lesson-panel"><div className="dash-panel-heading"><div><span className="dash-kicker">YOUR VIDEO LIBRARY</span><h2>All recordings</h2></div><span className="dash-count-pill">{recordings.length}</span></div><label className="dash-search"><Search size={17}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search lessons" aria-label="Search recorded lessons"/></label><div className="dash-lesson-list">{filtered.length ? filtered.map((item, index) => <button className={`dash-lesson-row ${selected?.id === item.id ? 'is-active' : ''}`} type="button" key={item.id} onClick={() => setSelectedId(item.id)}><span className="dash-lesson-play">{item.completed ? <CheckCircle2 size={16}/> : <Play size={16} fill="currentColor"/>}</span><span><small>LESSON {String(index + 1).padStart(2, '0')} · {courseName(item.courseSlug)}</small><b>{item.title}</b><em>{item.completed ? 'Completed' : `Added ${new Date(item.addedAt).toLocaleDateString('en-IN')}`}</em></span><ChevronRight size={16}/></button>) : <div className="dash-lesson-empty">{query ? 'No lessons match your search.' : 'No recordings added yet. Your mentor can add a YouTube link from the mentor workspace.'}</div>}</div></aside></div></div>;
}
