import Link from 'next/link';

/** Highlight @mention; hanya tautan ke situs ini yang bisa diklik (anti spam/judol). */
export function CommentBody({ text }: { text: string }) {
  const origin = typeof window === 'undefined' ? '' : window.location.origin;

  return (
    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-text">
      {text.split(/(https?:\/\/\S+|@[a-z0-9_]{3,})/gi).map((part, i) => {
        if (origin && part.startsWith(`${origin}/`)) {
          return (
            <Link key={i} href={part.slice(origin.length)} className="text-primary-light underline">
              {part}
            </Link>
          );
        }
        if (part.startsWith('@')) {
          return (
            <span key={i} className="font-semibold text-primary-light">
              {part}
            </span>
          );
        }
        return part;
      })}
    </p>
  );
}
