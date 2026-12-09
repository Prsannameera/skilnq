import ProjectShowcase from './ProjectShowcase';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { ArrowDown, ArrowRight, ArrowUpRight, Award, BarChart3, BookOpen, BrainCircuit, BriefcaseBusiness, Check, ChevronDown, Code2, Database, GraduationCap, Layers3, Mail, MapPin, Menu, Phone, Play, Sparkles, X } from 'lucide-react';
import AuthPage from './AuthPage';
import PasswordResetPage from './PasswordResetPage';
import Dashboard from './Dashboard';
import EnquiryForm from './EnquiryForm';
const SalesPage = lazy(() => import('./SalesPage'));
const StaffLogin = lazy(() => import('./SalesPage').then(module => ({ default: module.StaffLogin })));


const courses = [
  { slug: 'full-stack', title: 'Full Stack Development', short: 'Full Stack', icon: Code2, image: '/assets/course-fullstack.png', intro: 'Build modern web applications from the first line of code to a complete, deployed product.', skills: ['HTML & CSS', 'JavaScript', 'React', 'Node.js'], modules: ['Web foundations: HTML, CSS and JavaScript', 'Interactive interfaces with React', 'Backend development and APIs', 'Databases and application architecture', 'Deploy a complete portfolio project'] },
  { slug: 'full-stack-ai', title: 'Full Stack + AI, ML & DL', short: 'Full Stack + AI', icon: BrainCircuit, image: '/assets/course-ai.png', intro: 'Combine full stack development with Python, machine learning and practical AI projects.', skills: ['Python', 'Machine Learning', 'Deep Learning', 'GenAI'], modules: ['Full stack foundations', 'Python for intelligent applications', 'Machine learning fundamentals', 'Deep learning and generative AI', 'Build an AI-integrated final project'] },
  { slug: 'full-stack-fabric-power-bi', title: 'Full Stack + Fabric + Power BI', short: 'Fabric + Power BI', icon: BarChart3, image: '/assets/course-data.png', intro: 'Pair software development with data engineering, analytics and business intelligence.', skills: ['Microsoft Fabric', 'Power Query', 'DAX', 'Power BI'], modules: ['Full stack foundations', 'Microsoft Fabric and Power Query', 'Data modeling and DAX', 'Power BI dashboards and storytelling', 'Deliver a Fabric + Power BI project'] },
  { slug: 'forward-deployed-engineer', title: 'Forward Deployed Engineer', short: 'Forward Deployed', icon: BrainCircuit, image: '/assets/course-ai.png', intro: 'Build and deliver AI-powered solutions for real customer needs, from discovery and prototype to production.', skills: ['Python & SQL', 'AI / GenAI', 'FastAPI & Cloud', 'System Design'], modules: ['Python and data engineering foundations', 'SQL and distributed systems', 'Machine learning, deep learning and NLP', 'Generative AI and agentic systems', 'Production AI with FastAPI, Docker and CI/CD', 'Observability, reliability and cost optimization', 'Scalable system design and customer-led projects'] },
];

const journey = [
  { step: '01', label: 'Learn', title: 'Start with solid foundations.', body: 'Build a clear understanding of the tools and concepts behind the work.', icon: BookOpen, accent: 'violet', detail: 'Guided lessons · Mentor support' },
  { step: '02', label: 'Build', title: 'Make work you can show.', body: 'Practice each skill in hands-on labs and real project challenges.', icon: Code2, accent: 'magenta', detail: 'Live projects · Portfolio proof' },
  { step: '03', label: 'Grow', title: 'Move toward what’s next.', body: 'Get career guidance to help you present your skills with confidence.', icon: BriefcaseBusiness, accent: 'blue', detail: 'Resume · Interviews · Job search' },
];

const enter = { hidden: { opacity: 0, y: 32, filter: 'blur(8px)' }, visible: { opacity: 1, y: 0, filter: 'blur(0px)' } };

function Reveal({ children, className = '', delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  return <motion.div className={className} variants={enter} initial={reduce ? false : 'hidden'} whileInView="visible" viewport={{ once: true, amount: .18 }} transition={{ duration: reduce ? 0 : .72, delay: reduce ? 0 : delay, ease: [.2, .72, .18, 1] }}>{children}</motion.div>;
}

function Brand() { return <a className="brand" href="/" aria-label="SkilnQ home"><span className="brand-symbol"><img src="/assets/skilnq-brand.png" alt=""/></span><span className="brand-word">SkilnQ</span></a>; }

function Header() {
  const [open, setOpen] = useState(false);
  return <header className="site-header"><div className="nav-shell"><Brand/><button className="menu-button" onClick={() => setOpen(!open)} aria-label="Toggle navigation">{open ? <X/> : <Menu/>}</button><nav className={open ? 'main-nav is-open' : 'main-nav'}><a href="/#home" onClick={() => setOpen(false)}>Home</a><a href="/courses" onClick={() => setOpen(false)}>Courses</a><a href="/#approach" onClick={() => setOpen(false)}>Our approach</a><a href="/#career" onClick={() => setOpen(false)}>Career support</a><a href="/login" onClick={() => setOpen(false)}>Login</a><a className="nav-cta" href="/register" onClick={() => setOpen(false)}>Get started <ArrowRight size={15}/></a></nav></div></header>;
}

function LearnMethodVisual() {
  const reduceMotion=useReducedMotion();
  return <div className="learn-method-visual">
    <div className="learn-method-glow"/>
    <motion.img src="/assets/learn-foundations-visual.png" alt="" animate={reduceMotion?{}:{y:[0,-5,0],scale:[1,1.012,1]}} transition={{duration:5.4,repeat:reduceMotion?0:Infinity,ease:'easeInOut'}} />
  </div>;
}

function GrowCareerVisual() {
  return <div className="grow-career-visual">
    <img className="grow-career-reference" src="/assets/grow-career-reference.png" alt="" />
  </div>;
}

function BuildProjectAnimation() {
  const reduceMotion=useReducedMotion();
  return <div className="build-project-animation">
    <div className="build-gif-glow"/>
    <img className="build-card-gif" src={reduceMotion?'/assets/build-card-animation-still.png':'/assets/build-card-animation.gif'} alt="" />
  </div>;
}

function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scale = useSpring(scrollYProgress, { stiffness: 110, damping: 28, restDelta: .001 });
  return <motion.div className="scroll-meter" style={{ scaleX: scale }} />;
}

