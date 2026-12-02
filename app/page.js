'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

/* ------------------------------------------------------------------ */
/*  CẤU HÌNH – bạn có thể sửa nhanh ở đây                              */
/* ------------------------------------------------------------------ */

// Ảnh nền dự phòng khi kho chưa có truyện hoặc truyện chưa có ảnh bìa.
// Thay bằng link ảnh của bạn.
const DEFAULT_BANNER_URL =
  'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&w=1920&q=80';

// Ảnh bìa dự phòng cho thẻ truyện nếu truyện chưa có cover_url.
const DEFAULT_COVER_URL = DEFAULT_BANNER_URL;

// Số nút thể loại hiển thị nhanh trên Header.
const QUICK_GENRE_COUNT = 4;

/* ------------------------------------------------------------------ */
/*  SUPABASE                                                           */
/*  Nếu dự án của bạn đã có sẵn file client (vd: lib/supabase.js)      */
/*  thì có thể xoá 2 dòng dưới và import client có sẵn thay thế.       */
/* ------------------------------------------------------------------ */
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

/* ------------------------------------------------------------------ */
/*  HÀM HỖ TRỢ                                                         */
/* ------------------------------------------------------------------ */

// `genres` có thể là mảng hoặc chuỗi "A, B, C" → luôn trả về mảng.
function normalizeGenres(genres) {
  if (!genres) return [];
  if (Array.isArray(genres)) return genres.map((g) => String(g).trim()).filter(Boolean);
  return String(genres)
    .split(/[,;|]/)
    .map((g) => g.trim())
    .filter(Boolean);
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function removeAccents(str = '') {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}

/* ------------------------------------------------------------------ */
/*  TRANG CHỦ                                                          */
/* ------------------------------------------------------------------ */

export default function HomePage() {
  const router = useRouter();

  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [activeIndex, setActiveIndex] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [genreFilter, setGenreFilter] = useState('');

  const searchInputRef = useRef(null);
  const trackRef = useRef(null);
  const cardRefs = useRef([]);

  /* ---------- Lấy dữ liệu từ Supabase (giữ nguyên logic) ---------- */
  useEffect(() => {
    let cancelled = false;

    async function fetchStories() {
      const { data, error } = await supabase
        .from('stories')
        .select('id, title, slug, author, description, cover_url, genres, status')
        .order('id', { ascending: false });

      if (cancelled) return;

      if (error) {
        console.error('Lỗi lấy danh sách truyện:', error);
        setErrorMsg('Không tải được danh sách truyện. Vui lòng thử lại sau.');
      } else {
        setStories(data || []);
      }
      setLoading(false);
    }

    fetchStories();
    return () => {
      cancelled = true;
    };
  }, []);

  /* ---------- Danh sách thể loại ---------- */
  const allGenres = useMemo(() => {
    const count = new Map();
    stories.forEach((s) =>
      normalizeGenres(s.genres).forEach((g) => count.set(g, (count.get(g) || 0) + 1))
    );
    return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g);
  }, [stories]);

  const quickGenres = allGenres.slice(0, QUICK_GENRE_COUNT);

  /* ---------- Lọc theo thể loại + tìm kiếm ---------- */
  const filtered = useMemo(() => {
    const q = removeAccents(query.trim());
    return stories.filter((s) => {
      if (genreFilter && !normalizeGenres(s.genres).includes(genreFilter)) return false;
      if (!q) return true;
      return (
        removeAccents(s.title || '').includes(q) ||
        removeAccents(s.author || '').includes(q)
      );
    });
  }, [stories, query, genreFilter]);

  // Khi bộ lọc đổi, quay về truyện đầu tiên.
  useEffect(() => {
    setActiveIndex(0);
  }, [query, genreFilter]);

  const safeIndex = filtered.length ? Math.min(activeIndex, filtered.length - 1) : 0;
  const active = filtered[safeIndex];

  const bgUrl = active?.cover_url || DEFAULT_BANNER_URL;
  const activeGenres = normalizeGenres(active?.genres);

  /* ---------- Cuộn thẻ được chọn vào giữa khung ---------- */
  useEffect(() => {
    const el = cardRefs.current[safeIndex];
    const track = trackRef.current;
    if (!el || !track) return;
    const left = el.offsetLeft - (track.clientWidth - el.clientWidth) / 2;
    track.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [safeIndex, filtered.length]);

  /* ---------- Ô tìm kiếm ---------- */
  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') setSearchOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* ---------- Hành động ---------- */
  const goPrev = () => {
    if (!filtered.length) return;
    setActiveIndex((safeIndex - 1 + filtered.length) % filtered.length);
  };
  const goNext = () => {
    if (!filtered.length) return;
    setActiveIndex((safeIndex + 1) % filtered.length);
  };

  const openStory = (story) => {
    if (story?.slug) router.push(`/truyen/${story.slug}`);
  };

  const onCardClick = (story, index) => {
    if (index === safeIndex) openStory(story);
    else setActiveIndex(index);
  };

  const toggleGenre = (g) => {
    setGenreFilter((cur) => (cur === g ? '' : g));
  };

  const clearFilters = () => {
    setQuery('');
    setGenreFilter('');
  };

  const hasFilter = Boolean(query || genreFilter);

  /* ------------------------------------------------------------------ */
  /*  GIAO DIỆN                                                          */
  /* ------------------------------------------------------------------ */
  return (
    <main className="ss-root">
      <style>{css}</style>

      {/* ===================== HEADER TRONG SUỐT ===================== */}
      <header className="ss-header">
        <Link href="/" className="ss-logo" onClick={clearFilters}>
          The Sugar Station
        </Link>

        <div className="ss-header-right">
          {!searchOpen && (
            <nav className="ss-genres" aria-label="Lọc nhanh theo thể loại">
              <button
                type="button"
                className={`ss-genre-btn ${genreFilter === '' ? 'is-on' : ''}`}
                onClick={() => setGenreFilter('')}
              >
                Tất cả
              </button>
              {quickGenres.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`ss-genre-btn ${genreFilter === g ? 'is-on' : ''}`}
                  onClick={() => toggleGenre(g)}
                >
                  {g}
                </button>
              ))}
            </nav>
          )}

          {searchOpen && (
            <div className="ss-search-box">
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm theo tên truyện hoặc tác giả…"
                aria-label="Tìm truyện"
              />
            </div>
          )}

          <button
            type="button"
            className="ss-icon-btn"
            aria-label={searchOpen ? 'Đóng tìm kiếm' : 'Mở tìm kiếm'}
            onClick={() => setSearchOpen((v) => !v)}
          >
            {searchOpen ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
            )}
          </button>
        </div>
      </header>

      {/* ===================== HERO TOÀN MÀN HÌNH ===================== */}
      <section className="ss-hero">
        {/* Ảnh nền + overlay */}
        <div
          key={bgUrl + (active?.id ?? 'x')}
          className="ss-hero-bg"
          style={{ backgroundImage: `url("${bgUrl}")` }}
          aria-hidden="true"
        />
        <div className="ss-hero-overlay" aria-hidden="true" />

        <div className="ss-hero-inner">
          {/* ---------- Cột thông tin bên trái ---------- */}
          <div className="ss-info">
            {loading ? (
              <p className="ss-muted">Đang tải truyện…</p>
            ) : errorMsg ? (
              <>
                <h1 className="ss-title">The Sugar Station</h1>
                <p className="ss-desc">{errorMsg}</p>
              </>
            ) : !active ? (
              <>
                <h1 className="ss-title">
                  {hasFilter ? 'Không tìm thấy truyện' : 'The Sugar Station'}
                </h1>
                <p className="ss-desc">
                  {hasFilter
                    ? 'Thử đổi từ khoá hoặc chọn thể loại khác.'
                    : 'Kho truyện đang được cập nhật. Bạn quay lại sau nhé!'}
                </p>
                {hasFilter && (
                  <button type="button" className="ss-cta" onClick={clearFilters}>
                    Xem tất cả truyện
                  </button>
                )}
              </>
            ) : (
              <div key={active.id} className="ss-info-swap">
                <p className="ss-meta">
                  {[activeGenres.slice(0, 3).join(', '), active.author]
                    .filter(Boolean)
                    .join(' – ')}
                </p>
                <h1 className="ss-title">{active.title}</h1>
                {active.description && <p className="ss-desc">{active.description}</p>}
                <div className="ss-actions">
                  <button type="button" className="ss-cta" onClick={() => openStory(active)}>
                    Đọc truyện ngay
                  </button>
                  {active.status && <span className="ss-status">{active.status}</span>}
                </div>
              </div>
            )}
          </div>

          {/* ---------- Carousel thẻ bìa bên phải ---------- */}
          {filtered.length > 0 && (
            <div className="ss-carousel">
              <div className="ss-track" ref={trackRef}>
                {filtered.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    ref={(el) => (cardRefs.current[i] = el)}
                    className={`ss-card ${i === safeIndex ? 'is-active' : ''}`}
                    onClick={() => onCardClick(s, i)}
                    aria-label={
                      i === safeIndex ? `Đọc truyện ${s.title}` : `Chọn truyện ${s.title}`
                    }
                    aria-current={i === safeIndex}
                  >
                    <span className="ss-card-cover">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={s.cover_url || DEFAULT_COVER_URL}
                        alt={`Bìa truyện ${s.title}`}
                        loading="lazy"
                        draggable="false"
                      />
                    </span>
                    <span className="ss-card-title">{s.title}</span>
                  </button>
                ))}
              </div>

              <div className="ss-controls">
                <div className="ss-arrows">
                  <button type="button" className="ss-round" onClick={goPrev} aria-label="Truyện trước">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M15 5l-7 7 7 7" />
                    </svg>
                  </button>
                  <button type="button" className="ss-round" onClick={goNext} aria-label="Truyện sau">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>
                <div className="ss-counter" aria-live="polite">
                  <strong>{pad(safeIndex + 1)}</strong>
                  <span> / {pad(filtered.length)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ===================== DANH SÁCH TẤT CẢ TRUYỆN ===================== */}
      <section className="ss-all" id="tat-ca-truyen">
        <div className="ss-all-head">
          <h2>
            {genreFilter ? `Thể loại: ${genreFilter}` : 'Tất cả truyện'}
            <span className="ss-count">{filtered.length}</span>
          </h2>
          {hasFilter && (
            <button type="button" className="ss-clear" onClick={clearFilters}>
              Xoá bộ lọc
            </button>
          )}
        </div>

        {allGenres.length > 0 && (
          <div className="ss-chips">
            <button
              type="button"
              className={`ss-chip ${genreFilter === '' ? 'is-on' : ''}`}
              onClick={() => setGenreFilter('')}
            >
              Tất cả
            </button>
            {allGenres.map((g) => (
              <button
                key={g}
                type="button"
                className={`ss-chip ${genreFilter === g ? 'is-on' : ''}`}
                onClick={() => toggleGenre(g)}
              >
                {g}
              </button>
            ))}
          </div>
        )}

        {!loading && filtered.length === 0 ? (
          <p className="ss-empty">
            {hasFilter ? 'Không có truyện nào khớp với bộ lọc hiện tại.' : 'Chưa có truyện nào.'}
          </p>
        ) : (
          <div className="ss-grid">
            {filtered.map((s) => (
              <Link key={s.id} href={`/truyen/${s.slug}`} className="ss-item">
                <span className="ss-item-cover">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={s.cover_url || DEFAULT_COVER_URL}
                    alt={`Bìa truyện ${s.title}`}
                    loading="lazy"
                  />
                  {s.status && <span className="ss-item-badge">{s.status}</span>}
                </span>
                <span className="ss-item-title">{s.title}</span>
                {s.author && <span className="ss-item-author">{s.author}</span>}
              </Link>
            ))}
          </div>
        )}
      </section>

      <footer className="ss-footer">© {new Date().getFullYear()} The Sugar Station</footer>
    </main>
  );
}

