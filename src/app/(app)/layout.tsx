import { Suspense } from "react";
import { NavLinks } from "./nav-links";
import { UserMenu } from "./user-menu";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="border-b border-zinc-200 dark:border-zinc-800">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold">Stok Napolly</span>
            <Suspense fallback={<span className="h-10" />}>
              <UserMenu />
            </Suspense>
          </div>
          <Suspense>
            <NavLinks />
          </Suspense>
        </div>
      </header>
      {children}
    </>
  );
}
