'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUp, AtSign, EyeOff, ImageIcon, Link2, Loader2, X } from 'lucide-react';
import { IMAGE_TYPES, MAX_COMMENT_LENGTH, MAX_IMAGE_BYTES } from '@/lib/comments';
import { Avatar } from './Avatar';

const QUICK_EMOJIS = ['😂', '😭', '🔥', '😍', '👏', '😱', '🙏'];

export interface MentionUser {
  username: string;
  name: string;
  avatarUrl: string | null;
}

export interface CommentDraft {
  body: string;
  isSpoiler: boolean;
  file: File | null;
}

interface CommentComposerProps {
  replyToName: string | null;
  users: MentionUser[];
  onCancelReply: () => void;
  /** Kembalikan true kalau terkirim supaya draft dibersihkan. */
  onSubmit: (draft: CommentDraft) => Promise<boolean>;
  onError: (message: string) => void;
}

export function CommentComposer({
  replyToName,
  users,
  onCancelReply,
  onSubmit,
  onError,
}: CommentComposerProps) {
  const [text, setText] = useState('');
  const [isSpoiler, setIsSpoiler] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [mentionOpen, setMentionOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (replyToName) inputRef.current?.focus();
  }, [replyToName]);

  useEffect(() => {
    if (!file) return setPreview('');
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const append = (chunk: string) =>
    setText((prev) => `${prev}${chunk}`.slice(0, MAX_COMMENT_LENGTH));

  const insertMention = (username: string) => {
    append(text.endsWith('@') ? `${username} ` : `@${username} `);
    setMentionOpen(false);
    inputRef.current?.focus();
  };

  const pickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    if (!IMAGE_TYPES.includes(picked.type)) return onError('Format harus JPG, PNG, WebP, atau GIF.');
    if (picked.size > MAX_IMAGE_BYTES) return onError('Ukuran gambar maksimal 5 MB.');
    onError('');
    setFile(picked);
  };

  const canSend = !sending && Boolean(text.trim() || file);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    setSending(true);
    const sent = await onSubmit({ body: text.trim(), isSpoiler, file });
    setSending(false);
    if (sent) {
      setText('');
      setFile(null);
      setIsSpoiler(false);
      setMentionOpen(false);
    }
  };

  const tool = (active = false) =>
    `rounded-lg p-2 ${active ? 'bg-primary/20 text-primary-light' : 'text-muted hover:text-text'}`;

  return (
    <form onSubmit={submit} className="space-y-2 border-t border-border bg-bg p-3">
      {mentionOpen && (
        <div className="max-h-40 overflow-y-auto rounded-xl border border-border bg-surface">
          <p className="px-3 pt-2 text-[0.625rem] font-bold uppercase tracking-wider text-muted">
            Sebut pengguna
          </p>
          {users.length === 0 && (
            <p className="px-3 py-2 text-xs text-muted">Belum ada pengguna di diskusi ini.</p>
          )}
          {users.map((u) => (
            <button
              key={u.username}
              type="button"
              onClick={() => insertMention(u.username)}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-bg"
            >
              <Avatar name={u.name} url={u.avatarUrl} />
              <span className="text-xs text-text">
                <span className="block font-semibold">{u.name}</span>
                <span className="text-muted">@{u.username}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="flex justify-between px-1">
        {QUICK_EMOJIS.map((emoji) => (
          <button key={emoji} type="button" onClick={() => append(emoji)} className="text-xl">
            {emoji}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-surface focus-within:border-primary">
        {replyToName && (
          <div className="flex items-center justify-between border-b border-border px-3 py-2 text-xs">
            <span className="text-muted">
              Membalas <strong className="text-text">{replyToName}</strong>
            </span>
            <button type="button" onClick={onCancelReply} aria-label="Batal membalas">
              <X className="h-3.5 w-3.5 text-muted" />
            </button>
          </div>
        )}

        <textarea
          ref={inputRef}
          value={text}
          rows={2}
          maxLength={MAX_COMMENT_LENGTH}
          onChange={(e) => {
            setText(e.target.value);
            setMentionOpen(/(^|\s)@$/.test(e.target.value));
          }}
          placeholder={replyToName ? 'Tulis balasan...' : 'Tulis komentar...'}
          className="w-full resize-none bg-transparent px-3 py-2 text-sm text-text placeholder:text-muted focus:outline-none"
        />

        {preview && (
          <div className="relative mx-3 mb-2 inline-block">
            <img src={preview} alt="Pratinjau" className="max-h-24 rounded-lg" />
            <button
              type="button"
              onClick={() => setFile(null)}
              aria-label="Hapus gambar"
              className="absolute -right-2 -top-2 rounded-full bg-black p-1 text-white"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-1 px-1.5 pb-1.5">
          <button type="button" onClick={() => fileRef.current?.click()} aria-label="Gambar atau GIF" className={tool(Boolean(file))}>
            <ImageIcon className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setMentionOpen((v) => !v)} aria-label="Sebut pengguna" className={tool(mentionOpen)}>
            <AtSign className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setIsSpoiler((v) => !v)} aria-label="Tandai spoiler" aria-pressed={isSpoiler} className={tool(isSpoiler)}>
            <EyeOff className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => append(` ${window.location.href} `)} aria-label="Sisipkan tautan chapter" className={tool()}>
            <Link2 className="h-4 w-4" />
          </button>
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Kirim komentar"
            className="ml-auto flex h-9 w-9 items-center justify-center rounded-full bg-primary text-white disabled:opacity-40"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
          </button>
          <input ref={fileRef} type="file" accept={IMAGE_TYPES.join(',')} onChange={pickFile} className="hidden" />
        </div>
      </div>
    </form>
  );
}
