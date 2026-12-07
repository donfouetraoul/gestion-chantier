"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();
  useEffect(() => router.replace("/dashboard/"), [router]);
  return <p role="status" className="p-6 text-slate-500">Chargement…</p>;
}
