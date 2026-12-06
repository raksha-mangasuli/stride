import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { BottomNav } from './components/BottomNav';
import { ActivityScreen } from './features/activity/ActivityScreen';
import { CloudProvider } from './features/auth/CloudContext';
import { FeedScreen } from './features/feed/FeedScreen';
import { MeScreen } from './features/MeScreen';
import { RecorderProvider } from './features/record/RecorderContext';
import { RecordScreen } from './features/record/RecordScreen';

function Shell() {
  const { pathname } = useLocation();
  const showNav = pathname === '/' || pathname === '/me';
  return (
    <div className={`app${pathname === '/record' ? ' app--dark' : ''}`}>
      <Routes>
        <Route path="/" element={<FeedScreen />} />
        <Route path="/record" element={<RecordScreen />} />
        <Route path="/me" element={<MeScreen />} />
        <Route path="/activity/:id" element={<ActivityScreen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {showNav && <BottomNav />}
    </div>
  );
}

export default function App() {
  return (
    <CloudProvider>
      <RecorderProvider>
        <HashRouter>
          <Shell />
        </HashRouter>
      </RecorderProvider>
    </CloudProvider>
  );
}
