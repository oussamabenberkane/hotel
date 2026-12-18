"use client";

import { useId, useState, type ReactNode } from "react";
import { updateRoomTypeAction } from "@/lib/actions/admin/inventory";
import { updateSettingAction } from "@/lib/actions/admin/settings";
import { formatDA } from "@/lib/format";
import { AField, InlineError, Panel } from "./ui";
import { useRunner } from "./useRunner";

const asInt = (v: string) => (v.trim() === "" ? NaN : Number(v));

function SaveRow({
  pending,
  error,
  disabled,
}: {
  pending: boolean;
  error: string | null;
  disabled?: boolean;
}) {
  return (
    <div className="mt-4 grid gap-3">
      {error ? <InlineError>{error}</InlineError> : null}
      <div>
        <button type="submit" className="a-btn a-btn-primary" disabled={pending || disabled}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </div>
  );
}

function SettingCard({
  title,
  description,
  onSave,
  children,
  invalid,
}: {
  title: string;
  description?: string;
  onSave: (run: ReturnType<typeof useRunner>["run"]) => void;
  children: ReactNode;
  invalid?: boolean;
}) {
  const runner = useRunner();
  return (
    <Panel title={title} description={description}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!invalid) onSave(runner.run);
        }}
      >
        {children}
        <SaveRow pending={runner.pending} error={runner.error} disabled={invalid} />
      </form>
    </Panel>
  );
}

const save = (key: string, value: unknown, run: ReturnType<typeof useRunner>["run"]) =>
  run(() => updateSettingAction({ key, value }), { success: "Réglage enregistré." });

export type SettingsValues = {
  capacity: number;
  season: { open: string; close: string };
  hours: { open: string; close: string };
  checkIn: string;
  checkOut: string;
  passPrices: { adult: number; child: number; family: number };
};

export function SettingsForms({
  values,
  roomTypes,
  canEditPrices,
}: {
  values: SettingsValues;
  roomTypes: { id: string; name: string; basePriceDzd: number }[];
  /** Prices are the owner's: other roles see them but cannot change them (the server refuses too). */
  canEditPrices: boolean;
}) {
  const uid = useId();
  const [capacity, setCapacity] = useState(String(values.capacity));
  const [seasonOpen, setSeasonOpen] = useState(`2000-${values.season.open}`);
  const [seasonClose, setSeasonClose] = useState(`2000-${values.season.close}`);
  const [hoursOpen, setHoursOpen] = useState(values.hours.open);
  const [hoursClose, setHoursClose] = useState(values.hours.close);
  const [checkIn, setCheckIn] = useState(values.checkIn);
  const [checkOut, setCheckOut] = useState(values.checkOut);
  const [adult, setAdult] = useState(String(values.passPrices.adult));
  const [child, setChild] = useState(String(values.passPrices.child));
  const [family, setFamily] = useState(String(values.passPrices.family));

  const cap = asInt(capacity);
  const prices = { adult: asInt(adult), child: asInt(child), family: asInt(family) };
  const pricesInvalid = Object.values(prices).some((n) => !Number.isInteger(n) || n < 0);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <SettingCard
        title="Capacité du parc"
        description="Nombre maximal de visiteurs confirmés par jour."
        invalid={!Number.isInteger(cap) || cap < 1}
        onSave={(run) => save("park.daily_capacity", cap, run)}
      >
        <AField
          id={`${uid}-cap`}
          label="Visiteurs par jour"
          error={
            !Number.isInteger(cap) || cap < 1 ? "Entrez un nombre entier supérieur à 0." : undefined
          }
        >
          <input
            id={`${uid}-cap`}
            inputMode="numeric"
            className="a-input max-w-48"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value.replace(/[^\d]/g, ""))}
          />
        </AField>
      </SettingCard>

      <SettingCard
        title="Saison du parc"
        description="Se répète chaque année. Hors saison, les billets ne peuvent pas être confirmés."
        invalid={!seasonOpen || !seasonClose}
        onSave={(run) =>
          save("park.season", { open: seasonOpen.slice(5), close: seasonClose.slice(5) }, run)
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <AField id={`${uid}-so`} label="Ouverture">
            <input
              id={`${uid}-so`}
              type="date"
              className="a-input"
              value={seasonOpen}
              onChange={(e) => setSeasonOpen(e.target.value)}
            />
          </AField>
          <AField id={`${uid}-sc`} label="Fermeture">
            <input
              id={`${uid}-sc`}
              type="date"
              className="a-input"
              value={seasonClose}
              onChange={(e) => setSeasonClose(e.target.value)}
            />
          </AField>
        </div>
        <p className="text-ink-muted mt-2 text-[0.8125rem]">
          Seuls le jour et le mois comptent. Une saison qui passe le nouvel an est acceptée.
        </p>
      </SettingCard>

      <SettingCard
        title="Horaires du parc"
        invalid={!hoursOpen || !hoursClose}
        onSave={(run) => save("park.hours", { open: hoursOpen, close: hoursClose }, run)}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <AField id={`${uid}-ho`} label="Ouverture">
            <input
              id={`${uid}-ho`}
              type="time"
              className="a-input"
              value={hoursOpen}
              onChange={(e) => setHoursOpen(e.target.value)}
            />
          </AField>
          <AField id={`${uid}-hc`} label="Fermeture">
            <input
              id={`${uid}-hc`}
              type="time"
              className="a-input"
              value={hoursClose}
              onChange={(e) => setHoursClose(e.target.value)}
            />
          </AField>
        </div>
      </SettingCard>

      <HotelTimes
        checkIn={checkIn}
        checkOut={checkOut}
        setCheckIn={setCheckIn}
        setCheckOut={setCheckOut}
        uid={uid}
      />

      {canEditPrices ? (
        <SettingCard
          title="Tarifs des billets journée"
          description="Affichés sur le site et utilisés pour le total estimé des demandes."
          invalid={pricesInvalid}
          onSave={(run) => save("daypass.prices", prices, run)}
        >
          <div className="grid gap-4 sm:grid-cols-3">
            {(
              [
                ["adult", "Adulte", adult, setAdult],
                ["child", "Enfant", child, setChild],
                ["family", "Famille (2 + 2)", family, setFamily],
              ] as const
            ).map(([key, label, value, set]) => (
              <AField key={key} id={`${uid}-p-${key}`} label={`${label} (DA)`}>
                <input
                  id={`${uid}-p-${key}`}
                  inputMode="numeric"
                  className="a-input"
                  value={value}
                  onChange={(e) => set(e.target.value.replace(/[^\d]/g, ""))}
                />
              </AField>
            ))}
          </div>
          {pricesInvalid ? (
            <p className="mt-2 text-[0.8125rem] font-medium text-[#b42318]">
              Renseignez les trois tarifs en dinars entiers.
            </p>
          ) : null}
        </SettingCard>
      ) : null}

      {canEditPrices ? (
        <RoomPrices roomTypes={roomTypes} uid={uid} />
      ) : (
        <ReadOnlyPrices passPrices={values.passPrices} roomTypes={roomTypes} />
      )}
    </div>
  );
}

