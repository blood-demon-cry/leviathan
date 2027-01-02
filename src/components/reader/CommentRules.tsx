const RULES = [
  ['Hormati sesama.', 'No toxic, rasis, SARA, atau provokasi. Lihat yang ribut? Laporkan, jangan ikutan.'],
  ['No politik.', ''],
  ['No konten cabul,', 'baik di foto profil, gambar, maupun GIF.'],
  ['No spoiler ending.', 'Spoiler lain maksimal 1–2 chapter ke depan dan wajib pakai tanda spoiler (ikon mata dicoret).'],
  ['No spam', '(komentar emoji doang atau copas komentar yang sama).'],
  ['No promosi, judol, atau tautan mencurigakan.', ''],
] as const;

export function CommentRules() {
  return (
    <details open className="rounded-2xl border border-border bg-bg p-3">
      <summary className="cursor-pointer text-sm font-bold text-text">📜 Aturan Komentar</summary>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-muted">
        {RULES.map(([title, detail]) => (
          <li key={title}>
            <strong className="text-text">{title}</strong> {detail}
          </li>
        ))}
      </ol>
    </details>
  );
}
