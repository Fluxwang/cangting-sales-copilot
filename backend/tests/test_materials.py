from fastapi.testclient import TestClient

from app.main import create_app
from app.settings import Settings

PROJECT = '/api/projects/beihui-bridge'


def test_complete_materials_and_sources(tmp_path):
    settings = Settings(database_path=tmp_path / 'demo.sqlite3')
    with TestClient(create_app(settings)) as client:
        categories = client.get(f'{PROJECT}/materials').json()
        assert [category['category'] for category in categories] == [
            'recording', 'wechat', 'memo', 'card', 'product',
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

        product = client.get(f'{PROJECT}/materials/product').json()
        assert len(product['items']) == 5

        rows = [
            (row, 'recording', segment['id'])
            for segment in recording['segments'] for row in segment['lines']
        ] + [(row, 'wechat', None) for row in wechat['messages']] + [
            (row, 'memo', None) for row in memo['items']
        ] + [(row, 'card', None) for row in card['fields'] + card['records']] + [
            (row, 'product', None) for row in product['items']
        ]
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


def test_curated_red_lines_and_drafts_match_source_and_recipient(tmp_path):
    settings = Settings(database_path=tmp_path / 'demo.sqlite3')
    with TestClient(create_app(settings)) as client:
        rules = client.get(f'{PROJECT}/red-lines').json()
        assert {rule['id']: [source['id'] for source in rule['sources']] for rule in rules} == {
            'company': ['wx-1349'],
            'purchase': ['wx-1352'],
            'inspection': ['rec1-0234', 'rec2-0133'],
            'entry': ['rec2-0038'],
            'originals': ['rec1-0223', 'rec1-0234'],
        }
        board = client.get(f'{PROJECT}/people').json()
        assert [person['name'] for person in board['people']] == ['袁工', '贺旭', '许嘉禾']
        assert [person['route'] for person in board['people']] == ['direct_yuan', 'to_hexu', None]
        assert board['people'][0]['redLines'] == rules
        sample = client.get('/api/drafts/sample').json()
        purchase = client.get('/api/drafts/s2-quote').json()
        assert sample['route'] == 'via_hexu' and '样例' in sample['content']
        assert '购机' not in sample['content'] and '沧汀' not in sample['content']
        assert purchase['route'] == 'to_hexu' and '购机报价' in purchase['content']
        assert client.get('/api/drafts/pricing').json()['route'] is None
        context = client.get('/api/drafts/rnd').json()['context']
        assert [item['source']['id'] for item in context] == ['memo-3', 'wx-1409']