function Hero() {
  return <section className="hero-section" id="home"><div className="hero-grid-bg"/><div className="hero-glow glow-one"/><div className="hero-glow glow-two"/><div className="hero-grain"/>
    <div className="hero-wrap">
      <div className="hero-copy"><motion.div className="eyebrow-pill" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6 }}><i/> PRACTICAL LEARNING. REAL MOMENTUM.</motion.div>
        <motion.h1 initial="hidden" animate="visible" variants={{ hidden: {}, visible: { transition: { staggerChildren: .16, delayChildren: .18 } } }}><motion.span variants={enter}>Build skills.</motion.span><motion.span variants={enter}>Make your <b>next move.</b></motion.span></motion.h1>
        <motion.p initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .75, duration: .7 }}>Learn through real projects, focused courses and career support that takes you from curious to capable.</motion.p>
        <motion.div className="hero-actions" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .95 }}><a className="button button-primary" href="/courses">Explore courses <ArrowRight size={17}/></a><a className="button button-glass" href="#approach">How SkilnQ works <ArrowDown size={16}/></a></motion.div>
        <motion.div className="hero-proof" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }}><span className="avatar-stack"><i>L</i><i>B</i><i>G</i></span><span><b>Learning that moves with you</b><small>Projects, mentors and career support in one path.</small></span></motion.div>
      </div>
      <div className="hero-stage hero-learning-art">
        <img src="/assets/hero-home-learning-hub.png" alt="SkilnQ learning hub with AI, coding, data and career tools" />
      </div>
    </div>
    <div className="hero-bottom-line"><span>LEARN <i>✳</i> BUILD <i>✳</i> GROW</span><span>SCROLL TO EXPLORE <ArrowDown size={13}/></span></div>
  </section>;
}

function Approach() {
  const [activeStep,setActiveStep]=useState(0);
  const sectionRef=useRef<HTMLElement>(null);
  const reduceMotion=useReducedMotion();
  useEffect(()=>{
    const section=sectionRef.current;
    if(!section)return;
    let timer:number|undefined;
    const observer=new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting&&!reduceMotion&&timer===undefined){
        timer=window.setInterval(()=>setActiveStep(current=>{
          if(current>=journey.length-1){window.clearInterval(timer);timer=undefined;return current;}
          return current+1;
        }),1900);
      }else if(!entry.isIntersecting&&timer!==undefined){
        window.clearInterval(timer);timer=undefined;
      }
    },{threshold:.25});
    observer.observe(section);
    return ()=>{observer.disconnect();if(timer!==undefined)window.clearInterval(timer);};
  },[reduceMotion]);
  const item=journey[activeStep];
  return <section ref={sectionRef} className="approach-section approach-services-section approach-scroll-section section-wrap" id="approach"><div className="approach-scroll-sticky">
    <div className="approach-service-layout">
      <div className="approach-service-left"><div className="approach-services-heading"><Reveal className="section-heading"><span className="section-kicker">THE SKILNQ METHOD</span><h2>Learn. <span>Build.</span><br/>Grow with purpose.</h2><p>Three clear stages turn focused learning into real work and a confident next step.</p></Reveal></div></div>
      <div className="approach-service-panel"><div className="approach-panel-topline"><span>SKILNQ / YOUR LEARNING PATH</span><div className="approach-panel-top-actions"><span>0{activeStep+1} <i/> 03</span><button className="approach-replay" type="button" aria-label="Show next method stage" title="Next stage" onClick={()=>setActiveStep(current=>(current+1)%journey.length)}><ArrowRight size={14}/></button></div></div><div className="approach-panel-watermark" aria-hidden="true">{item.label.toUpperCase()}</div>
        <AnimatePresence mode="wait"><motion.article key={item.step} className={`approach-panel-content approach-panel-${item.accent}`} initial={reduceMotion?false:{opacity:0,y:20,filter:'blur(7px)'}} animate={{opacity:1,y:0,filter:'blur(0px)'}} exit={reduceMotion?{opacity:0}:{opacity:0,y:-14,filter:'blur(5px)'}} transition={{duration:reduceMotion?0:.44,ease:[.2,.72,.18,1]}}>
          <div className="approach-panel-copy"><h3>{item.title}</h3><p>{item.body}</p><div className="approach-panel-tags">{item.detail.split(' · ').map(part=><span key={part}>{part}</span>)}</div></div>
          <div className="approach-panel-art" aria-hidden="true">{activeStep===0?<LearnMethodVisual/>:activeStep===1?<BuildProjectAnimation/>:<GrowCareerVisual/>}</div>
          <div className="approach-panel-outcome"><span>THE OUTCOME</span><b>{activeStep===0?'Strong foundations':activeStep===1?'Work you can show':'Confidence for your next move'}</b><a href={activeStep===2?'#career':'#courses'}>{activeStep===2?'Explore career support':'Explore courses'} <ArrowRight size={15}/></a></div>
        </motion.article></AnimatePresence>
      </div>
    </div>
  </div></section>;
}
function MetricCounter({value,prefix='',suffix=''}:{value:number;prefix?:string;suffix?:string}) {
  const ref=useRef<HTMLSpanElement>(null);
  const reduceMotion=useReducedMotion();
  const [count,setCount]=useState(0);
  useEffect(()=>{
    const element=ref.current;
    if(!element)return;
    let frame=0;
    let started:number|undefined;
    let triggered=false;
    const observer=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting||triggered)return;
      triggered=true;
      if(reduceMotion){setCount(value);observer.disconnect();return;}
      const tick=(time:number)=>{
        if(started===undefined)started=time;
        const progress=Math.min((time-started)/1350,1);
        const eased=1-Math.pow(1-progress,3);
        setCount(Math.round(value*eased));
        if(progress<1)frame=requestAnimationFrame(tick);else observer.disconnect();
      };
      frame=requestAnimationFrame(tick);
    },{threshold:.65});
    observer.observe(element);
    return ()=>{observer.disconnect();cancelAnimationFrame(frame);};
  },[value,reduceMotion]);
  return <span ref={ref}>{prefix}{count.toLocaleString('en-US')}{suffix}</span>;
}

