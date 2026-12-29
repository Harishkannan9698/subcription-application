import { Badge } from '../ui/Badge';

const BAR_HEIGHTS = [38, 52, 46, 68, 62, 80, 74, 94];

export function DashboardPreview() {
  return (
    <div className="preview-frame" aria-label="SubscribeBox SaaS dashboard preview illustration">
      <div className="preview-topbar">
        <div className="preview-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <Badge variant="primary" dot>
          Demo Dashboard Preview
        </Badge>
      </div>

      <div className="preview-kpis">
        <div className="preview-kpi">
          <div className="preview-kpi__label">Monthly Revenue</div>
          <div className="preview-kpi__val">$10,480</div>
          <div className="text-xs trend-positive">+11.2% MoM</div>
        </div>

        <div className="preview-kpi">
          <div className="preview-kpi__label">Active Plans</div>
          <div className="preview-kpi__val">224</div>
          <div className="text-xs text-muted">46 in free trial</div>
        </div>

        <div className="preview-kpi">
          <div className="preview-kpi__label">High-Risk Alerts</div>
          <div className="preview-kpi__val">3</div>
          <div className="text-xs trend-negative">Needs outreach</div>
        </div>
      </div>

      <div className="preview-bars">
        <div className="row-between">
          <span className="text-xs font-semibold">Revenue Growth (Demo)</span>
          <span className="text-xs text-muted">Last 8 weeks</span>
        </div>
        <div className="preview-bars__row" aria-hidden="true">
          {BAR_HEIGHTS.map((height, index) => (
            <div
              key={index}
              className="preview-bars__col"
              style={{ height: `${height}%` }}
            />
          ))}
        </div>
      </div>

      <div className="preview-list">
        <div className="preview-list__item">
          <span>Komo Systems · Enterprise</span>
          <Badge variant="danger" dot>
            High Risk (86)
          </Badge>
        </div>
        <div className="preview-list__item">
          <span>Northwind Labs · Professional</span>
          <Badge variant="success" dot>
            Healthy (18)
          </Badge>
        </div>
        <div className="preview-list__item">
          <span>BrightPath Media · Starter</span>
          <Badge variant="warning" dot>
            Trialing
          </Badge>
        </div>
      </div>
    </div>
  );
}

