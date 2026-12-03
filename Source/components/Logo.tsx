import Link from "next/link";

export function Logo() {
  return <Link href="/" prefetch={false} aria-label="Eclips Market home" className="brand">
    {/* The unmodified artwork is served from the official documentation repository. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="logo logo-dark" src="/fhenix-dark.svg" alt="Fhenix" width={135} height={25} />
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="logo logo-light" src="/fhenix-light.svg" alt="Fhenix" width={135} height={25} />
    <span className="brand-divider" /><span className="brand-label">Eclips</span>
  </Link>;
}
