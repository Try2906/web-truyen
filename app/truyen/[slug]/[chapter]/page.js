'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

/* ---------- Cấu hình giao diện người đọc ---------- */

const FONT_SIZES = {
  small: { label: 'Nhỏ', size: '1rem', lineHeight: '1.8' },
  medium: { label: 'Vừa', size: '1.2rem', lineHeight: '1.9' },
  large: { label: 'Lớn', size: '1.45rem', lineHeight: '1.95' },
};

const THEMES = {
  light: {
    label: 'Trắng sáng',
    swatch: 'bg-white border-stone-300',
    page: 'bg-stone-50 text-stone-900',
    card: 'bg-white border-stone-200',
    muted: 'text-stone-500',
    button:
      'bg-white border-stone-300 text-stone-800 hover:bg-stone-100 disabled:hover:bg-white',
    active: 'bg-stone-900 text-white border-stone-900',
    inactive: 'bg-transparent text-stone-700 border-stone-300 hover:bg-stone-100',
  },
  sepia: {
    label: 'Vàng giấy cổ',
    swatch: 'bg-[#f4ecd8] border-[#d8c9a3]',
    page: 'bg-[#efe4c8] text-[#3b2f1e]',
    card: 'bg-[#f4ecd8] border-[#d8c9a3]',
    muted: 'text-[#7a6745]',
    button:
      'bg-[#f4ecd8] border-[#d8c9a3] text-[#3b2f1e] hover:bg-[#ebdfbf] disabled:hover:bg-[#f4ecd8]',
    active: 'bg-[#3b2f1e] text-[#f4ecd8] border-[#3b2f1e]',
    inactive:
      'bg-transparent text-[#5a4a30] border-[#d8c9a3] hover:bg-[#ebdfbf]',
  },
  dark: {
    label: 'Tối',
    swatch: 'bg-neutral-900 border-neutral-600',
    page: 'bg-neutral-950 text-neutral-300',
    card: 'bg-neutral-900 border-neutral-800',
    muted: 'text-neutral-500',
    button:
      'bg-neutral-900 border-neutral-700 text-neutral-200 hover:bg-neutral-800 disabled:hover:bg-neutral-900',
    active: 'bg-neutral-200 text-neutral-900 border-neutral-200',
    inactive:
      'bg-transparent text-neutral-400 border-neutral-700 hover:bg-neutral-800',
  },
};

const SETTINGS_KEY = 'reader-settings-v1';

/* ---------- Trang đọc truyện ---------- */

