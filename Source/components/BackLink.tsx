import Link from "next/link";

export function BackLink() {
  return <Link className="back-link" href="/" prefetch={false}><span aria-hidden="true">←</span> Back to home</Link>;
}
