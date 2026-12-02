import './globals.css';

export const metadata = {
  title: 'Đọc Truyện',
  description: 'Website đọc truyện chữ online',
};

export default function RootLayout({ children }) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">
        {children}
      </body>
    </html>
  );
}
