import { ForbiddenPage } from "@/components/common/ForbiddenPage";

export default function Forbidden() {
  return (
    <ForbiddenPage
      title="You don't have access to this page"
      message="Your account is not allowed to open this page or property group. If you think this is a mistake, ask the owner of the property group to check your role."
      ctaHref="/"
      ctaLabel="Go to my dashboard"
    />
  );
}
