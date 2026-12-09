import { Link } from 'react-router-dom';
import { Icon } from './Icon';

interface BackLinkProps {
  to: string;
  children: string;
}

/** The "← Home" / "← Leave room" pill from the top-left of player screens. */
export function BackLink({ to, children }: BackLinkProps) {
  return (
    <Link to={to} className="back-pill">
      <Icon name="arrowLeft" size={16} strokeWidth={2} />
      {children}
    </Link>
  );
}
