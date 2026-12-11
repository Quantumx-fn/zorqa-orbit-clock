import { HomeClient } from "@/components/HomeClient";
import { readConfig, readPublicData } from "@/lib/server-data";
import type { CounterFile, LifetimesConfig, Scenario } from "@/lib/types";

export default function HomePage() {
  const counter = readPublicData<CounterFile | null>("counter.json", null);
  const scenarios = readConfig<Scenario[]>("scenarios.json");
  const lifetimes = readConfig<LifetimesConfig>("lifetimes.json");
  const classify = readConfig<{ purposeLabels: Record<string, string> }>("classify.json");
  const classLabels = Object.fromEntries(lifetimes.classes.map((c) => [c.id, { label: c.label, years: c.years }]));
  const thisYear = counter ? new Date(counter.generated).getUTCFullYear() : new Date().getUTCFullYear();
  return (
    <HomeClient
      counter={counter}
      scenarios={scenarios}
      classLabels={classLabels}
      purposeLabels={classify.purposeLabels}
      thisYear={thisYear}
    />
  );
}
