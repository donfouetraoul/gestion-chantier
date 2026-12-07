"use client";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { RequireAuth } from "@/components/RequireAuth";

export default function AppLayout({ children }: { children: ReactNode }) {
  return <RequireAuth>{(profile) => <AppShell profile={profile}>{children}</AppShell>}</RequireAuth>;
}
