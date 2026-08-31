import Link from "next/link";

import { Button } from "@/ui/button";

export default function Home() {
  return (
    <div className="flex items-center justify-center min-h-svh">
      <div className="flex flex-col items-center justify-center gap-4">
        <h1 className="text-2xl font-bold">Hello World</h1>
        <Button size="sm">Button</Button>
        <Link href="/posts" className="underline">
          記事一覧へ
        </Link>
        <Link href="/auth/sign-in" className="underline">
          ログイン
        </Link>
        <Link href="/dashboard" className="underline">
          マイページへ
        </Link>
      </div>
    </div>
  );
}
