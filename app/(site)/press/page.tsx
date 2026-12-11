import type { Metadata } from "next";
import { readConfig, readPublicData } from "@/lib/server-data";
import { dateLabel, fmt } from "@/lib/format";
import type { CounterFile, Scenario } from "@/lib/types";

export const metadata: Metadata = {
  title: "Press",
  description: "Key numbers, how to cite the Orbit Clock, and a live counter you can embed.",
};

const SITE = "https://orbit.zorqa.space";

export default function PressPage() {
  const counter = readPublicData<CounterFile | null>("counter.json", null);
  const scenarios = readConfig<Scenario[]>("scenarios.json");
  const today = counter ? dateLabel(counter.generated) : "";
  const embed = `<iframe src="${SITE}/embed/counter/" width="420" height="220" style="border:0" title="Orbit Clock live counter" loading="lazy"></iframe>`;

  return (
    <div className="page narrow">
      <header className="page-head">
        <h1>Press and embeds</h1>
        <p className="lede">
        Journalists, researchers and teachers are welcome to use these numbers. Please credit the Orbit Clock by Zorqa
        and link to {SITE}.
        </p>
      </header>

      {counter ? (
        <>
          <h2>Key numbers as of {today}</h2>
          <div className="figures">
            <div>
              <b>{fmt(counter.activePayloads)}</b>
              <span>active satellites in orbit</span>
            </div>
            {scenarios.map((s) => {
              const c = counter.scenarios[String(s.year)];
              return (
                <div key={s.year}>
                  <b>{fmt(c?.mid ?? 0)}</b>
                  <span>
                    expected to still be flying in {s.year}, between {fmt(c?.low ?? 0)} and {fmt(c?.high ?? 0)}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      ) : null}

      <h2>How to cite</h2>
      <pre className="code">{`Orbit Clock by Zorqa (${new Date().getUTCFullYear()}). Active satellites and post quantum deadlines. ${SITE}. Accessed ${today || "DATE"}.`}</pre>

      <h2>Embed the live counter</h2>
      <p className="prose muted">Paste this into any page. It updates with the site.</p>
      <pre className="code">{embed}</pre>

      <h2>Raw data</h2>
      <p className="prose">
        The numbers behind the site are public JSON files, rebuilt on every update.{" "}
        <a href="/data/counter.json">counter.json</a> holds the totals, <a href="/data/catalog.json">catalog.json</a>{" "}
        holds every satellite with its estimate, and <a href="/data/history/index.json">history</a> keeps one snapshot
        per day.
      </p>

      <h2>Contact</h2>
      <p className="prose">
        For interviews, corrections or data questions, email <a href="mailto:hi@zorqa.space">hi@zorqa.space</a> or find
        us on X at <a href="https://x.com/zorqaSpace">@zorqaSpace</a>.
      </p>
    </div>
  );
}
