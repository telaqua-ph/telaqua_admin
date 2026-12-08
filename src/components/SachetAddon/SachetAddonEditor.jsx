import { useEffect, useState } from 'react';
import { Button } from '../Buttons';
import { updateSachetAddon } from '../../services/api';
import SachetAddonFields, { ADDON_PRICE, addonPayload, emptyAddon } from './SachetAddonFields';
import './SachetAddon.css';

const SACHET_SKU = 'ph-buffer-sachet-3';
const METHOD_LABEL = { upi: 'UPI', cash: 'Cash', bank_transfer: 'Bank transfer', payment_link: 'Payment link', other: 'Other' };

function fromOrder(order) {
  const mode = String(order?.sachet_addon || 'none');
  return {
    mode: ['free', 'paid'].includes(mode) ? mode : 'none',
    qty: String(Number(order?.sachet_addon_qty) || 1),
    method: order?.sachet_addon_payment_method || 'upi',
    reference: order?.sachet_addon_payment_ref || '',
  };
}

/** Sachet packs the customer bought on the website with the meter (mixed cart). */
export function isWebsiteAddon(order) {
  return String(order?.sachet_addon_payment_method || '').startsWith('website_') && Number(order?.sachet_addon_qty) > 0;
}

export function addonSummary(order) {
  const mode = String(order?.sachet_addon || 'none');
  const qty = Number(order?.sachet_addon_qty) || 0;
  if (isWebsiteAddon(order)) {
    const packs = Math.max(1, Math.round(qty / 3));
    return `+ ${packs} sachet pack${packs > 1 ? 's' : ''}${order?.sachet_addon_number ? ` ${order.sachet_addon_number}` : ''} (website, ₹${Number(order?.sachet_addon_amount || 0)})`;
  }
  if (mode === 'free' && qty > 0) return `+ ${qty} sachet${qty > 1 ? 's' : ''} (Free)`;
  if (mode === 'paid' && qty > 0) {
    const how = METHOD_LABEL[order?.sachet_addon_payment_method] || '';
    return `+ ${qty} sachet${qty > 1 ? 's' : ''} (₹${ADDON_PRICE * qty}${how ? `, ${how}` : ''})`;
  }
  return '';
}

/** Order Details → add, change or remove the pH Sachets add-on (sales team). */
export default function SachetAddonEditor({ order, onSaved }) {
  const [addon, setAddon] = useState(() => fromOrder(order));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => { setAddon(fromOrder(order)); }, [order?.id, order?.sachet_addon, order?.sachet_addon_qty]);

  if (!order || order.sku === SACHET_SKU || order.productSku === SACHET_SKU) return null;
  // Bought on the website inside the order total: shown on the order, not editable here.
  if (isWebsiteAddon(order)) return null;

  const saved = fromOrder(order);
  const changed = JSON.stringify(addon) !== JSON.stringify(saved);
  const summary = addonSummary(order);

  const save = async () => {
    setSaving(true);
    setMsg(null);
    try {
      await updateSachetAddon(order.id, addonPayload(addon));
      setMsg({ type: 'ok', text: addon.mode === 'none' ? 'Sachet add-on removed. Stock given back.' : 'Sachet add-on saved. Sachet stock updated.' });
      if (onSaved) await onSaved();
    } catch (err) {
      setMsg({ type: 'error', text: err?.message || 'Could not save the add-on' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="addon-box" aria-label="pH Sachets add-on">
      <div className="addon-box__head">
        <h3>pH Sachets add-on</h3>
        <span className={`addon-box__status addon-box__status--${saved.mode}`}>{summary || 'None'}</span>
      </div>
      <SachetAddonFields value={addon} onChange={setAddon} idPrefix={`order-${order.id}-addon`} disabled={saving} />
      <div className="addon-box__actions">
        {changed && <Button size="sm" variant="secondary" disabled={saving} onClick={() => setAddon(saved)}>Reset</Button>}
        <Button size="sm" disabled={saving || !changed} onClick={save}>{saving ? 'Saving…' : 'Save add-on'}</Button>
      </div>
      {msg && <p className={`addon-box__msg addon-box__msg--${msg.type}`}>{msg.text}</p>}
    </section>
  );
}

export { emptyAddon };
