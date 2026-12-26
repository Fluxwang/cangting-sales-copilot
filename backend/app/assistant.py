import re
from typing import Any, Callable
from uuid import uuid4

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, ValidationError

from .curated import RULES
from .materials import Materials
from .model import ModelCalls
from .prompts import ANSWER, DRAFT
from .review import CheckRequest, ROUTES, Route, Reviewer, validate_text
from .store import Store


class DraftRequest(BaseModel):
    route: Route
    purpose: str


class Question(BaseModel):
    text: str


class DraftText(BaseModel):
    model_config = ConfigDict(extra='forbid')

    text: str


class Answer(BaseModel):
    model_config = ConfigDict(extra='forbid')

    answer: str
    sourceIds: list[str]


# 提示词格式示例里的占位字样，模型偶尔会抄成 [原话编号] 或 [原话编号 wx-1349]
PLACEHOLDER = re.compile(r'[\[【]\s*原话编号\s*[\]】]|(?<=[\[【])\s*原话编号[\s:：]*')


class Assistant:
    def __init__(self, materials: Materials, store: Store, calls: ModelCalls, reviewer: Reviewer,
                 progress: Callable[[str], dict[str, Any]]):
        self.materials = materials
        self.store = store
        self.calls = calls
        self.reviewer = reviewer
        self.progress = progress

    def context(self, visitor_id: str) -> dict[str, Any]:
        assignments = self.store.changes(visitor_id, 'speaker')
        return {
            'recording': self.materials.recording(assignments),
            **{category: data for category, data in self.materials.data.items() if category != 'recording'},
        }

    def draft(self, visitor_id: str, request: DraftRequest):
        limit = self.calls.settings.max_content_length
        validate_text(request.purpose, limit, '沟通目的')
        try:
            draft_text = self.calls.complete(
                visitor_id, 'outbound_draft', DRAFT,
                dict(route=ROUTES[request.route], purpose=request.purpose, materials=self.context(visitor_id)),
                DraftText,
            ).text.strip()
        except ValidationError as error:
            raise HTTPException(503, 'AI 起草结果无效，请重试') from error
        except HTTPException as error:
            if error.status_code == 429:
                raise
            raise HTTPException(error.status_code, f'起草未完成：{error.detail}') from error
        if not draft_text or len(draft_text) > limit:
            raise HTTPException(503, 'AI 起草结果为空或超过长度上限，请重试')
        check = self.reviewer.check(visitor_id, CheckRequest(route=request.route, text=draft_text))
        if request.route != 'to_hexu':
            if check.status != 'complete':
                raise HTTPException(check.error_status, f'起草内容的语义检查未完成：{check.reason}')
            if any(item['ruleId'] in ('company', 'purchase') for item in check.issues):
                raise HTTPException(503, '起草内容与最终读者要求冲突，请调整沟通目的后重试')
        return {'text': draft_text, 'check': check.to_api()}

    def ask(self, visitor_id: str, question: Question):
        validate_text(question.text, self.calls.settings.max_content_length, '问题')
        revision, history = self.store.thread(visitor_id)
        assignments = self.store.changes(visitor_id, 'speaker')
        # 提出人从原话推出，跟随访客修正过的说话人
        red_lines = [dict(
            text=rule.text, sourceIds=rule.source_ids,
            saidBy=list(dict.fromkeys(self.materials.source(i, assignments)['speaker'] for i in rule.source_ids)),
        ) for rule in RULES]
        try:
            answer = self.calls.complete(
                visitor_id, 'grounded_answer', ANSWER,
                dict(
                    question=question.text, history=history[-20:], materials=self.context(visitor_id),
                    redLines=red_lines, **self.progress(visitor_id),
                ),
                Answer,
            )
        except ValidationError as error:
            raise HTTPException(503, 'AI 回答格式有误，请重试') from error
        text = PLACEHOLDER.sub('', answer.answer).strip()
        # 正文里引用了却漏列的编号也要带上出处，界面才点得开
        inline = [line_id for group in re.findall(r'[\[【]([^\]】]*)[\]】]', text) for line_id in re.split(r'[\s,，、;；]+', group)]
        valid = dict.fromkeys(line_id for line_id in [*answer.sourceIds, *inline] if line_id in self.materials.locations)
        sources = [self.materials.reference(line_id) for line_id in valid] if text else []
        added = [
            dict(id=uuid4().hex, role='user', text=question.text, sources=[]),
            dict(id=uuid4().hex, role='assistant', text=text if sources else '资料中没有找到依据', sources=sources),
        ]
        self.store.save_thread(visitor_id, revision, history + added)
        return {'messages': added}
