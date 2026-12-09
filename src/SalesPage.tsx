import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Bell, Check, ChevronDown, ChevronRight, ClipboardList, Clock3, LogOut, Menu, Phone, Plus, Search, ShieldCheck, Users, X } from 'lucide-react';
import { io } from 'socket.io-client';
import { api, post, type AccountUser } from './api';
import './SalesPage.css';

type Lead = { id: number; lead_reference: string; student_name: string; email: string; phone: string; course_slug: string; qualification: string | null; training_mode: string | null; message: string | null; lead_source: string; status: string; assigned_to: number | null; assigned_name: string | null; potential_duplicate: number; created_at: string };
type Notice = { id: number; enquiry_id: number; title: string; message: string; is_read: number; created_at: string };
type Followup = { id: number; enquiry_id: number; lead_reference: string; student_name: string; phone: string; followup_datetime: string; notes: string | null; status: string };
type Staff = { id: number; full_name: string; email: string; role: string; is_active: number };
type Enrollment = { id: number; courseSlug: string; mentorId: number | null; studentName: string; studentEmail: string };
type Summary = { total: number; today: number; newLeads: number; contacted: number; interested: number; enrolled: number; pending: number; overdue: number; conversionRate: number };
type Reports = { daily: Array<{ day: string; count: number }>; courses: Array<{ course: string; count: number }>; statuses: Array<{ status: string; count: number }> };
type LeadDetail = { enquiry: Lead; notes: Array<{ id: number; note: string; author: string; created_at: string }>; activity: Array<{ id: number; description: string; created_at: string }>; followups: Followup[]; enrollment: { mentorId: number | null } | null };
const statuses = ['NEW','CONTACTED','INTERESTED','FOLLOW_UP','NOT_REACHABLE','NOT_INTERESTED','PAYMENT_PENDING','ENROLLED','CLOSED'];
const courses: Record<string,string> = { 'full-stack':'Full Stack Development', 'full-stack-ai':'Full Stack + AI, ML & DL', 'full-stack-fabric-power-bi':'Full Stack + Fabric + Power BI', 'forward-deployed-engineer':'Forward Deployed Engineer' };
const courseName = (slug: string) => courses[slug] || slug;
const label = (value: string) => value.replaceAll('_',' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase());
const date = (value: string) => new Date(value.replace(' ','T') + (value.includes('Z') ? '' : 'Z')).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
const staffRoleLabel = (role: string) => role === 'sales_manager' ? 'Admin' : label(role);
const staffRole = (role: string) => ['counsellor','sales_manager','super_admin'].includes(role);

function Brand() { return <a className="brand sales-brand" href="/"><span className="brand-symbol"><img src="/assets/skilnq-brand.png" alt=""/></span><span className="brand-word">SkilnQ</span></a>; }

export function StaffLogin() {
  const [error,setError] = useState(''); const [pending,setPending] = useState(false);
  useEffect(() => { document.title = 'Staff sign in | SkilnQ'; }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const values = new FormData(event.currentTarget); setPending(true); setError('');
    try { const { user } = await post<{user: AccountUser}>('/auth/staff/login',{ email: values.get('email'), password: values.get('password') }); window.location.assign(user.role === 'super_admin' ? '/admin/dashboard' : '/sales/dashboard'); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not sign in.'); setPending(false); }
  }
  return <main className="staff-login-page"><div className="staff-login-shell"><div className="staff-login-story"><Brand/><span>SKILNQ / TEAM ACCESS</span><h1>Every enquiry,<br/><em>one clear path.</em></h1><p>Respond quickly, plan the next conversation, and keep each learner’s journey in view.</p></div><section className="staff-login-card"><ShieldCheck size={29}/><span>SECURE STAFF WORKSPACE</span><h2>Welcome back.</h2><p>Sign in with the account created by your SkilnQ administrator.</p><form onSubmit={submit}><label>Email address<input type="email" name="email" autoComplete="username" required/></label><label>Password<input type="password" name="password" autoComplete="current-password" required/></label><a href="/forgot-password" className="staff-forgot-link">Forgot password?</a>{error&&<p role="alert" className="sales-error">{error}</p>}<button className="sales-primary" disabled={pending}>{pending?'Signing in…':'Sign in'} <ArrowRight size={17}/></button></form><a href="/">← Back to SkilnQ</a></section></div></main>;
}

export default function SalesPage() {
  const path = window.location.pathname;
  const view = path.includes('/enquiries/') ? 'detail' : path.includes('/enquiries') ? 'enquiries' : path.endsWith('/follow-ups') ? 'enquiries' : path.includes('/notifications') ? 'notifications' : path.includes('/team') ? 'team' : path.includes('/reports') ? 'reports' : 'overview';
  const leadId = view === 'detail' ? path.split('/').pop()! : '';
  const [user,setUser] = useState<AccountUser|null>(null);
  const [error,setError] = useState(''); const [toast,setToast] = useState('');
  const [leads,setLeads] = useState<Lead[]>([]); const [notices,setNotices] = useState<Notice[]>([]);
  const [summary,setSummary] = useState<Summary|null>(null);
  const [reports,setReports] = useState<Reports>({daily:[],courses:[],statuses:[]});
  const [team,setTeam] = useState<Staff[]>([]); const [detail,setDetail] = useState<LeadDetail|null>(null);
  const [enrollments,setEnrollments] = useState<Enrollment[]>([]);
  const overviewFilter = new URLSearchParams(window.location.search);
  const todayOnly = view === 'enquiries' && overviewFilter.get('period') === 'today';
  const dueOnly = view === 'enquiries' && overviewFilter.get('followups') === 'due';
  const initialStatus = overviewFilter.get('status') || '';
  const [query,setQuery] = useState(''); const [filter,setFilter] = useState(view === 'enquiries' && statuses.includes(initialStatus) ? initialStatus : ''); const [menuOpen,setMenuOpen] = useState(false);
  const [courseFilter,setCourseFilter] = useState(''); const [assignedFilter,setAssignedFilter] = useState(''); const [dateFilter,setDateFilter] = useState(''); const [sort,setSort] = useState('newest');
  const [searchDraft,setSearchDraft] = useState(''); const [leadTotal,setLeadTotal] = useState(0); const [page,setPage] = useState(1);
  const [searching,setSearching] = useState(false);
  const refreshVersion = useRef(0);
  const accountMenu = useRef<HTMLDetailsElement>(null);
  const [signingOut, setSigningOut] = useState(false);
  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      const menu = accountMenu.current;
      if (menu && !menu.contains(event.target as Node)) menu.open = false;
    }
    function closeOnEscape(event: KeyboardEvent) {
      const menu = accountMenu.current;
      if (event.key !== 'Escape' || !menu?.open) return;
      menu.open = false;
      menu.querySelector('summary')?.focus();
    }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);
  const [saving,setSaving] = useState(false);
  const manager = user?.role === 'sales_manager' || user?.role === 'super_admin';
  const admin = user?.role === 'super_admin';
  const base = admin ? '/admin' : '/sales';
  const unread = notices.filter(item => !item.is_read).length;
  const leadSearch = (nextPage: number) => {
    const params = new URLSearchParams({limit:'50',page:String(nextPage),search:query,status:filter,course:courseFilter,assigned:assignedFilter,date:dateFilter,sort});
    if (todayOnly) params.set('period','today');
    if (dueOnly) params.set('followups','due');
    return `/enquiries?${params}`;
  };

  const refresh = useCallback(async () => {
    const version = ++refreshVersion.current;
    setSearching(true);
    try { const tasks = await Promise.all([
      api<{enquiries: Lead[]; total: number}>(leadSearch(1)),
      api<{notifications: Notice[]}>('/notifications'),
      api<{summary: Summary}>('/dashboard/summary'),
      api<Reports>('/dashboard/reports'),
    ]);
    if (version !== refreshVersion.current) return;
    setLeads(tasks[0].enquiries); setLeadTotal(tasks[0].total); setPage(1); setNotices(tasks[1].notifications); setSummary(tasks[2].summary); setReports(tasks[3]);
    if (leadId) { const result = await api<LeadDetail>(`/enquiries/${encodeURIComponent(leadId)}`); if (version === refreshVersion.current) setDetail(result); }
    setError('');
    } finally { if (version === refreshVersion.current) setSearching(false); }
  }, [leadId,query,filter,courseFilter,assignedFilter,dateFilter,sort,todayOnly,dueOnly]);
  useEffect(() => {
    let active = true;
    api<{user: AccountUser}>('/auth/me').then(async result => {
      if (!staffRole(result.user.role)) { window.location.replace('/login'); return; }
      if (path.startsWith('/admin/') && result.user.role !== 'super_admin') { window.location.replace('/sales/dashboard'); return; }
      if (!active) return; setUser(result.user);
      await refresh();
      if (result.user.role !== 'counsellor') { const staff = await api<{users: Staff[]}>('/admin/users'); if (active) setTeam(staff.users); }
      if (result.user.role === 'super_admin') { const linked = await api<{enrollments: Enrollment[]}>('/admin/enrollments'); if (active) setEnrollments(linked.enrollments); }
    }).catch(failure => { if (active) setError(failure instanceof Error ? failure.message : 'Could not load the staff workspace.'); });
    return () => { active = false; };
  }, [refresh]);
  useEffect(() => {
    if (!user) return;
    const socket = io({ path: '/socket.io', withCredentials: true });
    const update = () => { void refresh().catch(() => setError('Could not refresh live data.')); };
    const incoming = (notice: { id: number; title: string; message: string }) => { setToast(`${notice.title}: ${notice.message}`); update(); };
    socket.on('notification_created',incoming); socket.on('notification_read',update); socket.on('new_enquiry',update); socket.on('lead_assigned',update); socket.on('lead_status_updated',update); socket.on('followup_created',update); socket.on('connect',update);
    return () => { socket.disconnect(); };
  }, [user?.id,refresh]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''),6000); return () => clearTimeout(timer); }, [toast]);
  async function signOut() {
    setSigningOut(true);
    try {
      await post('/auth/logout', {});
      window.location.assign('/staff/login');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not sign out.');
      setSigningOut(false);
    }
  }
  async function markRead(id?: number) { try { await api(id ? `/notifications/${id}/read` : '/notifications/read-all',{method:'PATCH'}); await refresh(); } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not update notification.'); } }
  async function changeStatus(status: string) { if (!detail) return; setSaving(true); try { await api(`/enquiries/${detail.enquiry.id}/status`,{method:'PATCH',body:JSON.stringify({status})}); await refresh(); } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not update status.'); } finally { setSaving(false); } }
  async function changeAssignee(userId: number|null) { if (!detail) return; setSaving(true); try { await api(`/enquiries/${detail.enquiry.id}/assign`,{method:'PATCH',body:JSON.stringify({userId})}); await refresh(); } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not assign lead.'); } finally { setSaving(false); } }
  async function changeEnquiryMentor(mentorId: number | null) {
    if (!detail?.enrollment || saving) return;
    setSaving(true);
    try {
      await api(`/enquiries/${detail.enquiry.id}/mentor`, { method: 'PATCH', body: JSON.stringify({ mentorId }) });
      await refresh();
      setToast(mentorId === null ? 'Mentor assignment cleared.' : 'Mentor assigned.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not assign mentor.');
    } finally {
      setSaving(false);
    }
  }

  const activeMentors = team.filter(member => member.role === 'mentor' && member.is_active);
  const mentorSelection = manager && detail && (
    <label className="sales-field">
      Assign mentor
      <select value={detail.enrollment?.mentorId ?? ''} disabled={saving || !detail.enrollment}
        onChange={event => void changeEnquiryMentor(event.target.value ? Number(event.target.value) : null)}>
        <option value="">Unassigned</option>
        {detail.enrollment?.mentorId && !activeMentors.some(mentor => mentor.id === detail.enrollment?.mentorId) &&
          <option value={detail.enrollment.mentorId} disabled>Current mentor unavailable</option>}
        {activeMentors.map(mentor => <option key={mentor.id} value={mentor.id}>{mentor.full_name}</option>)}
      </select>
      {!detail.enrollment && <small>{detail.enquiry.status === 'ENROLLED' ? 'The student must register with the enquiry email before a mentor can be assigned.' : 'Set the enquiry status to Enrolled to assign a mentor.'}</small>}
      {detail.enrollment && activeMentors.length === 0 && <small>No active mentors are available.</small>}
    </label>
  );
  async function addNote(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); if (!detail) return; const form = event.currentTarget; const note = new FormData(form).get('note'); setSaving(true); try { await post(`/enquiries/${detail.enquiry.id}/notes`,{note}); form.reset(); await refresh(); } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not save note.'); } finally { setSaving(false); } }
  async function addFollowup(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); if (!detail) return; const form = event.currentTarget; const data = new FormData(form); setSaving(true); try { await post('/followups',{enquiryId:detail.enquiry.id,followupAt:new Date(String(data.get('when'))).toISOString(),notes:data.get('notes')}); form.reset(); await refresh(); } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not schedule follow-up.'); } finally { setSaving(false); } }
  async function completeFollowup(id: number) {
    setSaving(true);
    try {
      await api(`/followups/${id}/complete`, { method: 'PATCH' });
      await refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not complete follow-up.');
    } finally {
      setSaving(false);
    }
  }

  const enquiryFollowups = detail && <section className="sales-panel">
    <h2>Follow-ups</h2>
    {detail.followups.length ? detail.followups.map(item => <div className="sales-followup" key={item.id}>
      <div><b>{date(item.followup_datetime)}</b>{item.notes && <p>{item.notes}</p>}</div>
      <span>{label(item.status)}</span>
      {item.status === 'PENDING' && <button type="button" disabled={saving} onClick={() => void completeFollowup(item.id)}><Check size={16}/> Complete</button>}
    </div>) : <p className="sales-empty">No follow-ups scheduled for this enquiry.</p>}
  </section>;
  async function createStaff(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); const form=event.currentTarget; const data=new FormData(form); setSaving(true); try { await post('/admin/users',{fullName:data.get('name'),email:data.get('email'),password:data.get('password'),role:data.get('role')}); form.reset(); const result=await api<{users:Staff[]}>('/admin/users');setTeam(result.users);setToast('Staff account created.'); } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not create account.'); } finally { setSaving(false); } }
  async function setStaffActive(id: number,active: boolean) { try { await api(`/admin/users/${id}/status`,{method:'PATCH',body:JSON.stringify({active})});setTeam(team.map(item=>item.id===id?{...item,is_active:active?1:0}:item)); } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not update staff account.'); } }
  async function assignMentor(id: number, mentorId: number|null) { try { await api(`/admin/enrollments/${id}/mentor`,{method:'PATCH',body:JSON.stringify({mentorId})});setEnrollments(enrollments.map(item=>item.id===id?{...item,mentorId}:item)); } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not assign mentor.'); } }
  async function loadMore() { try { const next=page+1; const result=await api<{enquiries:Lead[];total:number}>(leadSearch(next)); setLeads([...leads,...result.enquiries]); setLeadTotal(result.total); setPage(next); } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not load more enquiries.'); } }
  function submitSearch(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); const term=searchDraft.trim(); if (term===query) void refresh().catch(failure=>setError(failure instanceof Error?failure.message:'Search failed.')); else setQuery(term); }
  function clearSearch() { setSearchDraft(''); if (query) setQuery(''); else void refresh().catch(failure=>setError(failure instanceof Error?failure.message:'Could not refresh enquiries.')); }
  if (error && !user) return <main className="sales-gate"><Brand/><h1>Could not open the staff workspace.</h1><p>{error}</p><a href="/staff/login">Staff sign in <ArrowRight size={16}/></a></main>;
  if (!user) return <main className="sales-gate">Opening your workspace…</main>;
  const nav = [{href:`${base}/dashboard`,name:'Overview',icon:ClipboardList},{href:`${base}/enquiries`,name:'Enquiries',icon:Users},{href:`${base}/notifications`,name:'Notifications',icon:Bell},{href:`${base}/reports`,name:'Reports',icon:ClipboardList},...(admin?[{href:'/admin/team',name:'Team',icon:ShieldCheck}]:[])];
  return <div className="sales-app"><aside className={`sales-sidebar ${menuOpen?'is-open':''}`}><Brand/><span className="sales-sidebar-label">{staffRoleLabel(user.role)} WORKSPACE</span><nav>{nav.map(item=>{const Icon=item.icon;return <a key={item.name} href={item.href} className={path===item.href?'is-active':''}><Icon size={18}/>{item.name}{item.name==='Notifications'&&unread>0&&<b>{unread}</b>}</a>})}</nav><div className="sales-sidebar-end"><a href="/">SkilnQ website <ArrowRight size={16}/></a></div></aside><div className="sales-main"><header className="sales-header"><button className="sales-menu" onClick={()=>setMenuOpen(!menuOpen)} aria-label="Toggle menu"><Menu size={20}/></button><div><small>SKILNQ / {staffRoleLabel(user.role).toUpperCase()}</small><strong>{view==='detail'?'Enquiry details':label(view)}</strong></div><a className="sales-header-bell" href={`${base}/notifications`} aria-label={`${unread} unread notifications`}><Bell size={20}/>{unread>0&&<b>{unread}</b>}</a><details className="sales-account" ref={accountMenu}>
          <summary aria-label={`Account for ${user.fullName}`}>
            <span className="sales-user">{user.fullName}</span>
            <span className="sales-account-avatar" aria-hidden="true">{user.fullName.charAt(0).toUpperCase()}</span>
            <ChevronDown size={15} aria-hidden="true"/>
          </summary>
          <div className="sales-account-dropdown">
            <strong>{user.fullName}</strong>
            <small>{staffRoleLabel(user.role)}</small>
            <button type="button" onClick={signOut} disabled={signingOut}><LogOut size={17}/> {signingOut ? 'Signing out…' : 'Sign out'}</button>
          </div>
        </details></header><main className="sales-content">{error&&<p className="sales-error" role="alert">{error} <button onClick={()=>setError('')} aria-label="Dismiss"><X size={15}/></button></p>}
    {view==='overview'&&<><div className="sales-heading"><span>SALES OVERVIEW</span><h1>Every learner starts<br/><em>with a conversation.</em></h1><p>See the latest enquiries and what needs attention today.</p></div><div className="sales-metrics">{[
      ['Total enquiries', summary?.total, 'enquiries'],
      ['Today', summary?.today, 'enquiries?period=today'],
      ['New leads', summary?.newLeads, 'enquiries?status=NEW'],
      ['Follow-ups due', summary?.overdue, 'enquiries?followups=due'],
      ['Enrolled', summary?.enrolled, 'enquiries?status=ENROLLED'],
      ['Conversion', `${summary?.conversionRate || 0}%`, 'reports'],
    ].map(([name, value, target]) => <article className="sales-metric-card" key={name}><a className="sales-metric-link" href={`${base}/${target}`}><small>{name}</small><strong>{value ?? 0}</strong><ArrowRight size={17} aria-hidden="true"/></a></article>)}</div><ReportPanel reports={reports}/><section className="sales-panel"><div className="sales-panel-head"><h2>Recent enquiries</h2><a href={`${base}/enquiries`}>View all <ArrowRight size={16}/></a></div><LeadTable leads={leads.slice(0,8)} base={base}/></section></>}
    {view==='enquiries'&&<><div className="sales-heading"><span>LEAD MANAGEMENT</span><h1>Student <em>enquiries.</em></h1><p>Find, follow up, and move each conversation forward.</p>{(todayOnly || dueOnly) && <p className="sales-overview-filter">{todayOnly ? "Submitted today" : "Overdue follow-ups"} · <a href={`${base}/enquiries`}>Show all enquiries</a></p>}</div><section className="sales-panel"><div className="sales-toolbar"><a className="sales-export" href="/api/enquiries/export">Export CSV</a><form onSubmit={submitSearch}><Search size={18}/><input type="search" aria-label="Search enquiries" value={searchDraft} onChange={event=>setSearchDraft(event.target.value)} placeholder="Search name, email, phone or lead ID"/><button type="submit" disabled={searching}>{searching?"Searching…":"Search"}</button>{(query||searchDraft)&&<button type="button" onClick={clearSearch}>Clear</button>}</form><select value={filter} onChange={event=>setFilter(event.target.value)}><option value="">All statuses</option>{statuses.map(status=><option key={status} value={status}>{label(status)}</option>)}</select><select value={courseFilter} onChange={event=>setCourseFilter(event.target.value)}><option value="">All courses</option>{Object.entries(courses).map(([slug,name])=><option key={slug} value={slug}>{name}</option>)}</select>{manager&&<select value={assignedFilter} onChange={event=>setAssignedFilter(event.target.value)}><option value="">All counsellors</option>{team.filter(item=>item.role==='counsellor').map(item=><option key={item.id} value={item.id}>{item.full_name}</option>)}</select>}<input type="date" aria-label="Submission date" value={dateFilter} onChange={event=>setDateFilter(event.target.value)}/><select value={sort} onChange={event=>setSort(event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></div><p className="sales-search-summary" role="status">{searching?"Searching enquiries…":query?leadTotal+" result"+(leadTotal===1?"":"s")+" for “"+query+"”":leadTotal+" enquiries"}</p>{leads.length?<LeadTable leads={leads} base={base}/>:<p className="sales-empty">{query?"No enquiries match this search. Try a name, email, phone number or lead ID.":"No enquiries to show yet."}</p>}{leads.length<leadTotal&&<button className="sales-load-more" onClick={loadMore}>Load more enquiries ({leadTotal-leads.length} remaining)</button>}</section></>}
    {view==='detail'&&<>{detail?<><a className="sales-back" href={`${base}/enquiries`}>← Back to enquiries</a><div className="sales-heading"><span>{detail.enquiry.lead_reference}</span><h1>{detail.enquiry.student_name}</h1><p>Received {date(detail.enquiry.created_at)} · {courseName(detail.enquiry.course_slug)}</p></div><div className="sales-detail-grid"><section className="sales-panel"><h2>Student information</h2><dl>{[['Phone',detail.enquiry.phone],['Email',detail.enquiry.email],['Course',courseName(detail.enquiry.course_slug)],['Source',detail.enquiry.lead_source],['Qualification',detail.enquiry.qualification||'—'],['Training mode',detail.enquiry.training_mode||'—'],['Message',detail.enquiry.message||'—']].map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl><a className="sales-primary" href={`tel:${detail.enquiry.phone}`}><Phone size={16}/> Call student</a></section><section className="sales-panel"><h2>Manage lead</h2><label className="sales-field">Status<select value={detail.enquiry.status} disabled={saving} onChange={e=>changeStatus(e.target.value)}>{statuses.map(status=><option key={status} value={status}>{label(status)}</option>)}</select></label>{manager&&<label className="sales-field">Assigned counsellor<select value={detail.enquiry.assigned_to||''} disabled={saving} onChange={e=>changeAssignee(e.target.value?Number(e.target.value):null)}><option value="">Unassigned</option>{team.filter(item=>item.role==='counsellor'&&item.is_active).map(item=><option key={item.id} value={item.id}>{item.full_name}</option>)}</select></label>}{mentorSelection}<form onSubmit={addNote}><label className="sales-field">Conversation note<textarea name="note" required minLength={2} rows={3} placeholder="What did you discuss?"/></label><button className="sales-primary" disabled={saving}>Save note <Plus size={16}/></button></form><form onSubmit={addFollowup}><label className="sales-field">Follow up at<input name="when" type="datetime-local" required/></label><label className="sales-field">Follow-up notes<input name="notes" placeholder="Next steps"/></label><button className="sales-primary" disabled={saving}>Schedule follow-up <Clock3 size={16}/></button></form></section><section className="sales-panel"><h2>Notes</h2>{detail.notes.length?detail.notes.map(item=><div className="sales-entry" key={item.id}><b>{item.author}</b><small>{date(item.created_at)}</small><p>{item.note}</p></div>):<p className="sales-empty">No notes yet.</p>}</section>{enquiryFollowups}<section className="sales-panel"><h2>Activity</h2>{detail.activity.map(item=><div className="sales-entry" key={item.id}><b>{item.description}</b><small>{date(item.created_at)}</small></div>)}</section></div></>:<p>Loading enquiry…</p>}</>}
    {view==='notifications'&&<><div className="sales-heading"><span>STAY UP TO DATE</span><h1>Notifications <em>({unread}).</em></h1></div><section className="sales-panel"><div className="sales-panel-head"><h2>Recent activity</h2><button onClick={()=>markRead()}>Mark all read</button></div>{notices.length?notices.map(item=><div className={`sales-notice ${item.is_read?'':'is-unread'}`} key={item.id}><Bell size={19}/><div><a href={`${base}/enquiries/${item.enquiry_id}`}><b>{item.title}</b></a><p>{item.message}</p><small>{date(item.created_at)}</small></div>{!item.is_read&&<button onClick={()=>markRead(item.id)}>Mark read</button>}</div>):<p className="sales-empty">No notifications yet.</p>}</section></>}
    {view==='reports'&&<><div className="sales-heading"><span>DATABASE REPORTS</span><h1>Growth at a <em>glance.</em></h1><p>These figures come from saved student enquiries.</p></div><div className="sales-metrics"><article><small>Total enquiries</small><strong>{summary?.total||0}</strong></article><article><small>Enrollments</small><strong>{summary?.enrolled||0}</strong></article><article><small>Conversion</small><strong>{summary?.conversionRate||0}%</strong></article></div><ReportPanel reports={reports}/><section className="sales-panel"><div className="sales-panel-head"><div><h2>Student enquiry report</h2><p className="sales-report-caption">{leadTotal} enquiries · newest first</p></div><div className="sales-report-actions"><a href="/api/enquiries/export">Export CSV</a><a href={`${base}/enquiries`}>Manage enquiries <ArrowRight size={16}/></a></div></div><p className="sales-search-summary" role="status">{searching?"Searching enquiries…":query?leadTotal+" result"+(leadTotal===1?"":"s")+" for “"+query+"”":leadTotal+" enquiries"}</p>{leads.length?<LeadTable leads={leads} base={base}/>:<p className="sales-empty">{query?"No enquiries match this search. Try a name, email, phone number or lead ID.":"No enquiries to show yet."}</p>}{leads.length<leadTotal&&<button className="sales-load-more" onClick={loadMore}>Load more enquiries ({leadTotal-leads.length} remaining)</button>}</section></>}
    {view==='team'&&admin&&<><div className="sales-heading"><span>ACCOUNT MANAGEMENT</span><h1>Your <em>team.</em></h1></div><div className="sales-detail-grid"><section className="sales-panel"><h2>Add a team member</h2><form onSubmit={createStaff} className="sales-team-form"><label className="sales-field">Full name<input name="name" required/></label><label className="sales-field">Email<input name="email" type="email" required/></label><label className="sales-field">Temporary password<input name="password" type="password" minLength={12} required/></label><label className="sales-field">Role<select name="role"><option value="counsellor">Counsellor</option><option value="sales_manager">Admin</option><option value="mentor">Mentor</option></select></label><button className="sales-primary" disabled={saving}>Create account <Plus size={16}/></button></form></section><section className="sales-panel"><h2>Team accounts</h2>{team.map(item=><div className="sales-staff-row" key={item.id}><span><b>{item.full_name}</b><small>{item.email} · {staffRoleLabel(item.role)}</small></span><button onClick={()=>setStaffActive(item.id,!item.is_active)}>{item.is_active?'Deactivate':'Activate'}</button></div>)}</section></div><section className="sales-panel"><h2>Student enrollments</h2><p className="sales-report-caption">Choose a mentor for each enrolled student below. If a student is missing, mark their enquiry Enrolled and have them register with the same email address.</p>{!team.some(person=>person.role==='mentor'&&person.is_active)&&<p className="sales-empty">No active mentor accounts yet. Create one above using the Mentor role, then select them here.</p>}{enrollments.length?enrollments.map(item=><div className="sales-staff-row" key={item.id}><span><b>{item.studentName}</b><small>{item.studentEmail} · {courseName(item.courseSlug)}</small></span><label className="sales-field">Assign mentor<select aria-label={`Mentor for ${item.studentName}`} value={item.mentorId||''} onChange={event=>assignMentor(item.id,event.target.value?Number(event.target.value):null)}><option value="">No mentor assigned</option>{team.filter(person=>person.role==='mentor'&&person.is_active).map(person=><option value={person.id} key={person.id}>{person.full_name}</option>)}</select></label></div>):<p className="sales-empty">No student accounts are linked to enrolled enquiries yet. Open Enquiries, mark a student Enrolled, then have them register using the same email address. Their mentor selector will appear here. <a href="/admin/enquiries">Open enquiries →</a></p>}</section></>}
  </main></div>{toast&&<div className="sales-toast" role="status"><Bell size={18}/><span>{toast}</span><button onClick={()=>setToast('')} aria-label="Dismiss"><X size={15}/></button></div>}</div>;
}

function LeadTable({ leads, base }: { leads: Lead[]; base: string }) {
  if (!leads.length) return <p className="sales-empty">No enquiries to show yet.</p>;
  return <div className="sales-table-wrap"><table><thead><tr><th>Lead</th><th>Student</th><th>Course</th><th>Status</th><th>Assigned to</th><th>Received</th><th></th></tr></thead><tbody>{leads.map(item=><tr key={item.id}><td><b>{item.lead_reference}</b></td><td><strong>{item.student_name}</strong><small>{item.email}</small><small>{item.phone}</small></td><td>{courseName(item.course_slug)}</td><td><span className={`sales-status sales-status-${item.status.toLowerCase()}`}>{label(item.status)}</span></td><td>{item.assigned_name||'Unassigned'}</td><td>{date(item.created_at)}</td><td><a href={`${base}/enquiries/${item.id}`} aria-label={`View ${item.student_name}`}><ChevronRight size={18}/></a></td></tr>)}</tbody></table></div>;
}

function ReportPanel({reports}:{reports:Reports}) {
  const max=Math.max(1,...reports.daily.map(item=>item.count));
  return <div className="sales-report-grid"><section className="sales-panel"><h2>Enquiry trend · last 14 days</h2>{reports.daily.length?<div className="sales-trend">{reports.daily.map(item=><div key={item.day} title={item.day+' · '+item.count+' enquiries'}><span style={{height:(item.count/max*100)+'%'}}/><small>{item.day.slice(5)}</small></div>)}</div>:<p className="sales-empty">Trend data will appear after the first enquiry.</p>}</section><section className="sales-panel"><h2>Course interest</h2>{reports.courses.length?reports.courses.map(item=><div className="sales-course-report" key={item.course}><span>{item.course}</span><b>{item.count}</b></div>):<p className="sales-empty">Course interest will appear here.</p>}</section></div>;
}
