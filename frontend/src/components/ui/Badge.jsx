export function Badge({
  children,
  variant = 'neutral',
  dot = false,
  className = '',
}) {
  const classes = ['badge', `badge--${variant}`, className]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={classes}>
      {dot ? <span className="badge__dot" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

