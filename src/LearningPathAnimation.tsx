import { useLayoutEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { BookOpen, Check, Code2, Sparkles } from 'lucide-react';
import { gsap } from 'gsap';
import './LearningPathAnimation.css';

/** Scroll-aware HTML → SkilnQ → guided-learning transformation for the foundations card. */
export default function LearningPathAnimation() {
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    if (reduced) {
      gsap.set(node.querySelectorAll('[data-sequence]'), { autoAlpha: 1, clearProps: 'transform' });
      gsap.set(node.querySelector('.lp-ring-progress'), { strokeDashoffset: 0 });
      return;
    }

    const ring = node.querySelector<SVGCircleElement>('.lp-ring-progress');
    const ringLength = ring?.getTotalLength() ?? 0;
    let observer: IntersectionObserver | undefined;
    const context = gsap.context(() => {
      gsap.set(node.querySelectorAll('[data-sequence]'), { autoAlpha: 0 });
      if (reduced) {
        gsap.set('.lp-html-card', { autoAlpha: 1, xPercent: 0, yPercent: 0, scale: .88, rotationZ: -4 });
        gsap.set('.lp-guide-card', { autoAlpha: 1, xPercent: 95, yPercent: 40, scale: .9, rotationZ: 3 });
        gsap.set('.lp-brand-logo', { autoAlpha: 1, scale: .88, rotationY: 0 });
        gsap.set('.lp-guide-content', { autoAlpha: 1, y: 0 });
        gsap.set('.lp-ring-progress', { strokeDasharray: ringLength, strokeDashoffset: 0 });
        gsap.set('.lp-orbit-dot', { autoAlpha: 1, scale: 1 });
        return;
      }
      gsap.set('.lp-html-card', { autoAlpha: 1, xPercent: -105, yPercent: -74, scale: .42, rotationY: -18, rotationZ: -8, transformOrigin: 'center' });
      gsap.set('.lp-guide-card', { autoAlpha: 1, xPercent: 105, yPercent: 48, scale: .5, rotationY: 18, rotationZ: 7, transformOrigin: 'center' });
      gsap.set('.lp-brand-logo', { autoAlpha: 0, scale: .52, rotationY: -70, transformOrigin: 'center' });
      gsap.set('.lp-guide-content', { autoAlpha: 0, y: 10 });
      gsap.set('.lp-ring-progress', { strokeDasharray: ringLength, strokeDashoffset: ringLength });
      gsap.set('.lp-orbit-dot', { autoAlpha: .35, scale: .7, transformOrigin: 'center' });
      gsap.set('.lp-code-float', { autoAlpha: .55 });

      const tl = gsap.timeline({ paused: true, repeat: -1, repeatDelay: .08 });
      tl.to('.lp-html-card', { xPercent: 0, yPercent: 0, scale: 1, rotationY: 0, rotationZ: -5, duration: 1.35, ease: 'elastic.out(1,.78)' }, 1)
        .to('.lp-html-card', { scale: .9, xPercent: -4, duration: .5, ease: 'power2.inOut' }, 2.55)
        .to('.lp-brand-logo', { autoAlpha: 1, scale: 1, rotationY: 0, duration: .72, ease: 'back.out(1.5)' }, 2.72)
        .to('.lp-html5-mark, .lp-html-caption', { autoAlpha: 0, scale: .84, duration: .32, ease: 'power2.in' }, 2.62)
        .to('.lp-html-card', { xPercent: -7, scale: .78, rotationZ: -2, duration: .4 }, 3.86)
        .to('.lp-guide-card', { xPercent: 0, yPercent: 0, scale: 1, rotationY: 0, rotationZ: 3, duration: 1.1, ease: 'back.out(1.35)' }, 4)
        .to('.lp-guide-content', { autoAlpha: 1, y: 0, duration: .48, stagger: .08, ease: 'power2.out' }, 4.55)
        .to('.lp-ring-progress', { strokeDashoffset: 0, duration: .78, ease: 'power1.inOut' }, 2.7)
        .to('.lp-orbit-dot', { autoAlpha: 1, scale: 1.15, duration: .25, stagger: .32, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 2.75)
        .to('.lp-html-card', { y: -4, duration: .7, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 5.1)
        .to('.lp-guide-card', { y: -5, duration: .72, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 5.1)
        .to({}, { duration: .35 }, 6.15)
        .to('.lp-guide-content, .lp-brand-logo', { autoAlpha: 0, y: 5, duration: .2 }, 6.48)
        .to('.lp-ring-progress', { strokeDashoffset: ringLength, duration: .24, ease: 'power1.in' }, 6.48)
        .to('.lp-html-card', { xPercent: -105, yPercent: -74, scale: .42, rotationY: -18, rotationZ: -8, duration: .46, ease: 'power2.inOut' }, 6.5)
        .to('.lp-guide-card', { xPercent: 105, yPercent: 48, scale: .5, rotationY: 18, rotationZ: 7, duration: .46, ease: 'power2.inOut' }, 6.5)
        .set('.lp-html5-mark, .lp-html-caption', { autoAlpha: 1, scale: 1 }, 6.98);

      observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) tl.play();
        else tl.pause();
      }, { threshold: .15 });
      observer.observe(node);
    }, node);
    return () => { observer?.disconnect(); context.revert(); };
  }, [reduced]);

  return <div ref={root} className="learning-path-animation" aria-label="Animated learning path from HTML foundations to guided learning">
    <svg className="lp-orbit" viewBox="0 0 520 300" aria-hidden="true">
      <defs><linearGradient id="lp-ring-gradient" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#d926a9"/><stop offset=".52" stopColor="#8b5cf6"/><stop offset="1" stopColor="#3b82f6"/></linearGradient></defs>
      <ellipse className="lp-ring-base" cx="260" cy="152" rx="208" ry="82" transform="rotate(-12 260 152)"/>
      <ellipse className="lp-ring-progress" cx="260" cy="152" rx="208" ry="82" transform="rotate(-12 260 152)"/>
      <circle className="lp-orbit-dot" cx="70" cy="198" r="4"/><circle className="lp-orbit-dot" cx="136" cy="95" r="3"/><circle className="lp-orbit-dot" cx="427" cy="87" r="4"/><circle className="lp-orbit-dot" cx="450" cy="183" r="3"/>
    </svg>
    <div className="lp-center-shell" aria-hidden="true"/>
    <motion.div className="lp-code-float lp-code-left" animate={reduced?{}:{y:[0,-7,0],rotate:[-7,-4,-7]}} transition={{duration:4.2,repeat:Infinity,ease:'easeInOut'}}><Code2 size={19}/></motion.div>
    <motion.div className="lp-code-float lp-code-right" animate={reduced?{}:{y:[0,6,0],rotate:[6,3,6]}} transition={{duration:3.8,repeat:Infinity,ease:'easeInOut',delay:.3}}>&lt;div&gt;</motion.div>
    <motion.span className="lp-tiny-spark" animate={reduced?{}:{opacity:[.35,1,.35],scale:[.85,1.15,.85]}} transition={{duration:2.6,repeat:Infinity}}><Sparkles size={13}/></motion.span>
    <div className="lp-html-card lp-glass-card" data-sequence>
      <span className="lp-card-index">HTML / 01</span>
      <div className="lp-html5-mark" aria-label="HTML5"><svg viewBox="0 0 64 72" role="img"><path d="M5 2h54l-5 59-22 9L10 61 5 2Z" fill="url(#html5-fill)"/><path d="M17 15h31l-1 8H26l1 8h19l-2 21-12 5-12-5-1-11h8l1 6 4 2 5-2 1-8H19l-2-24Z" fill="#fff"/><defs><linearGradient id="html5-fill" x1="8" y1="4" x2="56" y2="64"><stop stopColor="#ff7042"/><stop offset="1" stopColor="#e13a24"/></linearGradient></defs></svg></div>
      <span className="lp-html-caption">HTML5</span>
    </div>
    <div className="lp-brand-logo" data-sequence><img src="/assets/skilnq-brand.png" alt="SkilnQ"/></div>
    <div className="lp-guide-card lp-glass-card" data-sequence>
      <span className="lp-card-index lp-guide-index">GUIDED / 03</span>
      <div className="lp-guide-icon lp-guide-content"><BookOpen size={25}/></div>
      <span className="lp-guide-title lp-guide-content">GUIDE</span>
      <span className="lp-guide-check lp-guide-content"><Check size={13}/></span>
      <span className="lp-guide-caption lp-guide-content">Mentor support</span>
    </div>
  </div>;
}
