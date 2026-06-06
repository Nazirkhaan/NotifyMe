import React from 'react';
import { Bell, X, Heart, Briefcase, User, Info } from 'lucide-react';

interface CustomPopupProps {
  title: string;
  message: string;
  type: 'health' | 'work' | 'personal' | 'info';
  theme: 'glass' | 'neon' | 'minimal';
  onClose?: () => void;
}

const CustomPopup: React.FC<CustomPopupProps> = ({ title, message, type, theme, onClose }) => {
  const Icon = type === 'health' ? Heart : type === 'work' ? Briefcase : type === 'personal' ? User : Info;
  const colorClass = type === 'health' ? 'text-rose-500' : type === 'work' ? 'text-blue-500' : type === 'personal' ? 'text-emerald-500' : 'text-blue-400';

  if (theme === 'glass') {
    return (
      <div className="w-[350px] p-4 glass rounded-2xl border border-white/10 shadow-2xl flex items-start gap-4 animate-in fade-in slide-in-from-right-8 duration-500">
        <div className={`p-2 rounded-xl bg-white/5 ${colorClass}`}>
          <Icon size={24} />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-white font-bold truncate">{title}</h3>
          <p className="text-slate-400 text-sm line-clamp-2 mt-0.5">{message}</p>
        </div>
        <button onClick={onClose} className="text-white/20 hover:text-white transition-colors">
          <X size={16} />
        </button>
      </div>
    );
  }

  if (theme === 'neon') {
    return (
      <div className="w-[350px] p-4 bg-slate-950 rounded-lg border-2 border-blue-500/50 shadow-[0_0_15px_rgba(59,130,246,0.5)] flex items-start gap-4 relative overflow-hidden group">
        <div className="absolute top-0 left-0 w-1 h-full bg-blue-500 shadow-[0_0_10px_#3b82f6]" />
        <div className={`p-2 rounded-full bg-blue-500/10 ${colorClass} shadow-[0_0_8px_currentColor]`}>
          <Icon size={24} />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-white font-black uppercase tracking-wider truncate">{title}</h3>
          <p className="text-blue-200/70 text-xs font-medium line-clamp-2 mt-1 italic">{message}</p>
        </div>
        <button onClick={onClose} className="text-blue-500 hover:text-white transition-all">
          <X size={18} />
        </button>
      </div>
    );
  }

  // Minimalist
  return (
    <div className="w-[350px] p-5 bg-white rounded-sm border-l-4 border-slate-900 shadow-xl flex items-center gap-4">
      <div className="text-slate-900">
        <Icon size={28} strokeWidth={1.5} />
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="text-slate-900 font-medium text-lg tracking-tight truncate">{title}</h3>
        <p className="text-slate-500 text-sm truncate">{message}</p>
      </div>
      <button onClick={onClose} className="text-slate-300 hover:text-slate-900 transition-colors">
        <X size={20} />
      </button>
    </div>
  );
};

export default CustomPopup;
