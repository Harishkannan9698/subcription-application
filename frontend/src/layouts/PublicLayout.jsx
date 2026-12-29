import { Outlet } from 'react-router-dom';
import { Navbar } from '../components/navigation/Navbar';
import { Footer } from '../components/common/Footer';

export function PublicLayout() {
  return (
    <div className="public-shell">
      <Navbar />
      <main className="public-main page-enter">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

