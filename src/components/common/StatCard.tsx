import { ReactNode } from 'react';

type Props = {
  title: string;
  value: ReactNode;
  suffix?: string;
  icon?: ReactNode;
  className?: string;
  hint?: string;
};

export default function StatCard({ title, value, suffix, icon, className = '', hint }: Props) {
  return (
    <div className={`bg-white rounded-xl border border-gray-200 p-4 md:p-5 shadow-sm hover:shadow transition ${className}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500 mb-1">{title}</p>
          <div className="flex items-end gap-1">
            <div className="text-2xl font-semibold text-gray-900">{value}</div>
            {suffix && <span className="text-sm text-gray-400 mb-1">{suffix}</span>}
          </div>
          {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
        </div>
        {icon && (
          <div className="w-10 h-10 rounded-lg bg-gray-50 text-gray-600 flex items-center justify-center">
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
