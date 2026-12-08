import { useState } from 'react';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/Buttons';

const METHODS = [
  { id: 'upi', label: 'UPI / QR code' },
  { id: 'cash', label: 'Cash' },
  { id: 'bank_transfer', label: 'Bank transfer' },
  { id: 'payment_link', label: 'Payment link' },
  { id: 'other', label: 'Other' },
];

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const num = (v) => (v === null || v === undefined || v === '' ? '' : String(Number(v)));

/**
 * Confirm a pre-booking: the customer agreed to buy when the product launches.
 * Records quantity, expected price and an optional advance. No order or stock yet.
 */
export default function ConfirmBookingModal({ lead, saving, onClose, onConfirm }) {
  const editing = lead.status === 'confirmed';
  const [quantity, setQuantity] = useState(lead.quantity || 1);
  const [expectedPrice, setExpectedPrice] = useState(num(lead.expected_price));
  const [advanceTaken, setAdvanceTaken] = useState(Number(lead.advance_amount) > 0);
  const [advance, setAdvance] = useState(Number(lead.advance_amount) > 0 ? num(lead.advance_amount) : '');
  const [method, setMethod] = useState(lead.advance_method || 'upi');
  const [reference, setReference] = useState(lead.advance_ref || '');
  const [paidOn, setPaidOn] = useState(lead.advance_paid_on ? String(lead.advance_paid_on).slice(0, 10) : today());
  const [notes, setNotes] = useState(lead.notes || '');

  const advanceNum = Number(advance);
  const advanceOk = !advanceTaken || (advanceNum > 0 && (method === 'cash' || reference.trim()) && paidOn);
  const canSave = !saving && quantity >= 1 && advanceOk;

  const submit = (e) => {
    e?.preventDefault();
    if (!canSave) return;
    onConfirm({
      quantity: Number(quantity),
      expected_price: expectedPrice === '' ? null : Number(expectedPrice),
      advance_amount: advanceTaken ? advanceNum : 0,
      advance_method: advanceTaken ? method : null,
      advance_ref: advanceTaken ? reference.trim() : null,
      advance_paid_on: advanceTaken ? paidOn : null,
      notes,
    });
  };

  return (
    <Modal
      open
      title={editing ? `Edit booking ${lead.booking_number || ''}` : `Confirm pre-booking — ${lead.product_name}`}
      onClose={() => !saving && onClose()}
      footer={(
        <>
          <Button variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button>
          <Button disabled={!canSave} onClick={submit}>{saving ? 'Saving…' : editing ? 'Save booking' : 'Confirm booking'}</Button>
        </>
      )}
    >
      <form className="booking" onSubmit={submit}>
        <div className="booking__summary">
          <div><span>Customer</span><strong>{lead.customer_name}</strong><span>{lead.phone}</span></div>
          <div><span>Product</span><strong>{lead.product_name}</strong><span>Not launched yet</span></div>
        </div>

        <div className="booking__grid">
          <label className="booking__field">
            <span>Quantity</span>
            <select value={quantity} onChange={(e) => setQuantity(Number(e.target.value))}>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label className="booking__field">
            <span>Expected price per unit (₹) <em>optional</em></span>
            <input type="number" min="0" step="1" inputMode="numeric" placeholder="e.g. 4999" value={expectedPrice} onChange={(e) => setExpectedPrice(e.target.value)} />
          </label>
        </div>

        <div className="booking__toggle" role="group" aria-label="Advance payment">
          <button type="button" className={!advanceTaken ? 'is-active' : ''} onClick={() => setAdvanceTaken(false)}>
            <strong>No advance</strong><span>Booking only</span>
          </button>
          <button type="button" className={advanceTaken ? 'is-active' : ''} onClick={() => setAdvanceTaken(true)}>
            <strong>Advance received</strong><span>Sales collected money</span>
          </button>
        </div>

        {advanceTaken && (
          <div className="booking__grid booking__advance">
            <label className="booking__field">
              <span>Advance amount (₹)</span>
              <input type="number" min="1" step="1" inputMode="numeric" value={advance} onChange={(e) => setAdvance(e.target.value)} required />
            </label>
            <label className="booking__field">
              <span>Paid via</span>
              <select value={method} onChange={(e) => setMethod(e.target.value)}>
                {METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </label>
            <label className="booking__field">
              <span>Transaction ID / UTR {method === 'cash' && <em>optional</em>}</span>
              <input type="text" maxLength={120} value={reference} onChange={(e) => setReference(e.target.value)} placeholder={method === 'cash' ? 'Receipt no. (optional)' : 'e.g. 412345678901'} />
            </label>
            <label className="booking__field">
              <span>Payment date</span>
              <input type="date" value={paidOn} max={today()} onChange={(e) => setPaidOn(e.target.value)} required />
            </label>
          </div>
        )}

        <label className="booking__field">
          <span>Note <em>optional</em></span>
          <textarea rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Wants delivery in January, call before dispatch" />
        </label>

        <p className="booking__hint">
          No order is created and no stock is taken now. The booking moves to <strong>Confirmed</strong>;
          once {lead.product_name} launches it can be converted to an order.
        </p>
      </form>
    </Modal>
  );
}
