import { DEFAULT_LOGO_DATA_URL } from "@/lib/company";

/** Logo de l'entreprise (importé) ou logo proposé par défaut. */
export function CompanyLogo({ logo, name, size = 36, className = "" }: { logo: string; name: string; size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logo || DEFAULT_LOGO_DATA_URL} alt={`Logo ${name}`} width={size} height={size}
      className={`shrink-0 rounded-lg bg-white object-contain ${className}`} style={{ width: size, height: size }} />
  );
}
