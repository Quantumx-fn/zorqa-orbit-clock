import { readPublicData } from "@/lib/server-data";
import { dateTimeLabel } from "@/lib/format";
import type { MetaFile } from "@/lib/types";

export function SiteFooter() {
  const meta = readPublicData<MetaFile | null>("meta.json", null);
  const upd = meta?.updated ?? {};
  return (
    <footer className="site-foot">
      <div className="cols">
        <div>
          <p className="ask">Building or operating satellites? Talk to us about post quantum readiness.</p>
          <p>
            <a href="mailto:hi@zorqa.space">hi@zorqa.space</a>
            <br />
            <a href="https://x.com/zorqaSpace">@zorqaSpace on X</a>
          </p>
        </div>
        <div>
          <p>
            Data from <a href="https://celestrak.org">CelesTrak</a>,{" "}
            <a href="https://planet4589.org/space/gcat/">GCAT by Jonathan McDowell</a> (CC BY),{" "}
            <a href="https://www.ucsusa.org/resources/satellite-database">the UCS Satellite Database</a>,{" "}
            <a href="https://thespacedevs.com">The Space Devs Launch Library 2</a>,{" "}
            <a href="https://satnogs.org">SatNOGS</a> (CC BY-SA 4.0) and NASA Blue Marble imagery. End of life figures are
            estimates, explained on the <a href="/method/">Method</a> page.
          </p>
          <p>
            {upd.orbits ? <>Orbits updated {dateTimeLabel(upd.orbits)}. </> : null}
            {upd.catalog ? <>Catalogue updated {dateTimeLabel(upd.catalog)}. </> : null}
            {upd.launches ? <>Launches updated {dateTimeLabel(upd.launches)}.</> : null}
          </p>
          <p>
            Built by <a href="https://zorqa.space">Zorqa</a>. The code is open source under the MIT licence.
          </p>
        </div>
      </div>
    </footer>
  );
}
