import { useRef, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { post } from './api';

export default function EnquiryForm({ courseSlug, courseTitle, source, onBack, initialName, initialEmail }: { courseSlug: string; courseTitle: string; source: string; onBack?: () => void; initialName?: string; initialEmail?: string }) {
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const key = useRef(crypto.randomUUID());

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const values = new FormData(event.currentTarget);
    setPending(true); setError('');
    try {
      await post('/enquiries', {
        fullName: values.get('name'), email: values.get('email'), phone: values.get('phone'),
        courseSlug, message: values.get('message') || undefined, leadSource: source,
        idempotencyKey: key.current, consent: values.get('consent') === 'on',
      });
      setSent(true);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not send your enquiry. Please try again.'); }
    finally { setPending(false); }
  }

  if (sent) return <div className="course-enquiry-success" role="status"><Check size={19}/><span><b>Enquiry received.</b><small>Thank you for your interest in SkilnQ! Our training counsellor will contact you shortly.</small></span></div>;
  return <form className="course-enquiry-form" onSubmit={submit}>
    <label>Your name<input name="name" autoComplete="name" required minLength={2} maxLength={160} defaultValue={initialName} placeholder="Enter your name"/></label>
    <div className="course-enquiry-form-row"><label>Email address<input name="email" type="email" autoComplete="email" required defaultValue={initialEmail} placeholder="you@example.com"/></label><label>Phone number<input name="phone" type="tel" autoComplete="tel" required pattern="[+0-9][0-9 ()-]{6,20}" placeholder="Your phone number"/></label></div>
    <label>Course<input name="course" value={courseTitle} readOnly/></label>
    <label>What would you like to know?<textarea name="message" rows={onBack ? 2 : 3} maxLength={3000} placeholder="Fees, schedule, curriculum…"/></label>
    <label className="enquiry-consent"><input type="checkbox" name="consent" required/> <span>I agree to be contacted about this course enquiry. We use these details to respond and arrange a follow-up.</span></label>
    {error && <p className="enquiry-error" role="alert">{error}</p>}
    <div className="course-inline-enquiry-actions"><button className="button button-primary" type="submit" disabled={pending}>{pending ? 'Sending…' : 'Send enquiry'} <ArrowRight size={16}/></button>{onBack && <button className="course-enquiry-back" type="button" onClick={onBack}>Back to course details</button>}</div>
  </form>;
}