/* ------------------------------------------------------------------ */
/*  CSS                                                                */
/* ------------------------------------------------------------------ */
const css = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,800&family=DM+Sans:wght@400;500;700&display=swap');

:root {
  --ss-ink: #1a1216;
  --ss-paper: #fff7f9;
  --ss-rose: #ff7da9;
  --ss-rose-deep: #e8558b;
  --ss-white: #ffffff;
  --ss-font-display: 'Fraunces', Georgia, serif;
  --ss-font-body: 'DM Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
}

.ss-root {
  margin: 0;
  background: var(--ss-ink);
  color: var(--ss-white);
  font-family: var(--ss-font-body);
  min-height: 100vh;
}
.ss-root *, .ss-root *::before, .ss-root *::after { box-sizing: border-box; }
.ss-root a { color: inherit; text-decoration: none; }
.ss-root button { font-family: inherit; color: inherit; cursor: pointer; }
.ss-root button:focus-visible,
.ss-root a:focus-visible,
.ss-root input:focus-visible {
  outline: 2px solid var(--ss-rose);
  outline-offset: 3px;
}

/* ---------- Header ---------- */
.ss-header {
  position: absolute;
  top: 0; left: 0; right: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 22px clamp(18px, 4vw, 56px);
  background: transparent;
}
.ss-logo {
  font-family: var(--ss-font-display);
  font-weight: 800;
  font-size: clamp(18px, 2.2vw, 26px);
  letter-spacing: 0.01em;
  white-space: nowrap;
  text-shadow: 0 2px 12px rgba(0,0,0,.45);
}
.ss-header-right {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}
.ss-genres {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
  max-width: 100%;
}
.ss-genres::-webkit-scrollbar { display: none; }
.ss-genre-btn {
  background: transparent;
  border: 0;
  padding: 8px 12px;
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  border-radius: 999px;
  opacity: .8;
  text-shadow: 0 1px 8px rgba(0,0,0,.5);
  transition: opacity .2s, background .2s;
}
.ss-genre-btn:hover { opacity: 1; background: rgba(255,255,255,.14); }
.ss-genre-btn.is-on {
  opacity: 1;
  background: var(--ss-white);
  color: var(--ss-ink);
  text-shadow: none;
}
.ss-icon-btn {
  flex: none;
  width: 42px; height: 42px;
  display: grid; place-items: center;
  border-radius: 50%;
  border: 1px solid rgba(255,255,255,.4);
  background: rgba(255,255,255,.1);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  transition: background .2s;
}
.ss-icon-btn:hover { background: rgba(255,255,255,.25); }
.ss-search-box input {
  width: min(360px, 52vw);
  height: 42px;
  padding: 0 18px;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,.45);
  background: rgba(20,12,16,.55);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: var(--ss-white);
  font-size: 15px;
  font-family: inherit;
  animation: ss-grow .25s ease;
}
.ss-search-box input::placeholder { color: rgba(255,255,255,.65); }
@keyframes ss-grow { from { width: 60px; opacity: 0; } to { opacity: 1; } }

