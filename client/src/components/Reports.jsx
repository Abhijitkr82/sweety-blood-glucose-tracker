import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatDate, slotLabel } from '../utils.js';

function periodText(report) {
  return report.start_date === report.end_date
    ? formatDate(report.start_date)
    : `${formatDate(report.start_date)} to ${formatDate(report.end_date)}`;
}

function ReportCard({ title, report, showReadings }) {
  const { summary } = report;
  return (
    <article className="panel report">
      <h3>{title}</h3>
      <p className="muted">{periodText(report)}</p>

      {summary.count === 0 ? (
        <p className="empty">No readings in this period.</p>
      ) : (
        <>
          <dl className="stats">
            <div><dt>Highest</dt><dd>{summary.highest}</dd></div>
            <div><dt>Lowest</dt><dd>{summary.lowest}</dd></div>
            <div><dt>Average</dt><dd>{summary.average.toFixed(1)}</dd></div>
            <div><dt>Readings</dt><dd>{summary.count}</dd></div>
          </dl>
          <p className="unit">Values in mg/dL</p>

          {showReadings && (
            <ul className="report-readings">
              {report.readings.map((r) => (
                <li key={r.id}><span>{slotLabel(r.slot)}</span><strong>{r.value}</strong></li>
              ))}
            </ul>
          )}
        </>
      )}
    </article>
  );
}

export default function Reports({ date, version }) {
  const [state, setState] = useState({ loading: true, error: '', daily: null, mtd: null, prev: null });

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: '' }));
    Promise.all([
      api.getDailyReport(date),
      api.getMonthToDateReport(date),
      api.getPreviousMonthReport(date),
    ])
      .then(([daily, mtd, prev]) => {
        if (!cancelled) setState({ loading: false, error: '', daily, mtd, prev });
      })
      .catch((err) => {
        if (!cancelled) setState({ loading: false, error: err.message, daily: null, mtd: null, prev: null });
      });
    return () => { cancelled = true; };
  }, [date, version]);

  return (
    <section>
      <h2>Reports</h2>
      {state.loading && <p className="muted">Loading reports...</p>}
      {state.error && <div className="alert alert-error" role="alert">{state.error}</div>}
      {!state.loading && !state.error && (
        <div className="report-grid">
          <ReportCard title="Daily" report={state.daily} showReadings />
          <ReportCard title="Month to date" report={state.mtd} />
          <ReportCard title="Previous month" report={state.prev} />
        </div>
      )}
    </section>
  );
}
