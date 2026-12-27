from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException as StarletteHTTPException

from .assistant import Assistant, DraftRequest, Question
from .curated import build_curated
from .images import decode_image
from .materials import Materials
from .model import ModelCalls, ModelClient
from .review import CheckRequest, Reviewer
from .settings import Settings
from .store import COOKIE_AGE, COOKIE_NAME, Store


class CurrentUser(BaseModel):
    name: str
    role: str


class Project(BaseModel):
    id: str
    name: str
    peopleCount: int
    materialCount: int
    materialsAsOf: str


class TodoUpdate(BaseModel):
    done: bool


class LeadUpdate(BaseModel):
    marked: bool


class SpeakerUpdate(BaseModel):
    assignedId: str


PROJECT_ID = 'beihui-bridge'
MATERIALS_AS_OF = '2026-12-18T14:09:00+08:00'


def create_app(settings: Settings | None = None, model: ModelClient | None = None) -> FastAPI:
    settings = settings or Settings()
    frontend_dir = settings.frontend_dir
    materials = Materials()
    follow_up, todos, drafts, people, red_lines, card_updates = build_curated(materials)
    store = Store(settings.database_path)
    calls = ModelCalls(store, settings, model)
    reviewer = Reviewer(materials, calls)

    def visitor_follow_up(visitor_id: str):
        marked = store.changes(visitor_id, 'lead')
        return dict(follow_up, leads=[dict(lead, marked=marked.get(lead['id'], lead['marked'])) for lead in follow_up['leads']])

    def visitor_todos(visitor_id: str):
        done = store.changes(visitor_id, 'todo')
        return [
            dict(group, items=[dict(item, done=done.get(item['id'], item['done'])) for item in group['items']])
            for group in todos
        ]

    def progress(visitor_id: str):
        return dict(todos=visitor_todos(visitor_id), leads=visitor_follow_up(visitor_id)['leads'])

    assistant = Assistant(materials, store, calls, reviewer, progress)

    def require_project(project_id: str):
        if project_id != PROJECT_ID:
            raise HTTPException(404, '项目不存在')

    def set_visitor_cookie(request: Request, response: Response, visitor_id: str):
        response.set_cookie(COOKIE_NAME, visitor_id, max_age=COOKIE_AGE, httponly=True,
                            secure=settings.secure_cookie or request.url.scheme == 'https', samesite='lax')

    async def visitor(request: Request):
        visitor_id, is_new = await run_in_threadpool(store.visitor, request.cookies.get(COOKIE_NAME))
        request.state.visitor_id = visitor_id
        request.state.new_visitor = is_new
        return visitor_id

    def assignments(visitor_id: str):
        return store.changes(visitor_id, 'speaker')

    def speakers_confirmed(visitor_id: str) -> bool:
        return bool(store.changes(visitor_id, 'recording').get('speakersConfirmed', False))

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        store.initialize()
        yield

    api = FastAPI(title='澜析 API', docs_url=None, redoc_url=None)
    app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)

    @api.middleware('http')
    async def visitor_cookie(request: Request, call_next):
        response = await call_next(request)
        if getattr(request.state, 'new_visitor', False):
            set_visitor_cookie(request, response, request.state.visitor_id)
        response.headers['Cache-Control'] = 'no-store'
        return response

    @api.exception_handler(RequestValidationError)
    async def validation_error(_: Request, error: RequestValidationError):
        return JSONResponse({'detail': '请求格式有误，请检查输入后重试'}, status_code=422)

    @api.exception_handler(Exception)
    async def unexpected_error(_: Request, error: Exception):
        return JSONResponse({'detail': '服务暂时无法处理请求，请稍后重试'}, status_code=500,
                            headers={'Cache-Control': 'no-store'})

    @api.exception_handler(StarletteHTTPException)
    async def api_error(_: Request, error: StarletteHTTPException) -> JSONResponse:
        detail = error.detail
        if error.status_code == 404 and detail == 'Not Found':
            detail = '接口不存在'
        if error.status_code == 405:
            detail = '接口不支持该请求方法'
        return JSONResponse({'detail': detail}, status_code=error.status_code, headers=error.headers)

    @api.get('/health')
    def health() -> dict[str, str]:
        with store.connect() as db:
            db.execute('SELECT id FROM visitors LIMIT 1').fetchone()
        return {'status': 'ok'}

    @api.get('/me')
    def me(_: str = Depends(visitor)) -> CurrentUser:
        return CurrentUser(name='林可', role='销售')

    @api.get('/projects')
    def projects() -> list[Project]:
        return [Project(
            id=PROJECT_ID, name='北洄河桥梁巡查', peopleCount=3, materialCount=len(materials.data),
            materialsAsOf=MATERIALS_AS_OF,
        )]

    @api.get('/projects/{project_id}/materials')
    def material_list(project_id: str):
        require_project(project_id)
        return [{'category': category, 'count': 1} for category in materials.data]

    @api.get('/projects/{project_id}/materials/{category}')
    def material(project_id: str, category: str, visitor_id: str = Depends(visitor)):
        require_project(project_id)
        if category not in materials.data:
            raise HTTPException(404, '资料不存在')
        if category == 'recording':
            return dict(materials.recording(assignments(visitor_id)), speakersConfirmed=speakers_confirmed(visitor_id))
        if category == 'card':
            return dict(materials.data[category], updates=card_updates)
        return materials.data[category]

    @api.get('/sources/{line_id}')
    def source(line_id: str, visitor_id: str = Depends(visitor)):
        if line_id not in materials.locations:
            raise HTTPException(404, '原话不存在')
        return materials.source(line_id, assignments(visitor_id))

    @api.get('/projects/{project_id}/follow-up')
    def get_follow_up(project_id: str, visitor_id: str = Depends(visitor)):
        require_project(project_id)
        return visitor_follow_up(visitor_id)

    @api.get('/projects/{project_id}/todos')
    def get_todos(project_id: str, visitor_id: str = Depends(visitor)):
        require_project(project_id)
        return visitor_todos(visitor_id)

    @api.get('/projects/{project_id}/people')
    def get_people(project_id: str):
        require_project(project_id)
        return people

    @api.get('/projects/{project_id}/red-lines')
    def get_red_lines(project_id: str):
        require_project(project_id)
        return red_lines

    @api.get('/drafts/{draft_id}')
    def get_draft(draft_id: str):
        if draft_id not in drafts:
            raise HTTPException(404, '草稿不存在')
        return drafts[draft_id]

    @api.patch('/projects/{project_id}/todos/{todo_id}')
    def update_todo(project_id: str, todo_id: str, body: TodoUpdate, visitor_id: str = Depends(visitor)):
        require_project(project_id)
        todo = next((item for group in todos for item in group['items'] if item['id'] == todo_id), None)
        if todo is None:
            raise HTTPException(404, '待办不存在')
        store.change(visitor_id, 'todo', todo_id, body.done, todo['done'])
        return dict(todo, done=body.done)

    @api.patch('/projects/{project_id}/leads/{lead_id}')
    def update_lead(project_id: str, lead_id: str, body: LeadUpdate, visitor_id: str = Depends(visitor)):
        require_project(project_id)
        lead = next((lead for lead in follow_up['leads'] if lead['id'] == lead_id), None)
        if lead is None:
            raise HTTPException(404, '线索不存在')
        store.change(visitor_id, 'lead', lead_id, body.marked, lead['marked'])
        return dict(lead, marked=body.marked)

    @api.post('/projects/{project_id}/materials/recording/speakers/confirm')
    def confirm_speakers(project_id: str, visitor_id: str = Depends(visitor)):
        require_project(project_id)
        store.change(visitor_id, 'recording', 'speakersConfirmed', True, False)
        return {'speakersConfirmed': True}

    @api.patch('/projects/{project_id}/materials/recording/speakers/{speaker_id}')
    def update_speaker(project_id: str, speaker_id: str, body: SpeakerUpdate, visitor_id: str = Depends(visitor)):
        require_project(project_id)
        recording = materials.data['recording']
        speaker = next((speaker for speaker in recording['speakers'] if speaker['id'] == speaker_id), None)
        if speaker is None:
            raise HTTPException(404, '说话人不存在')
        if body.assignedId not in {option['id'] for option in recording['speakerOptions']}:
            raise HTTPException(422, '请选择列表中的说话人')
        store.change(visitor_id, 'speaker', speaker_id, body.assignedId, speaker['assignedId'])
        return dict(speaker, assignedId=body.assignedId)

    @api.post('/demo/reset')
    def reset(visitor_id: str = Depends(visitor)):
        store.reset(visitor_id)
        return {'status': 'ok'}

    @api.post('/projects/{project_id}/check')
    def check(project_id: str, body: CheckRequest, visitor_id: str = Depends(visitor)):
        require_project(project_id)
        return reviewer.check(visitor_id, body).to_api()

    @api.post('/projects/{project_id}/draft')
    def draft(project_id: str, body: DraftRequest, visitor_id: str = Depends(visitor)):
        require_project(project_id)
        return assistant.draft(visitor_id, body)

    @api.get('/projects/{project_id}/assistant/thread')
    def thread(project_id: str, visitor_id: str = Depends(visitor)):
        require_project(project_id)
        _, messages = store.thread(visitor_id)
        return {'messages': messages}

    @api.get('/assistant/images/{image_id}')
    def image(image_id: str, visitor_id: str = Depends(visitor)):
        found = store.image(visitor_id, image_id)
        if found is None:
            raise HTTPException(404, '图片不存在')
        return Response(found.data, media_type=found.mime, headers={'X-Content-Type-Options': 'nosniff'})

    @api.delete('/projects/{project_id}/assistant/thread')
    def clear_thread(project_id: str, visitor_id: str = Depends(visitor)):
        require_project(project_id)
        store.clear_thread(visitor_id)
        return {'messages': []}

    @api.post('/projects/{project_id}/assistant/messages')
    def message(project_id: str, body: Question, visitor_id: str = Depends(visitor)):
        require_project(project_id)
        return assistant.ask(visitor_id, body.text, decode_image(body.image) if body.image else None)

    @app.api_route('/api', methods=['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'], include_in_schema=False)
    def api_root():
        raise HTTPException(404, '接口不存在')

    app.mount('/api', api)
    # 飞书机器人复用同一套问答
    app.state.assistant, app.state.store, app.state.materials = assistant, store, materials
    if (frontend_dir / 'assets').is_dir():
        app.mount('/assets', StaticFiles(directory=frontend_dir / 'assets'))

    @app.api_route('/{path:path}', methods=['GET', 'HEAD'], include_in_schema=False)
    def frontend(path: str, request: Request) -> FileResponse:
        if path == 'assets' or path.startswith('assets/'):
            raise HTTPException(404, '静态文件不存在')
        index = frontend_dir / 'index.html'
        if not index.is_file():
            raise HTTPException(404, '前端尚未构建，请使用 Vite 开发服务')
        response = FileResponse(index, media_type='text/html', headers={'Cache-Control': 'no-cache'})
        visitor_id, is_new = store.visitor(request.cookies.get(COOKIE_NAME))
        if is_new:
            set_visitor_cookie(request, response, visitor_id)
        return response

    return app


app = create_app()
