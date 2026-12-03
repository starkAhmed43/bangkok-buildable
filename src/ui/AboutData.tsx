import * as Collapsible from '@radix-ui/react-collapsible';
import { ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';

interface Sources {
  overture?: { release?: string };
  osm?: { date?: string };
  google_open_buildings?: { year?: number };
  bma?: { fetched?: string };
  bma_ordinances?: { fetched?: string };
}

/** The data sources, with the dates in public/data/SOURCES.json. */
export default function AboutData() {
  const [open, setOpen] = useState(false);
  const [s, setS] = useState<Sources>({});
  useEffect(() => {
    if (!open) return;
    fetch(`${import.meta.env.BASE_URL}data/SOURCES.json`)
      .then((r) => r.json())
      .then(setS, () => undefined);
  }, [open]);
  const at = (v?: string | number) => (v ? ` (${v})` : '');
  return (
    <footer>
      <Collapsible.Root className="collapse" open={open} onOpenChange={setOpen}>
        <Collapsible.Trigger className="collapse-trigger">
          <ChevronDown size={14} aria-hidden /> About the data
        </Collapsible.Trigger>
        <Collapsible.Content>
          <ul className="about-data">
            <li>Buildings: Overture Maps Foundation{at(s.overture?.release)}, under the ODbL.</li>
            <li>
              Building heights: Google Open Buildings 2.5D Temporal
              {at(s.google_open_buildings?.year)}. For its licence, see the dataset terms.
            </li>
            <li>
              Roads and rail: © OpenStreetMap contributors{at(s.osm?.date)}, under the ODbL. Data
              derived from OpenStreetMap stays under the ODbL.
            </li>
            <li>
              Zoning: Bangkok Metropolitan Administration
              {at(s.bma?.fetched)}. The BMA does not state a licence for this data.
            </li>
            <li>
              Special building-control areas: Bangkok Metropolitan Administration
              {at(s.bma_ordinances?.fetched)}. The BMA does not state a licence for this data.
            </li>
          </ul>
          <p className="note">
            This tool shows our reading of the rules. It is not legal advice. Check with the Bangkok
            Metropolitan Administration before you design or buy.
          </p>
        </Collapsible.Content>
      </Collapsible.Root>
    </footer>
  );
}
