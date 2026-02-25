import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import './App.css';
import { Toaster } from 'sonner';
import AdminPage from './pages/AdminPage';
import AppLayout from './pages/index';
import SharedCanvasPage from './pages/SharedCanvasPage';
import Loader from './components/ui/loader';

function ResetPage() {
  const navigate = useNavigate();
  useEffect(() => {
    document.cookie.split(';').forEach(c => {
      const key = c.trim().split('=')[0];
      document.cookie = `${key}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
    });
    navigate('/admin', { replace: true });
  }, []);
  return <div className="min-h-screen bg-gray-950 flex items-center justify-center text-white">リセット中...</div>;
}

function App() {
  const [showLoader, setShowLoader] = useState(true);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const fadeTimer = setTimeout(() => setIsFadingOut(true), 700);
    const removeTimer = setTimeout(() => setShowLoader(false), 800);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(removeTimer);
    };
  }, []);

  if (showLoader) {
    return <Loader isFadingOut={isFadingOut} />;
  }

  return (
    <div className="fade-in">
      <Toaster position="top-center" theme="dark" />
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<Navigate to="/admin" replace />} />
        {/* AppLayout が Outlet でキャンバスを表示 */}
        <Route path="/canvas" element={<AppLayout />}>
          <Route path=":id" element={<SharedCanvasPage />} />
        </Route>
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/reset" element={<ResetPage />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </div>
  );
}

const Root = () => (
  <BrowserRouter>
    <App />
  </BrowserRouter>
);

export default Root;