function WhySkilnQ() {
  const reduceMotion=useReducedMotion();
  const metrics=[
    {value:10000,suffix:'+',label:'STUDENTS TRAINED'},
    {value:15000,suffix:'+',label:'PLACEMENTS DELIVERED'},
    {value:100,prefix:'',suffix:'%',label:'PLACEMENT SUCCESS RATE'},
    {value:3,label:'LOCATIONS',detail:'Chennai · Tirupati · Hyderabad'},
  ];
  return <section className="why-proof-section" id="why-skilnq"><div className="why-proof-inner section-wrap">
    <div className="why-proof-heading"><div className="why-proof-title"><span className="section-kicker">THE EXPERIENCE BEHIND SKILNQ</span><h2><motion.span className="why-proof-main-line" initial={reduceMotion?false:{opacity:0,y:24,filter:"blur(8px)"}} whileInView={{opacity:1,y:0,filter:"blur(0px)"}} viewport={{once:true,amount:.55}} transition={{duration:reduceMotion?0:.72,delay:reduceMotion?0:.08,ease:[.2,.72,.18,1]}}>Trust built</motion.span><br/><motion.span className="why-proof-accent-line" initial={reduceMotion?false:{opacity:0,y:24,filter:"blur(8px)"}} whileInView={{opacity:1,y:0,filter:"blur(0px)"}} viewport={{once:true,amount:.55}} transition={{duration:reduceMotion?0:.72,delay:reduceMotion?0:.24,ease:[.2,.72,.18,1]}}>over time.</motion.span></h2></div><motion.div className="why-proof-bridge" aria-hidden="true" initial={reduceMotion?false:{opacity:0,scaleX:.72}} whileInView={{opacity:1,scaleX:1}} viewport={{once:true,amount:.5}} transition={{duration:reduceMotion?0:.9,delay:.2,ease:[.2,.72,.18,1]}}><svg viewBox="0 0 520 120" preserveAspectRatio="none"><defs><linearGradient id="trust-flow" x1="0" x2="1"><stop offset="0" stopColor="#a855f7" stopOpacity=".05"/><stop offset=".48" stopColor="#c084fc" stopOpacity=".82"/><stop offset="1" stopColor="#a855f7" stopOpacity=".08"/></linearGradient></defs><path className="trust-flow-path" d="M4 78 C72 78 76 31 146 48 S224 99 294 66 S390 28 516 54"/><path className="trust-flow-path trust-flow-path-soft" d="M4 89 C89 89 95 51 166 64 S247 108 322 77 S421 43 516 67"/><circle className="trust-flow-node trust-flow-node-one" cx="146" cy="48" r="4"/><circle className="trust-flow-node trust-flow-node-two" cx="294" cy="66" r="4"/><circle className="trust-flow-node trust-flow-node-three" cx="422" cy="42" r="4"/></svg><span className="trust-flow-label">EXPERIENCE IN MOTION</span></motion.div><Reveal className="why-proof-copy" delay={.12}><p>SkilnQ is part of Raga Tech Source. These company-wide milestones reflect the experience behind the learning platform.</p><a href="/contact">Talk with our team <ArrowRight size={15}/></a></Reveal></div>
    <div className="why-proof-metrics">{metrics.map((metric,index)=><motion.div className="why-proof-metric" key={metric.label} initial={reduceMotion?false:{opacity:0,y:24,filter:'blur(4px)'}} whileInView={{opacity:1,y:0,filter:'blur(0px)'}} viewport={{once:true,amount:.5}} transition={{duration:reduceMotion?0:.58,delay:reduceMotion?0:index*.12,ease:[.2,.72,.18,1]}}><motion.span className="why-proof-value" initial={reduceMotion?false:{opacity:0,scale:.82,filter:"blur(7px)"}} whileInView={{opacity:1,scale:1,filter:"blur(0px)"}} viewport={{once:true,amount:.7}} transition={{duration:reduceMotion?0:.72,delay:reduceMotion?0:index*.12+.16,ease:[.2,.72,.18,1]}}><MetricCounter value={metric.value} prefix={metric.prefix} suffix={metric.suffix}/></motion.span><span className="why-proof-label">{metric.label}</span>{metric.detail&&<small className="why-proof-detail">{metric.detail}</small>}<span className="why-proof-marker">0{index+1}</span></motion.div>)}</div>
    <p className="why-proof-note">Figures are reported by Raga Tech Source; individual learner outcomes vary.</p>
  </div></section>;
}
function CourseVisual({ course, index }: { course: typeof courses[number]; index: number }) {
  const Icon = course.icon;
  return <div className={`deck-card-art art-course-${index}`} aria-hidden="true">
    <div className="art-grid"/><div className="art-aura"/>
    <div className="art-topline"><span><i/><i/><i/></span><small>SKILNQ / LAB 0{index+1}</small></div>
    {index===0&&<div className="fullstack-build-stage">
      <div className="fullstack-scene-label">FULL STACK / FRONTEND → BACKEND</div>
      <div className="fullstack-app-window"><div className="fullstack-app-bar"><i/><i/><i/><span>my-app / dashboard</span></div><div className="fullstack-app-nav"><b>studio</b><span>PRODUCT&nbsp;&nbsp; WORK&nbsp;&nbsp; ABOUT</span></div><div className="fullstack-app-hero"><small>YOUR IDEAS, ONLINE</small><b>One app.<br/>Every layer.</b><i>OPEN PROJECT <ArrowRight size={8}/></i></div><div className="fullstack-app-widgets"><i><b/></i><i><b/></i><i><b/></i></div></div>
      <div className="fullstack-api-bridge"><span>REST API</span><i/><i/><i/></div>
      <div className="fullstack-backend-nodes"><div className="fullstack-node-card"><Code2 size={15}/><span><b>NODE.JS</b><small>API SERVER</small></span><i/></div><div className="fullstack-node-card fullstack-database-card"><Database size={15}/><span><b>DATABASE</b><small>SQL / DATA</small></span><i/></div><div className="fullstack-deploy-status"><Check size={10}/> DEPLOYED</div></div>
      <div className="fullstack-build-caption">INTERFACE <i/> SERVER <i/> DATABASE</div>
    </div>}
    {index===1&&<div className="aiml-model-stage">
      <div className="aiml-model-heading"><span>AI + MACHINE LEARNING / PATTERN LAB</span><b>ANALYZE → PREDICT</b></div>
      <div className="aiml-scatter-card"><div className="aiml-scatter-title"><span>FEATURE SPACE</span><b>LIVE SCAN</b></div><div className="aiml-scatter-grid"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div><span className="aiml-axis-label aiml-axis-x">FEATURE 01</span><span className="aiml-axis-label aiml-axis-y">FEATURE 02</span><div className="aiml-scan-beam"/></div>
      <div className="aiml-model-orb"><div className="aiml-model-orb-ring aiml-orb-ring-one"/><div className="aiml-model-orb-ring aiml-orb-ring-two"/><div className="aiml-model-orb-core"><BrainCircuit size={29}/><b>ML</b></div><small>MODEL ACTIVE</small></div>
      <div className="aiml-prediction-card"><small>CLASSIFICATION</small><b>Pattern found</b><span>Customer intent</span><strong>LIKELY TO CONVERT</strong><div className="aiml-probability-row"><i/><i/><i/></div><div className="aiml-confidence-label"><span>CONFIDENCE</span><b>96.4%</b></div></div>
      <div className="aiml-learning-label aiml-python-label">PYTHON</div><div className="aiml-learning-label aiml-deep-label">DEEP LEARNING</div>
      <div className="aiml-model-caption">FIND SIGNALS <i/> TURN THEM INTO INSIGHT</div>
    </div>}
    {index===2&&<div className="fabric-dashboard-scene">
      <div className="fabric-dashboard-header"><div><small>MICROSOFT FABRIC</small><b>OPERATIONS OVERVIEW</b></div><span><i/> LIVE</span></div>
      <div className="fabric-kpi-row"><div><small>REVENUE</small><b>$482K</b><i>+12.8%</i></div><div><small>ACTIVE USERS</small><b>8,240</b><i>+8.4%</i></div><div><small>CONVERSION</small><b>6.32%</b><i>+2.1%</i></div></div>
      <div className="fabric-analytics-grid"><div className="fabric-line-panel"><div className="fabric-panel-title"><b>Performance</b><small>Last 6 months</small></div><svg viewBox="0 0 320 120" preserveAspectRatio="none"><defs><linearGradient id="fabricLineStroke" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#d66be8"/><stop offset=".55" stopColor="#9472ff"/><stop offset="1" stopColor="#61b7f5"/></linearGradient><linearGradient id="fabricAreaFill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#a66cff" stopOpacity=".6"/><stop offset="1" stopColor="#4f86ef" stopOpacity="0"/></linearGradient></defs><path className="fabric-chart-area" d="M0 101 C24 85 35 94 54 76 S87 83 107 56 S145 75 166 48 S196 52 222 32 S258 49 281 19 S303 25 320 8V120H0Z"/><path className="fabric-chart-line" d="M0 101 C24 85 35 94 54 76 S87 83 107 56 S145 75 166 48 S196 52 222 32 S258 49 281 19 S303 25 320 8"/><circle cx="166" cy="48" r="4"/><circle cx="281" cy="19" r="4"/></svg><div className="fabric-chart-months"><span>JAN</span><span>MAR</span><span>MAY</span><span>JUL</span></div></div>
        <div className="fabric-mix-panel"><div className="fabric-panel-title"><b>Channel mix</b><small>By source</small></div><div className="fabric-mix-donut"><i/></div><div className="fabric-mix-legend"><span><i/> Web</span><span><i/> Direct</span><span><i/> Partner</span></div></div>
      </div>
      <div className="fabric-dashboard-footer"><span>POWER BI</span><i/><span>SEMANTIC MODEL</span><i/><span>DAX</span></div>
      <div className="fabric-filter-float">REGION <b>ALL MARKETS⌄</b></div>
    </div>}
    {index===3&&<div className="fde-live-scene">
      <div className="fde-live-heading"><span>FIELD ENGINEERING</span><small>IDEA → IN PRODUCTION</small></div>
      <div className="fde-request-note"><span>CLIENT BRIEF / 01</span><b>Turn a real need<br/>into a working tool.</b><i>DISCOVERY</i></div>
      <div className="fde-code-console"><div className="fde-console-bar"><i/><i/><i/><span>BUILD / SOLUTION</span></div><div className="fde-console-lines"><i/><i/><i/><i/><i/><i/></div><div className="fde-console-command"><b/><span>deploy --production</span></div></div>
      <div className="fde-browser-release"><div className="fde-release-bar"><i/><i/><i/><span>LIVE PREVIEW</span></div><div className="fde-release-screen"><span className="fde-release-logo"><Code2 size={19}/></span><i/><i/><b>READY FOR USERS</b></div></div>
      <div className="fde-release-stamp"><Check size={12}/> DEPLOYED</div>
      <div className="fde-delivery-path"><span>DISCOVER</span><i><b/></i><span>BUILD</span><i><b/></i><span>SHIP</span></div>
    </div>}
    <span className="art-bottom-tag"><Icon size={14}/>{index===0?'FULL STACK':index===1?'AI + MACHINE LEARNING':index===2?'FABRIC + POWER BI':'FORWARD DEPLOYED ENGINEERING'}</span>
  </div>;
}

