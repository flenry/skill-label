import Link from 'next/link';
import { Header, Page } from '@/components/brand';

export default function NotFound() {
  return (
    <>
      <Header action={false} />
      <Page>
        <h1 className="k-h2">There is no label at this address.</h1>
        <p className="k-lead mt-4">Labels are made when someone pastes a link. The address may have been copied incompletely.</p>
        <Link className="k-btn k-btn-secondary mt-8" href="/">Read a Skill</Link>
      </Page>
    </>
  );
}
