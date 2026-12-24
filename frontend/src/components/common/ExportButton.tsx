import { useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deliverFile } from "@/lib/download";

export function ExportButton({ action, disabled = false, label = "Export Excel", primary = false }: {
  action: () => Promise<File>; disabled?: boolean; label?: string; primary?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<File | null>(null);
  const download = async () => {
    if (busy) return;
    if (ready) {
      try { await deliverFile(ready); setReady(null); toast.success("Spreadsheet downloaded"); }
      catch { toast.error("Could not save spreadsheet. Please try again."); }
      return;
    }
    setBusy(true);
    const id = toast.loading("Exporting spreadsheet...");
    try {
      const file = await action();
      if (matchMedia("(pointer: coarse)").matches) {
        setReady(file);
        toast.success("Spreadsheet ready. Tap Download Excel to save.", { id });
      } else {
        await deliverFile(file);
        toast.success("Spreadsheet downloaded", { id });
      }
    } catch { toast.error("Could not export spreadsheet. Please try again.", { id }); }
    finally { setBusy(false); }
  };
  return <Button variant={primary ? "default" : "outline"} disabled={busy || (disabled && !ready)} aria-busy={busy} onClick={() => void download()}>
    {busy ? <LoaderCircle className="animate-spin motion-reduce:animate-none" /> : <Download />}
    {busy ? "Exporting…" : ready ? "Download Excel" : label}
  </Button>;
}