function CourseShowcase() {
  const stackRef=useRef<HTMLDivElement>(null);
  const {scrollYProgress:stackProgress}=useScroll({target:stackRef,offset:['start start','end end']});
  const [selectedCourse,setSelectedCourse]=useState<typeof courses[number]|null>(null);
  const [showEnquiry,setShowEnquiry]=useState(false);
  const reduceMotion=useReducedMotion();
  const scrollProgress=useTransform(stackProgress,value=>reduceMotion ? 0.58 : value);
  const stackTextX=useTransform(scrollProgress,[0,.25,.58,.82,1],[210,90,-130,-330,-520]);
  const stackTextOpacity=useTransform(scrollProgress,[0,.16,.38,.58,.8,1],[.08,.28,.62,.78,.78,.72]);
  const stackTextGlow=useTransform(scrollProgress,[0,.22,.48,.62,.84,1],['brightness(.7)','brightness(.85)','brightness(1.05)','brightness(1.16)','brightness(1.1)','brightness(1.02)']);
  // One card moves into place at a time. Each arrival nudges the previous panel
  // upward, leaving the layered top edges visible as in AltWill's services stack.
  const stackY=[useTransform(scrollProgress,[0,.09,.18,.38,1],[430,180,0,-42,-42]),useTransform(scrollProgress,[0,.16,.27,.37,.58,1],[520,520,180,0,-42,-42]),useTransform(scrollProgress,[0,.38,.49,.59,.79,1],[560,560,180,0,-42,-42]),useTransform(scrollProgress,[0,.6,.71,.81,1],[600,600,180,0,0])];
  const stackScale=[useTransform(scrollProgress,[0,.09,.18,.38,1],[.9,.97,1,.97,.94]),useTransform(scrollProgress,[0,.16,.27,.37,.58,1],[.9,.96,1,.97,.94,.94]),useTransform(scrollProgress,[0,.38,.49,.59,.79,1],[.9,.96,1,.97,.94,.94]),useTransform(scrollProgress,[0,.6,.71,.81,1],[.9,.96,1,1,1])];
  const stackOpacity=[useTransform(scrollProgress,[0,.025,.07,1],[0,1,1,1]),useTransform(scrollProgress,[0,.16,.2,1],[0,1,1,1]),useTransform(scrollProgress,[0,.38,.42,1],[0,1,1,1]),useTransform(scrollProgress,[0,.6,.64,1],[0,1,1,1])];
  return <><section className="course-section section-wrap" id="courses"><div className="course-section-top"><Reveal className="section-heading"><span className="section-kicker">CHOOSE YOUR PATH</span><h2>Skills for the work<br/><span>you want to do.</span></h2><p>Explore focused learning tracks packed with practical modules, project work and career preparation.</p></Reveal><div className="course-index"><span>01</span><i/>0{courses.length}</div></div>
    <div ref={stackRef} className="course-deck-wrap course-stack-wrap"><div className="course-stack-pin"><div className="course-deck-glow"/><div className="course-deck-floor"/><div className="course-stack-watermark" aria-hidden="true"><motion.span style={{x:stackTextX,opacity:stackTextOpacity,filter:stackTextGlow}}>THE SKILNQ APPROACH</motion.span></div>
      <motion.span className="course-float-icon course-float-code" animate={{y:[0,-11,0],rotate:[-7,5,-7]}} transition={{duration:5.2,repeat:Infinity,ease:'easeInOut'}}><Code2/></motion.span><motion.span className="course-float-icon course-float-star" animate={{y:[0,10,0],rotate:[0,12,0]}} transition={{duration:4.5,repeat:Infinity,ease:'easeInOut'}}><Sparkles/></motion.span><motion.span className="course-float-icon course-float-chart" animate={{y:[0,-8,0],rotate:[5,-5,5]}} transition={{duration:5.8,repeat:Infinity,ease:'easeInOut'}}><BarChart3/></motion.span>
      <div className="course-stack-stage">{courses.map((course,index)=>{return <motion.article key={course.slug} style={{y:stackY[index],rotateZ:0,scale:stackScale[index],opacity:stackOpacity[index]}} className={`deck-course-card stack-course-card stack-course-${index}`} data-course-dialog="true" role="button" tabIndex={0} aria-haspopup="dialog" aria-label={`View ${course.title} course details`} onClick={()=>{setShowEnquiry(false);setSelectedCourse(course)}} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();setShowEnquiry(false);setSelectedCourse(course)}}}>
          <CourseVisual course={course} index={index}/><div className="deck-card-content"><span className="deck-overline">{index===1?'FEATURED LEARNING PATH':`SKILNQ COURSE / 0${index+1}`}</span><h3>{course.title}</h3><p>{course.intro}</p><div className="deck-tags">{course.skills.slice(0,3).map(skill=><span key={skill}>{skill}</span>)}</div><div className="deck-card-actions"><span className="deck-details">View course details <ArrowRight size={15}/></span>          <button className="button button-primary deck-enroll-button" type="button" onClick={event=>{event.stopPropagation();setShowEnquiry(true);setSelectedCourse(course)}} onKeyDown={event=>event.stopPropagation()} aria-label={`Enquire about ${course.title}`}>Apply now <ArrowRight size={16}/></button></div></div>
        </motion.article>})}</div>
      <div className="stack-course-progress"><span>01 — 04</span><i/><span>SKILLS IN MOTION</span></div></div>
    </div>
  </section><CourseDetailsDialog course={selectedCourse} showEnquiry={showEnquiry} setShowEnquiry={setShowEnquiry} onClose={()=>{setSelectedCourse(null);setShowEnquiry(false)}}/></>;
}

