import { useEffect, useRef, useState } from 'react';
import { evaluatePoseRecording } from '@/engine/poseBenchmark';
import { Card, CardTitle } from '@/components/ui/Card';

export function PoseBenchmarkPanel() {
  const [report, setReport] = useState<ReturnType<typeof evaluatePoseRecording>>();
  const [error, setError] = useState('');
  const request = useRef(0);
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  return (
    <Card className="space-y-3">
      <CardTitle>Recorded posture benchmark</CardTitle>
      <p className="text-xs text-muted">
        Import an annotated landmark recording. Processing stays on this device and never adds workout
        records.
      </p>
      <input
        className="block w-full min-w-0 text-xs"
        aria-label="Annotated posture recording"
        type="file"
        accept=".json,application/json"
        onChange={async (event) => {
          const input = event.target;
          const generation = ++request.current;
          const file = input.files?.[0];
          setReport(undefined);
          setError('');
          if (!file) return;
          try {
            if (file.size > 10 * 1024 * 1024) throw new Error('Recording exceeds the 10 MB limit.');
            const text = await file.text();
            if (generation !== request.current) return;
            setReport(evaluatePoseRecording(JSON.parse(text)));
          } catch (cause) {
            if (generation === request.current)
              setError(cause instanceof Error ? cause.message : 'Invalid recording');
          }
          if (generation === request.current) input.value = '';
        }}
      />
      {error && (
        <p role="alert" className="text-sm text-muted">
          {error}
        </p>
      )}
      {report && (
        <div className="space-y-2 text-sm" role="status">
          <p>
            Annotated: {report.annotatedReps} · Counted: {report.detectedReps}
          </p>
          <p>
            Extra detections: {report.falsePositives} · Missed reps: {report.missedReps}
          </p>
          <p>Tracking coverage: {Math.round(report.trackedFrameFraction * 100)}%</p>
          {Object.values(report.annotatedFrameWarnings).some(Boolean) && (
            <p>
              Reviewed frames: {report.annotatedFrameWarnings.truePositive} warning matches,{' '}
              {report.annotatedFrameWarnings.falsePositive} extra warnings,{' '}
              {report.annotatedFrameWarnings.falseNegative} missed warnings,{' '}
              {report.annotatedFrameWarnings.trueNegative} clear matches,{' '}
              {report.annotatedFrameWarnings.untracked} untracked.
            </p>
          )}
          <p className="text-xs text-muted">{report.interpretation}</p>
          <details>
            <summary>Detailed results</summary>
            <pre className="overflow-auto text-xs">{JSON.stringify(report, null, 2)}</pre>
          </details>
        </div>
      )}
    </Card>
  );
}
