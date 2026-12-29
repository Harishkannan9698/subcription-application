import { Inbox } from 'lucide-react';

export function EmptyState({
  icon = <Inbox size={22} aria-hidden="true" />,
  title = 'No results found',
  description = 'Try adjusting your search or filter criteria.',
  action = null,
}) {
  return (
    <div className="empty-state">
      <div className="empty-state__icon">{icon}</div>
      <h4 className="empty-state__title">{title}</h4>
      <p className="empty-state__desc">{description}</p>
      {action}
    </div>
  );
}

