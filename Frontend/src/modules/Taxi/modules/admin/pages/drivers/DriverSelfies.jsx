import React, { useCallback, useEffect, useState } from 'react';
import { Camera, Clock, RefreshCw, Save, Search, ShieldCheck, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { adminService } from '../../services/adminService';
import { BACKEND_ORIGIN } from '../../../../shared/api/runtimeConfig';

const resolveImageUrl = (url) => {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  const origin = String(BACKEND_ORIGIN || '').replace(/\/+$/, '');
  return `${origin}${url.startsWith('/') ? '' : '/'}${url}`;
};

export default function DriverSelfies() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [previewItem, setPreviewItem] = useState(null);

  const [settings, setSettings] = useState({
    enabled: true,
    orderLimit: 3,
    retentionDays: 7,
  });

  const loadData = useCallback(async (targetPage = page, targetSearch = search) => {
    setLoading(true);
    try {
      const response = await adminService.getDriverSelfies({
        page: targetPage,
        limit: 20,
        search: targetSearch || undefined,
      });
      const data = response?.data?.data || response?.data || response;
      setItems(Array.isArray(data?.items) ? data.items : []);
      setPagination(data?.pagination || { page: targetPage, totalPages: 1, total: 0 });
      if (data?.settings) {
        setSettings({
          enabled: data.settings.enabled !== false,
          orderLimit: Number(data.settings.orderLimit || 3),
          retentionDays: Number(data.settings.retentionDays || 7),
        });
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to load driver selfies');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    loadData(page, search);
  }, [page]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    loadData(1, search);
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const response = await adminService.updateDriverSelfieSettings({
        enabled: settings.enabled,
        orderLimit: Math.max(1, Number(settings.orderLimit) || 3),
        retentionDays: Math.max(1, Number(settings.retentionDays) || 7),
      });
      const updated = response?.data?.data || response?.data || response;
      if (updated) {
        setSettings({
          enabled: updated.enabled !== false,
          orderLimit: Number(updated.orderLimit || 3),
          retentionDays: Number(updated.retentionDays || 7),
        });
      }
      toast.success('Selfie verification settings saved');
    } catch (err) {
      toast.error(err?.message || 'Failed to save settings');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Camera className="w-6 h-6 text-amber-500" />
            Driver Selfie Verification
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Drivers must upload a live selfie after every configured number of completed rides/parcels. Photos auto-delete after {settings.retentionDays} days.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadData(page, search)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Admin Settings Card */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm"
      >
        <div className="flex items-center gap-2 mb-4">
          <ShieldCheck className="w-5 h-5 text-emerald-500" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Verification Limit &amp; Retention Settings
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
          <label className="flex items-center gap-2.5 cursor-pointer py-2">
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) => setSettings((prev) => ({ ...prev, enabled: e.target.checked }))}
              className="w-4 h-4 rounded accent-amber-500"
            />
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Enable Selfie Verification
            </span>
          </label>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Orders Limit (Ride + Parcel)
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={settings.orderLimit}
              onChange={(e) => setSettings((prev) => ({ ...prev, orderLimit: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Auto-Delete After (Days)
            </label>
            <input
              type="number"
              min={1}
              max={30}
              value={settings.retentionDays}
              onChange={(e) => setSettings((prev) => ({ ...prev, retentionDays: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white"
            />
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs transition disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {savingSettings ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Search & Logs */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Uploaded Driver Selfies ({pagination.total || 0})
          </h2>
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search driver name / phone..."
                className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white w-60"
              />
            </div>
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold"
            >
              Search
            </button>
          </form>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500">Loading selfie logs...</div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            No driver selfies uploaded yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {items.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50/60 dark:bg-slate-800/40 flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setPreviewItem(item)}
                  className="aspect-[4/3] w-full bg-slate-200 dark:bg-slate-800 overflow-hidden relative group"
                >
                  <img
                    src={resolveImageUrl(item.imageUrl)}
                    alt={item.driverName}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                  />
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/70 text-white text-[10px] font-semibold">
                    {item.completedOrdersCount} orders
                  </span>
                </button>
                <div className="p-3 space-y-1 text-xs">
                  <p className="font-bold text-slate-900 dark:text-white truncate">{item.driverName}</p>
                  <p className="text-slate-500 dark:text-slate-400">{item.driverPhone}</p>
                  <p className="text-[11px] text-slate-400 flex items-center gap-1 pt-1">
                    <Clock className="w-3 h-3" />
                    {item.capturedAt ? new Date(item.capturedAt).toLocaleString() : '-'}
                  </p>
                  <p className="text-[10px] text-amber-600 dark:text-amber-400">
                    Auto-deletes: {item.expiresAt ? new Date(item.expiresAt).toLocaleDateString() : '-'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40"
            >
              Prev
            </button>
            <span className="text-xs text-slate-500">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {previewItem && (
        <div
          className="fixed inset-0 z-[130] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="max-w-lg w-full rounded-2xl bg-white dark:bg-slate-900 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{previewItem.driverName}</p>
                <p className="text-xs text-slate-500">{previewItem.driverPhone}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={resolveImageUrl(previewItem.imageUrl)}
              alt={previewItem.driverName}
              className="w-full max-h-[70vh] object-contain bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
}
