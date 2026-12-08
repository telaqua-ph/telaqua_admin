import { useCallback, useEffect, useMemo, useState } from 'react';
import { DataTable } from '../../components/Tables';
import { Button } from '../../components/Buttons';
import { confirmPrebookLead, deletePrebookLead, getPrebookLeads, updatePrebookLead } from '../../services/prebookLeads';
import ConfirmBookingModal from './ConfirmBookingModal';
import '../../styles/shared.css';
import '../Orders/Orders.css';
import './PrebookLeads.css';

const PAGE_SIZE = 15;
const PRODUCTS = [
  { id: 'do-basic', label: 'DO Basic' },
  { id: 'do-pro', label: 'DO Pro' },
  { id: 'ph-pro', label: 'pH Pro' },
];
const STATUSES = [
  { id: 'new', label: 'New' },
  { id: 'contacted', label: 'Contacted' },
  { id: 'confirmed', label: 'Confirmed booking' },
  { id: 'converted', label: 'Converted' },
  { id: 'not_interested', label: 'Not interested' },
];

const whatsappLink = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits ? `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}` : '';
};

const rupees = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const formatWhen = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

/**
 * Prebook Leads: enquiries from the website pre-book form (DO Basic, DO Pro, pH Pro).
 * Kept separate from checkout leads. No order and no payment exist for these.
 */
