import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Banknote,
  Bike,
  CircleAlert,
  Clock,
  Headset,
  IndianRupee,
  Package,
  RefreshCw,
  UserCheck,
  Users,
  Wallet,
  Activity,
} from 'lucide-react';
import { adminService } from '../../services/adminService';
import { BACKEND_LABEL } from '../../../../shared/api/runtimeConfig';

const REFRESH_MS = 20000;
const inr = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const num = (value) => Number(value || 0).toLocaleString('en-IN');

const TONES = {
  neutral: 'bg-neutral-100 text-neutral-700',
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  blue: 'bg-sky-50 text-sky-600',
  rose: 'bg-rose-50 text-rose-600',
};

const Card = ({ className = '', children }) => (
  <div className={`rounded-2xl border border-neutral-200 bg-white ${className}`}>{children}</div>
);

const CardTitle = ({ title, hint, action }) => (
  <div className="mb-4 flex items-start justify-between gap-3">
    <div>
      <h3 className="text-[15px] font-semibold text-neutral-900">{title}</h3>
      {hint ? <p className="mt-0.5 text-xs text-neutral-500">{hint}</p> : null}
    </div>
    {action}
  </div>
);

const LinkButton = ({ children, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-600 transition-colors hover:text-neutral-950"
  >
    {children}
    <ArrowRight size={13} />
  </button>
);

const Kpi = ({ label, value, sub, icon: Icon, tone = 'neutral', onClick, loading }) => (
  <button
    type="button"
    onClick={onClick}
    className="group flex w-full flex-col rounded-2xl border border-neutral-200 bg-white p-4 text-left transition-all hover:border-neutral-300 hover:shadow-sm"
  >
    {loading ? (
      <div className="animate-pulse space-y-3">
        <div className="h-9 w-9 rounded-xl bg-neutral-100" />
        <div className="h-6 w-2/3 rounded bg-neutral-100" />
        <div className="h-3 w-1/2 rounded bg-neutral-100" />
      </div>
    ) : (
      <>
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${TONES[tone]}`}>
          <Icon size={17} />
        </span>
        <p className="mt-3 text-2xl font-semibold tracking-tight text-neutral-950">{value}</p>
        <p className="mt-0.5 text-[13px] font-medium text-neutral-600">{label}</p>
        {sub ? <p className="mt-1 text-xs text-neutral-400">{sub}</p> : null}
      </>
    )}
  </button>
);

const SplitBar = ({ parts }) => {
  const total = parts.reduce((s, p) => s + Number(p.value || 0), 0);
  return (
    <div>
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-neutral-100">
        {total > 0
          ? parts.map((p) => (
              <div key={p.label} style={{ width: `${(p.value / total) * 100}%`, backgroundColor: p.color }} title={`${p.label}: ${inr(p.value)}`} />
            ))
          : null}
      </div>
      <div className="mt-3 space-y-2">
        {parts.map((p) => (
          <div key={p.label} className="flex items-center justify-between text-[13px]">
            <span className="flex items-center gap-2 text-neutral-600">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: p.color }} />
              {p.label}
              {total > 0 ? <span className="text-xs text-neutral-400">{Math.round((p.value / total) * 100)}%</span> : null}
            </span>
            <span className="font-semibold text-neutral-900">{inr(p.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const PAY_COLORS = { cash: '#10B981', online: '#171717', wallet: '#F59E0B' };
const payParts = (e) => [
  { label: 'Cash', value: e.by_cash, color: PAY_COLORS.cash },
  { label: 'Online', value: e.by_card, color: PAY_COLORS.online },
  { label: 'Wallet', value: e.by_wallet, color: PAY_COLORS.wallet },
];

const Donut = ({ items }) => {
  const total = items.reduce((s, i) => s + Number(i.value || 0), 0);
  let acc = 0;
  return (
    <div className="relative mx-auto h-40 w-40">
      <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
        <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#F5F5F5" strokeWidth="4" />
        {total > 0 &&
          items.map((i) => {
            const pct = (i.value / total) * 100;
            const el = (
              <circle key={i.label} cx="18" cy="18" r="15.915" fill="transparent" stroke={i.color} strokeWidth="4" strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={-acc} />
            );
            acc += pct;
            return el;
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <p className="text-2xl font-semibold text-neutral-950">{num(total)}</p>
        <p className="text-xs text-neutral-500">trips</p>
      </div>
    </div>
  );
};

const RevenueChart = ({ points }) => {
  const [hover, setHover] = useState(null);
  const data = Array.isArray(points) ? points : [];
  const max = Math.max(...data.map((p) => Number(p.amount || 0)), 0);
  return (
    <div className="relative">
      {hover ? (
        <div className="absolute left-0 top-0 z-10 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs shadow-sm">
          <span className="text-neutral-500">{hover.label}: </span>
          <span className="font-semibold text-neutral-900">{inr(hover.amount)}</span>
        </div>
      ) : null}
      <div className="flex h-44 items-end gap-3">
        {data.map((p) => {
          const h = max > 0 ? Math.max((Number(p.amount || 0) / max) * 100, 3) : 3;
          return (
            <div key={p.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2" onMouseEnter={() => setHover(p)} onMouseLeave={() => setHover(null)}>
              <div className="flex w-full flex-1 items-end">
                <div className="w-full rounded-t-md bg-neutral-900 transition-opacity hover:opacity-80" style={{ height: `${h}%` }} />
              </div>
              <span className="text-xs text-neutral-500">{p.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const STATUS_STYLE = {
  completed: 'bg-emerald-50 text-emerald-700',
  cancelled: 'bg-rose-50 text-rose-700',
  searching: 'bg-amber-50 text-amber-700',
  accepted: 'bg-sky-50 text-sky-700',
  ongoing: 'bg-sky-50 text-sky-700',
};

const timeAgo = (value) => {
  if (!value) return '';
  const diff = Math.max(0, Date.now() - new Date(value).getTime());
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr ago`;
  return `${Math.floor(h / 24)} d ago`;
};

const ServiceCard = ({ icon: Icon, title, data, onClick, loading }) => (
  <Card className="p-5">
    <CardTitle
      title={title}
      action={<LinkButton onClick={onClick}>View all</LinkButton>}
    />
    {loading ? (
      <div className="h-16 animate-pulse rounded-lg bg-neutral-100" />
    ) : (
      <div className="flex items-center gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-700">
          <Icon size={20} />
        </span>
        <div className="grid flex-1 grid-cols-3 gap-3">
          <div>
            <p className="text-xl font-semibold text-neutral-950">{num(data.todayTrips)}</p>
            <p className="text-xs text-neutral-500">Today · {inr(data.todayRevenue)}</p>
          </div>
          <div>
            <p className="text-xl font-semibold text-neutral-950">{num(data.totalTrips)}</p>
            <p className="text-xs text-neutral-500">Completed · {inr(data.totalRevenue)}</p>
          </div>
          <div>
            <p className="text-xl font-semibold text-neutral-950">{num(data.cancelled)}</p>
            <p className="text-xs text-neutral-500">Cancelled</p>
          </div>
        </div>
      </div>
    )}
  </Card>
);

const MainDashboard = () => {
  const navigate = useNavigate();
  const go = (path) => () => navigate(`/taxi/admin/${path}`);
  const [dashboard, setDashboard] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);
  const [payTab, setPayTab] = useState('today');

  const load = useCallback(async ({ silent = false } = {}) => {
    try {
      if (silent) setIsRefreshing(true);
      else setIsLoading(true);
      const response = await adminService.getDashboardData();
      setDashboard(response?.data || response || {});
      setError('');
      setUpdatedAt(new Date());
    } catch (err) {
      console.error('Dashboard Fetch Error:', err);
      setError(`Dashboard data is unavailable right now. Start the backend on ${BACKEND_LABEL} to load live metrics.`);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    const id = window.setInterval(() => load({ silent: true }), REFRESH_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') load({ silent: true }); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  const d = dashboard || {};
  const drivers = d.totalDrivers || {};
  const live = d.live || {};
  const todayTrips = d.todayTrips || {};
  const overallTrips = d.overallTrips || {};
  const todayE = d.todayEarnings || {};
  const overallE = d.overallEarnings || {};
  const services = d.services || {};
  const payouts = d.payouts || {};
  const cancel = d.cancelChart || {};
  const support = d.notifiedSos || {};
  const recent = d.recentTrips || [];
  const liveNow = Number(live.searching || 0) + Number(live.accepted || 0) + Number(live.ongoing || 0);
  const payE = payTab === 'today' ? todayE : overallE;

  const tripItems = useMemo(
    () => [
      { label: 'Completed', value: overallTrips.completed || 0, color: '#10B981' },
      { label: 'Cancelled', value: overallTrips.cancelled || 0, color: '#F43F5E' },
      { label: 'In progress', value: overallTrips.scheduled || 0, color: '#0EA5E9' },
    ],
    [overallTrips.cancelled, overallTrips.completed, overallTrips.scheduled],
  );

  return (
    <div className="space-y-6 text-neutral-900">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">Dashboard</h1>
          <p className="mt-1 text-sm text-neutral-500">Rides, parcels, payments and drivers at a glance.</p>
        </div>
        <div className="flex items-center gap-3">
          {updatedAt ? (
            <p className="text-xs text-neutral-500">
              Updated {updatedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => load({ silent: true })}
            className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
          >
            <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {error ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <CircleAlert size={18} className="mt-0.5 shrink-0 text-amber-700" />
          <p className="text-sm text-amber-900">{error}</p>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Kpi
          label="Trips today"
          value={num(todayTrips.completed)}
          sub={`${num(todayTrips.cancelled)} cancelled · ${num(todayTrips.scheduled)} in progress`}
          icon={Bike}
          tone="green"
          loading={isLoading}
          onClick={go('trips')}
        />
        <Kpi
          label="Revenue today"
          value={inr(todayE.total)}
          sub={`Commission ${inr(todayE.admin_commission)}`}
          icon={IndianRupee}
          tone="blue"
          loading={isLoading}
          onClick={go('earnings')}
        />
        <Kpi
          label="Live right now"
          value={num(liveNow)}
          sub={`${num(live.ongoing)} on trip · ${num(live.searching)} searching`}
          icon={Activity}
          tone="amber"
          loading={isLoading}
          onClick={go('ongoing')}
        />
        <Kpi
          label="Drivers online"
          value={num(drivers.online)}
          sub={`of ${num(drivers.approved)} approved`}
          icon={UserCheck}
          tone="green"
          loading={isLoading}
          onClick={go('drivers/active')}
        />
        <Kpi
          label="Pending approval"
          value={num(drivers.pending)}
          sub="Drivers waiting for review"
          icon={Clock}
          tone={Number(drivers.pending) > 0 ? 'rose' : 'neutral'}
          loading={isLoading}
          onClick={go('drivers/pending')}
        />
        <Kpi
          label="Customers"
          value={num(d.totalUsers)}
          sub={`+${num(d.newUsersToday)} today`}
          icon={Users}
          tone="neutral"
          loading={isLoading}
          onClick={go('users')}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ServiceCard icon={Bike} title="Rides" data={services.ride || {}} loading={isLoading} onClick={go('trips')} />
        <ServiceCard icon={Package} title="Parcel delivery" data={services.parcel || {}} loading={isLoading} onClick={go('deliveries')} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <CardTitle
            title="Payments"
            hint="Fare collected on completed trips, by how the customer paid"
            action={
              <div className="flex rounded-lg bg-neutral-100 p-0.5 text-xs font-semibold">
                {[['today', 'Today'], ['overall', 'All time']].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPayTab(key)}
                    className={`rounded-md px-3 py-1.5 transition-colors ${payTab === key ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:text-neutral-900'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            }
          />
          {isLoading ? (
            <div className="h-40 animate-pulse rounded-lg bg-neutral-100" />
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <p className="text-xs text-neutral-500">Total collected</p>
                <p className="mb-4 text-3xl font-semibold tracking-tight text-neutral-950">{inr(payE.total)}</p>
                <SplitBar parts={payParts(payE)} />
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-xl bg-neutral-50 p-4">
                  <div>
                    <p className="text-xs text-neutral-500">Admin commission</p>
                    <p className="mt-0.5 text-lg font-semibold text-neutral-950">{inr(payE.admin_commission)}</p>
                  </div>
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${TONES.green}`}><Banknote size={17} /></span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-neutral-50 p-4">
                  <div>
                    <p className="text-xs text-neutral-500">Driver earnings</p>
                    <p className="mt-0.5 text-lg font-semibold text-neutral-950">{inr(payE.driver_earnings)}</p>
                  </div>
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${TONES.blue}`}><Wallet size={17} /></span>
                </div>
              </div>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <CardTitle title="Needs attention" hint="Money and support items to act on" />
          <div className="space-y-2.5">
            {[
              {
                label: 'Withdrawal requests',
                value: num(payouts.pendingWithdrawals),
                sub: `${inr(payouts.pendingWithdrawalAmount)} to pay out`,
                icon: Banknote,
                tone: Number(payouts.pendingWithdrawals) > 0 ? 'amber' : 'neutral',
                path: 'drivers/wallet/withdrawals',
              },
              {
                label: 'Drivers owing the platform',
                value: num(payouts.negativeWalletDrivers),
                sub: `${inr(Math.abs(payouts.negativeWalletAmount || 0))} negative balance`,
                icon: Wallet,
                tone: Number(payouts.negativeWalletDrivers) > 0 ? 'rose' : 'neutral',
                path: 'drivers/wallet/negative',
              },
              {
                label: 'Open support tickets',
                value: num(support.total),
                sub: `${num(support.pending)} new · ${num(support.assigned)} assigned`,
                icon: Headset,
                tone: Number(support.total) > 0 ? 'blue' : 'neutral',
                path: 'support/tickets',
              },
            ].map((row) => (
              <button
                key={row.label}
                type="button"
                onClick={go(row.path)}
                className="flex w-full items-center gap-3 rounded-xl border border-neutral-200 p-3 text-left transition-colors hover:bg-neutral-50"
              >
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${TONES[row.tone]}`}>
                  <row.icon size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium text-neutral-900">{row.label}</span>
                  <span className="block truncate text-xs text-neutral-500">{isLoading ? '…' : row.sub}</span>
                </span>
                <span className="text-lg font-semibold text-neutral-950">{isLoading ? '–' : row.value}</span>
              </button>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <CardTitle
            title="Revenue, last 6 months"
            hint="Completed trips"
            action={<LinkButton onClick={go('earnings')}>Earnings report</LinkButton>}
          />
          <RevenueChart points={overallE.chart} />
        </Card>
        <Card className="p-5">
          <CardTitle title="Trip outcomes" hint="All time" />
          <Donut items={tripItems} />
          <div className="mt-4 space-y-2">
            {tripItems.map((i) => (
              <div key={i.label} className="flex items-center justify-between text-[13px]">
                <span className="flex items-center gap-2 text-neutral-600">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: i.color }} />
                  {i.label}
                </span>
                <span className="font-semibold text-neutral-900">{num(i.value)}</span>
              </div>
            ))}
            <p className="pt-1 text-xs text-neutral-400">Completion rate {d.performance_index || 0}%</p>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <CardTitle title="Recent trips" action={<LinkButton onClick={go('trips')}>All trips</LinkButton>} />
          {isLoading ? (
            <div className="h-40 animate-pulse rounded-lg bg-neutral-100" />
          ) : recent.length === 0 ? (
            <p className="py-8 text-center text-sm text-neutral-500">No trips yet.</p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {recent.map((trip) => (
                <div key={trip.id} className="flex items-center gap-3 py-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-700">
                    {trip.serviceType === 'parcel' ? <Package size={16} /> : <Bike size={16} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-neutral-900">{trip.pickup || 'Pickup'} → {trip.drop || 'Drop'}</p>
                    <p className="text-xs text-neutral-500">{timeAgo(trip.createdAt)} · {String(trip.paymentMethod).toLowerCase()}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${STATUS_STYLE[trip.status] || 'bg-neutral-100 text-neutral-600'}`}>{trip.status}</span>
                  <span className="w-16 text-right text-[13px] font-semibold text-neutral-900">{inr(trip.fare)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <CardTitle title="Cancellations" hint="Who cancelled, all time" action={<LinkButton onClick={go('trips')}>View</LinkButton>} />
          <div className="space-y-3">
            {[
              { label: 'By customers', value: cancel.byUser },
              { label: 'By drivers', value: cancel.byDriver },
              { label: 'No driver found', value: cancel.noDriver },
            ].map((row) => {
              const total = Number(cancel.total || 0);
              const pct = total > 0 ? Math.round((Number(row.value || 0) / total) * 100) : 0;
              return (
                <div key={row.label}>
                  <div className="mb-1 flex items-center justify-between text-[13px]">
                    <span className="text-neutral-600">{row.label}</span>
                    <span className="font-semibold text-neutral-900">{num(row.value)}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                    <div className="h-full rounded-full bg-neutral-900" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
            <p className="pt-1 text-xs text-neutral-400">{num(cancel.total)} cancelled in total</p>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default MainDashboard;
