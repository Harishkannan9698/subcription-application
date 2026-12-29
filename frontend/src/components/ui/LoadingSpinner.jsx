export function LoadingSpinner({ size = 'sm', label = 'Loading...' }) {
  const sizeClass = size === 'lg' ? 'spinner spinner--lg' : 'spinner';

  return (
    <span className="spinner-wrap" role="status" aria-live="polite">
      <span className={sizeClass} aria-hidden="true" />
      {label ? <span>{label}</span> : <span className="sr-only">Loading</span>}
    </span>
  );
}