export default function PrebookLeads() {
  const [leads, setLeads] = useState([]);
  const [product, setProduct] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setLeads(await getPrebookLeads());
    } catch (err) {
      setError(err?.message || 'Could not load pre-book leads');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [product, status, search]);

  const counts = useMemo(() => {
    const byProduct = Object.fromEntries(PRODUCTS.map((p) => [p.id, 0]));
    let fresh = 0;
    let confirmed = 0;
    for (const lead of leads) {
      if (byProduct[lead.product_id] !== undefined) byProduct[lead.product_id] += 1;
      if (lead.status === 'new') fresh += 1;
      if (lead.status === 'confirmed') confirmed += 1;
    }
    return { byProduct, fresh, confirmed };
  }, [leads]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((lead) =>
      (!product || lead.product_id === product) &&
      (!status || lead.status === status) &&
      (!q || [lead.customer_name, lead.phone, lead.email, lead.address].some((v) => String(v || '').toLowerCase().includes(q)))
    );
  }, [leads, product, status, search]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const changeStatus = async (lead, next) => {
    setBusyId(lead.id);
    setError('');
    try {
      await updatePrebookLead(lead.id, { status: next });
      setLeads((list) => list.map((l) => (l.id === lead.id ? { ...l, status: next } : l)));
    } catch (err) {
      setError(err?.message || 'Could not update status');
    } finally {
      setBusyId(null);
    }
  };

  const saveBooking = async (form) => {
    if (!confirming) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const result = await confirmPrebookLead(confirming.id, form);
      const id = confirming.id;
      setLeads((list) => list.map((l) => (l.id === id ? {
        ...l, ...form, status: 'confirmed', booking_number: result?.booking_number || l.booking_number,
        notes: form.notes || l.notes, confirmed_at: l.confirmed_at || new Date().toISOString(),
      } : l)));
      setMessage(result?.message || 'Booking confirmed.');
      setConfirming(null);
    } catch (err) {
      setError(err?.message || 'Could not confirm the booking');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (lead) => {
    if (!window.confirm(`Delete the pre-book enquiry from ${lead.customer_name}? This cannot be undone.`)) return;
    setBusyId(lead.id);
    setError('');
    try {
      await deletePrebookLead(lead.id);
      setLeads((list) => list.filter((l) => l.id !== lead.id));
    } catch (err) {
      setError(err?.message || 'Could not delete');
    } finally {
      setBusyId(null);
    }
  };

  const columns = [
    { key: 'created_at', label: 'Received', render: (row) => formatWhen(row.created_at) },
    {
      key: 'product_name',
      label: 'Product',
      render: (row) => <span className="prebook__product">{row.product_name}</span>,
    },
    {
      key: 'customer_name',
      label: 'Customer',
      render: (row) => (
        <div className="orders__customer">
          <strong>{row.customer_name}</strong>
          <span>
            {row.phone}
            {whatsappLink(row.phone) && (
              <a className="prebook__wa" href={whatsappLink(row.phone)} target="_blank" rel="noreferrer">WhatsApp</a>
            )}
          </span>
          <span>{row.email || '—'}</span>
        </div>
      ),
    },
    { key: 'address', label: 'Address', render: (row) => <span className="orders__address">{row.address || '—'}</span> },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <select
          className={`toolbar__select prebook__status prebook__status--${row.status}`}
          value={row.status}
          disabled={busyId === row.id}
          onChange={(e) => changeStatus(row, e.target.value)}
          aria-label={`Status for ${row.customer_name}`}
        >
          {STATUSES.map((s) => (
            <option key={s.id} value={s.id} disabled={s.id === 'confirmed' && row.status !== 'confirmed'}>{s.label}</option>
          ))}
        </select>
      ),
    },
    {
      key: 'booking',
      label: 'Booking',
      render: (row) => (row.status === 'confirmed' || row.booking_number ? (
        <div className="prebook__booking">
          <strong>{row.booking_number || 'Confirmed'}</strong>
          <span>Qty {row.quantity || 1}{row.expected_price ? ` · ${rupees(row.expected_price)} each` : ''}</span>
          <span className={Number(row.advance_amount) > 0 ? 'prebook__paid' : 'prebook__muted'}>
            {Number(row.advance_amount) > 0 ? `Advance ${rupees(row.advance_amount)} (${String(row.advance_method || '').replace('_', ' ')})` : 'No advance'}
          </span>
        </div>
      ) : <span className="prebook__muted">—</span>),
    },
    {
      key: 'actions',
      label: 'Action',
      render: (row) => (
        <div className="prebook__actions">
          {row.status !== 'converted' && (
            <Button size="sm" variant={row.status === 'confirmed' ? 'secondary' : 'primary'} disabled={busyId === row.id} onClick={() => setConfirming(row)}>
              {row.status === 'confirmed' ? 'Edit booking' : 'Confirm'}
            </Button>
          )}
          <Button size="sm" variant="danger" disabled={busyId === row.id} onClick={() => remove(row)}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  if (loading) return <div className="loading-state">Loading pre-book leads…</div>;

  return (
    <div className="page orders">
      <div className="page__header">
        <div className="page__header-text">
          <h2>Prebook Leads</h2>
          <p>Pre-book enquiries from the website for upcoming products. No order or payment has been made — contact the customer and update the status.</p>
        </div>
        <Button onClick={() => { setRefreshing(true); load(); }} disabled={refreshing}>
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </Button>
      </div>

      {error && <div className="alert alert--error">{error}</div>}
      {message && <div className="alert alert--success">{message}</div>}

      <div className="prebook__chips" role="group" aria-label="Filter by product">
        <button type="button" className={`prebook__chip ${product === '' ? 'is-active' : ''}`} onClick={() => setProduct('')}>
          All <span>{leads.length}</span>
        </button>
        {PRODUCTS.map((p) => (
          <button key={p.id} type="button" className={`prebook__chip ${product === p.id ? 'is-active' : ''}`} onClick={() => setProduct(p.id)}>
            {p.label} <span>{counts.byProduct[p.id]}</span>
          </button>
        ))}
        <span className="prebook__new">{counts.fresh} new · <b>{counts.confirmed} confirmed</b></span>
      </div>

      <section className="panel">
        <div className="panel__header orders__toolbar-wrap">
          <div className="toolbar orders__toolbar">
            <div className="toolbar__search">
              <svg className="toolbar__search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="search"
                placeholder="Search name, phone, email, address"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select className="toolbar__select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
              <option value="">All statuses</option>
              {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            <span className="orders__page-indicator">
              {filtered.length} lead{filtered.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>
        <DataTable columns={columns} data={visible} emptyMessage="No pre-book enquiries yet." />
        {filtered.length > PAGE_SIZE && (
          <div className="orders__table-pagination">
            <Button size="sm" variant="secondary" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous</Button>
            <span className="orders__page-indicator">Page {currentPage} of {pages}</span>
            <Button size="sm" variant="secondary" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>Next</Button>
          </div>
        )}
      </section>

      {confirming && (
        <ConfirmBookingModal lead={confirming} saving={saving} onClose={() => setConfirming(null)} onConfirm={saveBooking} />
      )}
    </div>
  );
}
