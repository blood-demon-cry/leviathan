import { ProfileBanner } from '@/components/profil/ProfileBanner';

export function Avatar({ name, url }: { name: string; url: string | null }) {
  return url ? (
    <span className="block h-8 w-8 shrink-0 overflow-hidden rounded-full bg-surface">
      <ProfileBanner url={url} />
    </span>
  ) : (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/20 text-xs font-bold text-primary-light">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
