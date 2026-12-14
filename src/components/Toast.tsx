import { CheckCircle } from 'lucide-react';

interface ToastProps {
  message: string;
  visible: boolean;
}

export function Toast({ message, visible }: ToastProps) {
  return (
    <div
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 transition-all duration-200 pointer-events-none ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
      }`}
    >
      <div className="bg-slate-900 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2.5 text-xs font-medium">
        <CheckCircle className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
    </div>
  );
}
