import { BackLink, Logo, Stage } from '../../ui';

interface ComingSoonProps {
  title: string;
  phase: number;
}

/** Temporary screen for routes that are built in a later phase. */
export function ComingSoon({ title, phase }: ComingSoonProps) {
  return (
    <Stage label={title}>
      <div style={{ position: 'absolute', left: 64, top: 28, display: 'flex', alignItems: 'center', gap: 18 }}>
        <BackLink to="/">Home</BackLink>
        <Logo size={44} glow="soft" />
      </div>
      <div style={{ position: 'absolute', left: 64, top: 112 }}>
        <div className="eyebrow" style={{ color: 'var(--cyan)', fontSize: 14, letterSpacing: '.3em' }}>
          COMING IN PHASE {phase}
        </div>
        <h1 className="display" style={{ fontSize: 88, marginTop: 8 }}>
          {title}
        </h1>
      </div>
    </Stage>
  );
}
