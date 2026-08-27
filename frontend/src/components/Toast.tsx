import React from 'react';
import { AlertCircle, AlertTriangle } from 'lucide-react';

export interface ToastData {
  message: string;
  type: 'success' | 'error' | 'warning';
}

interface ToastProps {
  toast: ToastData | null;
}

export const Toast: React.FC<ToastProps> = ({ toast }) => {
  if (!toast) return null;

  return (
    <div
      className={`fixed top-6 right-6 z-[100] px-4 py-3 rounded-lg shadow-lg border animate-in fade-in slide-in-from-top-4 flex items-center gap-3 ${
        toast.type === 'success'
          ? 'bg-green-50 border-green-200 text-green-800'
          : toast.type === 'warning'
          ? 'bg-yellow-50 border-yellow-200 text-yellow-800'
          : 'bg-red-50 border-red-200 text-red-800'
      }`}
    >
      {toast.type === 'warning' ? (
        <AlertTriangle size={18} className="text-yellow-600" />
      ) : toast.type === 'error' ? (
        <AlertCircle size={18} className="text-red-600" />
      ) : (
        <AlertCircle size={18} className="text-green-600" />
      )}
      <span className="text-sm font-semibold">{toast.message}</span>
    </div>
  );
};
