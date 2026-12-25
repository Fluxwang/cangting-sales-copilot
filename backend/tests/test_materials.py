from fastapi.testclient import TestClient

from app.main import create_app
from app.settings import Settings

PROJECT = '/api/projects/beihui-bridge'


def test_complete_materials_and_sources(tmp_path):
    settings = Settings(database_path=tmp_path / 'demo.sqlite3')
    with TestClient(create_app(settings)) as client:
        categories = client.get(f'{PROJECT}/materials').json()
        assert [category['category'] for category in categories] == [
            'recording', 'wechat', 'memo', 'card',
        ]
        recording = client.get(f'{PROJECT}/materials/recording').json()
        assert [len(segment['lines']) for segment in recording['segments']] == [20, 14]
        wechat = client.get(f'{PROJECT}/materials/wechat').json()
        assert len(wechat['messages']) == 6
        assert wechat['messages'][4]['text'].endswith('标准包报？')
        memo = client.get(f'{PROJECT}/materials/memo').json()
        assert len(memo['items']) == 7
        card = client.get(f'{PROJECT}/materials/card').json()
        assert next(field for field in card['fields'] if field['label'] == '预估金额')['value'] == '6.8 万元'

        rows = [
            (row, 'recording', segment['id'])
            for segment in recording['segments'] for row in segment['lines']
        ] + [(row, 'wechat', None) for row in wechat['messages']] + [
            (row, 'memo', None) for row in memo['items']
        ] + [(row, 'card', None) for row in card['fields'] + card['records']]
        assert len({row['id'] for row, _, _ in rows}) == len(rows)
        for row, category, segment in rows:
            response = client.get(f"/api/sources/{row['id']}")
            assert response.status_code == 200
            source = response.json()
            assert source['location']['category'] == category
            assert source['location']['lineId'] == row['id']
            assert source['location'].get('segmentId') == segment
            assert source['quote'] == (row.get('text') or row.get('value') or row['attachment']['fileName'])

        assert '王桐桥' in client.get('/api/sources/rec1-0046').json()['quote']
        assert '沧停' in client.get('/api/sources/rec1-0022').json()['quote']
        assert client.get('/api/sources/rec1-0223').json()['speaker'] == '4号 · 许嘉禾'
        assert client.get('/api/sources/rec1-0234').json()['speaker'] == '2号 · 袁工'
        assert client.get('/api/sources/not-a-source').status_code == 404
