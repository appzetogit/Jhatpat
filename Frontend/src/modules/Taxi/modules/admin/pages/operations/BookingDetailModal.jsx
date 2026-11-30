import React from 'react';
import {
  Banknote,
  Bike,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  ExternalLink,
  MapPin,
  Package,
  Phone,
  Route as RouteIcon,
  Star,
  Timer,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const dateTime = (value) => {
  const d = value ? new Date(value) : null;
  if (!d || Number.isNaN(d.getTime())) return null;
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const STATUS = {
  COMPLETED: { label: 'Completed', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-100' },
  CANCELLED: { label: 'Cancelled', cls: 'bg-rose-50 text-rose-700 ring-rose-100' },
  UPCOMING: { label: 'Searching', cls: 'bg-amber-50 text-amber-700 ring-amber-100' },
  ACCEPTED: { label: 'Driver assigned', cls: 'bg-sky-50 text-sky-700 ring-sky-100' },
  ONGOING: { label: 'On trip', cls: 'bg-sky-50 text-sky-700 ring-sky-100' },
  ON_TRIP: { label: 'On trip', cls: 'bg-sky-50 text-sky-700 ring-sky-100' },
};
const PAYMENT = { CASH: 'Cash', ONLINE: 'Online', CARD: 'Online', WALLET: 'Wallet' };

const Card = ({ title, icon: Icon, children, className = '' }) => (
  <section className={`rounded-2xl border border-neutral-200 bg-white p-5 ${className}`}>
    <h3 className="mb-4 flex items-center gap-2 text-[13px] font-semibold text-neutral-900">
      {Icon ? <Icon size={15} className="text-neutral-500" /> : null}
      {title}
    </h3>
    {children}
  </section>
);

const Line = ({ label, value, strong, muted }) => (
  <div className="flex items-start justify-between gap-4 py-1.5 text-[13px]">
    <span className="text-neutral-500">{label}</span>
    <span className={`text-right ${strong ? 'font-semibold text-neutral-950' : muted ? 'text-neutral-500' : 'font-medium text-neutral-800'}`}>{value ?? '--'}</span>
  </div>
);

const Stat = ({ icon: Icon, label, value, sub }) => (
  <div className="rounded-xl border border-neutral-200 bg-white p-4">
    <p className="flex items-center gap-1.5 text-xs text-neutral-500"><Icon size={13} /> {label}</p>
    <p className="mt-1.5 text-lg font-semibold tracking-tight text-neutral-950">{value}</p>
    {sub ? <p className="mt-0.5 text-xs text-neutral-400">{sub}</p> : null}
  </div>
);

const Person = ({ icon: Icon, role, name, phone, extra, empty, dark }) => (
  <div className="flex items-center gap-3">
    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${dark ? 'bg-neutral-900 text-white' : 'bg-neutral-100 text-neutral-600'}`}>
      <Icon size={18} />
    </span>
    <div className="min-w-0 flex-1">
      <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">{role}</p>
      <p className={`truncate text-sm font-semibold ${empty ? 'text-neutral-400' : 'text-neutral-950'}`}>{name}</p>
      {extra ? <p className="truncate text-xs text-neutral-500">{extra}</p> : null}
    </div>
    {phone ? (
      <a href={`tel:${String(phone).replace(/[^\d+]/g, '')}`} className="flex shrink-0 items-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50">
        <Phone size={12} /> {phone}
      </a>
    ) : null}
  </div>
);

const mapsLink = (loc) => {
  const [lng, lat] = loc?.coordinates || [];
  return Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) ? `https://www.google.com/maps?q=${lat},${lng}` : null;
};

/**
 * The "View" popup shared by Trips, Ongoing and Deliveries: one place to read
 * everything about a booking -- the route, the people, the money, what happened
 * when, and (if it was cancelled) why.
 */
const BookingDetailModal = ({ row, onClose }) => {
  React.useEffect(() => {
    if (!row) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [row, onClose]);

  if (!row) return null;

  const isParcel = row.bookingType === 'PARCEL';
  const status = STATUS[row.tripStatus] || { label: row.tripStatus || 'Unknown', cls: 'bg-neutral-100 text-neutral-600 ring-neutral-200' };
  const cancelled = row.tripStatus === 'CANCELLED';
  const hasDriver = row.driverName && row.driverName !== 'Unassigned';
  const due = Number(row.recovered_cancellation_due || 0);
  const total = Number(row.fare || 0) + due;
  const pickupMap = mapsLink(row.pickupLocation);
  const dropMap = mapsLink(row.dropLocation);

  const steps = [
    { label: 'Booked', at: row.date },
    { label: 'Driver assigned', at: row.acceptedAt },
    { label: 'Driver arrived', at: row.arrivedAt },
    { label: 'Trip started', at: row.startedAt },
    cancelled
      ? { label: 'Cancelled', at: row.cancellation_time || null, bad: true }
      : { label: 'Completed', at: row.completedAt },
  ].filter((s) => dateTime(s.at));

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-neutral-950/50 p-3 sm:p-6"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`Booking ${row.requestId}`}
          className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-neutral-50 shadow-2xl"
          initial={{ opacity: 0, scale: 0.97, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 12 }}
          onClick={(e) => e.stopPropagation()}
        >
          <header className="flex shrink-0 items-center justify-between gap-4 border-b border-neutral-200 bg-white px-5 py-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-neutral-900 text-white">
                {isParcel ? <Package size={20} /> : <Bike size={20} />}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-neutral-500">{isParcel ? 'Parcel booking' : 'Ride booking'}</p>
                <h2 className="truncate text-lg font-semibold tracking-tight text-neutral-950">{row.requestId}</h2>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${status.cls}`}>{status.label}</span>
              <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900">
                <X size={20} />
              </button>
            </div>
          </header>

          <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat icon={Banknote} label="Total fare" value={inr(total)} sub={due > 0 ? `incl. ${inr(due)} earlier due` : undefined} />
              <Stat icon={Banknote} label="Payment" value={PAYMENT[row.paymentOption] || row.paymentOption || 'Cash'} sub={row.promoCode ? `Promo ${row.promoCode}` : undefined} />
              <Stat icon={RouteIcon} label="Distance" value={row.distanceKm ? `${row.distanceKm} km` : '--'} sub={row.durationMin ? `about ${row.durationMin} min` : undefined} />
              <Stat icon={CalendarClock} label="Booked on" value={(dateTime(row.date) || '--').split(',')[0] || '--'} sub={(dateTime(row.date) || '').split(',').slice(1).join(',').trim() || undefined} />
            </div>

            <Card title="Route" icon={MapPin}>
              <div className="relative space-y-5 pl-6">
                <span className="absolute left-[7px] top-2 h-[calc(100%-1.25rem)] w-px bg-neutral-200" />
                <div className="relative">
                  <span className="absolute -left-6 top-1 h-3.5 w-3.5 rounded-full bg-emerald-500 ring-4 ring-white" />
                  <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">Pickup</p>
                  <p className="text-sm text-neutral-900">{row.pickupLabel || '--'}</p>
                  {pickupMap ? <a href={pickupMap} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-neutral-900">Open in Maps <ExternalLink size={11} /></a> : null}
                </div>
                <div className="relative">
                  <span className="absolute -left-6 top-1 h-3.5 w-3.5 rounded-full bg-neutral-900 ring-4 ring-white" />
                  <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">Drop</p>
                  <p className="text-sm text-neutral-900">{row.dropLabel || '--'}</p>
                  {dropMap ? <a href={dropMap} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-neutral-900">Open in Maps <ExternalLink size={11} /></a> : null}
                </div>
              </div>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              <Card title={isParcel ? 'Sender and receiver' : 'Customer'} icon={User}>
                <div className="space-y-4">
                  <Person
                    icon={User}
                    role={isParcel ? 'Sender' : 'Customer'}
                    name={row.parcel?.senderName || row.userName || '--'}
                    phone={row.parcel?.senderPhone || row.user?.phone}
                  />
                  {isParcel ? (
                    <Person icon={Package} role="Receiver" name={row.parcel?.receiverName || '--'} phone={row.parcel?.receiverPhone} extra={row.parcel?.category ? `Category: ${row.parcel.category}` : undefined} />
                  ) : null}
                </div>
              </Card>

              <Card title="Captain" icon={UserCheck}>
                {hasDriver ? (
                  <div className="space-y-3">
                    <Person icon={UserCheck} dark role="Captain" name={row.driverName} phone={row.driver?.phone} />
                    <div className="rounded-xl bg-neutral-50 p-3">
                      <Line label="Vehicle number" value={row.driver?.vehicleNumber || '--'} />
                      <Line label="Vehicle type" value={row.driver?.vehicleType || row.transportType || '--'} />
                    </div>
                  </div>
                ) : (
                  <Person icon={UserCheck} empty role="Captain" name={cancelled ? 'No captain was assigned' : 'Not assigned yet'} extra={cancelled ? undefined : 'Dispatch is still looking for a captain'} />
                )}
              </Card>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Card title="Fare and earnings" icon={Banknote}>
                {isParcel ? (
                  <Line label="Delivery fare" value={inr(row.fare)} />
                ) : (
                  <>
                    <Line label="Base fare" value={inr(row.baseFare)} />
                    <Line label="Distance charge" value={inr(row.distanceChargeAmount)} />
                    <Line label="Time charge" value={inr(row.timeChargeAmount)} />
                    <Line label="Waiting charge" value={inr(row.waitingChargeAmount)} />
                  </>
                )}
                {Number(row.promoDiscount) > 0 ? <Line label={`Promo ${row.promoCode || ''}`.trim()} value={`− ${inr(row.promoDiscount)}`} /> : null}
                {due > 0 ? <Line label="Earlier cancellation due" value={inr(due)} /> : null}
                {Number(row.tipAmount) > 0 ? <Line label="Tip" value={inr(row.tipAmount)} /> : null}
                <div className="mt-2 border-t border-neutral-100 pt-2">
                  <Line label="Total payable" value={inr(total)} strong />
                </div>
                {row.tripStatus === 'COMPLETED' ? (
                  <div className="mt-3 rounded-xl bg-neutral-50 p-3">
                    <Line label="Platform commission" value={inr(row.commissionAmount)} />
                    <Line label="Captain earning" value={inr(row.driverEarnings)} />
                  </div>
                ) : null}
              </Card>

              <Card title="Timeline" icon={Timer}>
                {steps.length ? (
                  <ol className="relative space-y-4 pl-6">
                    <span className="absolute left-[7px] top-1.5 h-[calc(100%-1rem)] w-px bg-neutral-200" />
                    {steps.map((s) => (
                      <li key={s.label} className="relative">
                        <span className={`absolute -left-6 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full ring-4 ring-white ${s.bad ? 'bg-rose-500' : 'bg-neutral-900'}`} />
                        <p className="text-[13px] font-medium text-neutral-900">{s.label}</p>
                        <p className="text-xs text-neutral-500">{dateTime(s.at)}</p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-sm text-neutral-500">No timeline recorded yet.</p>
                )}
              </Card>
            </div>

            {cancelled ? (
              <Card title="Cancellation" icon={CircleAlert} className="border-rose-200">
                <div className="grid gap-x-8 md:grid-cols-2">
                  <Line label="Cancelled by" value={String(row.cancelled_by || 'user').replace(/^./, (c) => c.toUpperCase())} />
                  <Line label="Cancellation fee" value={inr(row.cancellation_charge)} />
                  <Line label="Reason" value={row.cancellation_reason || 'No reason given'} />
                  <Line label="Fee status" value={Number(row.cancellation_charge) > 0 ? (row.cancellation_status === 'recovered' ? 'Recovered' : 'Pending') : 'No fee charged'} />
                  {row.cancellation_status === 'recovered' ? <Line label="Recovered on" value={dateTime(row.recovered_at) || '--'} /> : null}
                </div>
              </Card>
            ) : null}

            {row.rating !== null && row.rating !== undefined && Number(row.rating) > 0 ? (
              <Card title="Customer feedback" icon={Star}>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} size={18} className={n <= Number(row.rating) ? 'fill-amber-400 text-amber-400' : 'text-neutral-300'} />
                  ))}
                  <span className="ml-2 text-sm font-semibold text-neutral-900">{row.rating}/5</span>
                </div>
                {row.feedbackComment ? <p className="mt-2 text-sm text-neutral-600">“{row.feedbackComment}”</p> : null}
              </Card>
            ) : null}
          </div>

          <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-neutral-200 bg-white px-5 py-3 sm:px-6">
            <p className="flex items-center gap-1.5 text-xs text-neutral-500"><CheckCircle2 size={13} /> Booking ID {row.id}</p>
            <button type="button" onClick={onClose} className="rounded-lg bg-neutral-900 px-5 py-2 text-sm font-semibold text-white hover:bg-neutral-800">Close</button>
          </footer>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default BookingDetailModal;
