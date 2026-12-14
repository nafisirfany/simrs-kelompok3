import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Layout, { NAV_ITEMS } from './components/Layout.jsx';
import SmoothScroll from './components/SmoothScroll.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import PendaftaranPage from './pages/PendaftaranPage.jsx';
import UnitLayananPage from './pages/UnitLayananPage.jsx';
import RawatInapKasirPage from './pages/RawatInapKasirPage.jsx';
import FarmasiResepPage from './pages/FarmasiResepPage.jsx';
import LaporanPage from './pages/LaporanPage.jsx';

function AppShell() {
  const { isAuthenticated, currentUser, role } = useAuth();
  const [activePage, setActivePage] = useState('dashboard');

  useEffect(() => {
    const currentNav = NAV_ITEMS.find((n) => n.id === activePage);
    if (currentNav && !currentNav.canAccess(currentUser.permissions)) {
      setActivePage('dashboard');
    }
  }, [currentUser, activePage]);

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActivePage} />;
      case 'pendaftaran':
        return <PendaftaranPage />;
      case 'unit-layanan':
        return <UnitLayananPage />;
      case 'rawat-inap':
        return <RawatInapKasirPage />;
      case 'farmasi':
        return <FarmasiResepPage />;
      case 'laporan':
        return <LaporanPage />;
      default:
        return <DashboardPage onNavigate={setActivePage} />;
    }
  };

  return (
    <>
      <SmoothScroll resetKey={`${isAuthenticated}-${activePage}-${role}`} />
      {!isAuthenticated ? (
        <LoginPage />
      ) : (
        <Layout activePage={activePage} onNavigate={setActivePage}>
          {renderPage()}
        </Layout>
      )}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
