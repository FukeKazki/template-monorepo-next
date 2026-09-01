import { redirect } from "next/navigation";

import { getSession } from "../usecase/get-session";

/**
 * セッションが確認できるまで `children` を描画させないガード。
 *
 * (personal)/layout.tsx の PersonalGuard は `children` を包まない（PPRの静的シェルを
 * 潰さないため）ので、保護されたデータを読む動的部分は自分でこれを被る。
 * `<Suspense>` の内側に置くこと。ここで `headers()` に触れるため、外に出すと
 * ルート全体が動的になる。
 */
export async function RequireSession({ children }: { children: React.ReactNode }) {
  const session = await getSession();

  if (!session) redirect("/auth/sign-in");

  return children;
}
