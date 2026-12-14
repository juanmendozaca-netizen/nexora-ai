import './components.css';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  ...props
}) {
  return (
    <button
      type={type}
      className={`nx-btn nx-btn--${variant} nx-btn--${size} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}
