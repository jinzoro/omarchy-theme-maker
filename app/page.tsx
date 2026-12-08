import Studio from "@/components/studio";

// The app talks to the local filesystem and to omarchy-theme-set through route
// handlers, so it is rendered on demand rather than prerendered at build time.
export const dynamic = "force-dynamic";

export default function Page() {
  return <Studio />;
}
