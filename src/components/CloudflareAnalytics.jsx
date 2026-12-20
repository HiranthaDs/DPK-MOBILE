import { useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { fetchCloudflareAnalytics } from '../lib/adminApi';
import '../styles/analytics.css';

const count = (value) => value == null ? 'Unavailable' : new Intl.NumberFormat('en').format(Math.round(value));
const bytes = (value) => {
  if (value == null) return 'Unavailable';
  const power = value > 0 ? Math.min(4, Math.floor(Math.log(value) / Math.log(1024))) : 0;
  return `${(value / (1024 ** power)).toFixed(power ? 1 : 0)} ${['B', 'KB', 'MB', 'GB', 'TB'][power]}`;
};
function rangeLabel(range) {
  if (!range) return '';
  const format = (date) => new Date(date).toLocaleString('en-GB', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  return `${format(range.start)} – ${format(range.end)} UTC`;
}

function Metric({ title, value, hint }) {
  return <article className={`traffic-metric ${title === "Unique visitors" ? "traffic-metric--primary" : ""}`}><span>{title}</span><strong>{value}</strong><small>{hint}</small></article>;
}

function Breakdown({ title, data }) {
  return <section className="traffic-panel">
    <header><h3>{title}</h3><p>{rangeLabel(data?.range)}</p></header>
    {!data || data.error ? <p className="traffic-unavailable">{data?.error || 'This detail is unavailable for this zone.'}</p>
      : !data.rows?.length ? <p className="traffic-unavailable">No recorded traffic in this period.</p>
        : <table className="traffic-table"><thead><tr><th scope="col">{title}</th><th scope="col">{data.metric}</th></tr></thead>
          <tbody>{data.rows.map((row, index) => <tr key={`${row.label}-${index}`}><td>{row.label}</td><td>{count(row.value)}</td></tr>)}</tbody></table>}
  </section>;
}

function Trend({ rows }) {
  const [metric, setMetric] = useState('requests');
  const maximum = Math.max(1, ...rows.map((row) => row[metric] || 0));
  const available = rows.some((row) => row[metric] != null);
  return <section className="traffic-panel traffic-trend">
    <header><div><h3>Traffic over time</h3><p>Daily totals in UTC. Today is still in progress.</p></div>
      <label className="traffic-select">Chart metric<select value={metric} onChange={(event) => setMetric(event.target.value)}>
        <option value="requests">Requests</option><option value="uniqueVisitors">Unique visitors</option><option value="pageViews">Page views</option>
      </select></label></header>
    {!rows.length ? <p className="traffic-unavailable">No recorded traffic in this period.</p> : !available ? <p className="traffic-unavailable">This metric is unavailable for this dataset.</p> : <>
      <div className="traffic-bars" role="img" aria-label={`Daily ${metric === 'uniqueVisitors' ? 'unique visitors' : metric}. Values are available in the table below.`}>
        {rows.map((row) => <div key={row.date} title={`${row.date}: ${count(row[metric])}`}>
          <span style={{ height: `${Math.max(0, (row[metric] || 0) / maximum * 100)}%` }} />
          <small>{row.date.slice(5)}</small>
        </div>)}
      </div>
      <details><summary>View daily figures</summary><div className="traffic-scroll"><table className="traffic-table"><thead><tr><th>Date (UTC)</th><th>Unique visitors</th><th>Page views</th><th>Requests</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.date}><td>{row.date}</td><td>{count(row.uniqueVisitors)}</td><td>{count(row.pageViews)}</td><td>{count(row.requests)}</td></tr>)}</tbody></table></div></details>
    </>}
  </section>;
}

