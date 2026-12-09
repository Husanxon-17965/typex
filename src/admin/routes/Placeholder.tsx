import { Panel } from '../../ui';

interface PlaceholderProps {
  eyebrow: string;
  title: string;
  phase: number;
}

/** Temporary admin page until its phase is built. */
export function Placeholder({ eyebrow, title, phase }: PlaceholderProps) {
  return (
    <>
      <div className="admin-head">
        <div className="admin-head__eyebrow">{eyebrow}</div>
        <h1 className="admin-head__title">{title}</h1>
      </div>
      <Panel className="admin-placeholder">This page is built in phase {phase}.</Panel>
    </>
  );
}
