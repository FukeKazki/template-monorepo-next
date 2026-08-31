import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/features/core/auth/auth";

export const { GET, POST } = toNextJsHandler(auth);
