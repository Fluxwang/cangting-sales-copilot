from contextlib import contextmanager
import json
import logging
from pathlib import Path
import secrets
import sqlite3
import time
from typing import Any

from fastapi import HTTPException

from .images import Image

log = logging.getLogger(__name__)

COOKIE_NAME = 'lanxi_visitor'
COOKIE_AGE = 60 * 60 * 24 * 365


class Store:
    def __init__(self, path: Path):
        self.path = path

    @contextmanager
    def connect(self):
        db = sqlite3.connect(self.path)
        try:
            db.execute('PRAGMA secure_delete = ON')
            with db:
                yield db
        finally:
            db.close()

    def initialize(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as db:
            db.executescript("""
                PRAGMA journal_mode = WAL;
                CREATE TABLE IF NOT EXISTS visitors (
                    id TEXT PRIMARY KEY,
                    thread_revision INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS changes (
                    visitor_id TEXT NOT NULL,
                    kind TEXT NOT NULL,
                    item_id TEXT NOT NULL,
                    value TEXT NOT NULL,
                    PRIMARY KEY (visitor_id, kind, item_id)
                );
                CREATE TABLE IF NOT EXISTS images (
                    id TEXT PRIMARY KEY,
                    visitor_id TEXT NOT NULL,
                    mime TEXT NOT NULL,
                    data BLOB NOT NULL
                );
                CREATE INDEX IF NOT EXISTS images_visitor ON images(visitor_id);
                CREATE TABLE IF NOT EXISTS model_calls (
                    visitor_id TEXT NOT NULL,
                    called_at REAL NOT NULL
                );
                CREATE INDEX IF NOT EXISTS model_calls_time ON model_calls(called_at);
                CREATE INDEX IF NOT EXISTS model_calls_visitor ON model_calls(visitor_id, called_at);
            """)

    def visitor(self, cookie: str | None) -> tuple[str, bool]:
        with self.connect() as db:
            if cookie and len(cookie) == 43 and db.execute(
                'SELECT 1 FROM visitors WHERE id = ?', (cookie,),
            ).fetchone():
                return cookie, False
            visitor_id = secrets.token_urlsafe(32)
            db.execute('INSERT INTO visitors(id) VALUES (?)', (visitor_id,))
            return visitor_id, True

    def ensure_visitor(self, visitor_id: str):
        with self.connect() as db:
            db.execute('INSERT OR IGNORE INTO visitors(id) VALUES (?)', (visitor_id,))

    def changes(self, visitor_id: str, kind: str) -> dict[str, Any]:
        with self.connect() as db:
            rows = db.execute('SELECT item_id, value FROM changes WHERE visitor_id = ? AND kind = ?', (visitor_id, kind))
            return {item_id: json.loads(value) for item_id, value in rows}

    @staticmethod
    def _put(db: sqlite3.Connection, visitor_id: str, kind: str, item_id: str, value: Any):
        db.execute(
            '''INSERT INTO changes(visitor_id, kind, item_id, value) VALUES (?, ?, ?, ?)
               ON CONFLICT(visitor_id, kind, item_id) DO UPDATE SET value = excluded.value''',
            (visitor_id, kind, item_id, json.dumps(value, ensure_ascii=False)),
        )

    def change(self, visitor_id: str, kind: str, item_id: str, value: Any, default: Any):
        with self.connect() as db:
            if value == default:
                db.execute(
                    'DELETE FROM changes WHERE visitor_id = ? AND kind = ? AND item_id = ?',
                    (visitor_id, kind, item_id),
                )
            else:
                self._put(db, visitor_id, kind, item_id, value)

    def reset(self, visitor_id: str):
        with self.connect() as db:
            db.execute('UPDATE visitors SET thread_revision = thread_revision + 1 WHERE id = ?', (visitor_id,))
            db.execute('DELETE FROM changes WHERE visitor_id = ?', (visitor_id,))
            db.execute('DELETE FROM images WHERE visitor_id = ?', (visitor_id,))
            self._flush_deletions(db)

    def thread(self, visitor_id: str) -> tuple[int, list[dict[str, Any]]]:
        with self.connect() as db:
            revision, value = db.execute(
                """SELECT visitors.thread_revision, changes.value FROM visitors
                   LEFT JOIN changes ON changes.visitor_id = visitors.id AND changes.kind = 'thread'
                   WHERE visitors.id = ?""",
                (visitor_id,),
            ).fetchone()
            return revision, json.loads(value) if value else []

    def save_thread(self, visitor_id: str, revision: int, messages: list[dict[str, Any]],
                    image: tuple[str, Image] | None = None):
        with self.connect() as db:
            updated = db.execute(
                'UPDATE visitors SET thread_revision = thread_revision + 1 WHERE id = ? AND thread_revision = ?',
                (visitor_id, revision),
            )
            if not updated.rowcount:
                raise HTTPException(409, '对话已更新，请重新发送这条问题')
            self._put(db, visitor_id, 'thread', 'messages', messages)
            if image:
                image_id, (mime, data) = image
                db.execute('INSERT INTO images VALUES (?, ?, ?, ?)', (image_id, visitor_id, mime, data))

    def image(self, visitor_id: str, image_id: str) -> Image | None:
        with self.connect() as db:
            row = db.execute(
                'SELECT mime, data FROM images WHERE id = ? AND visitor_id = ?', (image_id, visitor_id),
            ).fetchone()
            return Image(*row) if row else None

    def clear_thread(self, visitor_id: str):
        with self.connect() as db:
            # 版本号加一，让清空前发出、尚未返回的提问不再写回
            db.execute('UPDATE visitors SET thread_revision = thread_revision + 1 WHERE id = ?', (visitor_id,))
            db.execute("DELETE FROM changes WHERE visitor_id = ? AND kind = 'thread'", (visitor_id,))
            db.execute('DELETE FROM images WHERE visitor_id = ?', (visitor_id,))
            self._flush_deletions(db)

    @staticmethod
    def _flush_deletions(db: sqlite3.Connection):
        db.commit()
        # 把清除后的页面写回数据库，并截断可能还留有原图的 WAL。
        busy, _, _ = db.execute('PRAGMA wal_checkpoint(TRUNCATE)').fetchone()
        if busy:
            # 数据已经删除，只是旧页面还没覆盖；下次清空或 SQLite 自动写回时会处理，不向用户报错
            log.warning('有其他连接在读，本次未能截断 WAL')

    def reserve_call(self, visitor_id: str, visitor_limit: int, site_limit: int):
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            now = time.time()
            offset = 8 * 3600
            day_start = (int(now) + offset) // 86400 * 86400 - offset
            visitor_count = db.execute(
                'SELECT COUNT(*) FROM model_calls WHERE visitor_id = ? AND called_at > ?',
                (visitor_id, now - 60),
            ).fetchone()[0]
            if visitor_count >= visitor_limit:
                raise HTTPException(429, '本访客的 AI 调用已达每分钟上限，请稍后再试')
            site_count = db.execute(
                'SELECT COUNT(*) FROM model_calls WHERE called_at >= ?', (day_start,),
            ).fetchone()[0]
            if site_count >= site_limit:
                raise HTTPException(429, '全站 AI 调用已达今日上限，请明天再试')
            db.execute('DELETE FROM model_calls WHERE called_at < ?', (min(day_start, now - 60),))
            db.execute('INSERT INTO model_calls VALUES (?, ?)', (visitor_id, now))
