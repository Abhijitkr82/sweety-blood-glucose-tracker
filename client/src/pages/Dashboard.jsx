import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { slotLabel, todayLocal } from '../utils.js';
import ReadingForm from '../components/ReadingForm.jsx';
import ReadingList from '../components/ReadingList.jsx';
import Reports from '../components/Reports.jsx';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const today = todayLocal();

  const [date, setDate] = useState(today);
  const [readings, setReadings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [message, setMessage] = useState(null); // { type: 'success' | 'error', text }
  const [editing, setEditing] = useState(null);
  const [version, setVersion] = useState(0); // bump to reload readings and reports

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError('');
    api.getReadings(date)
      .then((data) => { if (!cancelled) setReadings(data.readings); })
      .catch((err) => { if (!cancelled) setLoadError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [date, version]);

  function handleSaved(reading, wasEdit) {
    setMessage({ type: 'success', text: wasEdit ? 'Reading updated.' : 'Reading added.' });
    setEditing(null);
    setDate(reading.reading_date); // jump to the day that was just saved
    setVersion((v) => v + 1);
  }

  async function handleDelete(reading) {
    const ok = window.confirm(`Delete the ${slotLabel(reading.slot)} reading (${reading.value} mg/dL)?`);
    if (!ok) return;
    setMessage(null);
    try {
      await api.deleteReading(reading.id);
      if (editing && editing.id === reading.id) setEditing(null);
      setMessage({ type: 'success', text: 'Reading deleted.' });
      setVersion((v) => v + 1);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  function handleEdit(reading) {
    setMessage(null);
    setEditing(reading);
  }

  return (
    <div className="page">
      <header className="topbar">
        <h1 className="brand">Sweety</h1>
        <div className="topbar-user">
          <span>{user.name}</span>
          <button type="button" className="btn" onClick={logout}>Log out</button>
        </div>
      </header>

      <main className="content">
        <section className="panel date-panel">
          <label htmlFor="date">Date</label>
          <input id="date" type="date" value={date} max={today}
            onChange={(e) => { if (e.target.value) setDate(e.target.value); }} />
        </section>

        {message && (
          <div className={`alert ${message.type === 'success' ? 'alert-success' : 'alert-error'}`}
            role={message.type === 'error' ? 'alert' : 'status'}>
            {message.text}
          </div>
        )}

        <div className="columns">
          <section className="panel">
            <h2>{editing ? 'Edit reading' : 'Add reading'}</h2>
            <ReadingForm
              key={editing ? `edit-${editing.id}` : `new-${date}`}
              defaultDate={date}
              editing={editing}
              onSaved={handleSaved}
              onCancel={() => setEditing(null)}
            />
          </section>

          <section className="panel">
            <h2>Readings</h2>
            <ReadingList
              readings={readings}
              loading={loading}
              error={loadError}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          </section>
        </div>

        <Reports date={date} version={version} />
      </main>
    </div>
  );
}
