import type { BatchReport } from '@/engine/poseBenchmarkBatch';
import { Button } from '@/components/ui/Button';

const percent = (value: number | null) => (value === null ? 'N/A' : (100 * value).toFixed(1) + '%');

function download(report: BatchReport) {
  const href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = href;
  link.download = 'fitsim-posture-' + report.source + '-aggregate.json';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export function PoseBatchResults({ report }: { report: BatchReport }) {
  return (
    <div className="min-w-0 space-y-4 text-sm">
      <p role="status">{report.interpretation}</p>
      {report.splits.map(({ split, overall, groups }) => (
        <section key={split} className="space-y-2">
          <h4 className="font-semibold">
            {split === 'development' ? 'Development' : 'Held-out'} · {overall.recordings} recording(s) ·{' '}
            {overall.participants} participant(s)
          </h4>
          <p>
            {overall.matched} matched · {overall.missed} missed · {overall.extra} extra ·{' '}
            {percent(overall.trackingCoverage)} tracked
          </p>
          <p>
            Rep precision: {percent(overall.precision)} · Recall: {percent(overall.recall)} · Mean timing
            error:{' '}
            {overall.meanTimingErrorMs === null ? 'N/A' : Math.round(overall.meanTimingErrorMs) + ' ms'}
          </p>
          <p>
            Warning precision: {percent(overall.warnings.precision)} · Recall:{' '}
            {percent(overall.warnings.recall)} · {overall.warnings.untracked} untracked labels
          </p>
          <details>
            <summary className="cursor-pointer text-accent">Breakdown by exercise and conditions</summary>
            <div
              className="mt-2 overflow-x-auto"
              role="region"
              aria-label={split + ' comparison'}
              tabIndex={0}
            >
              <table className="w-full text-left text-xs">
                <caption className="sr-only">{split} rep detection and tracking by subgroup</caption>
                <thead>
                  <tr>
                    {['Group', 'Files', 'Precision', 'Recall', 'Tracked'].map((label) => (
                      <th key={label} scope="col" className="p-2">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {groups.map((group) => (
                    <tr key={group.dimension + ':' + group.label} className="border-t border-line">
                      <th scope="row" className="break-words p-2 font-normal">
                        {group.dimension}: {group.label}
                      </th>
                      <td className="p-2">{group.recordings}</td>
                      <td className="p-2">{percent(group.precision)}</td>
                      <td className="p-2">{percent(group.recall)}</td>
                      <td className="p-2">{percent(group.trackingCoverage)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      ))}
      <p className="text-xs text-muted">
        N/A means no eligible events. Export includes group labels and small groups. Keep labels
        non-identifying and review before sharing.
      </p>
      <Button variant="secondary" onClick={() => download(report)}>
        Download aggregate JSON
      </Button>
    </div>
  );
}
