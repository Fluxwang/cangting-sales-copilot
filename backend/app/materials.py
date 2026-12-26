from copy import deepcopy
import json
from pathlib import Path
from typing import Any

MATERIALS_FILE = Path(__file__).with_name('materials.json')


class Materials:
    def __init__(self) -> None:
        self.data = json.loads(MATERIALS_FILE.read_text(encoding='utf-8'))
        self.locations: dict[str, dict[str, str]] = {}
        for segment in self.data['recording']['segments']:
            for row in segment['lines']:
                self.add_location(row['id'], 'recording', segment['id'])
        for category, key in [('wechat', 'messages'), ('memo', 'items'), ('card', 'fields'), ('card', 'records'), ('product', 'items')]:
            for row in self.data[category][key]:
                self.add_location(row['id'], category)

    def add_location(self, line_id: str, category: str, segment_id: str | None = None) -> None:
        if line_id in self.locations:
            raise ValueError(f'资料原话编号重复：{line_id}')
        location = {'category': category, 'lineId': line_id}
        if segment_id:
            location['segmentId'] = segment_id
        self.locations[line_id] = location

    def recording(self, assignments: dict[str, str]) -> dict[str, Any]:
        data = deepcopy(self.data['recording'])
        for speaker in data['speakers']:
            speaker['assignedId'] = assignments.get(speaker['id'], speaker['assignedId'])
        return data

    def source(self, line_id: str, assignments: dict[str, str]) -> dict[str, Any]:
        location = self.locations[line_id]
        category = location['category']
        material = self.data[category]
        result: dict[str, Any] = {'id': line_id, 'title': '原话出处', 'audioUrl': None, 'location': location}
        if category == 'recording':
            segment = next(s for s in material['segments'] if s['id'] == location['segmentId'])
            row = next(row for row in segment['lines'] if row['id'] == line_id)
            speaker = next(s for s in material['speakers'] if s['id'] == row['speakerId'])
            assigned_id = assignments.get(speaker['id'], speaker['assignedId'])
            name = next(o['name'] for o in material['speakerOptions'] if o['id'] == assigned_id)
            return dict(result, fileLabel=f"{material['fileName']} · {segment['name']}", time=row['time'],
                        speaker=f"{speaker['code']} · {name}", quote=row['text'], audioUrl=segment['audioUrl'],
                        flag=row.get('correction'))
        if category == 'wechat':
            row = next(row for row in material['messages'] if row['id'] == line_id)
            return dict(result, fileLabel=material['title'], time=row['time'], speaker=row['sender'],
                        quote=row['text'] or row['attachment']['fileName'])
        if category == 'memo':
            row = next(row for row in material['items'] if row['id'] == line_id)
            return dict(result, fileLabel=material['title'], time='12/18 11:58', speaker='林可', quote=row['text'])
        if category == 'product':
            # 产品说明没有注明日期
            row = next(row for row in material['items'] if row['id'] == line_id)
            return dict(result, fileLabel=material['title'], time='', speaker='沧汀内部', quote=row['text'])
        row = next(row for row in material['fields'] + material['records'] if row['id'] == line_id)
        return dict(result, fileLabel=material['title'], time=material['savedAt'], speaker=material['owner'],
                    quote=row.get('text', row.get('value')))

    def reference(self, line_id: str) -> dict[str, str]:
        source = self.source(line_id, {})
        category = source['location']['category']
        label = {
            'recording': f"片段 {source['location'].get('segmentId', '')[-1:]}",
            'wechat': '微信', 'memo': '便签', 'card': '项目卡', 'product': '产品说明',
        }[category]
        return {'id': line_id, 'label': f"↗ {label} {source['time']}".rstrip()}
