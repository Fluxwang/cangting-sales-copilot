from fastapi.testclient import TestClient

from app.main import create_app
from app.settings import Settings


def test_serves_frontend_and_api_on_one_address(tmp_path):
    frontend = tmp_path / 'dist'
    (frontend / 'assets').mkdir(parents=True)
    (frontend / 'index.html').write_text('<title>澜析</title>', encoding='utf-8')
    (frontend / 'assets' / 'app.js').write_text('void 0')
    settings = Settings(database_path=tmp_path / 'demo.sqlite3', frontend_dir=frontend)

    with TestClient(create_app(settings)) as client:
        for path in ('/', '/projects/beihui-bridge/materials/card'):
            assert client.get(path).text == '<title>澜析</title>'
        assert client.get('/assets/app.js').text == 'void 0'
        assert client.get('/assets/missing.js').status_code == 404
        assert client.get('/api/health').json() == {'status': 'ok'}
        assert client.get('/api/me').json() == {'name': '林可', 'role': '销售'}
        assert client.get('/api/projects').json() == [{
            'id': 'beihui-bridge', 'name': '北洄河桥梁巡查', 'peopleCount': 3,
            'materialCount': 4, 'materialsAsOf': '2026-12-18T14:09:00+08:00',
        }]
        for method in ('GET', 'POST'):
            missing = client.request(method, '/api/missing')
            assert missing.status_code == 404
            assert missing.json() == {'detail': '接口不存在'}
