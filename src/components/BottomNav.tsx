import { NavLink } from 'react-router-dom';
import { useRecorder } from '../features/record/RecorderContext';

const HomeIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 11l8-7 8 7v9H4z" />
  </svg>
);
const MeIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
  </svg>
);

export function BottomNav() {
  const { status } = useRecorder();
  const active = status !== 'idle';
  return (
    <nav className="bottom-nav" aria-label="Main">
      <NavLink to="/" end className="nav-tab">
        <HomeIcon />
        Feed
      </NavLink>
      <NavLink
        to="/record"
        className={`record-fab${active ? ' record-fab--live' : ''}`}
        aria-label={active ? 'Recording in progress, open recorder' : 'Record an activity'}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="#F0A38A" aria-hidden="true">
          <circle cx="12" cy="12" r="7" />
        </svg>
      </NavLink>
      <NavLink to="/me" className="nav-tab">
        <MeIcon />
        Me
      </NavLink>
    </nav>
  );
}
