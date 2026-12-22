"""Rehearse an upgrade against a copy; never mutate a developer database."""
import os
import sqlite3
import subprocess
import sys
from pathlib import Path


def test_existing_database_upgrade(tmp_path):
    source = Path(__file__).resolve().parents[1] / 'fitsim_dev.db'
    if not source.exists():
        import pytest
        pytest.skip('No existing developer database')
    target = tmp_path / 'rehearsal.db'
    with sqlite3.connect(f'file:{source.as_posix()}?mode=ro', uri=True) as original, sqlite3.connect(target) as copy:
        original.backup(copy)
        tables = [r[0] for r in copy.execute("SELECT name FROM sqlite_master WHERE type='table' AND name!='alembic_version'")]
        counts = {t: copy.execute(f'SELECT count(*) FROM "{t}"').fetchone()[0] for t in tables}
        assert copy.execute('PRAGMA foreign_key_check').fetchall() == []
    env = dict(os.environ, DATABASE_URL=f'sqlite:///{target.as_posix()}')
    for command in (['upgrade', 'head'], ['check']):
        result = subprocess.run([sys.executable, '-m', 'alembic', *command], env=env, capture_output=True, text=True)
        assert result.returncode == 0, result.stdout + result.stderr
    with sqlite3.connect(target) as copy:
        assert copy.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
        assert copy.execute('PRAGMA foreign_key_check').fetchall() == []
        assert counts == {t: copy.execute(f'SELECT count(*) FROM "{t}"').fetchone()[0] for t in tables}


def test_backup_restore_does_not_overwrite(tmp_path):
    from contextlib import closing
    import pytest
    from scripts.migrate_sqlite_safely import restore_drill
    source, restored = tmp_path / "backup.db", tmp_path / "restore.db"
    with closing(sqlite3.connect(source)) as db:
        db.execute("CREATE TABLE history(id INTEGER PRIMARY KEY, note TEXT)")
        db.execute("INSERT INTO history VALUES(1, 'retained')")
        db.commit()
    restore_drill(source, restored)
    with closing(sqlite3.connect(restored)) as db:
        assert db.execute("SELECT * FROM history").fetchall() == [(1,'retained')]
    with pytest.raises(FileExistsError):
        restore_drill(source, restored)
