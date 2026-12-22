"""Rehearse on a copy, back up, and optionally apply additive SQLite migrations.

Run from backend: .venv/Scripts/python.exe scripts/migrate_sqlite_safely.py fitsim_dev.db --apply
Use a quiet database while verifying row-content preservation. Never stamps legacy files.
"""
import argparse
from contextlib import closing
import datetime
import hashlib
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile


def snapshot(connection, columns=None):
    if columns is None:
        tables = [row[0] for row in connection.execute("SELECT name FROM sqlite_master WHERE type='table' AND name!='alembic_version'")]
        columns = {table: [row[1] for row in connection.execute(f'PRAGMA table_info("{table}")')] for table in tables}
    hashes = {}
    for table, names in columns.items():
        projection = ','.join('"' + name.replace('"', '""') + '"' for name in names)
        digest = hashlib.sha256()
        count = 0
        for row in connection.execute(f'SELECT {projection} FROM "{table}" ORDER BY rowid'):
            digest.update(repr(row).encode('utf-8'))
            count += 1
        hashes[table] = (count, digest.hexdigest())
    return columns, hashes


def verify(path, columns, original):
    with closing(sqlite3.connect(path)) as connection:
        assert connection.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
        assert connection.execute('PRAGMA foreign_key_check').fetchall() == []
        assert snapshot(connection, columns)[1] == original, 'Existing row content changed; investigate before proceeding.'


def restore_drill(backup, destination):
    """Restore only into a new file. Never replace the source or an existing database."""
    with closing(sqlite3.connect(backup.resolve(strict=True).as_uri() + '?mode=ro', uri=True)) as source:
        destination.touch(exist_ok=False)
        columns, original = snapshot(source)
        with closing(sqlite3.connect(destination)) as target:
            source.backup(target)
        verify(destination, columns, original)


def migrate(path):
    env = dict(os.environ, DATABASE_URL='sqlite:///' + path.as_posix())
    for arguments in (['upgrade', 'head'], ['check']):
        subprocess.run([sys.executable, '-m', 'alembic', *arguments], env=env, check=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('database', type=Path)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    source = args.database.resolve(strict=True)
    with tempfile.TemporaryDirectory(prefix='fitsim-migration-') as temporary:
        rehearsal = Path(temporary) / 'rehearsal.db'
        with closing(sqlite3.connect(f'file:{source.as_posix()}?mode=ro', uri=True)) as connection, closing(sqlite3.connect(rehearsal)) as target:
            assert connection.execute("SELECT count(*) FROM sqlite_master WHERE name='alembic_version'").fetchone()[0] == 1, 'Unversioned database: inspect before migration.'
            columns, original = snapshot(connection)
            connection.backup(target)
        verify(rehearsal, columns, original)
        migrate(rehearsal)
        verify(rehearsal, columns, original)
        print('Rehearsal passed; existing column values and row counts preserved.')
        if not args.apply:
            return
        backup = source.with_name(source.stem + '.pre-upgrade-' + datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f') + '.db')
        with closing(sqlite3.connect(source)) as connection, closing(sqlite3.connect(backup)) as target:
            assert snapshot(connection, columns)[1] == original, 'Database changed during rehearsal; retry when quiet.'
            connection.backup(target)
        restore_drill(backup, Path(temporary) / 'verified-restore.db')
        migrate(source)
        verify(source, columns, original)
        print('Applied with all original values preserved. Backup:', backup.name)


if __name__ == '__main__':
    main()
