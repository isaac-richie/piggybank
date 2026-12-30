import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { AdminPanel } from '@/components/AdminPanel';
import { ADMIN_ENABLED } from '@/lib/contracts';

export default function AdminPage() {
  if (!ADMIN_ENABLED) notFound();

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <AdminPanel />
      </main>
      <Footer />
    </div>
  );
}
