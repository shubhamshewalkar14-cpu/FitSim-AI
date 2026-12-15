import { Link } from 'react-router-dom';

export function Brand({ to = '/' }: { to?: string }) {
  return <Link to={to} className="font-heading text-xl font-semibold" aria-label="FitSim AI home">FitSim <span className="text-accent">AI</span></Link>;
}
