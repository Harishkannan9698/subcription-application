export function Card({
  children,
  title,
  subtitle,
  action = null,
  interactive = false,
  compact = false,
  highlighted = false,
  className = '',
  ...props
}) {
  const classes = [
    'card',
    interactive ? 'card--interactive' : '',
    compact ? 'card--compact' : '',
    highlighted ? 'card--highlight' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} {...props}>
      {title || subtitle || action ? (
        <div className="card__header">
          <div>
            {title ? <h3 className="card__title">{title}</h3> : null}
            {subtitle ? <p className="card__subtitle">{subtitle}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </div>
  );
}

