export function Input({
  id,
  label,
  error,
  hint,
  leftIcon = null,
  rightSlot = null,
  className = '',
  ...props
}) {
  const inputClasses = [
    'input',
    leftIcon ? 'input--with-left' : '',
    rightSlot ? 'input--with-right' : '',
    error ? 'input--error' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="field">
      {label ? (
        <label htmlFor={id} className="field__label">
          {label}
        </label>
      ) : null}

      <div className="field__control">
        {leftIcon ? <span className="field__icon-left">{leftIcon}</span> : null}
        <input id={id} className={inputClasses} aria-invalid={Boolean(error)} {...props} />
        {rightSlot ? <span className="field__icon-right">{rightSlot}</span> : null}
      </div>

      {error ? (
        <span className="field__error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="field__hint">{hint}</span>
      ) : null}
    </div>
  );
}

