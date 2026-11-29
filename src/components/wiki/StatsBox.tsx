import { useLocale } from '@/hooks/useLocale';
import type { Stats } from '@/core/wikiItems';
import { Sidebox } from './Sidebox';

/** The Stats sidebox: a 2×2 grid of label + big mono number. */
export function StatsBox({ stats }: { stats: Stats }) {
  const { t } = useLocale();
  const cells: [string, number][] = [
    [t('statArticles'), stats.articles],
    [t('statNodes'), stats.nodes],
    ['Tags', stats.tags],
    [t('statPlaces'), stats.places],
  ];
  return (
    <Sidebox title="Stats">
      <div className="st">
        {cells.map(([k, v]) => (
          <div key={k}>
            <div className="k">{k}</div>
            <div className="v">{v}</div>
          </div>
        ))}
      </div>
    </Sidebox>
  );
}