function ReadOnlyPrices({
  passPrices,
  roomTypes,
}: {
  passPrices: SettingsValues["passPrices"];
  roomTypes: { id: string; name: string; basePriceDzd: number }[];
}) {
  return (
    <Panel
      title="Tarifs"
      description="Seul le propriétaire modifie les tarifs. Vous les voyez ici à titre d’information."
      className="lg:col-span-2"
    >
      <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
        {[
          ["Billet adulte", passPrices.adult, ""],
          ["Billet enfant", passPrices.child, ""],
          ["Billet famille (2 + 2)", passPrices.family, ""],
          ...roomTypes.map((t) => [t.name, t.basePriceDzd, " / nuit"] as const),
        ].map(([label, amount, unit]) => (
          <div
            key={String(label)}
            className="flex justify-between gap-3 border-b border-[var(--a-line-soft)] py-1.5"
          >
            <dt className="text-ink-muted">{label}</dt>
            <dd className="text-accent-800 font-semibold">
              {formatDA(Number(amount))}
              {unit}
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

function HotelTimes({
  checkIn,
  checkOut,
  setCheckIn,
  setCheckOut,
  uid,
}: {
  checkIn: string;
  checkOut: string;
  setCheckIn: (v: string) => void;
  setCheckOut: (v: string) => void;
  uid: string;
}) {
  const runner = useRunner();
  return (
    <Panel title="Arrivée et départ à l’hôtel" description="Heures annoncées aux clients.">
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          runner.run(
            async () => {
              const a = await updateSettingAction({ key: "hotel.check_in_time", value: checkIn });
              if (!a.ok) return a;
              return updateSettingAction({ key: "hotel.check_out_time", value: checkOut });
            },
            { success: "Horaires enregistrés." },
          );
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <AField id={`${uid}-ci`} label="Arrivée à partir de">
            <input
              id={`${uid}-ci`}
              type="time"
              className="a-input"
              value={checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
            />
          </AField>
          <AField id={`${uid}-co`} label="Départ avant">
            <input
              id={`${uid}-co`}
              type="time"
              className="a-input"
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
            />
          </AField>
        </div>
        <SaveRow pending={runner.pending} error={runner.error} disabled={!checkIn || !checkOut} />
      </form>
    </Panel>
  );
}

function RoomPrices({
  roomTypes,
  uid,
}: {
  roomTypes: { id: string; name: string; basePriceDzd: number }[];
  uid: string;
}) {
  const runner = useRunner();
  const [prices, setPrices] = useState<Record<string, string>>(
    Object.fromEntries(roomTypes.map((t) => [t.id, String(t.basePriceDzd)])),
  );
  const changed = roomTypes.filter((t) => prices[t.id] !== String(t.basePriceDzd));
  const invalid = changed.some((t) => !/^\d+$/.test(prices[t.id] ?? ""));
  return (
    <Panel
      title="Prix des chambres"
      description="Prix par nuit, repris sur le site comme « à partir de »."
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (changed.length === 0 || invalid) return;
          runner.run(
            async () => {
              for (const t of changed) {
                const r = await updateRoomTypeAction({
                  id: t.id,
                  patch: { basePriceDzd: Number(prices[t.id]) },
                });
                if (!r.ok) return r;
              }
              return { ok: true as const, data: undefined };
            },
            { success: "Prix enregistrés." },
          );
        }}
      >
        <div className="grid gap-3">
          {roomTypes.map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-3">
              <label htmlFor={`${uid}-r-${t.id}`} className="text-accent-800 font-semibold">
                {t.name}
                <span className="text-ink-muted block text-[0.8125rem] font-normal">
                  Actuel : {formatDA(t.basePriceDzd)} / nuit
                </span>
              </label>
              <input
                id={`${uid}-r-${t.id}`}
                inputMode="numeric"
                className="a-input max-w-40 text-right"
                value={prices[t.id]}
                onChange={(e) =>
                  setPrices((p) => ({ ...p, [t.id]: e.target.value.replace(/[^\d]/g, "") }))
                }
                aria-label={`Prix par nuit, ${t.name} (DA)`}
              />
            </div>
          ))}
        </div>
        <SaveRow
          pending={runner.pending}
          error={runner.error}
          disabled={changed.length === 0 || invalid}
        />
      </form>
    </Panel>
  );
}
