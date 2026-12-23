import { IconX } from '../icons.jsx';

// In-app confirmation box. The browser's own confirm() can be blocked inside
// embedded previews, so the app asks with its own dark dialog instead.
export function ConfirmDialog({ title, text, okLabel = 'Delete', busyLabel = 'Please wait…', busy = false, onOk, onClose }) {
  return (
    <div className="sheet-overlay confirm-overlay" onClick={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="confirm-card" role="alertdialog" aria-modal="true">
        <div className="confirm-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} disabled={busy} aria-label="Close"><IconX size={16} /></button>
        </div>
        <p>{text}</p>
        <div className="confirm-actions">
          <button className="btn btn-soft" onClick={onClose} disabled={busy}>Keep it</button>
          <button className="btn btn-danger-solid" onClick={onOk} disabled={busy}>{busy ? busyLabel : okLabel}</button>
        </div>
      </div>
    </div>
  );
}
