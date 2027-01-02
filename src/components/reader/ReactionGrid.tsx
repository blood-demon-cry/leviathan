import { REACTIONS, type ReactionState } from '@/lib/useReactions';

export function ReactionGrid({ counts, mine, total, react }: ReactionState) {
  return (
    <div className="space-y-3">
      <p className="text-center text-xs text-muted">
        <span className="mr-1 text-xl font-bold text-text">{total}</span> reaksi
      </p>
      <div className="grid grid-cols-3 gap-2">
        {REACTIONS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => react(item.key)}
            aria-pressed={mine === item.key}
            className={`flex flex-col items-center gap-1 rounded-xl border py-3 transition ${
              mine === item.key
                ? 'border-primary bg-primary/15 text-primary-light'
                : 'border-border bg-bg text-muted hover:border-primary/40'
            }`}
          >
            <span className="text-2xl leading-none">{item.emoji}</span>
            <span className="text-sm font-bold">{counts[item.key] ?? 0}</span>
            <span className="text-[0.6875rem]">{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
