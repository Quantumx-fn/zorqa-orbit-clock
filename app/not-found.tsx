import Link from "next/link";
import { BrandMark } from "@/components/SiteHeader";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="page narrow" style={{ minHeight: "70vh", display: "grid", alignContent: "center" }}>
      <Link href="/" className="brand" style={{ marginBottom: 32 }}>
        <BrandMark />
        Orbit Clock <small>by Zorqa</small>
      </Link>
      <h1>This page is not in orbit</h1>
      <p className="lede">The link may be old or mistyped. Every active satellite is still on the globe.</p>
      <p>
        <Link className="btn" href="/">
          Open the globe
        </Link>
      </p>
    </div>
  );
}
