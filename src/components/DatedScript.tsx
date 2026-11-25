import { data } from "@/lib/data";
import { datedScript } from "@/lib/dated";

/**
 * Place right after a block of dated notices (SnapshotNotice): shows the one for the visitor's date before the first
 * paint, so the notice is not inserted after mount above the figures or the list. A server component on purpose: the
 * inline script is only in the static HTML; client-side navigation leaves the choice to SnapshotNotice's state.
 */
export function DatedScript() {
  return <script dangerouslySetInnerHTML={{ __html: datedScript(data.asOf) }} />;
}
