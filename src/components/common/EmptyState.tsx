import { ReactNode } from 'react';

type Props = {
  icon?: ReactNode;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
};

export default function EmptyState({ icon, title, subtitle, action, className = '' }: Props) {
  return (
    <div className={`text-center py-12 ${className}`}>
      <div className="flex items-center justify-center mb-4">
        <div className="w-16 h-16 rounded-full bg-gray-50 text-gray-300 flex items-center justify-center">
          {icon}
        </div>
      </div>
      <h3 className="text-gray-700 font-medium">{title}</h3>
      {subtitle && <p className="text-gray-500 text-sm mt-1">{subtitle}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
