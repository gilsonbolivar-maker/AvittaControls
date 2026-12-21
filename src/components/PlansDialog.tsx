import { useEffect, useRef } from 'react';
import { Check, X } from 'lucide-react';

// Tela de planos. Fica acessível sempre pelo botão "Ver planos" em Ajustes,
// em qualquer estado do acesso (teste ativo, teste encerrado ou assinante).
// Pagamento ainda não está ligado: os botões de assinar ficam como "Em breve".

const PLANS = [
  {
    id: 'mensal',
    name: 'Mensal',
    price: 'Valor a definir',
    perks: ['Todas as funções do AVITTA', 'Cancele quando quiser'],
  },
  {
    id: 'anual',
    name: 'Anual',
    price: 'Valor a definir',
    perks: ['Todas as funções do AVITTA', 'Um pagamento por ano'],
  },
];

export function PlansDialog({
  open,
  trialHours,
  onClose,
}: {
  open: boolean;
  trialHours: number;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#000000]/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plans-title"
    >
      <div className="card-3d-featured my-auto w-full max-w-md rounded-3xl border border-line-strong bg-surface p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id="plans-title" className="font-display text-2xl font-extrabold text-ink">
            Planos AVITTA
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Fechar planos"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-surface-raised hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 rounded-2xl bg-accent-surface px-3 py-2 text-sm font-semibold text-accent">
          Seu acesso agora:{' '}
          {trialHours > 0
            ? `teste grátis, ${trialHours} h restantes`
            : 'teste encerrado, acesso liberado durante a avaliação'}
        </p>

        <div className="mt-4 space-y-3">
          {PLANS.map((plan) => (
            <div key={plan.id} className="card-3d rounded-2xl p-4">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-lg font-bold text-ink">{plan.name}</h3>
                <span className="text-sm text-ink-muted">{plan.price}</span>
              </div>
              <ul className="mt-2 space-y-1">
                {plan.perks.map((perk) => (
                  <li key={perk} className="flex items-center gap-2 text-sm text-ink-secondary">
                    <Check className="h-4 w-4 shrink-0 text-accent" />
                    {perk}
                  </li>
                ))}
              </ul>
              <button type="button" className="action mt-3 w-full" disabled>
                Assinar · em breve
              </button>
            </div>
          ))}
        </div>

        <p className="mt-4 text-sm text-ink-muted">
          O pagamento ainda está em preparação. Esta tela fica sempre em Ajustes para você assinar quando quiser.
        </p>
      </div>
    </div>
  );
}
