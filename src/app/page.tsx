import { buttonVariants } from '@/factory/ui/button';

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-6 py-16">
      <p className="text-[13px] font-medium uppercase tracking-wide text-muted-foreground">Starter</p>
      <h1 className="mt-2 text-5xl font-semibold tracking-[-0.03em] [overflow-wrap:anywhere]">skill-label</h1>
      <p className="mt-4 text-[19px] text-muted-foreground">Replace this page with the product’s first journey.</p>
      <div className="mt-8">
        <a className={buttonVariants({ variant: 'secondary' })} href="/api/health">Open health check</a>
      </div>
    </main>
  );
}
