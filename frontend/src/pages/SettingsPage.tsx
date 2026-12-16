import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, ShieldCheck, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { useAppStore } from '@/store/useAppStore';
import { WorkoutOutbox } from '@/lib/workoutOutbox';

export function SettingsPage() {
  const navigate = useNavigate();
  const {
    reducedMotionOverride,
    setReducedMotionOverride,
    exportAllDataJson,
    wipeAllUserData,
    profile, isDemoMode, backendSyncStatus, backendSyncError, hydrateFromBackend,
  } = useAppStore();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleExport = () => {
    const json = exportAllDataJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fitsim-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleWipe = () => {
    wipeAllUserData();
    navigate('/');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">Settings & Privacy</h1>
        <p className="text-sm text-muted">
          Manage accessibility preferences, camera privacy, and personal workout data ownership.
        </p>
      </div>

      <Card className="space-y-3">
        <CardTitle>Accessibility</CardTitle>
        <label className="flex items-center justify-between gap-4 text-sm">
          <span className="text-muted">
            Reduce UI motion effects (complements OS reduced-motion preference)
          </span>
          <input
            type="checkbox"
            checked={reducedMotionOverride}
            onChange={(e) => setReducedMotionOverride(e.target.checked)}
            className="h-4 w-4 accent-accent"
          />
        </label>
      </Card>

      <Card className="space-y-3">
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-accent" />
          Camera & Telemetry Privacy
        </CardTitle>
        <p className="text-xs text-muted">
          Live AI Trainer video streams are processed exclusively inside your local browser memory via WebAssembly/WebGL MediaPipe inference. FitSim AI never records or uploads raw webcam video.
        </p>
      </Card>

      <Card className="space-y-4">
        <CardTitle>Sync recovery</CardTitle>
        <p className="text-sm text-muted">{isDemoMode ? 'Demo data stays on this device.' : backendSyncError || `Sync status: ${backendSyncStatus}`}</p>
        {!isDemoMode && <>
          <p className="text-xs text-muted">{profile ? new WorkoutOutbox().read(profile.id).length : 0} changes waiting to sync. Your local workout can continue while the API is unavailable.</p>
          <p className="text-xs text-muted">If a conflict persists, export your data before reviewing account details. Retrying preserves record IDs; it does not discard rejected changes.</p>
          <Button variant="secondary" disabled={backendSyncStatus === 'syncing'} onClick={() => void hydrateFromBackend()}>Retry saved changes</Button>
          <Button variant="ghost" onClick={handleExport}>Export recovery copy</Button>
        </>}
      </Card>

      <Card className="space-y-4">
        <CardTitle>Data Export & Deletion</CardTitle>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={handleExport}>
            <Download className="h-4 w-4" />
            Export My Data (JSON)
          </Button>
          {!confirmDelete ? (
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="h-4 w-4" />
              Delete All Local Data
            </Button>
          ) : (
            <div className="flex items-center gap-2">
              <Button variant="danger" onClick={handleWipe}>
                Confirm Permanent Delete
              </Button>
              <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
