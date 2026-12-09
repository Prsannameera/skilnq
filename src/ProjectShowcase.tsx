import { useRef } from 'react';
import { useInView } from 'framer-motion';
import { ArrowUpRight, Check, Code2, LayoutTemplate, type LucideIcon } from 'lucide-react';
import './ProjectShowcase.css';

const stages = [
  { label: 'Plan', icon: LayoutTemplate },
  { label: 'Build', icon: Code2 },
  { label: 'Showcase', icon: ArrowUpRight },
];

export default function ProjectShowcase({ name, icon: CourseIcon }: { name: string; icon: LucideIcon }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: .4 });
  return <div ref={ref} className={`project-showcase${inView ? ' is-playing' : ''}`} aria-hidden="true">
    <div className="project-showcase-preview">
      <span className="project-showcase-icon"><CourseIcon size={29}/></span>
      <div><small>PORTFOLIO PROJECT</small><strong>{name}</strong></div>
      <span className="project-showcase-ready"><Check size={16}/> <span>Ready to share</span></span>
    </div>
    <div className="project-showcase-workflow">
      <div className="project-showcase-rail"><i/></div>
      {stages.map(({ label, icon: Icon }) => <div className="project-showcase-step" key={label}>
        <span><Icon size={19}/></span>
        <b>{label}</b>
      </div>)}
    </div>
  </div>;
}
