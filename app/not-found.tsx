import { ButtonLink } from '../components/ui/button-link';
import { EmptyState } from '../components/ui/empty-state';
import { UiPageTitle, UiText } from '../components/ui-text';

export default function NotFound() {
  return (
    <>
      <UiPageTitle id="notFound" />
      <EmptyState
        headingLevel={1}
        title={<UiText id="notFound" />}
        description={<UiText id="notFoundHint" />}
        action={
          <ButtonLink variant="primary" href="/lo-trinh/">
            <UiText id="backToPath" />
          </ButtonLink>
        }
      />
    </>
  );
}
