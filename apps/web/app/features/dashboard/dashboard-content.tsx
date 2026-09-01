import Link from "next/link";
import { redirect } from "next/navigation";

import { getSession } from "@/features/core/auth/usecase/get-session";
import { Button } from "@/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card";

export async function DashboardContent() {
  const session = await getSession();

  // (personal)/layout.tsx の PersonalGuard は children を包まない（並行して走る）ため、
  // このコンポーネントの描画を止めてはくれない。proxy.ts もクッキーの有無しか見ない。
  // よってセッション無効時にユーザー情報を描画しない責務はここが負う。
  if (!session) redirect("/auth/sign-in");

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-xl font-semibold">
          {session.user.name} さん、こんにちは
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">{session.user.email}</p>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/posts">記事一覧</Link>}
        />
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/settings/account">アカウント設定</Link>}
        />
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/auth/sign-out">ログアウト</Link>}
        />
      </CardContent>
    </Card>
  );
}
