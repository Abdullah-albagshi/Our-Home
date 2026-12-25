"use client";

import type { IScannerControls } from "@zxing/browser";
import { Keyboard, Loader2, Plus, RotateCcw, ScanBarcode } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Field } from "@/components/Field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAddGrocery, useHousehold } from "@/lib/queries";
import { lookupBarcode, useSaveBarcode, type BarcodeProduct } from "@/lib/scan-queries";
import { haptic, toast } from "@/lib/toast";

type Step = { kind: "camera" } | { kind: "manual" } | { kind: "lookup"; code: string } | { kind: "found"; product: BarcodeProduct };

/** Camera view that reads product barcodes (EAN/UPC) and calls onCode once per scan. */
function CameraView({ onCode, onUnavailable }: { onCode: (code: string) => void; onUnavailable: () => void }) {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    let controls: IScannerControls | undefined;
    let cancelled = false;
    let done = false;
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const { BarcodeFormat, DecodeHintType } = await import("@zxing/library");
        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [
          BarcodeFormat.EAN_13,
          BarcodeFormat.EAN_8,
          BarcodeFormat.UPC_A,
          BarcodeFormat.UPC_E,
          BarcodeFormat.CODE_128,
        ]);
        const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 });
        if (cancelled || !video.current) return;
        controls = await reader.decodeFromConstraints(
          { audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } } },
          video.current,
          (result) => {
            if (!result || done) return;
            done = true;
            controls?.stop();
            onCode(result.getText());
          },
        );
        if (cancelled) controls.stop();
      } catch {
        if (!cancelled) onUnavailable();
      }
    })();
    return () => {
      cancelled = true;
      controls?.stop();
    };
  }, [onCode, onUnavailable]);

  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-black">
      <video ref={video} className="size-full object-cover" muted playsInline autoPlay />
      <div className="pointer-events-none absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 rounded-md border-2 border-white/80 shadow-[0_0_0_999px_rgba(0,0,0,0.35)]" />
    </div>
  );
}

/** Scan a product's barcode and add it to the grocery list. Names the household picks are remembered per barcode. */
export function BarcodeScanner({ className }: { className?: string }) {
  const { t, i18n } = useTranslation();
  const household = useHousehold();
  const add = useAddGrocery();
  const saveBarcode = useSaveBarcode();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>({ kind: "camera" });
  const [manualCode, setManualCode] = useState("");
  const [name, setName] = useState("");
  const [qty, setQty] = useState("");
  const lang = i18n.language === "ar" ? "ar" : "en";

  const onCode = useCallback(
    async (code: string) => {
      haptic(30);
      setStep({ kind: "lookup", code });
      const product = await lookupBarcode(household.id, code, lang);
      setName(product.name ? [product.name, product.source === "openfoodfacts" ? product.brand : null].filter(Boolean).join(" - ") : "");
      setQty("");
      setStep({ kind: "found", product });
    },
    [household.id, lang],
  );
  const onUnavailable = useCallback(() => setStep({ kind: "manual" }), []);

  function reset() {
    setStep({ kind: "camera" });
    setName("");
    setQty("");
    setManualCode("");
  }

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    if (step.kind !== "found" || !name.trim()) return;
    const n = name.trim();
    try {
      await add.mutateAsync({ name: n, quantity: qty ? Number(qty) : null });
      saveBarcode.mutate({ barcode: step.product.barcode, name: n, brand: step.product.brand });
      toast.success(t("scan.added", { name: n }));
      reset();
    } catch (err) {
      toast.error(err);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className={className}
        aria-label={t("scan.barcode")}
        title={t("scan.barcode")}
        onClick={() => {
          reset();
          setOpen(true);
        }}
      >
        <ScanBarcode /> <span className="truncate">{t("scan.barcodeShort")}</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("scan.barcode")}</DialogTitle>
          </DialogHeader>

          {open && step.kind === "camera" && (
            <div className="grid gap-3">
              <CameraView onCode={onCode} onUnavailable={onUnavailable} />
              <p className="text-center text-sm text-muted-foreground">{t("scan.barcodeHint")}</p>
              <Button type="button" variant="ghost" onClick={() => setStep({ kind: "manual" })}>
                <Keyboard /> {t("scan.typeCode")}
              </Button>
            </div>
          )}

          {step.kind === "manual" && (
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                const code = manualCode.replace(/\D/g, "");
                if (code.length >= 6) void onCode(code);
              }}
            >
              <p className="text-sm text-muted-foreground">{t("scan.cameraUnavailable")}</p>
              <Field label={t("scan.code")} htmlFor="bc-code">
                <Input
                  id="bc-code"
                  dir="ltr"
                  inputMode="numeric"
                  autoFocus
                  placeholder="6281234567890"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                />
              </Field>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={reset}>
                  <RotateCcw /> {t("scan.tryCamera")}
                </Button>
                <Button type="submit" className="flex-1" disabled={manualCode.replace(/\D/g, "").length < 6}>
                  {t("scan.lookUp")}
                </Button>
              </div>
            </form>
          )}

          {step.kind === "lookup" && (
            <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" /> {t("scan.lookingUp")}
            </div>
          )}

          {step.kind === "found" && (
            <form onSubmit={addItem} className="grid gap-3">
              <p className="text-sm text-muted-foreground">
                <span dir="ltr" className="font-mono">{step.product.barcode}</span>
                {" · "}
                {step.product.source === "saved"
                  ? t("scan.knownProduct")
                  : step.product.source === "openfoodfacts"
                    ? t("scan.foundOnline")
                    : t("scan.notFound")}
              </p>
              <div className="flex gap-2">
                <Input
                  dir="auto"
                  autoFocus={!name}
                  required
                  placeholder={t("grocery.name")}
                  aria-label={t("grocery.name")}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <Input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  placeholder={t("grocery.qty")}
                  aria-label={t("grocery.qty")}
                  className="w-24 shrink-0 text-center"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={reset}>
                  <RotateCcw /> {t("scan.again")}
                </Button>
                <Button type="submit" className="flex-1" disabled={!name.trim()} loading={add.isPending}>
                  <Plus /> {t("scan.addToList")}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
