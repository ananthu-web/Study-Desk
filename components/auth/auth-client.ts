"use client";

import { multiSessionClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

// Same-origin requests work on either local hostname and the eventual production domain.
export const authClient = createAuthClient({ plugins: [multiSessionClient()] });