function CourseDetailsDialog({course,showEnquiry,setShowEnquiry,onClose}:{course:typeof courses[number]|null;showEnquiry:boolean;setShowEnquiry:(value:boolean)=>void;onClose:()=>void}) {
  const reduceMotion=useReducedMotion();
  useEffect(()=>{
    if(!course)return;
    const previous=document.body.style.overflow;
    const closeOnEscape=(event:KeyboardEvent)=>{if(event.key==='Escape')onClose()};
    document.body.style.overflow='hidden';
    window.addEventListener('keydown',closeOnEscape);
    return ()=>{document.body.style.overflow=previous;window.removeEventListener('keydown',closeOnEscape)};
  },[course,onClose]);
  return <AnimatePresence>{course&&<motion.div className="course-details-overlay" role="presentation" onClick={onClose} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:reduceMotion?0:.2}}>
    <motion.section className="course-details-card" role="dialog" aria-modal="true" aria-labelledby="course-dialog-title" onClick={event=>event.stopPropagation()} initial={reduceMotion?false:{opacity:0,y:24,scale:.97}} animate={{opacity:1,y:0,scale:1}} exit={reduceMotion?{opacity:0}:{opacity:0,y:14,scale:.98}} transition={{duration:reduceMotion?0:.3,ease:[.2,.72,.18,1]}}>
      <div className="course-details-top"><div><span className="section-kicker">{showEnquiry?'SKILNQ / COURSE ENQUIRY':'SKILNQ / COURSE DETAILS'}</span><span className="course-details-track">{course.title.toUpperCase()}</span></div><button className="course-details-close" type="button" onClick={onClose} aria-label="Close course details"><X size={19}/></button></div>
      {showEnquiry?<div className="course-inline-enquiry"><h2 id="course-dialog-title">Enquire about<br/><span>{course.short}.</span></h2><p>Share your details and our team will help with course fees, schedule and curriculum.</p><EnquiryForm courseSlug={course.slug} courseTitle={course.title} source="course-card" onBack={()=>setShowEnquiry(false)}/></div>:<><h2 id="course-dialog-title">{course.title}</h2><p className="course-details-intro">{course.intro} {course.slug==='forward-deployed-engineer'?'Work across customer discovery, data, AI, cloud, application development and system design to take a solution from prototype to production.':'Build practical skills through guided learning, hands-on project work and support for your next career step.'}</p>
      <div className="course-details-facts"><div><small>LEARNING STYLE</small><b>Hands-on, end-to-end projects</b></div><div><small>CORE FOCUS</small><b>{course.skills.join(' · ')}</b></div></div>
      <div className="course-details-curriculum"><div className="course-details-section-head"><span>CURRICULUM</span><small>{course.modules.length} learning stages</small></div><ol>{course.modules.map((module,index)=><li key={module}><span>0{index+1}</span><b>{module}</b></li>)}</ol></div>
      <div className="course-details-fees"><div><span>FEES STRUCTURE</span><p>Ask us for the current course fee and available installment options.</p></div><button type="button" onClick={()=>setShowEnquiry(true)}>Ask about fees <ArrowRight size={15}/></button></div>
      <div className="course-details-includes"><span>COURSE SUPPORT</span><p>Project practice · Guided learning · Career support</p></div>
      {course.slug === 'forward-deployed-engineer' && <a className="button button-glass" href={`/courses/${course.slug}`}>View full learning path <ArrowRight size={15}/></a>}
      <button className="button button-primary course-details-enroll" type="button" onClick={()=>setShowEnquiry(true)}>Enquire now <ArrowRight size={17}/></button></>}
    </motion.section>
  </motion.div>}</AnimatePresence>;
}

