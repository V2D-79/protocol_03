import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { useI18n } from '../i18n/index.jsx';

// Route guard by role. After login, staff -> /staff, patients -> /app.
export default function RequireAuth({ role, children }) {
  const { user, profile, loading } = useAuth();
  const { t } = useI18n();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-cream" role="status">
        <p className="text-xl text-primary font-semibold">{t('common.loading')}</p>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (role && profile && profile.role !== role) {
    return <Navigate to={profile.role === 'staff' ? '/staff' : '/app'} replace />;
  }
  if (role && !profile) {
    // profile not loaded yet
    return (
      <div className="min-h-screen flex items-center justify-center bg-cream" role="status">
        <p className="text-xl text-primary font-semibold">{t('common.loading')}</p>
      </div>
    );
  }
  return children;
}
