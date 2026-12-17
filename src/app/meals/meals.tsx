"use client";

import { ChevronLeft, ChevronRight, ListPlus, Pencil, Plus, Search, ShoppingCart, Trash2, UtensilsCrossed, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { Field } from "@/components/Field";
import { GrocerySuggestions } from "@/components/GrocerySuggestions";
import { ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { itemEmoji } from "@/lib/catalog-emoji";
import { addDays, todayISO } from "@/lib/dates";
import { norm } from "@/lib/grocery-catalog";
import {
  dishByKey,
  DISHES,
  ingredientName,
  MEAL_SLOTS,
  missingIngredients,
  plannedDishes,
  weekDays,
  weekStart,
  type Dish,
  type Ingredient,
  type Meal,
  type MealPlanEntry,
  type MealSlot,
  type NeededIngredient,
} from "@/lib/kitchen";
import {
  useDeleteMeal,
  useDeletePlanEntry,
  useMealPlan,
  useMeals,
  usePantry,
  useSaveMeal,
  useSavePlanEntry,
} from "@/lib/kitchen-queries";
import { useAddGrocery, useGroceries } from "@/lib/queries";
import { useAppStore } from "@/lib/store";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

function useDayLabel() {
  const locale = useAppStore((s) => s.locale);
  return useMemo(() => {
    const tag = locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en-SA";
    const long = new Intl.DateTimeFormat(tag, { weekday: "long" });
    const short = new Intl.DateTimeFormat(tag, { day: "numeric", month: "short" });
    return (iso: string) => {
      const d = new Date(iso + "T00:00:00");
      return { weekday: long.format(d), date: short.format(d) };
    };
  }, [locale]);
}

/** A custom dish: name, emoji and ingredients picked from the catalog or typed. */
function DishDialog({ meal, onClose, onSaved }: { meal: Meal | null; onClose: () => void; onSaved?: () => void }) {
  const { t } = useTranslation();
  const save = useSaveMeal();
  const del = useDeleteMeal();
  const [name, setName] = useState(meal?.name ?? "");
  const [emoji, setEmoji] = useState(meal?.emoji ?? "");
  const [ingredients, setIngredients] = useState<Ingredient[]>(meal?.ingredients ?? []);
  const [draft, setDraft] = useState("");
  const [notes, setNotes] = useState(meal?.notes ?? "");

  function addIngredient(n: string) {
    const v = n.trim();
    if (!v || ingredients.some((i) => norm(i.name) === norm(v))) return setDraft("");
    setIngredients([...ingredients, { name: v }]);
    setDraft("");
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const all = draft.trim() ? [...ingredients, { name: draft.trim() }] : ingredients;
    save.mutate(
      { id: meal?.id, name: name.trim(), emoji: emoji.trim() || null, ingredients: all, notes: notes.trim() || null },
      {
        onSuccess: () => {
          toast.success(t("common.saved"));
          onSaved?.();
          onClose();
        },
        onError: toast.error,
      },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{meal ? t("meals.editDish") : t("meals.newDish")}</DialogTitle>
          </DialogHeader>
          <div className="flex gap-3">
            <Field label={t("meals.emoji")} htmlFor="d-emoji">
              <Input id="d-emoji" className="w-16 text-center" maxLength={4} placeholder="🍲" value={emoji} onChange={(e) => setEmoji(e.target.value)} />
            </Field>
            <div className="flex-1">
              <Field label={t("meals.dishName")} htmlFor="d-name">
                <Input id="d-name" dir={name ? "auto" : undefined} required value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
            </div>
          </div>
          <Field label={t("meals.ingredients")} htmlFor="d-ing">
            <div className="grid gap-2">
              {ingredients.length ? (
                <ul className="flex flex-wrap gap-1.5">
                  {ingredients.map((i) => (
                    <li key={i.name} className="flex items-center gap-1 rounded-full border bg-secondary py-0.5 ps-3 pe-1 text-sm">
                      <span dir="auto">{i.name}</span>
                      <button
                        type="button"
                        className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                        aria-label={t("meals.remove")}
                        onClick={() => setIngredients(ingredients.filter((x) => x !== i))}
                      >
                        <X className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">{t("meals.noIngredients")}</p>
              )}
              <div className="flex gap-2">
                <Input
                  id="d-ing"
                  dir={draft ? "auto" : undefined}
                  autoComplete="off"
                  enterKeyHint="enter"
                  placeholder={t("meals.ingredientPlaceholder")}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addIngredient(draft);
                    }
                  }}
                />
                <Button type="button" size="icon-lg" variant="secondary" className="shrink-0" aria-label={t("common.add")} onClick={() => addIngredient(draft)}>
                  <Plus />
                </Button>
              </div>
              <GrocerySuggestions text={draft} onPick={(n) => addIngredient(n)} />
            </div>
          </Field>
          <Field label={t("purchase.notes")} htmlFor="d-notes">
            <Textarea id="d-notes" dir={notes ? "auto" : undefined} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <DialogFooter className="gap-2">
            {meal && (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive sm:me-auto"
                onClick={() => del.mutate(meal.id, { onSuccess: onClose, onError: toast.error })}
              >
                <Trash2 /> {t("meals.deleteDish")}
              </Button>
            )}
            <Button type="submit" disabled={!name.trim() || save.isPending}>
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Choose a dish for a day: the slot, then a built-in or own dish. */
function PickDialog({ day, initialSlot, onClose }: { day: string; initialSlot: MealSlot; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const ar = i18n.language === "ar";
  const meals = useMeals();
  const save = useSavePlanEntry();
  const [slot, setSlot] = useState<MealSlot>(initialSlot);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Meal | null | "new">(null);
  const query = norm(q);

  const builtIn = DISHES.filter((d) => !query || norm(d.en).includes(query) || norm(d.ar).includes(query)).sort(
    (a, b) => Number(b.slots.includes(slot)) - Number(a.slots.includes(slot)),
  );
  const mine = (meals.data ?? []).filter((m) => !query || norm(m.name).includes(query));

  function pick(v: { dish_key: string } | { meal_id: string }) {
    save.mutate({ day, slot, ...v }, { onSuccess: onClose, onError: toast.error });
  }

  const tile = "flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-start text-sm hover:bg-accent disabled:opacity-50";

  return (
    <>
      <Dialog open={!editing} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("meals.pick")}</DialogTitle>
          </DialogHeader>
          <div className="flex gap-1.5">
            {MEAL_SLOTS.map((s) => (
              <Button key={s} size="sm" variant={slot === s ? "default" : "outline"} onClick={() => setSlot(s)}>
                {t(`meals.slots.${s}`)}
              </Button>
            ))}
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              dir={q ? "auto" : undefined}
              className="ps-9"
              placeholder={t("meals.searchDishes")}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <section className="grid gap-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-muted-foreground">{t("meals.mine")}</h3>
              <Button size="sm" variant="ghost" onClick={() => setEditing("new")}>
                <Plus /> {t("meals.newDish")}
              </Button>
            </div>
            {mine.length > 0 && (
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {mine.map((m) => (
                  <li key={m.id} className="flex gap-1">
                    <button type="button" className={cn(tile, "min-w-0 flex-1")} disabled={save.isPending} onClick={() => pick({ meal_id: m.id })}>
                      <span aria-hidden>{m.emoji || "🍲"}</span>
                      <span className="truncate" dir="auto">
                        {m.name}
                      </span>
                    </button>
                    <Button size="icon" variant="ghost" aria-label={t("meals.editDish")} onClick={() => setEditing(m)}>
                      <Pencil />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="grid gap-2">
            <h3 className="text-sm font-medium text-muted-foreground">{t("meals.suggested")}</h3>
            <ul className="grid grid-cols-2 gap-2">
              {builtIn.map((d) => (
                <li key={d.key}>
                  <button type="button" className={cn(tile, "w-full")} disabled={save.isPending} onClick={() => pick({ dish_key: d.key })}>
                    <span aria-hidden>{d.emoji}</span>
                    <span className="truncate">{ar ? d.ar : d.en}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </DialogContent>
      </Dialog>
      {editing && <DishDialog meal={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

/** Missing ingredients for the week, ticked by default, added to the grocery list in one go. */
function ShopDialog({ missing, onClose }: { missing: NeededIngredient[]; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const add = useAddGrocery();
  const [picked, setPicked] = useState(() => new Set(missing.map((m) => m.key)));
  const [saving, setSaving] = useState(false);
  const sep = i18n.language === "ar" ? "، " : ", ";

  async function addAll() {
    setSaving(true);
    try {
      const chosen = missing.filter((m) => picked.has(m.key));
      for (const m of chosen) await add.mutateAsync({ name: ingredientName(m, i18n.language), quantity: m.quantity });
      toast.success(t("meals.added", { count: chosen.length }));
      onClose();
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("meals.shopTitle")}</DialogTitle>
          <DialogDescription>{t("meals.shopHint")}</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-1">
          {missing.map((m) => (
            <li key={m.key}>
              <label className="flex items-center gap-3 rounded-md px-1 py-2 hover:bg-secondary">
                <Checkbox
                  className="size-5"
                  checked={picked.has(m.key)}
                  onCheckedChange={() =>
                    setPicked((prev) => {
                      const next = new Set(prev);
                      if (next.has(m.key)) next.delete(m.key);
                      else next.add(m.key);
                      return next;
                    })
                  }
                />
                <span aria-hidden>{m.item ? itemEmoji(m.item) : "🛒"}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">
                    <bdi>{ingredientName(m, i18n.language)}</bdi>
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {t("meals.forDishes", { dishes: m.dishes.join(sep) })}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={addAll} disabled={!picked.size || saving}>
            <ListPlus /> {t("meals.addCount", { count: picked.size })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PlannedChip({ entry, meals, onRemove }: { entry: MealPlanEntry; meals: Map<string, Meal>; onRemove: () => void }) {
  const { t, i18n } = useTranslation();
  const dish: Dish | undefined = entry.dish_key ? dishByKey(entry.dish_key) : undefined;
  const meal = entry.meal_id ? meals.get(entry.meal_id) : undefined;
  if (!dish && !meal) return null;
  const name = dish ? (i18n.language === "ar" ? dish.ar : dish.en) : meal!.name;
  return (
    <li className="flex items-center gap-1.5 rounded-full border bg-secondary py-1 ps-3 pe-1 text-sm">
      <span aria-hidden>{dish?.emoji ?? meal?.emoji ?? "🍲"}</span>
      <span className="truncate" dir="auto">
        {name}
      </span>
      <button type="button" className="rounded-full p-0.5 text-muted-foreground hover:text-foreground" aria-label={t("meals.remove")} onClick={onRemove}>
        <X className="size-3.5" />
      </button>
    </li>
  );
}

export default function MealsPage() {
  const { t, i18n } = useTranslation();
  const today = todayISO();
  const [start, setStart] = useState(() => weekStart(today));
  const plan = useMealPlan(start);
  const meals = useMeals();
  const pantry = usePantry();
  const groceries = useGroceries();
  const remove = useDeletePlanEntry();
  const dayLabel = useDayLabel();
  const [picking, setPicking] = useState<{ day: string; slot: MealSlot } | null>(null);
  const [shopping, setShopping] = useState(false);

  const mealsById = useMemo(() => new Map((meals.data ?? []).map((m) => [m.id, m])), [meals.data]);
  const missing = useMemo(() => {
    // Only today onwards: no need to shop for meals already eaten.
    const upcoming = (plan.data ?? []).filter((e) => e.day >= today);
    const onList = (groceries.data ?? []).filter((g) => !g.checked).map((g) => g.name);
    return missingIngredients(plannedDishes(upcoming, meals.data ?? [], i18n.language), pantry.data ?? [], onList);
  }, [plan.data, meals.data, pantry.data, groceries.data, i18n.language, today]);
  const hasUpcoming = (plan.data ?? []).some((e) => e.day >= today);
  const isThisWeek = start === weekStart(today);
  const days = weekDays(start);
  const first = dayLabel(days[0]).date;
  const last = dayLabel(days[6]).date;

  return (
    <>
      <PageHeader back="/more" title={t("meals.title")} subtitle={t("meals.subtitle")} />
      <div className="mb-3 flex items-center justify-between gap-2">
        <Button size="icon" variant="ghost" aria-label={t("meals.prevWeek")} onClick={() => setStart(addDays(start, -7))}>
          <ChevronLeft className="rtl:rotate-180" />
        </Button>
        <button type="button" className="text-center" onClick={() => setStart(weekStart(today))}>
          <p className="font-medium">{isThisWeek ? t("meals.thisWeek") : `${first} – ${last}`}</p>
          {isThisWeek && (
            <p className="text-xs text-muted-foreground">
              {first} – {last}
            </p>
          )}
        </button>
        <Button size="icon" variant="ghost" aria-label={t("meals.nextWeek")} onClick={() => setStart(addDays(start, 7))}>
          <ChevronRight className="rtl:rotate-180" />
        </Button>
      </div>

      {hasUpcoming && (
        <Card className="mb-3 py-3">
          <CardContent className="flex items-center gap-3 px-4">
            <span className="rounded-lg bg-primary/12 p-2 text-primary">
              <ShoppingCart className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{t("meals.shopTitle")}</p>
              <p className="text-sm text-muted-foreground">
                {missing.length ? t("meals.shopCount", { count: missing.length }) : t("meals.shopNone")}
              </p>
            </div>
            {missing.length > 0 && (
              <Button size="sm" onClick={() => setShopping(true)}>
                {t("meals.shopOpen")}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {plan.isPending ? (
        <LoadingState rows={7} />
      ) : plan.isError ? (
        <ErrorState error={plan.error} onRetry={() => plan.refetch()} />
      ) : (
        <div className="grid gap-2">
          {!plan.data.length && (
            <p className="flex items-center gap-2 rounded-lg bg-secondary px-3 py-2 text-sm text-muted-foreground">
              <UtensilsCrossed className="size-4 shrink-0" /> {t("meals.planEmpty")}
            </p>
          )}
          {days.map((day) => {
            const label = dayLabel(day);
            const entries = plan.data.filter((e) => e.day === day);
            return (
              <Card key={day} className={cn("gap-2 py-3", day === today && "border-primary/60", day < today && "opacity-70")}>
                <CardContent className="grid gap-2 px-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium">
                      {label.weekday} <span className="text-sm font-normal text-muted-foreground">{label.date}</span>
                      {day === today && <span className="ms-2 text-xs text-primary">{t("meals.today")}</span>}
                    </p>
                    <Button size="icon-sm" variant="ghost" aria-label={t("meals.add")} onClick={() => setPicking({ day, slot: "lunch" })}>
                      <Plus />
                    </Button>
                  </div>
                  {MEAL_SLOTS.map((slot) => {
                    const inSlot = entries.filter((e) => e.slot === slot);
                    if (!inSlot.length) return null;
                    return (
                      <div key={slot} className="flex items-start gap-2">
                        <button
                          type="button"
                          className="w-14 shrink-0 pt-1.5 text-start text-xs text-muted-foreground hover:text-foreground"
                          onClick={() => setPicking({ day, slot })}
                        >
                          {t(`meals.slots.${slot}`)}
                        </button>
                        <ul className="flex min-w-0 flex-wrap gap-1.5">
                          {inSlot.map((e) => (
                            <PlannedChip key={e.id} entry={e} meals={mealsById} onRemove={() => remove.mutate(e.id, { onError: toast.error })} />
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      {picking && <PickDialog day={picking.day} initialSlot={picking.slot} onClose={() => setPicking(null)} />}
      {shopping && <ShopDialog missing={missing} onClose={() => setShopping(false)} />}
    </>
  );
}
