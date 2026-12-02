import Link from 'next/link';
import { notFound } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export const revalidate = 60; // làm mới dữ liệu mỗi 60 giây

async function getStory(slug) {
  const { data } = await supabase
    .from('stories')
    .select('*')
    .eq('slug', slug)
    .single();
  return data;
}

async function getChapters(storyId) {
  const { data } = await supabase
    .from('chapters')
    .select('id, chapter_number, title, created_at')
    .eq('story_id', storyId)
    .order('chapter_number', { ascending: true });
  return data || [];
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const story = await getStory(slug);
  return {
    title: story
      ? `${story.title} | The Sugar Station`
      : 'Không tìm thấy truyện | The Sugar Station',
    description: story?.description?.slice(0, 160),
  };
}

export default async function StoryDetailPage({ params }) {
  const { slug } = await params;

  const story = await getStory(slug);
  if (!story) notFound();

  const chapters = await getChapters(story.id);
  const firstChapter = chapters[0];

  return (
    <div className="min-h-screen bg-[#f6f0e4] text-[#4a3a2c]">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-[#e3d6bf] bg-[#f6f0e4]/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#7d8f4e] text-lg text-white shadow-sm">
              🍃
            </span>
            <span className="font-serif text-2xl font-bold tracking-tight text-[#5b4636]">
              The Sugar Station
            </span>
          </Link>
          <Link
            href="/"
            className="text-sm font-medium text-[#7d8f4e] hover:underline"
          >
            ← Trang chủ
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        {/* Thông tin truyện */}
        <section className="flex flex-col gap-8 rounded-2xl border border-[#e3d6bf] bg-white p-5 shadow-sm sm:p-8 md:flex-row">
          {/* Ảnh bìa */}
          <div className="mx-auto w-48 shrink-0 md:mx-0 md:w-60">
            <div className="aspect-[2/3] overflow-hidden rounded-xl bg-[#e8dcc6] shadow-lg ring-1 ring-[#e3d6bf]">
              {story.cover_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={story.cover_url}
                  alt={story.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-6xl">
                  📖
                </div>
              )}
            </div>
          </div>

          {/* Nội dung */}
          <div className="flex flex-1 flex-col">
            <h1 className="font-serif text-3xl font-bold leading-tight text-[#5b4636] sm:text-4xl">
              {story.title}
            </h1>

            <dl className="mt-4 space-y-2 text-[15px]">
              <div className="flex gap-2">
                <dt className="w-24 shrink-0 text-[#a8957d]">Tác giả</dt>
                <dd className="font-medium">{story.author || 'Đang cập nhật'}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-24 shrink-0 text-[#a8957d]">Trạng thái</dt>
                <dd>
                  <span className="rounded-full bg-[#7d8f4e]/15 px-3 py-0.5 text-sm font-semibold text-[#5f6f38]">
                    {story.status || 'Đang cập nhật'}
                  </span>
                </dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-24 shrink-0 text-[#a8957d]">Số chương</dt>
                <dd className="font-medium">{chapters.length}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-24 shrink-0 text-[#a8957d]">Thể loại</dt>
                <dd className="flex flex-wrap gap-2">
                  {(story.genres || []).map((g) => (
                    <span
                      key={g}
                      className="rounded-full border border-[#dccfb6] bg-[#faf6ec] px-3 py-0.5 text-sm text-[#6b5844]"
                    >
                      {g}
                    </span>
                  ))}
                </dd>
              </div>
            </dl>

            {/* Nút đọc */}
            <div className="mt-6">
              {firstChapter ? (
                <Link
                  href={`/truyen/${story.slug}/chuong-${firstChapter.chapter_number}`}
                  className="inline-flex items-center gap-2 rounded-full bg-[#7d8f4e] px-7 py-3 font-semibold text-white shadow-md transition hover:bg-[#6a7b3f] hover:shadow-lg"
                >
                  📖 Đọc từ đầu
                </Link>
              ) : (
                <span className="inline-block rounded-full bg-[#e8dcc6] px-7 py-3 font-semibold text-[#a8957d]">
                  Chưa có chương nào
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Mô tả */}
        <section className="mt-6 rounded-2xl border border-[#e3d6bf] bg-white p-5 shadow-sm sm:p-8">
          <h2 className="mb-3 font-serif text-xl font-bold text-[#5b4636]">
            Giới thiệu
          </h2>
          <p className="whitespace-pre-line text-[16px] leading-relaxed text-[#5e4d3d]">
            {story.description || 'Chưa có mô tả cho truyện này.'}
          </p>
        </section>

        {/* Danh sách chương */}
        <section className="mt-6 rounded-2xl border border-[#e3d6bf] bg-white p-5 shadow-sm sm:p-8">
          <h2 className="mb-4 font-serif text-xl font-bold text-[#5b4636]">
            Danh sách chương
          </h2>

          {chapters.length === 0 ? (
            <p className="text-[#8a7560]">Truyện chưa có chương nào.</p>
          ) : (
            <ul className="grid max-h-[32rem] grid-cols-1 gap-x-6 overflow-y-auto pr-1 sm:grid-cols-2">
              {chapters.map((ch) => (
                <li key={ch.id}>
                  <Link
                    href={`/truyen/${story.slug}/chuong-${ch.chapter_number}`}
                    className="group flex items-baseline gap-3 border-b border-dashed border-[#e3d6bf] py-3 transition hover:bg-[#faf6ec]"
                  >
                    <span className="w-20 shrink-0 text-sm font-semibold text-[#7d8f4e]">
                      Chương {ch.chapter_number}
                    </span>
                    <span className="line-clamp-1 text-[#4a3a2c] group-hover:text-[#7d8f4e]">
                      {ch.title}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <footer className="mt-10 border-t border-[#e3d6bf] py-6 text-center text-sm text-[#a8957d]">
        © {new Date().getFullYear()} The Sugar Station
      </footer>
    </div>
  );
}