function CareerSupport() {
  const reduceMotion=useReducedMotion();
  const support=[{icon:Award,title:'Resume & portfolio',text:'Make your projects and strengths clear to employers.',tone:'support-violet',tag:'SHOW YOUR WORK',detail:'Portfolio reviews · Resume guidance'},{icon:BriefcaseBusiness,title:'Interview practice',text:'Build confidence through realistic practice and feedback.',tone:'support-pink',tag:'SPEAK WITH CONFIDENCE',detail:'Mock interviews · Personal feedback'},{icon:Sparkles,title:'Career direction',text:'Choose a next step that fits your strengths and goals.',tone:'support-blue',tag:'PLAN YOUR NEXT STEP',detail:'Role clarity · Job search support'}];
  return <section className="career-section career-simple" id="career"><div className="career-simple-glow"/><div className="career-simple-inner section-wrap">
    <Reveal className="career-simple-heading"><span className="section-kicker">YOUR SKILLS, READY FOR WHAT’S NEXT</span><h2>Career support<br/><span>that moves you forward.</span></h2><p>Turn what you’ve learned into a confident next step with practical guidance at every stage.</p></Reveal>
    <div className="career-simple-grid">{support.map((item,index)=>{const Icon=item.icon;return <motion.article key={item.title} className={`career-simple-card ${item.tone}`} initial={reduceMotion?false:{opacity:0,y:36}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.25}} transition={{duration:reduceMotion?0:.65,delay:reduceMotion?0:index*.13,ease:[.2,.72,.18,1]}} whileHover={{y:-8,scale:1.018,transition:{duration:.22}}}>
      <div className="career-simple-card-top"><span className="career-simple-number">0{index+1}</span><motion.span className="career-simple-icon" animate={reduceMotion?{}:{y:[0,-5,0]}} transition={{duration:reduceMotion?0:3.4+index*.35,repeat:reduceMotion?0:Infinity,ease:'easeInOut',delay:index*.2}}><Icon size={22}/></motion.span></div>
      <small>{item.tag}</small><h3>{item.title}</h3><p>{item.text}</p><div className="career-simple-detail"><i/>{item.detail}</div>
    </motion.article>})}</div>
    <div className="career-simple-bottom"><span><GraduationCap size={17}/> Practical guidance for your next step</span><a className="button button-primary" href="#contact">Meet your support team <ArrowRight size={17}/></a></div>
  </div></section>;
}
function Contact() {
  return <section className="contact-section section-wrap" id="contact"><div className="contact-panel"><div className="contact-orb orb-left"/><div className="contact-orb orb-right"/><div className="contact-copy"><span className="section-kicker">YOUR NEXT MOVE STARTS HERE</span><h2>Let’s build something<br/><span>you’re proud of.</span></h2><p>Tell us what you want to learn. We’ll help you find the right place to start.</p><a className="button button-primary" href="/contact">Connect now <ArrowRight size={17}/></a></div><div className="contact-decoration contact-path-visual" aria-hidden="true"><div className="contact-path-line"/><div className="contact-path-pulse"/><div className="contact-path-node contact-path-learn"><BookOpen size={19}/><span>LEARN</span></div><div className="contact-path-node contact-path-build"><Code2 size={19}/><span>BUILD</span></div><div className="contact-path-node contact-path-grow"><BriefcaseBusiness size={19}/><span>GROW</span></div><div className="contact-path-base"><img src="/assets/skilnq-logo.svg" alt=""/><span>SKILNQ / YOUR NEXT STEP</span></div></div></div></section>;
}

