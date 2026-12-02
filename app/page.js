'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

// Bỏ dấu + chữ thường để tìm kiếm "thân thiện" với tiếng Việt
const normalize = (str = '') =>
  str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

const statusStyle = (status = '') => {
  const s = normalize(status);
  if (s.includes('hoan') || s.includes('full') || s.includes('complete'))
    return 'bg-[#7d8f4e] text-white';
  return 'bg-[#c58b4e] text-white';
};

export default function HomePage() {
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [activeGenre, setActiveGenre] = useState('Tất cả');

  useEffect(() => {
    async function fetchStories() {
      const { data, error } = await supabase
        .from('stories')
        .select('id, title, slug, author, cover_url, genres, status, created_at')
        .order('created_at', { ascending: false });

      if (error) setError(error.message);
      else setStories(data || []);
      setLoading(false);
    }
    fetchStories();
  }, []);

  // Danh sách thể loại duy nhất từ dữ liệu
  const allGenres = useMemo(() => {
    const set = new Set();
    stories.forEach((s) => (s.genres || []).forEach((g) => set.add(g)));
    return ['Tất cả', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'))];
  }, [stories]);

  const filtered = useMemo(() => {
    const q = normalize(search);
    return stories.filter((s) => {
      const matchTitle = !q || normalize(s.title).includes(q);
      const matchGenre =
        activeGenre === 'Tất cả' || (s.genres || []).includes(activeGenre);
      return matchTitle && matchGenre;
    });
  }, [stories, search, activeGenre]);

  return (
    <div className="min-h-screen bg-[#f6f0e4] text-[#4a3a2c]">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-[#e3d6bf] bg-[#f6f0e4]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#7d8f4e] text-lg text-white shadow-sm">
              🍃
            </span>
            <span className="font-serif text-2xl font-bold tracking-tight text-[#5b4636]">
              The Sugar Station
            </span>
          </Link>
          <span className="hidden text-sm italic text-[#8a7560] sm:block">
            Nơi những câu chuyện ngọt ngào bắt đầu
          </span>
        </div>
      </header>

      {/* Hero + Search */}
      <section className="border-b border-[#e3d6bf] bg-gradient-to-b from-[#efe5d0] to-[#f6f0e4]">
        <div className="mx-auto max-w-3xl px-4 py-10 text-center">
          <h1 className="font-serif text-3xl font-bold text-[#5b4636] sm:text-4xl">
            Tìm một câu chuyện cho hôm nay
          </h1>
          <p className="mt-2 text-[#8a7560]">
            Thư thả đọc, nhẹ nhàng thả hồn vào từng trang truyện.
          </p>

          <div className="relative mt-6">
            <svg
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#a8957d]"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nhập tên truyện..."
              className="w-full rounded-full border border-[#dccfb6] bg-white py-3 pl-12 pr-4 text-base shadow-sm outline-none transition placeholder:text-[#b3a28b] focus:border-[#7d8f4e] focus:ring-4 focus:ring-[#7d8f4e]/20"
            />
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {/* Bộ lọc thể loại */}
        <div className="mb-8 flex flex-wrap gap-2">
          {allGenres.map((genre) => {
            const active = genre === activeGenre;
            return (
              <button
                key={genre}
                onClick={() => setActiveGenre(genre)}
                className={`rounded-full border px-4 py-1.5 text-sm font-medium transition ${
                  active
                    ? 'border-[#7d8f4e] bg-[#7d8f4e] text-white shadow'
                    : 'border-[#dccfb6] bg-white text-[#6b5844] hover:border-[#7d8f4e] hover:text-[#7d8f4e]'
                }`}
              >
                {genre}
              </button>
            );
          })}
        </div>

        {/* Trạng thái tải / lỗi / rỗng */}
        {loading && (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-[2/3] rounded-xl bg-[#e8dcc6]" />
                <div className="mt-3 h-4 w-3/4 rounded bg-[#e8dcc6]" />
                <div className="mt-2 h-3 w-1/2 rounded bg-[#e8dcc6]" />
              </div>
            ))}
          </div>
        )}

        {error && (
          <p className="rounded-lg bg-red-50 p-4 text-red-700">
            Không tải được dữ liệu: {error}
          </p>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="py-20 text-center text-[#8a7560]">
            <div className="text-5xl">📚</div>
            <p className="mt-3">Không tìm thấy truyện phù hợp.</p>
          </div>
        )}

        {/* Lưới truyện */}
        {!loading && filtered.length > 0 && (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filtered.map((story) => (
              <Link
                key={story.id}
                href={`/truyen/${story.slug}`}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#e3d6bf] bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="relative aspect-[2/3] overflow-hidden bg-[#e8dcc6]">
                  {story.cover_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={story.cover_url}
                      alt={story.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-5xl">
                      📖
                    </div>
                  )}
                  {story.status && (
                    <span
                      className={`absolute left-2 top-2 rounded-full px-2.5 py-0.5 text-xs font-semibold shadow ${statusStyle(
                        story.status
                      )}`}
                    >
                      {story.status}
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-3">
                  <h3 className="line-clamp-2 font-serif text-base font-semibold leading-snug text-[#4a3a2c] group-hover:text-[#7d8f4e]">
                    {story.title}
                  </h3>
                  <p className="mt-1 line-clamp-1 text-sm text-[#8a7560]">
                    ✍️ {story.author || 'Đang cập nhật'}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      <footer className="mt-10 border-t border-[#e3d6bf] py-6 text-center text-sm text-[#a8957d]">
        © {new Date().getFullYear()} The Sugar Station
      </footer>
    </div>
  );
}
