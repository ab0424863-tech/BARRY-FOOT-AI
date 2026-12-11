import React from 'react';
import { Home, Ticket, Flame, Calendar, Trophy, History } from 'lucide-react';

export type TabId = 'home' | 'all_matches' | 'coupons' | 'top5' | 'standings' | 'history';

interface NavigationProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
}

export const Navigation: React.FC<NavigationProps> = ({ activeTab, onTabChange }) => {
  const tabs = [
    { id: 'home' as TabId, label: 'Accueil', icon: Home },
    { id: 'all_matches' as TabId, label: 'Tous Matchs', icon: Calendar },
    { id: 'coupons' as TabId, label: 'Coupons IA', icon: Ticket, badge: '5x7' },
    { id: 'top5' as TabId, label: 'Top 5', icon: Flame },
    { id: 'standings' as TabId, label: 'Stats', icon: Trophy },
    { id: 'history' as TabId, label: 'Bilan', icon: History },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-[#0B0E14]/95 backdrop-blur-lg border-t border-slate-800/80 pb-safe pt-1.5">
      <div className="max-w-lg mx-auto grid grid-cols-6 px-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex flex-col items-center justify-center py-1.5 px-0.5 relative transition-all active:scale-90 cursor-pointer ${
                isActive ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200 font-medium'
              }`}
            >
              <div className="relative">
                <Icon
                  className={`w-5 h-5 transition-transform ${
                    isActive ? 'scale-110 text-emerald-400' : 'text-slate-400'
                  }`}
                />
                {tab.badge && (
                  <span className="absolute -top-1.5 -right-2 bg-emerald-500 text-black font-extrabold text-[8px] px-1 rounded-full leading-tight shadow-sm">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] mt-1 tracking-tight truncate w-full text-center">
                {tab.label}
              </span>
              {isActive && (
                <div className="absolute top-0 w-7 h-0.5 bg-emerald-400 rounded-full shadow-[0_0_8px_#10B981]" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