function ContactPage() {
  return <><Header/><ScrollProgress/><main className="contact-page section-wrap"><section className="contact-page-intro"><span className="section-kicker">SKILNQ / CONTACT</span><h1>Let’s start a<br/><span>conversation.</span></h1><p>Whether you want to learn new skills or get career support, reach out and we’ll connect you with the right team.</p></section><section className="contact-page-card"><div className="contact-page-card-heading"><span className="section-kicker">WAYS TO REACH US</span><p>We’re happy to help you find your next step.</p></div><div className="contact-page-methods"><a className="contact-method" href="tel:+919391675269"><span className="contact-method-icon"><Phone size={19}/></span><span className="contact-method-copy"><small>CALL US</small><b>+91 93916 75269</b></span><ArrowUpRight size={17}/></a><a className="contact-method" href="mailto:contact@ragatechsource.com"><span className="contact-method-icon"><Mail size={19}/></span><span className="contact-method-copy"><small>EMAIL US</small><b>contact@ragatechsource.com</b></span><ArrowUpRight size={17}/></a><div className="contact-method contact-method-address"><span className="contact-method-icon"><MapPin size={19}/></span><span className="contact-method-copy"><small>LOCATIONS</small><div className="contact-address-list"><div><strong>Chennai · Registered office</strong><b>Tambaram, Chennai, Tamil Nadu</b></div><div><strong>Tirupati · Hub</strong><b>#23-8-65/1, 1st Floor, Plot No. 2,<br/>RC Road, Tirupati, Chittoor,<br/>Andhra Pradesh 517501</b></div></div></span></div></div></section><a className="contact-page-back" href="/">← Back to SkilnQ</a></main><Footer/></>;
}

function Footer() { return <footer className="site-footer"><div className="footer-top section-wrap"><div><Brand/><p>Turning technology into opportunity,<br/>one project at a time.</p></div><div><b>Explore</b><a href="/#approach">Our approach</a><a href="/courses">Courses</a><a href="/#career">Career support</a></div><div><b>Learning paths</b>{courses.map(course=><a key={course.slug} href={`/courses/${course.slug}`}>{course.title}</a>)}</div><div><b>Portal access</b><a href="/login?role=student">Student login</a><a href="/login?role=mentor">Mentor login</a><a href="/staff/login">Admin login</a></div><div><b>Talk to us</b><a href="mailto:contact@ragatechsource.com">contact@ragatechsource.com</a><a href="tel:+919391675269">+91 93916 75269</a></div></div><div className="footer-bottom section-wrap"><span>© 2026 Raga Tech Source Private Limited</span><span>Chennai · Tirupati · Hyderabad</span><a href="/">Back to top ↑</a></div></footer>; }

function Home() { return <><Header/><ScrollProgress/><main><Hero/><Approach/><CareerSupport/><WhySkilnQ/><Contact/></main><Footer/></>; }

function CoursesPage() { return <><Header/><ScrollProgress/><main className="courses-page"><CourseShowcase/></main><Footer/></>; }

