'use client';

import { useRef } from 'react';
import { useRoutine } from '@/lib/routine/useRoutine';
import { exportBackup, exportCsv, importBackupFile, toggleAutoBackup, useAutoBackupOn } from './dataTools';

/**
 * Export Backup, Export CSV, Auto-Backup and Import Backup (the tracker's
 * data buttons, in its order and markup). The file formats are
 * lib/training/backup.ts and csv.ts, unchanged, so old files still import.
 *
 * Auto-backup keeps writing while the lifter moves between app pages; a
 * reload turns it off (a file handle can't be saved).
 */
export function BackupButtons() {
  const autoBackupOn = useAutoBackupOn();
  const routine = useRoutine();
  const importInput = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className="reset-btn" onClick={exportBackup}>
        Export Backup
      </button>
      <button className="reset-btn" onClick={exportCsv}>
        Export CSV
      </button>
      <button className={autoBackupOn ? 'reset-btn active-toggle' : 'reset-btn'} id="autoBackupBtn" onClick={toggleAutoBackup}>
        {autoBackupOn ? 'Auto-Backup: On' : 'Enable Auto-Backup'}
      </button>
      <button className="reset-btn" onClick={() => importInput.current?.click()}>
        Import Backup
      </button>
      <input
        ref={importInput}
        type="file"
        id="importFileInput"
        aria-label="Backup file to import"
        accept="application/json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ''; // so choosing the same file again still counts
          void importBackupFile(file, routine);
        }}
      />
    </>
  );
}
