import './components.css';

export function Badge({ children, variant = 'neutral', className = '' }) {
  return (
    <span className={`nx-badge nx-badge--${variant} ${className}`.trim()}>
      {children}
    </span>
  );
}
