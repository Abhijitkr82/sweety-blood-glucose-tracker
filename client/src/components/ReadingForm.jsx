import { useState } from 'react';
import { api } from '../api.js';
import { SLOTS, todayLocal } from '../utils.js';

export default function ReadingForm({ defaultDate, editing, onSaved, onCancel }) {
  const [readingDate, setReadingDate] = useState(editing ? editing.reading_date : defaultDate);
  const [slot, setSlot] = useState(editing ? editing.slot : 'morning');
  const [value, setValue] = useState(editing ? String(editing.value) : '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    // user_id is not sent: the server takes it from the JWT
    const payload = {
      reading_date: readingDate,
      slot,
      value: value.trim() === '' ? null : Number(value),
    };
    try {
      const data = editing
        ? await api.updateReading(editing.id, payload)
        : await api.addReading(payload);
      if (!editing) setValue('');
      onSaved(data.reading, Boolean(editing));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {error && <div className="alert alert-error" role="alert">{error}</div>}

      <label htmlFor="reading-date">Date</label>
      <input id="reading-date" type="date" value={readingDate} max={todayLocal()}
        onChange={(e) => setReadingDate(e.target.value)} />

      <label htmlFor="reading-slot">Slot</label>
      <select id="reading-slot" value={slot} onChange={(e) => setSlot(e.target.value)}>
        {SLOTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
      </select>

      <label htmlFor="reading-value">Blood glucose (mg/dL)</label>
      <input id="reading-value" type="number" inputMode="numeric" step="1" placeholder="40 to 600"
        value={value} onChange={(e) => setValue(e.target.value)} />

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving...' : editing ? 'Save changes' : 'Add reading'}
        </button>
        {editing && (
          <button type="button" className="btn" onClick={onCancel} disabled={saving}>Cancel</button>
        )}
      </div>
    </form>
  );
}
