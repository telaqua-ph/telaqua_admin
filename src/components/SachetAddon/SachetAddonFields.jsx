import './SachetAddon.css';

export const ADDON_PRICE = 149;
export const ADDON_METHODS = [
  { value: 'upi', label: 'UPI' },
  { value: 'cash', label: 'Cash' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'payment_link', label: 'Payment link' },
  { value: 'other', label: 'Other' },
];
export const emptyAddon = { mode: 'none', qty: '1', method: 'upi', reference: '' };

/** Request fields for the backend (nothing when no add-on is chosen). */
export function addonPayload(addon) {
  if (!addon || addon.mode === 'none') return { sachet_addon: 'none' };
  const base = { sachet_addon: addon.mode, sachet_addon_qty: Number(addon.qty) || 1 };
  if (addon.mode !== 'paid') return base;
  return {
    ...base,
    sachet_addon_payment_method: addon.method,
    sachet_addon_payment_ref: String(addon.reference || '').trim() || undefined,
  };
}

/**
 * pH Sachets add-on picker used on Add Order and Order Details.
 * Sales choose None / Free / Paid ₹149; for paid they record how the money was collected.
 */
export default function SachetAddonFields({ value, onChange, idPrefix = 'addon', disabled = false }) {
  const addon = value || emptyAddon;
  const set = (patch) => onChange({ ...addon, ...patch });
  const qty = Number(addon.qty) || 1;
  const options = [
    { mode: 'none', title: 'None', hint: 'No sachets' },
    { mode: 'free', title: 'Free', hint: 'Complimentary' },
    { mode: 'paid', title: `₹${ADDON_PRICE}`, hint: 'Per sachet' },
  ];

  return (
    <div className="addon-fields">
      <div className="addon-fields__modes" role="radiogroup" aria-label="pH Sachets add-on">
        {options.map((o) => (
          <label key={o.mode} className={`addon-mode ${addon.mode === o.mode ? 'is-selected' : ''}`}>
            <input
              type="radio"
              name={`${idPrefix}-mode`}
              value={o.mode}
              checked={addon.mode === o.mode}
              disabled={disabled}
              onChange={() => set({ mode: o.mode })}
            />
            <strong>{o.title}</strong>
            <span>{o.hint}</span>
          </label>
        ))}
      </div>

      {addon.mode !== 'none' && (
        <div className="addon-fields__grid">
          <div className="form-group">
            <label htmlFor={`${idPrefix}-qty`}>Sachets</label>
            <select id={`${idPrefix}-qty`} value={addon.qty} disabled={disabled} onChange={(e) => set({ qty: e.target.value })}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={String(n)}>{n}</option>)}
            </select>
          </div>
          {addon.mode === 'paid' && (
            <>
              <div className="form-group">
                <label htmlFor={`${idPrefix}-method`}>Collected via</label>
                <select id={`${idPrefix}-method`} value={addon.method} disabled={disabled} onChange={(e) => set({ method: e.target.value })}>
                  {ADDON_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </div>
              <div className="form-group addon-fields__full">
                <label htmlFor={`${idPrefix}-ref`}>UTR / reference <span className="addon-fields__opt">(optional)</span></label>
                <input
                  id={`${idPrefix}-ref`}
                  autoComplete="off"
                  maxLength={100}
                  placeholder="e.g. 632082106728"
                  value={addon.reference}
                  disabled={disabled}
                  onChange={(e) => set({ reference: e.target.value })}
                />
              </div>
            </>
          )}
        </div>
      )}

      {addon.mode !== 'none' && (
        <p className="addon-fields__note">
          {addon.mode === 'free'
            ? `${qty} sachet${qty > 1 ? 's' : ''} given free (not a pack). Stock goes down by ${qty} sachet${qty > 1 ? 's' : ''}.`
            : `₹${ADDON_PRICE} × ${qty} sachet${qty > 1 ? 's' : ''} = ₹${ADDON_PRICE * qty}, collected by the sales team. Not added to the courier COD amount.`}
        </p>
      )}
    </div>
  );
}
