import { useEffect, useRef, useState } from 'react';
import { evaluatePoseRecording } from '@/engine/poseBenchmark';
import { ZodError } from 'zod';
import { PoseBenchmarkBatch, type BatchReport } from '@/engine/poseBenchmarkBatch';
import { PoseBatchResults } from './PoseBatchResults';
import { Card, CardTitle } from '@/components/ui/Card';

export function PoseBenchmarkPanel() {
  const [report, setReport] = useState<ReturnType<typeof evaluatePoseRecording>>();
  const [batch, setBatch] = useState<BatchReport>();
  const [progress, setProgress] = useState('');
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
        Import one recording or compare up to 50 files (10 MB each, 50 MB total). Batches require recordingId,
        pseudonymous participantId and a development or held-out split. Processing stays on this device and
        never adds workout records.
      </p>
      <input
        className="block w-full min-w-0 text-xs"
        aria-label="Annotated posture recording"
        type="file"
        multiple
        accept=".json,application/json"
        onChange={async (event) => {
          const input = event.target;
          const generation = ++request.current;
          const files = Array.from(input.files ?? []);
          setReport(undefined);
          setBatch(undefined);
          setError('');
          setProgress('');
          if (!files.length) return;
          let index = 0;
          try {
            if (files.length > 50 || files.reduce((sum, file) => sum + file.size, 0) > 50 * 1024 * 1024)
              throw Error('Select at most 50 recordings totaling up to 50 MB.');
            if (files.some((file) => file.size > 10 * 1024 * 1024))
              throw Error('Recording exceeds the 10 MB limit.');
            const results = new PoseBenchmarkBatch();
            for (const file of files) {
              index++;
              setProgress('Checking recording ' + index + ' of ' + files.length);
              const text = await file.text();
              if (generation !== request.current) return;
              const data: unknown = JSON.parse(text);
              if (files.length === 1) setReport(evaluatePoseRecording(data));
              else results.add(data);
            }
            if (files.length > 1) setBatch(results.report());
          } catch (cause) {
            if (generation === request.current) {
              const reason =
                cause instanceof SyntaxError
                  ? 'Invalid JSON.'
                  : cause instanceof ZodError
                    ? 'Invalid field: ' + cause.issues[0]?.path.join('.')
                    : cause instanceof Error
                      ? cause.message
                      : 'Invalid recording.';
              setError((index ? 'Recording ' + index + ': ' : '') + reason);
            }
          } finally {
            if (generation === request.current) {
              input.value = '';
              setProgress('');
            }
          }
        }}
      />
      {progress && <p role="status">{progress}</p>}
      {batch && <PoseBatchResults report={batch} />}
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