function CourseDetail({ course }: { course: typeof courses[number] }) {
  const Icon=course.icon;
  const [expanded,setExpanded]=useState(0);
  const [showEnquiry,setShowEnquiry]=useState(false);
  useEffect(()=>{
    if(!showEnquiry)return;
    const closeOnEscape=(event:KeyboardEvent)=>{if(event.key==='Escape')setShowEnquiry(false)};
    const previousOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    window.addEventListener('keydown',closeOnEscape);
    return()=>{document.body.style.overflow=previousOverflow;window.removeEventListener('keydown',closeOnEscape)};
  },[showEnquiry]);
  const openEnquiry=()=>{setShowEnquiry(true)};
  return <><Header/><ScrollProgress/><main className="detail-page"><section className="detail-hero"><div className="detail-hero-glow"/><div className="detail-hero-inner section-wrap"><div className="detail-copy"><a href="/courses" className="back-link">← All learning paths</a><span className="section-kicker">SKILNQ / CAREER-READY LEARNING</span><h1>{course.title}<br/><span>Learn. Build. Grow.</span></h1><p>{course.intro} Learn with hands-on modules, mentor guidance and a project you can confidently show.</p><div className="hero-actions"><button className="button button-primary" type="button" onClick={openEnquiry}>Enquire about this course <ArrowRight size={17}/></button><a className="button button-glass" href="#curriculum">View curriculum <ArrowDown size={15}/></a></div><div className="detail-meta"><span><Check size={15}/> Project-led learning</span><span><Check size={15}/> Career guidance</span></div></div><motion.div className="detail-art-card" initial={{opacity:0,rotate:4,y:28}} animate={{opacity:1,rotate:0,y:0}} transition={{duration:.8}}><img src={course.image} alt={`${course.title} visual`}/><div className="detail-image-overlay"/><span className="detail-art-tag"><Icon size={15}/> LEARNING TRACK 0{courses.findIndex(c=>c.slug===course.slug)+1}</span><div className="detail-art-caption"><small>PROJECT PATH</small><b>{course.short}</b><span>{course.skills.slice(0,3).join(' · ')}</span></div><motion.span className="detail-art-spark" animate={{rotate:360}} transition={{duration:18,repeat:Infinity,ease:'linear'}}><Sparkles size={20}/></motion.span></motion.div></div></section>
    <section className="curriculum-section section-wrap" id="curriculum"><div className="curriculum-intro"><span className="section-kicker">WHAT YOU’LL LEARN</span><h2>Your path,<br/><span>step by step.</span></h2><p>A practical curriculum that builds from the fundamentals to real project work.</p><div className="curriculum-count"><Layers3 size={17}/>{course.modules.length} guided modules</div></div><div className="module-list">{course.modules.map((module,index)=><motion.article className={expanded===index?'module-row is-open':'module-row'} key={module} initial={{opacity:0,x:20}} whileInView={{opacity:1,x:0}} viewport={{once:true,amount:.3}} transition={{delay:index*.07}}><button onClick={()=>setExpanded(expanded===index?-1:index)}><span className="module-num">0{index+1}</span><span className="module-copy"><small>MODULE 0{index+1}</small><b>{module}</b></span><ChevronDown className="module-chevron" size={18}/></button><AnimatePresence initial={false}>{expanded===index&&<motion.p initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}} exit={{height:0,opacity:0}} transition={{duration:.3}}>Learn the key concepts, apply them in guided exercises, and add practical work to your growing portfolio.</motion.p>}</AnimatePresence></motion.article>)}<button className="button button-primary enroll-button" type="button" onClick={openEnquiry}>Ask about this course <ArrowRight size={17}/></button></div></section>
    <section className="detail-project section-wrap"><div><span className="section-kicker">MAKE YOUR LEARNING VISIBLE</span><h2>Finish with work<br/><span>that speaks for you.</span></h2><p>Apply your learning in a final project and prepare to share your skills with confidence.</p></div><ProjectShowcase name={course.short} icon={Icon}/></section></main><Footer/>
    <AnimatePresence>{showEnquiry&&<motion.div className="course-enquiry-backdrop" role="presentation" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onMouseDown={event=>{if(event.target===event.currentTarget)setShowEnquiry(false)}}><motion.section className="course-enquiry-modal" role="dialog" aria-modal="true" aria-labelledby="course-enquiry-title" initial={{opacity:0,y:24,scale:.97}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:16,scale:.98}} transition={{duration:.24}}><button className="course-enquiry-close" type="button" onClick={()=>setShowEnquiry(false)} aria-label="Close enquiry form"><X size={18}/></button><span className="section-kicker">COURSE ENQUIRY</span><h2 id="course-enquiry-title">Let’s talk about<br/><span>{course.short}.</span></h2><p>Leave your details and our team will help you with the course information.</p><EnquiryForm courseSlug={course.slug} courseTitle={course.title} source="course-detail"/></motion.section></motion.div>}</AnimatePresence></>;
}

export default function App() {
  const path=decodeURIComponent(window.location.pathname);
  const course=courses.find(item=>path===`/courses/${item.slug}`);
  if(course)return <CourseDetail course={course}/>;
  if(path==="/courses")return <CoursesPage/>;
  if(path==='/contact')return <ContactPage/>;
  if(path==='/register')return <AuthPage register/>;
  if(path==='/login')return <AuthPage/>;
  if(path==='/forgot-password')return <PasswordResetPage/>;
  if(path==='/reset-password')return <PasswordResetPage reset/>;
  if(path==='/staff/login')return <Suspense fallback={null}><StaffLogin/></Suspense>;
  if(path.startsWith('/sales/')||path.startsWith('/admin/'))return <Suspense fallback={null}><SalesPage/></Suspense>;
  if(path==='/dashboard/student')return <Dashboard role="student"/>;
  if(path==='/dashboard/student/courses')return <Dashboard role="student" view="courses"/>;
  if(path==='/dashboard/student/recordings')return <Dashboard role="student" view="recordings"/>;
  if(path==='/dashboard/student/assignments')return <Dashboard role="student" view="assignments"/>;
  if(path==='/dashboard/student/doubts')return <Dashboard role="student" view="doubts"/>;
  if(path==='/dashboard/student/live-sessions')return <Dashboard role="student" view="live-sessions"/>;
  if(path==='/dashboard/mentor')return <Dashboard role="mentor"/>;
  if(path==='/dashboard/mentor/students')return <Dashboard role="mentor" view="students"/>;
  if(path==='/dashboard/mentor/recordings')return <Dashboard role="mentor" view="recordings"/>;
  if(path==='/dashboard/mentor/assignments')return <Dashboard role="mentor" view="assignments"/>;
  if(path==='/dashboard/mentor/doubts')return <Dashboard role="mentor" view="doubts"/>;
  if(path==='/dashboard/mentor/live-sessions')return <Dashboard role="mentor" view="live-sessions"/>;
  return <Home/>;
}
