/**
 * Sumber      : https://one.mgkomik.to
 * Dibuat oleh : Saya
 * Nomor       : 000000
 *
 * Parser MGKOMIK (port TypeScript). Hanya mengubah HTML jadi data; fetch ada di scraper.ts.
 */
import * as cheerio from 'cheerio';
import { DEWASA, type ChapterData, type ChapterNav, type ChapterSummary, type ComicCardItem, type ComicDetail, type GenreItem } from '@/types/comic';
import { dibuang } from '@/lib/blacklist';

export const MG_BASE = 'https://one.mgkomik.to';
const SOURCE = 'mgkomik';

const clean = (t: unknown): string => String(t ?? '').replace(/\s+/g, ' ').trim();

function absUrl(href?: string): string {
  if (!href) return '';
  try {
    return new URL(href, MG_BASE).toString();
  } catch {
    return '';
  }
}

/** Gambar lewat proxy sendiri supaya Referer-nya sesuai. */
function img(src?: string): string {
  const url = absUrl(src);
  return url ? `/api/image?s=${SOURCE}&u=${encodeURIComponent(url)}` : '';
}

const slugKomik = (url: string): string => url.match(/\/komik\/([^/?#]+)/i)?.[1] || '';
const tipe = (t: string): string => (/^(manga|manhwa|manhua)$/i.test(t) ? t[0].toUpperCase() + t.slice(1).toLowerCase() : '');

export function parseCards(html: string, scope = ''): ComicCardItem[] {
  const $ = cheerio.load(html);
  const hasil: ComicCardItem[] = [];
  const seen = new Set<string>();

  $(`${scope} .card`.trim()).each((_, el) => {
    const $el = $(el);
    const $judul = $el.find('.card-title a').first();
    const url = absUrl($judul.attr('href') || $el.find('a.card-cover').attr('href'));
    const slug = slugKomik(url);
    const judul = clean($judul.attr('title') || $judul.text() || $el.find('.card-cover img').attr('alt'));
    if (!slug || !judul || seen.has(slug)) return;
    const genreKartu = $el.find('.card-genres span').toArray().map((g) => clean($(g).text()));
    if (dibuang(judul, ...genreKartu)) return;
    seen.add(slug);

    let jumlah: number | undefined;
    let jenis = clean($el.find('.card-flag img').attr('alt'));
    $el.find('.card-meta > span').each((_, sp) => {
      const teks = clean($(sp).text());
      const ikon = $(sp).find('use').attr('href') || '';
      if (ikon.includes('#i-layers') && !jenis) jenis = teks;
      else if (ikon.includes('#i-list') || /\bch$/i.test(teks)) jumlah = Number(teks.replace(/[^\d]/g, '')) || undefined;
    });

    const $ch = $el.find('.card-chapters a.ch-row').first();
    const $time = $ch.find('time').first();
    const cover = $el.find('.card-cover > img').first();

    hasil.push({
      judul,
      slug,
      source: SOURCE,
      cover: img(cover.attr('data-src') || cover.attr('src')),
      tipe: tipe(jenis),
      status: clean($el.find('.card-cover .badge').first().text() || $el.find('.card-meta .dot').first().text()),
      rating: clean($el.find('.card-rating').first().text()),
      sinopsis: clean($el.find('.card-excerpt').first().text()),
      chapterTerbaru: clean($ch.find('.ch-pill').first().text()),
      jumlahChapter: jumlah,
      dewasa: genreKartu.some((g) => DEWASA.test(g)),
      // Teks relatif kalau ada, datetime dipakai untuk membandingkan.
      update: clean($time.text()),
      waktu: clean($time.attr('datetime')) || undefined,
      url,
    });
  });

  return hasil;
}

export function parseTrending(html: string): ComicCardItem[] {
  const $ = cheerio.load(html);
  return $('#trendingBox .trend-item')
    .toArray()
    .flatMap((el) => {
      const $el = $(el);
      const $judul = $el.find('a.trend-title').first();
      const url = absUrl($judul.attr('href'));
      const slug = slugKomik(url);
      if (!slug) return [];
      let jenis = '';
      $el.find('.trend-meta > span').each((_, sp) => {
        if (($(sp).find('use').attr('href') || '').includes('#i-layers')) jenis = clean($(sp).text());
      });
      const $ch = $el.find('a.trend-ch').first();
      const cover = $el.find('.trend-cover img');
      return [{
        judul: clean($judul.text()),
        slug,
        source: SOURCE,
        cover: img(cover.attr('data-src') || cover.attr('src')),
        tipe: tipe(jenis),
        chapterTerbaru: clean($ch.clone().children('time').remove().end().text()).replace(/[·•\-\s]+$/, ''),
        update: clean($ch.find('time').text()),
        url,
      }];
    });
}

export function hasNextPage(html: string, page: number): boolean {
  const $ = cheerio.load(html);
  if ($('a[rel="next"]').length) return true;
  return $('a.pg[data-page], a[href*="page="]')
    .toArray()
    .some((a) => {
      const n = Number($(a).attr('data-page')) || Number(($(a).attr('href') || '').match(/[?&]page=(\d+)/)?.[1]) || 0;
      return n > page;
    });
}

export function parseGenres(html: string): GenreItem[] {
  const $ = cheerio.load(html);
  const map = new Map<string, GenreItem>();
  $('#genrePick button.gp').each((_, btn) => {
    const slug = clean($(btn).attr('data-g')).toLowerCase();
    const nama = clean($(btn).clone().children('small').remove().end().text());
    if (slug && nama && !DEWASA.test(nama) && !map.has(slug)) {
      map.set(slug, { slug, nama, source: SOURCE, url: `${MG_BASE}/genre/${slug}/` });
    }
  });
  return [...map.values()];
}

export function parseDetail(html: string, slug: string): ComicDetail {
  const $ = cheerio.load(html);
  let ld: { name?: string; image?: string; description?: string; author?: Array<{ name?: string }> } = {};
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const j = JSON.parse($(el).html() || '{}');
      if (j['@type'] === 'ComicSeries') ld = j;
    } catch {
      // abaikan blok ld+json rusak
    }
  });

  const judul = clean($('h1.d-title').first().text() || $('h1').first().text()) || clean(ld.name);

  const info: Record<string, string> = {};
  $('dl.info-table > div').each((_, row) => {
    info[clean($(row).find('dt').text()).toLowerCase()] = clean($(row).find('dd').text());
  });
  const stat: Record<string, string> = {};
  $('.info-stats .ist').each((_, el) => {
    stat[clean($(el).find('.ist-l').text()).toLowerCase()] = clean($(el).find('b').first().text());
  });

  const chapters: ChapterSummary[] = $('#chList li')
    .toArray()
    .flatMap((li) => {
      const $a = $(li).find('a').first();
      const url = absUrl($a.attr('href'));
      const chSlug = url.split('/').filter(Boolean).pop() || '';
      const nama = clean($a.find('.ch-name').text() || $a.text());
      if (!url || !chSlug || !nama) return [];
      return [{
        judul: /^\d/.test(nama) ? `Chapter ${nama}` : nama,
        chapter: clean($(li).attr('data-n')) || nama.match(/\d+(?:\.\d+)?/)?.[0] || '',
        slug: `${slug}/${chSlug}`,
        update: clean($a.find('time').first().text()),
        url,
      }];
    });

  if (!judul) throw new Error(`komik tidak ditemukan: ${slug}`);

  const genres = new Map<string, GenreItem>();
  $('.d-genres a.chip, .info-genres a.chip').each((_, a) => {
    const g = ($(a).attr('href') || '').match(/\/genre\/([^/?#]+)/i)?.[1]?.toLowerCase();
    if (g) genres.set(g, { slug: g, nama: clean($(a).text()) });
  });

  const paragraf = $('[data-dpane="info"] p').toArray().map((p) => clean($(p).text())).filter(Boolean);
  const daftarGenre = [...genres.values()];

  return {
    judul,
    slug,
    source: SOURCE,
    cover: img($('#dCover').attr('src') || $('.d-cover img').first().attr('src') || $('meta[property="og:image"]').attr('content') || ld.image),
    tipe: tipe(info.tipe || clean($('.d-badges .pill').first().text())),
    penulis: info.author || (Array.isArray(ld.author) ? ld.author.map((a) => a.name).filter(Boolean).join(', ') : ''),
    genreUtama: daftarGenre[0]?.nama || '',
    status: stat.status || clean($('.d-badges .pill[class*="st-txt-"]').first().text()),
    sinopsis: paragraf.join('\n\n') || clean(ld.description),
    genres: daftarGenre,
    totalChapter: chapters.length,
    chapters,
    url: `${MG_BASE}/komik/${slug}/`,
  };
}

export function parseChapter(html: string, slug: string): ChapterData {
  const $ = cheerio.load(html);
  const [komik, chSlug] = slug.split('/');

  const gambar = $('.rd-page img')
    .toArray()
    .flatMap((el) => {
      const src = absUrl($(el).attr('data-src') || $(el).attr('data-original') || $(el).attr('src'));
      if (!src || /\/assets\/(banner|img\/(logo|intro|outro|poster|broken))/i.test(src)) return [];
      return [img(src)];
    });
  if (!gambar.length) throw new Error('gambar chapter tidak ditemukan');

  const nav = (rel: 'prev' | 'next'): ChapterNav | null => {
    const url = absUrl($(`a[rel="${rel}"]`).first().attr('href'));
    const m = url.match(/\/komik\/([^/?#]+)\/([^/?#]+)/i);
    return m ? { slug: `${m[1]}/${m[2]}`, url } : null;
  };

  const nomor = chSlug.match(/^chapter-(\d+(?:[.-]\d+)?)/i)?.[1]?.replace('-', '.');

  return {
    judul: nomor ? `Chapter ${nomor}` : clean($('h1').first().text()) || chSlug,
    slug,
    source: SOURCE,
    komik,
    totalGambar: gambar.length,
    gambar,
    prev: nav('prev'),
    next: nav('next'),
    url: `${MG_BASE}/komik/${slug}/`,
  };
}
