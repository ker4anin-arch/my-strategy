import { useId, useState, type ReactNode } from 'react';
import { ArrowRight, Check, Sprout, type LucideIcon } from 'lucide-react';

export function Action({ children, onClick, secondary = false, icon: Icon, type = 'button', disabled = false }: {
  children: ReactNode; onClick?: () => void; secondary?: boolean; icon?: LucideIcon; type?: 'button' | 'submit'; disabled?: boolean;
}) {
  return <button type={type} className={secondary ? 'action secondary' : 'action'} onClick={onClick} disabled={disabled}>
    {Icon && <Icon aria-hidden="true" />} {children} <ArrowRight aria-hidden="true" />
  </button>;
}

export function IconTile({ icon: Icon }: { icon: LucideIcon }) {
  return <span className="icon-tile" aria-hidden="true"><Icon /></span>;
}

export function Artwork({ icon: Icon = Sprout }: { icon?: LucideIcon }) {
  return <div className="artwork" aria-hidden="true">
    <img className="glass-art" src="/strategy-glass.webp" alt="" />
    <div className="artwork-tile"><Icon /></div>
  </div>;
}

export function Checks({ items }: { items: readonly string[] }) {
  return <ul className="checks">{items.map(item => <li key={item}><span aria-hidden="true"><Check /></span>{item}</li>)}</ul>;
}

export function Heading({ accent, end, description, badge }: {
  accent: string; end?: string; description: string; badge?: ReactNode;
}) {
  return <div className="heading">
    {badge && <div className="badge">{badge}</div>}
    <h1 tabIndex={-1}><span className="gradient-text">{accent}</span>{end && <> {end}</>}</h1>
    <p>{description}</p>
  </div>;
}

export function InfoRows({ heading, items }: {
  heading: string; items: readonly { icon: LucideIcon; title: string; text: string }[];
}) {
  return <section className="panel info-rows"><h2>{heading}</h2>
    {items.map(({ icon, title, text }) => <article key={title}><IconTile icon={icon} />
      <div><h3>{title}</h3><ExpandableText text={text} /></div>
    </article>)}
  </section>;
}

function ExpandableText({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const expandable = text.length > 180;
  return <>
    <p id={id} className={'expandable-text' + (expandable && !expanded ? ' is-collapsed' : '')}>{text}</p>
    {expandable && <button type="button" className="link-button expand-text" aria-controls={id} aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>{expanded ? 'Свернуть' : 'Развернуть'}</button>}
  </>;
}
