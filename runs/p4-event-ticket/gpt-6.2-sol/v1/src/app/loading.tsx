import { BrandMark } from '@/features/event-detail/components/site-header';

export default function Loading() {
  return (
    <>
      <header className="site-header"><div className="header-inner"><BrandMark /></div></header>
      <main className="event-grid" aria-busy="true">
        <span className="sr-only" role="status">Loading event</span>
        <div className="cover skeleton" />
        <div className="event-main" aria-hidden="true">
          <div className="skeleton loading-pill" />
          <div className="skeleton loading-title" />
          <div className="skeleton loading-facts" />
          <div className="skeleton loading-registration" />
        </div>
        <div className="community skeleton loading-community" aria-hidden="true" />
      </main>
    </>
  );
}