/* ---------- Hero ---------- */
.ss-hero {
  position: relative;
  min-height: 100vh;
  min-height: 100svh;
  display: flex;
  align-items: flex-end;
  overflow: hidden;
}
.ss-hero-bg {
  position: absolute; inset: 0;
  background-size: cover;
  background-position: center;
  background-color: var(--ss-ink);
  animation: ss-bg-in .7s ease both;
  transform: scale(1.03);
}
@keyframes ss-bg-in { from { opacity: 0; } to { opacity: 1; } }
.ss-hero-overlay {
  position: absolute; inset: 0;
  background:
    linear-gradient(90deg, rgba(14,8,11,.92) 0%, rgba(14,8,11,.7) 38%, rgba(14,8,11,.25) 100%),
    linear-gradient(0deg, rgba(14,8,11,.85) 0%, rgba(14,8,11,0) 45%),
    linear-gradient(180deg, rgba(14,8,11,.6) 0%, rgba(14,8,11,0) 22%);
}
.ss-hero-inner {
  position: relative;
  z-index: 2;
  width: 100%;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr);
  align-items: end;
  gap: clamp(24px, 4vw, 72px);
  padding: 120px clamp(18px, 4vw, 56px) clamp(28px, 5vh, 56px);
}

/* Cột thông tin */
.ss-info { max-width: 560px; padding-bottom: 8px; }
.ss-info-swap { animation: ss-info-in .45s ease both; }
@keyframes ss-info-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
.ss-meta {
  margin: 0 0 14px;
  font-size: 14px;
  font-weight: 500;
  color: rgba(255,255,255,.82);
  min-height: 1em;
}
.ss-title {
  margin: 0 0 18px;
  font-family: var(--ss-font-display);
  font-weight: 800;
  font-size: clamp(36px, 6.2vw, 84px);
  line-height: 1.02;
  letter-spacing: -0.01em;
  text-transform: uppercase;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.ss-desc {
  margin: 0 0 28px;
  max-width: 46ch;
  font-size: 16px;
  line-height: 1.65;
  color: rgba(255,255,255,.88);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.ss-muted { color: rgba(255,255,255,.7); }
.ss-actions { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
.ss-cta {
  border: 0;
  padding: 15px 30px;
  border-radius: 999px;
  background: var(--ss-rose);
  color: var(--ss-ink);
  font-size: 16px;
  font-weight: 700;
  transition: background .2s, transform .2s;
}
.ss-cta:hover { background: var(--ss-white); transform: translateY(-1px); }
.ss-status {
  font-size: 14px;
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,.4);
  color: rgba(255,255,255,.9);
}

/* Carousel */
.ss-carousel { min-width: 0; }
.ss-track {
  display: flex;
  gap: 16px;
  overflow-x: auto;
  padding: 18px 8px 22px;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}
.ss-track::-webkit-scrollbar { display: none; }
.ss-card {
  flex: none;
  width: clamp(112px, 12vw, 168px);
  background: transparent;
  border: 0;
  padding: 0;
  text-align: left;
  opacity: .72;
  transition: transform .3s ease, opacity .3s ease;
}
.ss-card:hover { opacity: 1; }
.ss-card.is-active { opacity: 1; transform: scale(1.07); }
.ss-card-cover {
  display: block;
  aspect-ratio: 2 / 3;
  border-radius: 14px;
  overflow: hidden;
  background: #2a1f25;
  border: 2px solid transparent;
  box-shadow: 0 10px 24px rgba(0,0,0,.45);
  transition: border-color .3s, box-shadow .3s;
}
.ss-card.is-active .ss-card-cover {
  border-color: var(--ss-rose);
  box-shadow: 0 0 0 4px rgba(255,125,169,.28), 0 14px 32px rgba(0,0,0,.55);
}
.ss-card-cover img { width: 100%; height: 100%; object-fit: cover; display: block; }
.ss-card-title {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin-top: 10px;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.35;
}

.ss-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 8px;
}
.ss-arrows { display: flex; gap: 12px; }
.ss-round {
  width: 48px; height: 48px;
  display: grid; place-items: center;
  border-radius: 50%;
  border: 1px solid rgba(255,255,255,.5);
  background: rgba(255,255,255,.08);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  transition: background .2s, color .2s;
}
.ss-round:hover { background: var(--ss-white); color: var(--ss-ink); }
.ss-counter { font-family: var(--ss-font-display); font-size: 18px; color: rgba(255,255,255,.7); }
.ss-counter strong { font-size: 40px; color: var(--ss-white); font-weight: 800; }

/* ---------- Danh sách tất cả truyện ---------- */
.ss-all {
  background: var(--ss-paper);
  color: var(--ss-ink);
  padding: clamp(36px, 6vw, 72px) clamp(18px, 4vw, 56px);
}
.ss-all-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}
.ss-all-head h2 {
  margin: 0;
  font-family: var(--ss-font-display);
  font-size: clamp(24px, 3vw, 34px);
  font-weight: 800;
}
.ss-count {
  margin-left: 12px;
  font-family: var(--ss-font-body);
  font-size: 15px;
  font-weight: 500;
  color: #8a6f7b;
}
.ss-clear {
  background: transparent;
  border: 0;
  font-size: 14px;
  font-weight: 700;
  color: var(--ss-rose-deep);
  text-decoration: underline;
}
.ss-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 28px; }
.ss-chip {
  padding: 8px 16px;
  border-radius: 999px;
  border: 1px solid #e9cfd9;
  background: var(--ss-white);
  color: var(--ss-ink);
  font-size: 14px;
  transition: background .2s, border-color .2s;
}
.ss-chip:hover { border-color: var(--ss-rose-deep); }
.ss-chip.is-on { background: var(--ss-ink); border-color: var(--ss-ink); color: var(--ss-white); }

