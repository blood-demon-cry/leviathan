// Antrean "radio" YouTube Music untuk sebuah lagu. API tidak resmi, jadi pemanggil wajib punya cadangan.
export async function antreanRadio(videoId: string) {
  const versi = `1.${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.01.00`;
  const r = await fetch('https://music.youtube.com/youtubei/v1/next?prettyPrint=false', {
    method: 'POST',
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://music.youtube.com',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    },
    body: JSON.stringify({
      context: { client: { clientName: 'WEB_REMIX', clientVersion: versi, hl: 'id', gl: 'ID' } },
      videoId,
      playlistId: `RDAMVM${videoId}`,
    }),
  });
  if (!r.ok) throw new Error(`YouTube Music ${r.status}`);
  const data = await r.json();
  const isi: any[] =
    data.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer?.watchNextTabbedResultsRenderer?.tabs?.[0]
      ?.tabRenderer?.content?.musicQueueRenderer?.content?.playlistPanelRenderer?.contents || [];

  return isi.flatMap((item) => {
    const v = item.playlistPanelVideoRenderer || item.playlistPanelVideoWrapperRenderer?.primaryRenderer?.playlistPanelVideoRenderer;
    if (!v?.videoId || v.videoId === videoId) return [];
    return [{
      videoId: v.videoId as string,
      title: (v.title?.runs?.[0]?.text || '') as string,
      channel: (v.longBylineText?.runs?.map((x: any) => x.text).join('') || '').split(' • ')[0] as string,
      duration: v.lengthText?.runs?.[0]?.text as string | undefined,
      thumbnail: (v.thumbnail?.thumbnails?.at(-1)?.url || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`) as string,
    }];
  });
}
