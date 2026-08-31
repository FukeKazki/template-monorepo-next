import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { auth } from "@/features/core/auth/auth";
import { Button } from "@/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card";

export async function DashboardContent() {
  const session = await auth.api.getSession({ headers: await headers() });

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
