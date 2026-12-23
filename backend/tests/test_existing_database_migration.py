"""Rehearse an upgrade against a copy; never mutate a developer database."""
import os
import sqlite3
import subprocess
import sys
from contextlib import closing
from pathlib import Path

import pytest

from scripts.migrate_sqlite_safely import restore_drill, snapshot, verify


def test_alembic_passes_percent_escapes_to_sqlalchemy(tmp_path):
    # ConfigParser must pass the escape through; SQLAlchemy decodes it once.
    target = tmp_path / 'test@literal.db'
    env = dict(os.environ, DATABASE_URL=f'sqlite:///{tmp_path.as_posix()}/test%40literal.db')
    subprocess.run(
        [sys.executable, '-m', 'alembic', 'upgrade', 'head'],
        cwd=Path(__file__).resolve().parents[1], env=env, check=True,
    )
    assert target.is_file()
    with closing(sqlite3.connect(target)) as db:
        assert db.execute('SELECT version_num FROM alembic_version').fetchone()


def test_offline_postgresql_ddl_has_constraints_and_no_credentials():
    # Generate SQL only. No PostgreSQL server or saved credentials are used.
    import secrets
    credential = secrets.token_hex(12)
    env = dict(os.environ, DATABASE_URL=f'postgresql+psycopg://postgres:{credential}%40@localhost/unused')
    result = subprocess.run(
        [sys.executable, '-m', 'alembic', 'upgrade', 'head', '--sql'],
        cwd=Path(__file__).resolve().parents[1], env=env, check=True, capture_output=True, text=True,
    )
    assert credential not in result.stdout + result.stderr
    assert 'CREATE UNIQUE INDEX ix_personal_records_user_ex' in result.stdout
    assert 'CREATE TABLE journal_entries' in result.stdout


def test_existing_database_upgrade(tmp_path):
    source = Path(__file__).resolve().parents[1] / 'fitsim_dev.db'
    if not source.exists():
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


@pytest.mark.parametrize('has_empty_version_table', [False, True])
def test_optimized_python_refuses_unversioned_database(tmp_path, has_empty_version_table):
    source = tmp_path / 'legacy #1.db'
    with closing(sqlite3.connect(source)) as db:
        db.execute("CREATE TABLE history(note TEXT)")
        db.execute("INSERT INTO history VALUES ('keep')")
        if has_empty_version_table:
            db.execute("CREATE TABLE alembic_version(version_num TEXT)")
        db.commit()
    before = source.read_bytes()
    result = subprocess.run(
        [sys.executable, '-O', 'scripts/migrate_sqlite_safely.py', str(source), '--apply'],
        cwd=Path(__file__).resolve().parents[1], capture_output=True, text=True,
    )
    assert result.returncode != 0 and 'Unversioned database' in result.stderr
    assert source.read_bytes() == before
    assert not list(tmp_path.glob('*.pre-upgrade-*.db'))


def test_verification_detects_changed_values_and_orphans(tmp_path):
    database = tmp_path / 'verify #1.db'
    with closing(sqlite3.connect(database)) as db:
        db.executescript("""
            PRAGMA foreign_keys=OFF;
            CREATE TABLE owners(id INTEGER PRIMARY KEY);
            INSERT INTO owners VALUES (1);
            CREATE TABLE "set""history"(owner INTEGER REFERENCES owners(id), reps INTEGER);
            INSERT INTO "set""history" VALUES (1, 10);
        """)
        columns, original = snapshot(db)
        verify(database, columns, original)
        db.execute('UPDATE "set""history" SET reps=11')
        db.commit()
        with pytest.raises(RuntimeError, match='row content changed'):
            verify(database, columns, original)
        db.execute('DELETE FROM owners')
        db.commit()
        with pytest.raises(RuntimeError, match='foreign key check failed'):
            verify(database, columns, original)


def test_safely_upgrade_disposable_versioned_copy(tmp_path):
    root = Path(__file__).resolve().parents[1]
    source = tmp_path / 'disposable.db'
    env = dict(os.environ, DATABASE_URL=f'sqlite:///{source.as_posix()}')
    subprocess.run([sys.executable, '-m', 'alembic', 'upgrade', '0003_timed_sets'], cwd=root, env=env, check=True)
    subprocess.run([sys.executable, 'scripts/migrate_sqlite_safely.py', str(source), '--apply'], cwd=root, env=env, check=True)
    backup, = tmp_path.glob('*.pre-upgrade-*.db')
    for path, version in [(backup, '0003_timed_sets'), (source, '0004_journal')]:
        with closing(sqlite3.connect(path)) as db:
            assert db.execute('SELECT version_num FROM alembic_version').fetchone() == (version,)
