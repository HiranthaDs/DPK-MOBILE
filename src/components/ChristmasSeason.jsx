import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import '../styles/christmas.css';

const monthFormatter = new Intl.DateTimeFormat('en', {
  timeZone: 'Asia/Colombo',
  month: 'numeric',
});

function isDecember() {
  return monthFormatter.format(new Date()) === '12';
}

export default function ChristmasSeason() {
  const [active, setActive] = useState(isDecember);
  const { pathname } = useLocation();

  useEffect(() => {
    // Recheck at each minute boundary, including midnight on December 1 / January 1.
    let timer;
    function updateSeason() {
      setActive(isDecember());
      timer = window.setTimeout(updateSeason, 60_000 - Date.now() % 60_000);
    }
    updateSeason();
    return () => window.clearTimeout(timer);
  }, []);

  if (!active || pathname.startsWith('/admin')) return null;

  return <>
    <aside className="christmas-banner" aria-label="Christmas at DPK Mobile">
      <div className="christmas-lights" aria-hidden="true">
        {Array.from({ length: 24 }, (_, index) => <i key={index} />)}
      </div>
      <div className="shell christmas-banner__content">
        <span className="christmas-banner__star" aria-hidden="true">✦</span>
        <div><strong>A little Christmas magic.</strong><span>Gifts for the people who keep you connected.</span></div>
        <Link to="/shop">Find their gift <span aria-hidden="true">→</span></Link>
      </div>
    </aside>
    <div className="christmas-snow" aria-hidden="true">
      {Array.from({ length: 36 }, (_, index) => <span key={index} style={{
        '--snow-left': `${(index * 37) % 100}%`,
        '--snow-size': `${3 + index % 5}px`,
        '--snow-duration': `${12 + index % 11}s`,
        '--snow-delay': `${-index * 1.7}s`,
        '--snow-drift': `${(index % 2 ? 1 : -1) * (20 + index % 40)}px`,
      }} />)}
    </div>
  </>;
}
