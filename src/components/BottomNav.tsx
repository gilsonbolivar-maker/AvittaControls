import { CalendarHeart, History, Plus, ShieldCheck, ChartColumn, Settings } from 'lucide-react';
import type { AppView } from '../types/avitta';

interface BottomNavProps {
  activeView: AppView;
  onSelect: (view: AppView) => void;
}

const ITEMS: { id: AppView; label: string; icon: typeof CalendarHeart }[] = [
  { id: 'hoje', label: 'Início', icon: CalendarHeart },
  { id: 'disciplina', label: 'Disciplina', icon: ShieldCheck },
  { id: 'definir', label: 'Nova', icon: Plus },
  { id: 'evolucao', label: 'Evolução', icon: ChartColumn },
  { id: 'historico', label: 'Histórico', icon: History },
  { id: 'ajustes', label: 'Ajustes', icon: Settings },
];

export function BottomNav({ activeView, onSelect }: BottomNavProps) {
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[#333333]/80 bg-[#161616]/88 backdrop-blur-md pb-safe"
    >
      <div className="mx-auto grid max-w-2xl grid-cols-6 nav14 py-1.5">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-2xl px-0 py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                active
                  ? 'bg-[#D7FF3F] text-[#111111] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.95),0_3px_0_#6a8120,0_6px_12px_-4px_rgba(31,61,76,0.28)]'
                  : 'text-ink-muted hover:bg-[#262626] hover:text-ink'
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