export default function CloudflareAnalytics({ accessKey }) {
  const [days, setDays] = useState(7);
  const [refresh, setRefresh] = useState(0);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(''); setReport(null);
    fetchCloudflareAnalytics(accessKey, days).then((result) => {
      if (!result.overview) throw new Error('Update and redeploy Code.gs to enable Cloudflare analytics.');
      if (active) setReport(result);
    }).catch((loadError) => { if (active) setError(loadError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessKey, days, refresh]);

  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = `dpk-cloudflare-${report.generatedAt.slice(0, 10)}-${days}days.json`;
    document.body.appendChild(anchor); anchor.click(); anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const overview = report?.overview;
  const cacheRatio = overview?.cachedRequests != null && overview?.requests > 0 ? `${(100 * overview.cachedRequests / overview.requests).toFixed(1)}%` : overview?.requests === 0 && overview?.cachedRequests === 0 ? 'No traffic' : 'Unavailable';
  return <section className="traffic-dashboard" aria-label="Cloudflare analytics" aria-busy={loading}>
    <header className="traffic-heading"><div><span className="admin-kicker">Cloudflare analytics</span><h2>Visitors & traffic</h2><p>Understand how your website is being used.</p></div>
      <div className="traffic-controls"><label className="traffic-select">Reporting period<select value={days} onChange={(event) => setDays(Number(event.target.value))}>
        <option value={1}>Today (UTC)</option><option value={7}>Last 7 days (including today)</option><option value={30}>Last 30 days (including today)</option>
      </select></label><button className="admin-button admin-button--secondary" disabled={loading} onClick={() => setRefresh((value) => value + 1)}><RefreshCw size={15} className={loading ? 'admin-spinning' : ''} />Refresh analytics</button>
      {report && <button className="admin-button admin-button--secondary" onClick={download}><Download size={15} />Export report</button>}</div>
    </header>
    {loading && <p className="traffic-loading" role="status">Loading Cloudflare analytics…</p>}
    {error && <div className="admin-error" role="alert"><strong>Analytics could not be loaded.</strong><p>{error}</p><p>The Cloudflare API token belongs in Apps Script Properties, never in this page. After updating Code.gs, deploy a new version.</p></div>}
    {report && <>
      <p className="traffic-caption">{overview.source} · {rangeLabel(overview.range)}<br />Fetched {new Date(report.generatedAt).toLocaleString()} · {report.cached ? 'Cached report' : 'Fresh report'} · Refreshes use a five-minute cache.</p>
      {!!report.warnings?.length && <div className="traffic-notice" role="status">{report.warnings.map((warning, index) => <p key={index}>{warning}</p>)}</div>}
      <div className="traffic-metrics">
        <Metric title="Unique visitors" value={count(overview.uniqueVisitors)} hint="Cloudflare IP-based estimate" />
        <Metric title="Page views" value={count(overview.pageViews)} hint="Reported HTML page views" />
        <Metric title="Requests" value={count(overview.requests)} hint="Includes assets and bots" />
        <Metric title="Data transferred" value={bytes(overview.bytes)} hint="Served by Cloudflare" />
        <Metric title="Cache hit rate" value={cacheRatio} hint={`${count(overview.cachedRequests)} cached requests`} />
        <Metric title="Cached data" value={bytes(overview.cachedBytes)} hint="Data served from cache" />
        <Metric title="Threats" value={count(overview.threats)} hint="Cloudflare's reported threat count" />
        <Metric title="Visits" value={count(report.traffic?.visits)} hint={report.traffic ? `Entries from direct links / other sites. ${rangeLabel(report.traffic.range)}` : 'Unavailable for this dataset'} />
      </div>
      <Trend rows={report.daily || []} />
      <div className="traffic-grid">{[
        ['countries', 'Top countries'], ['browsers', 'Top browsers'], ['devices', 'Devices'], ['paths', 'Top requested paths'],
        ['referrers', 'Referring websites'], ['statuses', 'HTTP response codes'], ['cache', 'Cache statuses'], ['hosts', 'Hostnames'],
      ].map(([key, title]) => <Breakdown key={key} title={title} data={report.breakdowns?.[key]} />)}</div>
      <aside className="traffic-notes"><h3>About these numbers</h3>{report.notes?.map((note, index) => <p key={index}>{note}</p>)}<p>Breakdowns show up to ten leading groups; they do not list every request or visitor.</p></aside>
    </>}
  </section>;
}
