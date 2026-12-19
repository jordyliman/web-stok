import { getCurrentUser } from "@/lib/auth/current-user";
import { logout } from "./actions";

export async function UserMenu() {
  const user = await getCurrentUser();
  return (
    <div className="flex items-center gap-3">
      <span className="max-w-32 truncate text-sm text-zinc-600 dark:text-zinc-400" title={user.email ?? undefined}>
        {user.displayName}
      </span>
      <form action={logout}>
        <button
          type="submit"
          className="h-10 rounded-lg border border-zinc-300 px-3 text-sm font-medium dark:border-zinc-700"
        >
          Keluar akun
        </button>
      </form>
    </div>
  );
}
