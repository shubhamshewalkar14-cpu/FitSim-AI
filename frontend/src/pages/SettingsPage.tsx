import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, ShieldCheck, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { useAppStore } from '@/store/useAppStore';

export function SettingsPage() {
  const navigate = useNavigate();
  const {
    reducedMotionOverride,
    setReducedMotionOverride,
    exportAllDataJson,
    wipeAllUserData,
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
        <p className="text-sm text-[#94A3B8]">
          Manage accessibility preferences, camera privacy, and personal workout data ownership.
        </p>
      </div>

      <Card className="space-y-3">
        <CardTitle>Accessibility</CardTitle>
        <label className="flex items-center justify-between gap-4 text-sm">
          <span className="text-[#94A3B8]">
            Reduce UI motion effects (complements OS reduced-motion preference)
          </span>
          <input
            type="checkbox"
            checked={reducedMotionOverride}
            onChange={(e) => setReducedMotionOverride(e.target.checked)}
            className="h-4 w-4 accent-[#B5F23D]"
          />
        </label>
      </Card>

      <Card className="space-y-3">
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#B5F23D]" />
          Camera & Telemetry Privacy
        </CardTitle>
        <p className="text-xs text-[#94A3B8]">
          Live AI Trainer video streams are processed exclusively inside your local browser memory via WebAssembly/WebGL MediaPipe inference. FitSim AI never records or uploads raw webcam video.
        </p>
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
