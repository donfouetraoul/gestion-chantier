"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Ancien onglet « Frais appli » : déplacé dans Paramètres. */
export default function FeesRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace("/settings/"); }, [router]);
  return <p className="text-sm text-slate-500">Les frais de maintenance sont maintenant dans Paramètres…</p>;
}
