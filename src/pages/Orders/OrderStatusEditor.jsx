import { useState } from 'react';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { updateOrderStatus } from '../../services/api';

const ORDER_STATUS_OPTIONS = [
  { value: 'Confirmed', label: 'Confirmed' },
  { value: 'Cancelled', label: 'Cancelled' },
];

function PencilIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
  );
}

/** Order confirmation cell with a manual Confirmed / Cancelled override. */
export default function OrderStatusEditor({ order, statusLabel, disabled, onSaved, onError }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);

  const cancel = () => {
    setEditing(false);
    setValue('');
  };

  const save = async () => {
    if (!value) return;
    setSaving(true);
    try {
      const updated = await updateOrderStatus(order.id, value);
      setEditing(false);
      setValue('');
      onSaved?.(updated, value);
    } catch (err) {
      if (err?.status !== 401) onError?.(err?.message || 'Failed to update order status');
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <div className="orders__ship-editor">
        <select className="orders__ship-select" value={value} onChange={(e) => setValue(e.target.value)}
          disabled={saving} autoFocus aria-label={`Order status for ${order.orderNumber || order.id}`}>
          <option value="" disabled>Select status</option>
          {ORDER_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <div className="orders__ship-editor-actions">
          <button type="button" className="orders__ship-save" onClick={save} disabled={!value || saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button type="button" className="orders__ship-cancel" onClick={cancel} disabled={saving}>Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div className="orders__ship-cell">
      <StatusBadge status={statusLabel} />
      <button type="button" className="orders__ship-edit" onClick={() => setEditing(true)} disabled={disabled}
        title="Update order status" aria-label={`Update order status for ${order.orderNumber || order.id}`}>
        <PencilIcon />
      </button>
    </div>
  );
}
