// One big, friendly action button — the main affordance on every screen.
// icon + text (never colour alone), ≥ 48px tap target.
export default function BigButton({
  children, onClick, type = 'button', variant = 'primary', icon, disabled, title, className = '', ...rest
}) {
  const styles = {
    primary: 'bg-primary text-white hover:bg-primary-light',
    accent: 'bg-accent text-white hover:bg-accent-light',
    secondary: 'bg-white text-primary border-2 border-primary hover:bg-gray-50',
    danger: 'bg-red-700 text-white hover:bg-red-800',
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`inline-flex items-center justify-center gap-2 font-bold rounded-xl px-6 py-4 min-h-tap text-lg shadow
        disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${styles[variant]} ${className}`}
      {...rest}
    >
      {icon && <span aria-hidden="true" className="text-2xl">{icon}</span>}
      {children}
    </button>
  );
}
