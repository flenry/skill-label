import Link from 'next/link';
import { Header, Page } from '@/components/brand';
import { buttonVariants } from '@/factory/ui/button';

export default function NotFound() {
  return (
    <>
      <Header action={false} />
      <Page>
        <div className="pt-10">
          <h1 className="text-[32px] font-extrabold tracking-[-0.02em]">There is no label at this address.</h1>
          <p className="mt-3 text-[17px] text-muted-foreground">Labels are made when someone pastes a link. The address may have been copied incompletely.</p>
          <Link className={`${buttonVariants({ variant: 'secondary' })} mt-8`} href="/">Read a Skill</Link>
        </div>
      </Page>
    </>
  );
}
