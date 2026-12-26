from pathlib import Path


def _load(name: str) -> str:
    return Path(__file__).with_name(f'{name}.md').read_text(encoding='utf-8').strip()


REVIEW = _load('review')
DRAFT = _load('draft')
ANSWER = _load('answer')
IMAGE = _load('image')
