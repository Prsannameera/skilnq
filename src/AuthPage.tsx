import { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, BriefcaseBusiness, Check, Code2, Eye, EyeOff, GraduationCap, LockKeyhole, Mail, Phone, Radio, UserRound } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { accountDestination, post, type AccountUser } from './api';
import './AuthPage.css';
import GoogleIdentityButton from './GoogleIdentityButton';

type Role = 'student' | 'mentor';

const courseOptions = [
  { value: 'full-stack', label: 'Full Stack Development' },
  { value: 'full-stack-ai', label: 'Full Stack + AI, ML & DL' },
  { value: 'full-stack-fabric-power-bi', label: 'Full Stack + Fabric + Power BI' },
  { value: 'forward-deployed-engineer', label: 'Forward Deployed Engineer' },
];

export default function AuthPage({ register = false }: { register?: boolean }) {
  const search = new URLSearchParams(window.location.search);
  const [googleNotice, setGoogleNotice] = useState(search.get('google') ? 'Google sign-in was not completed. Please try again.' : '');
  const [googleProfile, setGoogleProfile] = useState<{ fullName: string; email: string; credential: string } | null>(null);
  const [role, setRole] = useState<Role>(!register && search.get('role') === 'mentor' ? 'mentor' : 'student');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const reduceMotion = useReducedMotion();
  const requestedCourse = search.get('course') || '';
  const [course, setCourse] = useState(courseOptions.some(item => item.value === requestedCourse) ? requestedCourse : '');

  useEffect(() => { document.title = `${register ? 'Create account' : 'Sign in'} | SkilnQ`; }, [register]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (register && password !== confirm) {
      setNotice('The passwords do not match. Please check them and try again.');
      return;
    }
    const values = new FormData(event.currentTarget);
    setPending(true);
    setNotice('');
    try {
      const result = register
        ? await post<{ user: AccountUser }>('/auth/register', { fullName: values.get('name'), email: values.get('email'), phone: values.get('phone'), password, courseSlug: course || undefined })
        : await post<{ user: AccountUser }>('/auth/login', { email: values.get('email'), password });
      window.location.assign(accountDestination(result.user.role));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Unable to connect. Please try again.');
      setPending(false);
    }
  }

  async function acceptGoogle(credential: string) {
    setGoogleNotice('');
    try {
      if (register) {
        const { profile } = await post<{ profile: { fullName: string; email: string } }>('/auth/google/identity', { credential, action: 'preview' });
        setGoogleProfile({ ...profile, credential });
      } else {
        const { user } = await post<{ user: AccountUser }>('/auth/google/identity', { credential, action: 'login' });
        window.location.assign(accountDestination(user.role));
      }
    } catch (error) {
      setGoogleNotice(error instanceof Error ? error.message : 'Please try Google sign-in again.');
    }
  }

  async function completeGoogle(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!googleProfile || pending) return;
    const data = new FormData(event.currentTarget);
    setPending(true);
    setGoogleNotice('');
    try {
      const { user } = await post<{ user: AccountUser }>('/auth/google/identity', {
        action: 'register', credential: googleProfile.credential,
        details: { phone: data.get('phone'), courseSlug: course || undefined, consent: data.get('consent') === 'on' },
      });
      window.location.assign(accountDestination(user.role));
    } catch (error) {
      setGoogleNotice(error instanceof Error ? error.message : 'Please try Google registration again.');
    } finally {
      setPending(false);
    }
  }

  return <main className="account-page">
    <div className="account-shell">
      <section className="account-story" aria-label="About SkilnQ learning">
        <a className="brand account-brand" href="/" aria-label="SkilnQ home"><span className="brand-symbol"><img src="/assets/skilnq-brand.png" alt="" /></span><span className="brand-word">SkilnQ</span></a>
        <motion.div className="account-story-copy" initial={reduceMotion ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6 }}>
          <span className="account-kicker">LEARN · BUILD · GROW</span>
          <h1>{register ? <>Start your<br />learning journey<br />with <em>SkilnQ.</em></> : <>Build in-demand<br /><em>IT skills.</em></>}</h1>
          <p>{register ? 'Build job-ready skills with expert mentorship and real-time practice.' : 'Learn with strong fundamentals, real projects, and expert guidance.'}</p>
        </motion.div>
        <div className="account-story-art" aria-hidden="true"><div className="account-art-glow" /><img src="/assets/hero-home-learning-hub.png" alt="" /><span className="account-art-token account-art-token-code"><Code2 size={18} /></span><span className="account-art-token account-art-token-book"><BookOpen size={18} /></span></div>
        <div className="account-benefits" aria-label="Learning benefits"><span><GraduationCap size={19} /> Expert mentors</span><span><Code2 size={19} /> Real projects</span><span><Radio size={19} /> Recorded classes</span><span><BriefcaseBusiness size={19} /> Career support</span></div>
      </section>

      <section className="account-form-side" aria-labelledby="account-title">
        <div className="account-form-top"><a href="/" className="account-back"><ArrowLeft size={17} /> Back to home</a><span>SKILNQ ACCOUNT</span></div>
        <motion.div className="account-panel" initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .55, delay: .1 }}>
          <span className="account-panel-kicker">{register ? 'JOIN THE LEARNING JOURNEY' : 'WELCOME BACK'}</span>
          <h2 id="account-title">{register ? 'Create your account' : 'Welcome to SkilnQ'} <span aria-hidden="true">✦</span></h2>
          <p>{register ? 'Take the next step in your career.' : 'Sign in to continue your learning journey.'}</p>

          {!register && <div className="account-role-tabs" role="group" aria-label="Account type"><button type="button" className={role === 'student' ? 'is-active' : ''} aria-pressed={role === 'student'} onClick={() => { setRole('student'); setNotice(''); }}><UserRound size={17} /> Student</button><button type="button" className={role === 'mentor' ? 'is-active' : ''} aria-pressed={role === 'mentor'} onClick={() => { setRole('mentor'); setNotice(''); }}><GraduationCap size={18} /> Mentor</button></div>}

          {googleProfile ? <form className="account-form account-form-register account-google-details" onSubmit={completeGoogle}>
            <label className="account-field"><span>Full name</span><span className="account-input-wrap"><input value={googleProfile.fullName} readOnly /></span></label>
            <label className="account-field"><span>Email address</span><span className="account-input-wrap"><input value={googleProfile.email} readOnly /></span></label>
            <label className="account-field"><span>Phone number</span><span className="account-input-wrap"><Phone size={18} /><input name="phone" type="tel" autoComplete="tel" minLength={7} maxLength={32} required /></span></label>
            <label className="account-field"><span>Interested course <small>(optional)</small></span><span className="account-input-wrap account-select-wrap"><BookOpen size={18} /><select value={course} onChange={event => setCourse(event.target.value)}><option value="">Choose a learning path</option>{courseOptions.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></span></label>
            <div className="account-form-options"><label className="account-checkbox"><input type="checkbox" name="consent" required /> <span>I agree to be contacted about my SkilnQ account.</span></label></div>
            <button className="account-submit" disabled={pending}>{pending ? 'Please wait…' : 'Create student account'}</button>
            <button className="account-google-cancel" type="button" disabled={pending} onClick={() => { setGoogleProfile(null); setGoogleNotice(''); }}>Back to registration</button>
          </form> : <form className={register ? 'account-form account-form-register' : 'account-form'} onSubmit={submit}>
            {register && <label className="account-field"><span>Full name</span><span className="account-input-wrap"><UserRound size={18} /><input name="name" autoComplete="name" required placeholder="Enter your full name" /></span></label>}
            <label className="account-field"><span>Email address</span><span className="account-input-wrap"><Mail size={18} /><input name="email" type="email" autoComplete="email" required placeholder="you@example.com" /></span></label>
            {register && <label className="account-field"><span>Phone number</span><span className="account-input-wrap"><Phone size={18} /><input name="phone" type="tel" autoComplete="tel" required placeholder="Your phone number" /></span></label>}
            {register && role === 'student' && <label className="account-field"><span>Interested course <small>(optional)</small></span><span className="account-input-wrap account-select-wrap"><BookOpen size={18} /><select name="course" value={course} onChange={event => setCourse(event.target.value)}><option value="">Choose a learning path</option>{courseOptions.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></span></label>}
            <label className="account-field"><span>Password</span><span className="account-input-wrap"><LockKeyhole size={18} /><input name="password" type={showPassword ? 'text' : 'password'} autoComplete={register ? 'new-password' : 'current-password'} minLength={8} required placeholder={register ? 'At least 8 characters' : 'Enter your password'} value={password} onChange={event => setPassword(event.target.value)} /><button className="account-reveal" type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
            {register && <label className="account-field"><span>Confirm password</span><span className="account-input-wrap"><LockKeyhole size={18} /><input name="confirmPassword" type={showConfirm ? 'text' : 'password'} autoComplete="new-password" minLength={8} required placeholder="Enter your password again" value={confirm} onChange={event => setConfirm(event.target.value)} /><button className="account-reveal" type="button" onClick={() => setShowConfirm(!showConfirm)} aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}>{showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>}
            <div className="account-form-options">{register ? <label className="account-checkbox"><input type="checkbox" required /> <span>I agree to be contacted about my SkilnQ account.</span></label> : <><label className="account-checkbox"><input type="checkbox" name="remember" /> <span>Remember me</span></label><a href="/forgot-password">Forgot password?</a></>}</div>
            <button className="account-submit" type="submit" disabled={pending}>{pending ? 'Please wait…' : register ? 'Create account' : `Sign in as ${role}`} <Check size={18} /></button>
            {notice && <p className="account-notice" role="status">{notice}</p>}
          </form>}
          <div className="account-google">
            {!googleProfile && <><span className="account-google-divider">or</span><GoogleIdentityButton register={register} onCredential={acceptGoogle} onError={setGoogleNotice} /></>}
            {googleNotice && <p className="account-notice" role="status">{googleNotice}</p>}
          </div>
          <p className="account-switch">{register ? 'Already have an account?' : 'New to SkilnQ?'} <a href={register ? `/login?role=${role}` : `/register?role=${role}`}>{register ? 'Sign in' : 'Create an account'}</a></p>
        </motion.div>
        <div className="account-bottom-note">SkilnQ · Learn with purpose. Grow with confidence.</div>
      </section>
    </div>
  </main>;
}
