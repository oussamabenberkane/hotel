"use client";

import { FORECAST, PARK_CAPACITY, STAFF_ROWS, staffNeeds } from "@/lib/ai/advice";
import { BarChart, LineChart, type Row, type Series } from "../charts/Charts";
import { Panel } from "../ui";

const VISITORS: Row[] = FORECAST.map((d) => ({
  label: d.label,
  long: d.long,
  values: [d.visitors],
}));
const OCCUPANCY: Row[] = FORECAST.map((d) => ({
  label: d.label,
  long: d.long,
  values: [d.occupancy],
}));
const PARK: Series[] = [{ name: "Visiteurs attendus", color: "#0a86ab" }];
const HOTEL: Series[] = [{ name: "Chambres occupées", color: "#0a86ab" }];
const overCapacity = (row: Row) => (row.values[0] ?? 0) > PARK_CAPACITY;

export function ForecastBoard() {
  const gaps = FORECAST.flatMap((day) => {
    const need = staffNeeds(day);
    return STAFF_ROWS.filter((r) => need[r.key] > r.planned).map((r) => ({
      day,
      row: r,
      missing: need[r.key] - r.planned,
    }));
  });
  return (
    <div className="grid gap-5">
      <section className="a-panel p-5 sm:p-6">
        <h2 className="font-display text-accent-800 text-xl leading-snug font-semibold">
          Samedi 24 dépassera les 250 places du parc
        </h2>
        <p className="mt-1.5 max-w-3xl">
          262 visiteurs sont attendus, avec 35 degrés et un hôtel complet. Arrêtez la vente de
          billets à 240 et gardez 10 places pour vos hôtes. Vendredi 23 sera presque aussi chargé.
        </p>
      </section>
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Visiteurs du parc" description="Sept prochains jours">
          <BarChart
            data={VISITORS}
            series={PARK}
            max={300}
            height={240}
            reference={{ value: PARK_CAPACITY, label: "250 places" }}
            highlight={overCapacity}
            title="Visiteurs attendus au parc par jour"
          />
        </Panel>
        <Panel title="Chambres occupées" description="En pourcentage, sept prochains jours">
          <LineChart
            data={OCCUPANCY}
            series={HOTEL}
            min={50}
            max={100}
            unit=" %"
            height={240}
            title="Taux d’occupation de l’hôtel par jour"
          />
        </Panel>
      </div>
      <Panel
        title="Personnel à prévoir"
        description={`Le planning actuel manque de monde sur ${new Set(gaps.map((g) => g.day.long)).size} jours. Les cases orange indiquent combien de personnes ajouter.`}
        flush
      >
        <div className="overflow-x-auto">
          <table className="a-table">
            <thead>
              <tr>
                <th scope="col">Équipe</th>
                <th scope="col">Prévus</th>
                {FORECAST.map((d) => (
                  <th key={d.long} scope="col">
                    {d.label}
                    <span className="block font-normal">
                      {d.weather}, {d.temperature}°
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {STAFF_ROWS.map((r) => (
                <tr key={r.key}>
                  <th scope="row" className="!text-accent-800 !text-[0.9375rem]">
                    {r.label}
                  </th>
                  <td>{r.planned}</td>
                  {FORECAST.map((d) => {
                    const need = staffNeeds(d)[r.key];
                    const missing = need - r.planned;
                    return (
                      <td key={d.long}>
                        {missing > 0 ? (
                          <span className="rounded-lg bg-[#fdf0d0] px-2 py-1 font-semibold whitespace-nowrap text-[#7a4d00]">
                            {need}, ajouter {missing}
                          </span>
                        ) : (
                          need
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
