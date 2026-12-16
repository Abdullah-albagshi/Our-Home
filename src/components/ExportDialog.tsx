"use client";

import { Download, Loader2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { downloadFile, toCSV } from "@/lib/csv";
import { todayISO } from "@/lib/dates";
import { useHousehold } from "@/lib/queries";
import { db } from "@/lib/supabase";
import { toast } from "@/lib/toast";

type Dataset = "purchases" | "groceries" | "warranties" | "bills" | "maintenance";

const SPECS: Record<Dataset, { table: string; columns: string[]; order: string }> = {
  purchases: {
    table: "purchases",
    columns: ["purchased_on", "title", "store", "category", "amount", "currency", "location_name", "source", "notes"],
    order: "purchased_on",
  },
  groceries: {
    table: "grocery_items",
    columns: ["name", "quantity", "unit", "price", "checked", "created_at", "checked_at"],
    order: "created_at",
  },
  warranties: {
    table: "warranties",
    columns: ["product", "brand", "serial_number", "provider", "start_date", "end_date", "notes"],
    order: "end_date",
  },
  bills: { table: "bills", columns: ["name", "provider", "category", "amount", "cycle", "next_due", "last_paid", "active"], order: "next_due" },
  maintenance: {
    table: "maintenance_tasks",
    columns: ["title", "area", "every_count", "every_unit", "last_done", "next_due", "notes"],
    order: "next_due",
  },
};

export function ExportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const household = useHousehold();
  const [busy, setBusy] = useState<Dataset | null>(null);

  async function run(ds: Dataset) {
    const spec = SPECS[ds];
    setBusy(ds);
    try {
      const { data, error } = await db()
        .from(spec.table)
        .select(spec.columns.join(","))
        .eq("household_id", household.id)
        .order(spec.order, { ascending: false });
      if (error) throw error;
      const rows = (data as unknown as Record<string, unknown>[]).map((r) => spec.columns.map((c) => r[c] as string | number | null));
      downloadFile(`${ds}-${todayISO()}.csv`, toCSV(spec.columns, rows));
    } catch (err) {
      toast.error(err);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("export.title")}</DialogTitle>
          <DialogDescription>{t("export.intro")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          {(Object.keys(SPECS) as Dataset[]).map((ds) => (
            <Button key={ds} variant="outline" className="justify-between" disabled={busy != null} onClick={() => run(ds)}>
              {t(`export.${ds}`)}
              {busy === ds ? <Loader2 className="animate-spin" /> : <Download />}
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
