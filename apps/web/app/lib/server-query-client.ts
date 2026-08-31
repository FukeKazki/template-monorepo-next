import { cache } from "react";

import { makeQueryClient } from "./query-client";

// React の cache() でリクエストスコープの単一インスタンスにする。
// Server Component 同士（layout のガードと page 配下）でキャッシュを共有し、
// dehydrate 時に取得済みのデータが確実に含まれるようにする。
// `query-client.ts` は "use client" の providers.tsx からも import されるため、
// `cache` の import はこのサーバー専用ファイルに隔離している。
export const getServerQueryClient = cache(makeQueryClient);
