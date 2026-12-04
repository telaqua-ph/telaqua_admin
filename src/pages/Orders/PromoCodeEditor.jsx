import { useState } from 'react';
import { updateOrderPromoCode } from '../../services/api';

function PencilIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
  );
}

const PROMO_PATTERN = /^[A-Z0-9_-]{2,40}$/;

/**
 * Promo cell: shows the order's promo code with a pencil icon. Staff can type
 * a new code (or clear it) and Save. Only the code on record changes; the
 * order amounts stay the same.
 */
export default function PromoCodeEditor({ order, disabled, onSaved, onError }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);
  const current = order.promoCode || '';
  const next = value.trim().toUpperCase();
  const invalid = next !== '' && !PROMO_PATTERN.test(next);

  const open = () => {
    setValue(current);
    setEditing(true);
  };

  const cancel = () => {
    setEditing(false);
    setValue('');
  };

  const save = async () => {
    if (invalid || next === current) return;
    setSaving(true);
    try {
      const updated = await updateOrderPromoCode(order.id, next);
      setEditing(false);
      setValue('');
      onSaved?.(updated, next);
    } catch (err) {
      if (err?.status !== 401) onError?.(err?.message || 'Failed to update the promo code');
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <div className="orders__ship-editor">
        <input
          type="text"
          className="orders__ship-select orders__promo-input"
          value={value}
          onChange={(e) => setValue(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === 'Enter') save();
            if (e.key === 'Escape') cancel();
          }}
          placeholder="e.g. POND40"
          maxLength={40}
          disabled={saving}
          autoFocus
          aria-label={`Promo code for order ${order.orderNumber || order.id}`}
        />
        {invalid ? (
          <small className="orders__promo-error">Letters, numbers, - and _ only</small>
        ) : null}
        <div className="orders__ship-editor-actions">
          <button
            type="button"
            className="orders__ship-save"
            onClick={save}
            disabled={invalid || next === current || saving}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button
            type="button"
            className="orders__ship-cancel"
            onClick={cancel}
            disabled={saving}
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="orders__ship-cell">
      {current ? <strong className="orders__promo-code">{current}</strong> : <span>—</span>}
      <button
        type="button"
        className="orders__ship-edit"
        onClick={open}
        disabled={disabled}
        title="Edit promo code"
        aria-label={`Edit promo code for order ${order.orderNumber || order.id}`}
      >
        <PencilIcon />
      </button>
    </div>
  );
}