export default function ReadingPage() {
  const params = useParams();
  const router = useRouter();

  const slug = params.slug;
  // "chuong-12" hoặc "12" -> 12
  const chapterNumber = parseInt(
    String(params.chapter ?? '').replace(/^chuong-/i, ''),
    10
  );

  const [story, setStory] = useState(null);
  const [chapterList, setChapterList] = useState([]);
  const [chapter, setChapter] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | notfound | error

  const [fontSize, setFontSize] = useState('medium');
  const [theme, setTheme] = useState('light');
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  /* Đọc cài đặt đã lưu */
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      if (saved.fontSize && FONT_SIZES[saved.fontSize]) setFontSize(saved.fontSize);
      if (saved.theme && THEMES[saved.theme]) setTheme(saved.theme);
    } catch {
      /* bỏ qua */
    }
    setSettingsLoaded(true);
  }, []);

  /* Lưu cài đặt mỗi khi đổi */
  useEffect(() => {
    if (!settingsLoaded) return;
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ fontSize, theme }));
    } catch {
      /* bỏ qua */
    }
  }, [fontSize, theme, settingsLoaded]);

  /* Tải dữ liệu truyện + chương */
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setStatus('loading');

      if (!Number.isInteger(chapterNumber) || chapterNumber < 0) {
        setStatus('notfound');
        return;
      }

      try {
        // 1. Truyện
        const { data: storyData, error: storyError } = await supabase
          .from('stories')
          .select('id, title, slug')
          .eq('slug', slug)
          .maybeSingle();

        if (storyError) throw storyError;
        if (!storyData) {
          if (!cancelled) setStatus('notfound');
          return;
        }

        // 2. Danh sách chương (không lấy content) + nội dung chương hiện tại
        const [listRes, chapterRes] = await Promise.all([
          supabase
            .from('chapters')
            .select('chapter_number, title')
            .eq('story_id', storyData.id)
            .order('chapter_number', { ascending: true }),
          supabase
            .from('chapters')
            .select('id, chapter_number, title, content')
            .eq('story_id', storyData.id)
            .eq('chapter_number', chapterNumber)
            .maybeSingle(),
        ]);

        if (listRes.error) throw listRes.error;
        if (chapterRes.error) throw chapterRes.error;

        if (cancelled) return;

        setStory(storyData);
        setChapterList(listRes.data || []);

        if (!chapterRes.data) {
          setChapter(null);
          setStatus('notfound');
          return;
        }

        setChapter(chapterRes.data);
        setStatus('ready');
        window.scrollTo({ top: 0, behavior: 'instant' });
      } catch (err) {
        console.error('Lỗi tải chương:', err);
        if (!cancelled) setStatus('error');
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [slug, chapterNumber]);

  /* Chương trước / sau (tính theo danh sách thực tế, đúng cả khi thiếu số chương) */
  const { prevNumber, nextNumber } = useMemo(() => {
    let prev = null;
    let next = null;
    for (const c of chapterList) {
      if (c.chapter_number < chapterNumber) prev = c.chapter_number;
      if (c.chapter_number > chapterNumber && next === null) next = c.chapter_number;
    }
    return { prevNumber: prev, nextNumber: next };
  }, [chapterList, chapterNumber]);

  const chapterHref = (n) => `/truyen/${slug}/chuong-${n}`;

  /* Phím tắt ← → */
  useEffect(() => {
    function onKey(e) {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft' && prevNumber !== null) router.push(chapterHref(prevNumber));
      if (e.key === 'ArrowRight' && nextNumber !== null) router.push(chapterHref(nextNumber));
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prevNumber, nextNumber, slug]);

  /* Chia đoạn: mỗi lần xuống dòng là một đoạn */
  const paragraphs = useMemo(() => {
    if (!chapter?.content) return [];
    return chapter.content
      .split(/\r?\n+/)
      .map((p) => p.trim())
      .filter(Boolean);
  }, [chapter]);

  const t = THEMES[theme];
  const f = FONT_SIZES[fontSize];

  /* ---------- Thành phần giao diện nhỏ ---------- */

  const NavButton = ({ number, children }) => {
    const base = `inline-flex items-center justify-center rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${t.button}`;
    if (number === null) {
      return (
        <span aria-disabled="true" className={`${base} cursor-not-allowed opacity-40`}>
          {children}
        </span>
      );
    }
    return (
      <Link href={chapterHref(number)} className={base}>
        {children}
      </Link>
    );
  };

  const ChapterSelect = () => (
    <select
      aria-label="Chọn nhanh chương"
      value={chapterNumber}
      onChange={(e) => router.push(chapterHref(e.target.value))}
      className={`min-w-0 flex-1 rounded-lg border px-3 py-2.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-amber-500 sm:max-w-xs ${t.button}`}
    >
      {chapterList.map((c) => (
        <option key={c.chapter_number} value={c.chapter_number}>
          Chương {c.chapter_number}
          {c.title ? `: ${c.title}` : ''}
        </option>
      ))}
    </select>
  );

  const ChapterNav = () => (
    <nav aria-label="Điều hướng chương" className="flex items-center gap-2 sm:gap-3">
      <NavButton number={prevNumber}>← Chương trước</NavButton>
      <ChapterSelect />
      <NavButton number={nextNumber}>Chương sau →</NavButton>
    </nav>
  );

  /* ---------- Các trạng thái đặc biệt ---------- */

  if (status === 'loading') {
    return (
      <div className={`min-h-screen ${t.page}`}>
        <div className="mx-auto max-w-3xl animate-pulse px-4 py-10">
          <div className={`mb-3 h-4 w-40 rounded border ${t.card}`} />
          <div className={`mb-8 h-8 w-3/4 rounded border ${t.card}`} />
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className={`mb-4 h-4 rounded border ${t.card}`} />
          ))}
        </div>
      </div>
    );
  }

  if (status === 'notfound' || status === 'error') {
    return (
      <div className={`flex min-h-screen items-center justify-center px-4 ${t.page}`}>
        <div className="max-w-md text-center">
          <h1 className="mb-2 text-2xl font-semibold">
            {status === 'notfound' ? 'Không tìm thấy chương này' : 'Không tải được chương'}
          </h1>
          <p className={`mb-6 ${t.muted}`}>
            {status === 'notfound'
              ? 'Chương hoặc truyện bạn mở không tồn tại, hoặc đã bị gỡ.'
              : 'Đã có lỗi khi kết nối tới máy chủ. Hãy tải lại trang và thử lần nữa.'}
          </p>
          <Link
            href={story ? `/truyen/${slug}` : '/'}
            className={`inline-block rounded-lg border px-5 py-2.5 text-sm font-medium ${t.button}`}
          >
            {story ? 'Về trang truyện' : 'Về trang chủ'}
          </Link>
        </div>
      </div>
    );
  }

  /* ---------- Trang đọc ---------- */

  return (
    <div className={`min-h-screen transition-colors duration-200 ${t.page}`}>
      <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
        {/* Đầu trang: tên truyện + số chương + tiêu đề */}
        <header className="mb-6">
          <Link
            href={`/truyen/${slug}`}
            className="text-base font-semibold underline-offset-4 hover:underline"
            title="Quay lại trang truyện"
          >
            {story.title}
          </Link>
          <p className={`mt-1 text-sm ${t.muted}`}>Chương {chapter.chapter_number}</p>
          <h1 className="mt-2 text-2xl font-bold leading-snug sm:text-3xl">
            {chapter.title || `Chương ${chapter.chapter_number}`}
          </h1>
        </header>

        {/* Thanh công cụ người đọc */}
        <section
          aria-label="Tùy chỉnh giao diện đọc"
          className={`mb-5 flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${t.card}`}
        >
          <div className="flex items-center gap-3">
            <span className={`text-sm ${t.muted}`}>Cỡ chữ</span>
            <div className="flex gap-1.5">
              {Object.entries(FONT_SIZES).map(([key, v]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFontSize(key)}
                  aria-pressed={fontSize === key}
                  className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
                    fontSize === key ? t.active : t.inactive
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className={`text-sm ${t.muted}`}>Màu nền</span>
            <div className="flex gap-1.5">
              {Object.entries(THEMES).map(([key, v]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTheme(key)}
                  aria-pressed={theme === key}
                  className={`flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
                    theme === key ? t.active : t.inactive
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full border ${v.swatch}`}
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline">{v.label}</span>
                  <span className="sm:hidden">{v.label.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Điều hướng trên */}
        <div className="mb-8">
          <ChapterNav />
        </div>

        {/* Nội dung */}
        <article className="font-serif" style={{ fontSize: f.size, lineHeight: f.lineHeight }}>
          {paragraphs.length === 0 ? (
            <p className={t.muted}>Chương này chưa có nội dung.</p>
          ) : (
            paragraphs.map((p, i) => (
              <p key={i} className="mb-[1.1em] text-justify sm:text-left">
                {p}
              </p>
            ))
          )}
        </article>

        {/* Điều hướng dưới */}
        <div className="mt-10">
          <div className="mb-6 h-px w-full bg-current opacity-20" />
          <ChapterNav />
          <div className="mt-5 text-center">
            <Link
              href={`/truyen/${slug}`}
              className={`text-sm underline-offset-4 hover:underline ${t.muted}`}
            >
              ← Quay lại “{story.title}”
            </Link>
            <p className={`mt-2 text-xs ${t.muted}`}>
              Mẹo: dùng phím ← → để chuyển chương nhanh.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
