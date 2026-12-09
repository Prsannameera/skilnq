import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { post } from './api';
import './AuthPage.css';

export default function PasswordResetPage({ reset = false }: { reset?: boolean }) {
  const token = new URLSearchParams(window.location.search).get('token') || '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [complete, setComplete] = useState(false);

  useEffect(() => { document.title = `${reset ? 'Reset password' : 'Forgot password'} | SkilnQ`; }, [reset]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reset && password !== confirm) { setNotice('Passwords do not match.'); return; }
    setPending(true);
    setNotice('');
    try {
      const result = await post<{ message: string }>(reset ? '/auth/reset-password' : '/auth/forgot-password', reset ? { token, password } : { email });
      setNotice(result.message);
      setComplete(true);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Please try again shortly.');
    } finally { setPending(false); }
  }

  return <main className="account-page account-reset-page"><div className="account-shell">
    <section className="account-story" aria-label="About SkilnQ learning">
      <a className="brand account-brand" href="/" aria-label="SkilnQ home"><span className="brand-symbol"><img src="/assets/skilnq-brand.png" alt="" /></span><span className="brand-word">SkilnQ</span></a>
      <div className="account-story-copy"><span className="account-kicker">LEARN · BUILD · GROW</span><h1>Keep your<br /><em>learning moving.</em></h1><p>Get back to your courses, recordings and mentor guidance.</p></div>
      <div className="account-story-art" aria-hidden="true"><div className="account-art-glow" /><img src="/assets/hero-home-learning-hub.png" alt="" /></div>
    </section>
    <section className="account-form-side" aria-labelledby="account-title">
      <div className="account-form-top"><a href="/login" className="account-back"><ArrowLeft size={17} /> Back to sign in</a><span>SKILNQ ACCOUNT</span></div>
      <div className="account-panel"><span className="account-panel-kicker">ACCOUNT RECOVERY</span><h2 id="account-title">{reset ? 'Set a new password' : 'Forgot your password?'}</h2><p>{reset ? 'Choose a new password for your SkilnQ account.' : 'Enter your account email. We’ll send a one time reset link.'}</p>
        {(!complete && (!reset || token)) ? <form className="account-form account-reset-form" onSubmit={submit}>
          {!reset ? <label className="account-field"><span>Email address</span><span className="account-input-wrap"><Mail size={18} /><input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" /></span></label> : <>
            <label className="account-field"><span>New password</span><span className="account-input-wrap"><LockKeyhole size={18} /><input type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={event => setPassword(event.target.value)} placeholder="At least 8 characters" /><button className="account-reveal" type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
            <label className="account-field"><span>Confirm password</span><span className="account-input-wrap"><LockKeyhole size={18} /><input type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={8} maxLength={128} required value={confirm} onChange={event => setConfirm(event.target.value)} placeholder="Repeat your new password" /></span></label>
          </>}
          <button className="account-submit" disabled={pending}>{pending ? 'Please wait…' : reset ? 'Update password' : 'Send reset link'}</button>
        </form> : null}
        {reset && !token && <p className="account-notice" role="alert">This reset link is missing its code. Request a new link.</p>}
        {notice && <p className="account-notice" role="status">{notice}</p>}
        <p className="account-switch">{complete && reset ? <a href="/login">Sign in with your new password</a> : <a href={reset ? '/forgot-password' : '/login'}>{reset ? 'Request another link' : 'Back to sign in'}</a>}</p>
      </div>
      <div className="account-bottom-note">SkilnQ · Learn with purpose. Grow with confidence.</div>
    </section>
  </div></main>;
}
