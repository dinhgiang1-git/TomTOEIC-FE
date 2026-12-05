import Link from 'next/link';

import { UiPageTitle, UiText } from '../components/ui-text';

export default function NotFound() {
  return (
    <section className="empty-state">
      <UiPageTitle id="notFound" />
      <h1><UiText id="notFound" /></h1>
      <p><UiText id="notFoundHint" /></p>
      <Link className="button primary" href="/lo-trinh/"><UiText id="backToPath" /></Link>
    </section>
  );
}
