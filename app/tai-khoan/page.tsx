import { AccountIcon } from '../../components/ui/page-icons';
import { Account } from '../../components/account';
import { PageContainer } from '../../components/ui/page-container';
import { UiPageTitle, UiText } from '../../components/ui-text';

export default function AccountPage() {
  return (
    <PageContainer
      variant="wide"
      className="account-dot-paper account-sketch rounded-[22px] border-2 border-[var(--account-edge)] p-[clamp(1.25rem,4.8vw,4.5rem)] text-[var(--account-ink)] max-[600px]:rounded-[14px] max-[600px]:px-[0.9rem] max-[600px]:py-[1.2rem]"
    >
      <UiPageTitle id="accountLabel" />
      <header className="mt-0 mb-[clamp(2rem,4vw,3rem)]">
        <h1 className="flex items-center gap-3 m-0 text-[clamp(2rem,3vw,2.7rem)] leading-[1.3]">
          <AccountIcon />
          <span className="bg-[light-dark(#c2cfca,#445a63)] px-[0.4rem] [box-decoration-break:clone]">
            <UiText id="accountLabel" />
          </span>
        </h1>
      </header>
      <Account />
    </PageContainer>
  );
}
