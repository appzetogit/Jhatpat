import React, { useRef, useState } from 'react';
import { Camera, CheckCircle2, RefreshCw, ShieldAlert, Upload, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { uploadDriverSelfie } from '../services/registrationService';

export default function DriverSelfieModal({
  isOpen,
  onClose,
  completedCount = 0,
  orderLimit = 3,
  onVerified,
}) {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select or capture a valid image file.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async () => {
    if (!selectedFile || submitting) return;
    setSubmitting(true);
    try {
      const response = await uploadDriverSelfie(selectedFile);
      const data = response?.data?.data || response?.data || response;
      toast.success('Selfie verified! You can now receive new ride & parcel requests.');
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(null);
      setPreviewUrl('');
      onVerified?.(data);
    } catch (err) {
      toast.error(err?.message || 'Failed to upload selfie. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-100 relative">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close selfie prompt"
            className="absolute top-4 right-4 h-8 w-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center hover:bg-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <div className="flex flex-col items-center text-center">
          <div className="h-14 w-14 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mb-3">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-extrabold text-slate-900">
            Live Selfie Verification Required
          </h3>
          <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
            You have completed <span className="font-bold text-slate-900">{completedCount}</span> of{' '}
            <span className="font-bold text-slate-900">{orderLimit}</span> rides/parcels.
            Upload a clear live selfie to continue receiving new ride and parcel orders.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="user"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="mt-5">
          {previewUrl ? (
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 aspect-[4/3]">
              <img
                src={previewUrl}
                alt="Selfie preview"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-3 right-3 px-3 py-1.5 rounded-full bg-black/70 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retake
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-8 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/50 hover:bg-amber-50 flex flex-col items-center justify-center gap-2 text-amber-700 transition"
            >
              <Camera className="w-8 h-8" />
              <span className="text-sm font-bold">Take Live Selfie</span>
              <span className="text-[11px] text-amber-600">Tap to open front camera</span>
            </button>
          )}
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            disabled={!selectedFile || submitting}
            onClick={handleSubmit}
            className="w-full py-3.5 rounded-2xl bg-slate-900 text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {submitting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Uploading Selfie...
              </>
            ) : (
              <>
                {selectedFile ? <CheckCircle2 className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
                Submit &amp; Resume Orders
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
