import React from 'react';
import {
  Bike,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  MapPin,
  Package,
  RefreshCw,
  Search,
  Trash2,
  User,
  UserCheck,
} from 'lucide-react';
import BookingDetailModal from './BookingDetailModal';

/*
 * One list for Trips, Deliveries and Ongoing, so a booking looks the same wherever
 * the admin meets it: what it is and when, the route, who is on it, and what it
 * costs and where it stands -- with View (and Delete where the page allows it).
 */

const STATUS = {
  COMPLETED: { label: 'Completed', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-100' },
  CANCELLED: { label: 'Cancelled', cls: 'bg-rose-50 text-rose-700 ring-rose-100' },
  UPCOMING: { label: 'Searching', cls: 'bg-amber-50 text-amber-700 ring-amber-100' },
  SEARCHING: { label: 'Searching', cls: 'bg-amber-50 text-amber-700 ring-amber-100' },
  ACCEPTED: { label: 'Driver assigned', cls: 'bg-sky-50 text-sky-700 ring-sky-100' },
  ONGOING: { label: 'On trip', cls: 'bg-sky-50 text-sky-700 ring-sky-100' },
  ON_TRIP: { label: 'On trip', cls: 'bg-sky-50 text-sky-700 ring-sky-100' },
};

const PAYMENT = {
  CASH: 'Cash',
  ONLINE: 'Online',
  CARD: 'Online',
  WALLET: 'Wallet',
};

const formatDate = (value) => {
  const d = value ? new Date(value) : null;
  if (!d || Number.isNaN(d.getTime())) return '--';
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
};

const inr = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const unwrap = (response) => {
  const candidates = [response?.data?.data, response?.data, response];
  const hit = candidates.find((c) => c && Array.isArray(c.results)) || {};
  return { results: hit.results || [], paginator: hit.paginator || {} };
};

const normalize = (row = {}) => ({
  id: String(row.id || row._id || row.requestId),
  requestId: row.requestId || '--',
  date: row.date || row.createdAt,
  isParcel: row.bookingType === 'PARCEL',
  status: String(row.tripStatus || '').toUpperCase(),
  payment: String(row.paymentOption || 'CASH').toUpperCase(),
  fare: row.fare,
  pickup: row.pickupLabel || '',
  drop: row.dropLabel || '',
  userName: row.parcel?.senderName || row.userName || '--',
  userPhone: row.user?.phone || '',
  receiverName: row.parcel?.receiverName || '',
  category: row.parcel?.category || '',
  driverName: row.driverName && row.driverName !== 'Unassigned' ? row.driverName : '',
  vehicle: row.driver?.vehicleNumber || row.transportType || '',
  raw: row,
});

const Chip = ({ className = '', children }) => (
  <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${className}`}>{children}</span>
);

const BookingCard = ({ b, onView, onDelete, deleting }) => {
  const st = STATUS[b.status] || { label: b.status || 'Unknown', cls: 'bg-neutral-100 text-neutral-600 ring-neutral-200' };
  const Icon = b.isParcel ? Package : Bike;
  return (
    <div className="grid gap-4 rounded-2xl border border-neutral-200 bg-white p-4 transition-colors hover:border-neutral-300 lg:grid-cols-[210px_minmax(0,1.6fr)_minmax(0,1.1fr)_auto] lg:items-center lg:gap-6">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-700">
          <Icon size={20} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-neutral-950">{b.requestId}</p>
          <p className="text-xs text-neutral-500">{formatDate(b.date)}</p>
          <p className="mt-0.5 text-[11px] font-medium text-neutral-400">{b.isParcel ? `Parcel${b.category ? ` · ${b.category}` : ''}` : 'Ride'}</p>
        </div>
      </div>

      <div className="relative min-w-0 space-y-3 pl-5">
        <span className="absolute left-[5px] top-2 h-[calc(100%-1rem)] w-px bg-neutral-200" />
        <div className="relative">
          <span className="absolute -left-5 top-1 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
          <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">Pickup</p>
          <p className="truncate text-[13px] text-neutral-800" title={b.pickup}>{b.pickup || '--'}</p>
        </div>
        <div className="relative">
          <span className="absolute -left-5 top-1 h-2.5 w-2.5 rounded-full bg-neutral-900 ring-2 ring-white" />
          <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">Drop</p>
          <p className="truncate text-[13px] text-neutral-800" title={b.drop}>{b.drop || '--'}</p>
        </div>
      </div>

      <div className="min-w-0 space-y-2.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-600"><User size={14} /></span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-neutral-900">{b.userName}</p>
            <p className="truncate text-[11px] text-neutral-500">{b.isParcel && b.receiverName ? `To ${b.receiverName}` : b.userPhone || 'Customer'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${b.driverName ? 'bg-neutral-900 text-white' : 'bg-neutral-100 text-neutral-400'}`}><UserCheck size={14} /></span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-neutral-900">{b.driverName || 'No driver yet'}</p>
            <p className="truncate text-[11px] text-neutral-500">{b.driverName ? b.vehicle || 'Captain' : (b.status === 'CANCELLED' ? 'Never assigned' : 'Waiting for a captain')}</p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 lg:flex-col lg:items-end lg:gap-2">
        <div className="text-left lg:text-right">
          <p className="text-lg font-semibold tracking-tight text-neutral-950">{inr(b.fare)}</p>
          <p className="text-xs text-neutral-500">{PAYMENT[b.payment] || b.payment}</p>
        </div>
        <Chip className={st.cls}>{st.label}</Chip>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onView(b.raw)}
            aria-label={`View ${b.requestId}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
          >
            <Eye size={14} /> View
          </button>
          {onDelete ? (
            <button
              type="button"
              onClick={() => onDelete(b)}
              disabled={deleting}
              aria-label={`Delete ${b.requestId}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
            >
              {deleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

const BookingList = ({
  title,
  subtitle,
  tabs,
  fetchPage,
  typeFilter = false,
  onDelete,
  deleteQuestion,
  refreshMs = 0,
  searchPlaceholder = 'Search by ID, customer, captain or address',
  emptyText = 'No bookings found.',
}) => {
  const [tab, setTab] = React.useState(tabs[0].key);
  const [type, setType] = React.useState('all');
  const [search, setSearch] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [limit, setLimit] = React.useState(10);
  const [rows, setRows] = React.useState([]);
  const [paginator, setPaginator] = React.useState({});
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState('');
  const [viewing, setViewing] = React.useState(null);
  const [deletingId, setDeletingId] = React.useState(null);

  React.useEffect(() => {
    const t = window.setTimeout(() => { setQuery(search.trim()); setPage(1); }, 350);
    return () => window.clearTimeout(t);
  }, [search]);

  const load = React.useCallback(async ({ silent = false } = {}) => {
    if (silent) setRefreshing(true); else setLoading(true);
    setError('');
    try {
      const data = unwrap(await fetchPage({ page, limit, tab, search: query }));
      setRows(data.results.map(normalize));
      setPaginator(data.paginator);
    } catch (err) {
      setRows([]);
      setError(err?.response?.data?.message || err?.message || 'Could not load bookings');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fetchPage, page, limit, tab, query]);

  React.useEffect(() => { load(); }, [load]);

  React.useEffect(() => {
    if (!refreshMs) return undefined;
    const id = window.setInterval(() => load({ silent: true }), refreshMs);
    return () => window.clearInterval(id);
  }, [load, refreshMs]);

  const visible = React.useMemo(() => {
    if (type === 'all') return rows;
    return rows.filter((r) => (type === 'parcel' ? r.isParcel : !r.isParcel));
  }, [rows, type]);

  const handleDelete = async (b) => {
    if (!onDelete) return;
    if (!window.confirm(deleteQuestion ? deleteQuestion(b) : `Delete ${b.requestId}?`)) return;
    setDeletingId(b.id);
    try {
      await onDelete(b);
      setRows((cur) => cur.filter((r) => r.id !== b.id));
    } catch (err) {
      window.alert(err?.response?.data?.message || err?.message || 'Could not delete this booking');
    } finally {
      setDeletingId(null);
    }
  };

  const total = Number(paginator.total ?? visible.length);
  const lastPage = Number(paginator.last_page || 1);

  return (
    <div className="space-y-5 text-neutral-900">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">{title}</h1>
          <p className="mt-1 text-sm text-neutral-500">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => load({ silent: true })}
          className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
        >
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-white p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-1 rounded-xl bg-neutral-100 p-1">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => { setTab(t.key); setPage(1); }}
                className={`rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${tab === t.key ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:text-neutral-900'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {typeFilter ? (
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-[13px] text-neutral-700 outline-none focus:border-neutral-400"
              >
                <option value="all">Rides and parcels</option>
                <option value="ride">Rides only</option>
                <option value="parcel">Parcels only</option>
              </select>
            ) : null}
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-10 w-full min-w-[240px] rounded-lg border border-neutral-200 bg-white pl-9 pr-3 text-[13px] text-neutral-800 outline-none placeholder:text-neutral-400 focus:border-neutral-400 sm:w-80"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {loading ? (
          [0, 1, 2].map((i) => <div key={i} className="h-[118px] animate-pulse rounded-2xl border border-neutral-200 bg-white" />)
        ) : error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">{error}</div>
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-neutral-300 bg-white py-16 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-500"><MapPin size={22} /></span>
            <p className="mt-3 text-sm font-medium text-neutral-800">{emptyText}</p>
            <p className="mt-1 text-xs text-neutral-500">Try another tab or clear the search.</p>
          </div>
        ) : (
          visible.map((b) => (
            <BookingCard key={b.id} b={b} onView={setViewing} onDelete={onDelete ? handleDelete : null} deleting={deletingId === b.id} />
          ))
        )}
      </div>

      {!loading && !error && total > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-neutral-600">
          <div className="flex items-center gap-2">
            <span>Show</span>
            <select
              value={limit}
              onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
              className="h-9 rounded-lg border border-neutral-200 bg-white px-2 text-[13px] outline-none"
            >
              {[10, 25, 50].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <span>of {total.toLocaleString('en-IN')} bookings</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="min-w-[88px] text-center">Page {page} of {lastPage}</span>
            <button
              type="button"
              disabled={page >= lastPage}
              onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      ) : null}

      {viewing ? <BookingDetailModal row={viewing} onClose={() => setViewing(null)} /> : null}
    </div>
  );
};

export default BookingList;
