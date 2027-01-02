import { ProfilLengkap } from '@/components/profil/ProfilLengkap';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="mx-auto max-w-md">
      <ProfilLengkap key={id} id={id} />
    </div>
  );
}
