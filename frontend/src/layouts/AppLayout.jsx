import { BasicHeader } from '../components/common/BasicHeader';

export function AppLayout({ children }) {
  return (
    <div className="app-shell">
      <BasicHeader />
      <main className="app-main">
        <div className="container">{children}</div>
      </main>
      <footer className="app-footer">
        <div className="container app-footer__inner">
          <span>SubscribeBox</span>
          <span>Step 1 · Development Foundation</span>
        </div>
      </footer>
    </div>
  );
}

