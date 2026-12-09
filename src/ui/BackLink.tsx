import { Link } from 'react-router-dom';
import { Icon, type IconName } from './Icon';

interface BackLinkProps {
  to: string;
  children: string;
  icon?: IconName;
}

/** The "← Home" / "← Leave room" pill from the top-left of player screens. */
export function BackLink({ to, children, icon = 'arrowLeft' }: BackLinkProps) {
  return (
    <Link to={to} className="back-pill">
      <Icon name={icon} size={16} strokeWidth={2} />
      {children}
    </Link>
  );
}
