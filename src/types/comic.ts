export const COMIC_SOURCES = [
  'project',
  'komikcast',
  'josei',
  'komikstation',
  'komiku',
  'komikid',
  'mgkomik',
  'hatsu',
  'shinigami',
  'siikomik',
  'mangadex',
] as const;

/** Genre dewasa yang disaring dari daftar. */
export const DEWASA = /^(hentai|adult|smut|ero|18\+|21\+)/i;

export type ComicSource = (typeof COMIC_SOURCES)[number];

export interface ComicCardItem {
  judul: string;
  slug: string;
  source: ComicSource | string;
  cover: string;
  tipe: string;
  chapterTerbaru: string;
  update: string;
  url: string;
  status?: string;
  rating?: string;
  sinopsis?: string;
  jumlahChapter?: number;
  /** ISO datetime rilis chapter terbaru, kalau sumber menyediakan. */
  waktu?: string;
  /** 18+: masuk server Blacklist yang digembok. */
  dewasa?: boolean;
  /** Belum selesai dicek 18+: sampul disembunyikan dulu. */
  belum?: boolean;
  /** Data daftarnya sudah memuat semua tag. */
  tagLengkap?: boolean;
}

export interface HomeResponse {
  update: ComicCardItem[];
  projectUpdate: ComicCardItem[];
  populer: {
    manga: ComicCardItem[];
    manhwa: ComicCardItem[];
    manhua: ComicCardItem[];
  };
}

export interface SearchErrorItem {
  gagal: string;
  error: string;
}

export interface SearchResponse {
  query: string;
  total: number;
  hasil: ComicCardItem[];
  gagal?: SearchErrorItem[];
}

export interface GenreItem {
  nama: string;
  slug: string;
  source?: string;
  url?: string;
}

export interface ChapterSummary {
  judul: string;
  chapter: string;
  slug: string;
  update: string;
  url: string;
}

export interface ComicDetail {
  judul: string;
  slug: string;
  source: string;
  cover: string;
  tipe: string;
  penulis: string;
  genreUtama: string;
  status: string;
  sinopsis: string;
  genres: GenreItem[];
  totalChapter: number;
  chapters: ChapterSummary[];
  url: string;
}

export interface ChapterNav {
  slug: string;
  url: string;
}

export interface ChapterData {
  judul: string;
  slug: string;
  source: string;
  komik: string;
  totalGambar: number;
  gambar: string[];
  prev: ChapterNav | null;
  next: ChapterNav | null;
  url: string;
}

export interface GenreComicsResponse {
  genre: string;
  source: string;
  page: number;
  hasil: ComicCardItem[];
  nextPage: number | null;
}

export interface PustakaResponse {
  source: string;
  tipe: string;
  page: number;
  hasil: ComicCardItem[];
  hasMore: boolean;
}