import { Bell, Clock, FileText, ShieldCheck } from 'lucide-react';

const ACTIVITY_ICONS = {
  trial: <Clock size={15} aria-hidden="true" />,
  invoice: <FileText size={15} aria-hidden="true" />,
  settings: <Bell size={15} aria-hidden="true" />,
  login: <ShieldCheck size={15} aria-hidden="true" />,
};

export function ActivityFeed({ items = [] }) {
  return (
    <div className="activity-list">
      {items.map((item) => (
        <div key={item.id} className="activity-item">
          <span className="activity-item__icon">
            {ACTIVITY_ICONS[item.type] || ACTIVITY_ICONS.login}
          </span>
          <div className="activity-item__body">
            <div className="activity-item__title">{item.title}</div>
            <div className="activity-item__time">{item.time}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