.ss-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 28px 20px;
}
.ss-item { display: flex; flex-direction: column; gap: 6px; }
.ss-item-cover {
  position: relative;
  display: block;
  aspect-ratio: 2 / 3;
  border-radius: 12px;
  overflow: hidden;
  background: #ead7df;
  box-shadow: 0 6px 16px rgba(60,20,40,.18);
  transition: transform .25s ease, box-shadow .25s ease;
}
.ss-item:hover .ss-item-cover { transform: translateY(-4px); box-shadow: 0 12px 24px rgba(60,20,40,.28); }
.ss-item-cover img { width: 100%; height: 100%; object-fit: cover; display: block; }
.ss-item-badge {
  position: absolute; left: 8px; top: 8px;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(26,18,22,.8);
  color: var(--ss-white);
  font-size: 12px;
}
.ss-item-title {
  margin-top: 6px;
  font-size: 15px;
  font-weight: 700;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.ss-item-author { font-size: 13px; color: #8a6f7b; }
.ss-empty { color: #8a6f7b; padding: 24px 0; }

.ss-footer {
  padding: 28px 16px;
  text-align: center;
  font-size: 13px;
  color: rgba(255,255,255,.6);
  background: var(--ss-ink);
}

/* ---------- Responsive ---------- */
@media (max-width: 900px) {
  .ss-hero-inner {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    padding-top: 110px;
  }
  .ss-hero-overlay {
    background:
      linear-gradient(0deg, rgba(14,8,11,.95) 0%, rgba(14,8,11,.6) 55%, rgba(14,8,11,.3) 100%),
      linear-gradient(180deg, rgba(14,8,11,.6) 0%, rgba(14,8,11,0) 22%);
  }
  .ss-title { font-size: clamp(32px, 10vw, 52px); }
  .ss-desc { font-size: 15px; margin-bottom: 20px; }
  .ss-card { width: 104px; }
  .ss-genres { display: none; }
}
@media (max-width: 520px) {
  .ss-header { padding-top: 16px; }
  .ss-counter strong { font-size: 30px; }
  .ss-round { width: 42px; height: 42px; }
}

@media (prefers-reduced-motion: reduce) {
  .ss-root * { animation: none !important; transition: none !important; }
}
`;
