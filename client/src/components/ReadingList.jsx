import { slotLabel } from '../utils.js';

export default function ReadingList({ readings, loading, error, onEdit, onDelete }) {
  if (loading) return <p className="muted">Loading readings...</p>;
  if (error) return <div className="alert alert-error" role="alert">{error}</div>;
  if (readings.length === 0) {
    return <p className="empty">No readings for this date yet. Add one using the form.</p>;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Slot</th>
            <th>mg/dL</th>
            <th><span className="visually-hidden">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {readings.map((r) => (
            <tr key={r.id}>
              <td>{slotLabel(r.slot)}</td>
              <td className="num">{r.value}</td>
              <td className="row-actions">
                <button type="button" className="btn btn-small" onClick={() => onEdit(r)}>Edit</button>
                <button type="button" className="btn btn-small btn-danger" onClick={() => onDelete(r)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
