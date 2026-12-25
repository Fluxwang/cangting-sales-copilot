from fastapi.testclient import TestClient

from app.main import create_app
from app.settings import Settings

PROJECT = '/api/projects/beihui-bridge'


def test_visitor_changes_are_isolated_and_reset(tmp_path):
    settings = Settings(database_path=tmp_path / 'visitors.sqlite3')
    app = create_app(settings)
    with TestClient(app, base_url='https://lanxi.test') as visitor, TestClient(app, base_url='https://lanxi.test') as other:
        response = visitor.get('/api/me')
        cookie = response.headers['set-cookie'].lower()
        assert all(option in cookie for option in ('httponly', 'secure', 'samesite=lax'))
        other.get('/api/me')
        assert visitor.get(f'{PROJECT}/materials/recording').json()['speakersConfirmed'] is False
        confirm = visitor.post(f'{PROJECT}/materials/recording/speakers/confirm')
        assert confirm.status_code == 200
        assert confirm.json() == {'speakersConfirmed': True}
        assert visitor.get(f'{PROJECT}/materials/recording').json()['speakersConfirmed'] is True
        assert other.get(f'{PROJECT}/materials/recording').json()['speakersConfirmed'] is False
        assert visitor.post('/api/projects/missing/materials/recording/speakers/confirm').status_code == 404
        assert visitor.patch(f'{PROJECT}/todos/td1', json={'done': True}).json()['done'] is True
        assert visitor.patch(f'{PROJECT}/leads/l1', json={'marked': True}).json()['marked'] is True
        assert visitor.patch(f'{PROJECT}/materials/recording/speakers/sp2', json={'assignedId': 'hexu'}).json()['assignedId'] == 'hexu'
        assert visitor.get(f'{PROJECT}/todos').json()[0]['items'][0]['done'] is True
        assert visitor.get(f'{PROJECT}/follow-up').json()['leads'][0]['marked'] is True
        assert visitor.get('/api/sources/rec2-0038').json()['speaker'] == '2号 · 贺旭'
        assert other.get(f'{PROJECT}/todos').json()[0]['items'][0]['done'] is False
        assert other.get('/api/sources/rec2-0038').json()['speaker'] == '2号 · 袁工'
        assert visitor.patch(f'{PROJECT}/todos/td1', json={'done': False}).json()['done'] is False
        visitor.patch(f'{PROJECT}/todos/td1', json={'done': True})
        assert visitor.post('/api/demo/reset').status_code == 200
        assert visitor.get(f'{PROJECT}/tools').status_code == 404
        assert visitor.get(f'{PROJECT}/todos').json()[0]['items'][0]['done'] is False
        assert visitor.get(f'{PROJECT}/follow-up').json()['leads'][0]['marked'] is False
        assert visitor.get('/api/sources/rec2-0038').json()['speaker'] == '2号 · 袁工'
        assert visitor.get(f'{PROJECT}/materials/recording').json()['speakersConfirmed'] is False
