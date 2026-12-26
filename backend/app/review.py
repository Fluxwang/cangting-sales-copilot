from dataclasses import dataclass
import re
from typing import Any, Literal

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, ValidationError

from .curated import REMINDERS, RULES, Rule
from .materials import Materials
from .model import ModelCalls
from .prompts import REVIEW

Route = Literal['to_hexu', 'via_hexu', 'direct_yuan']
ROUTES: dict[Route, str] = {
    'to_hexu': '发给贺旭本人（最终读者：贺旭）',
    'via_hexu': '经贺旭转给袁工（最终读者：袁工）',
    'direct_yuan': '直接发给袁工（最终读者：袁工）',
}
KEYWORDS = {
    'company': r'沧\s*汀|滄\s*汀',
    'purchase': r'(?:购机|机器|设备|S2).{0,10}?(?:报\s*价|价\s*格|价\s*单)|(?:沅砺).{0,10}?(?:报\s*价|价\s*单)',
    'inspection': r'病害等级|检测结论|检测报告',
    'entry': r'进场|入场',
    'originals': r'(?:过期|限时|有效期|失效).{0,10}?链接|(?:网盘|分享)链接|链接.{0,10}?(?:过期|失效)',
}


class CheckRequest(BaseModel):
    route: Route
    text: str


class Candidate(BaseModel):
    model_config = ConfigDict(extra='forbid')

    ruleId: str
    quote: str
    reason: str
    replacement: str | None


class Candidates(BaseModel):
    model_config = ConfigDict(extra='forbid')

    issues: list[Candidate]


def validate_text(value: str, limit: int, label: str):
    if not value.strip():
        raise HTTPException(422, f'请输入{label}')
    if len(value) > limit:
        raise HTTPException(422, f'{label}最多 {limit} 字，请缩短后重试')


@dataclass
class ReviewReport:
    status: Literal['complete', 'keywords']
    issues: list[dict[str, Any]]
    reason: str | None = None
    error_status: int = 503
    routing_reminder: dict[str, Any] | None = None

    def to_api(self) -> dict[str, Any]:
        data = {'status': self.status, 'issues': self.issues, 'reason': self.reason}
        if self.routing_reminder:
            data['routingReminder'] = self.routing_reminder
        return data


class Reviewer:
    def __init__(self, materials: Materials, calls: ModelCalls):
        self.materials = materials
        self.calls = calls

    def issue(self, rule: Rule, quote: str, start: int, reason: str, *,
              level: str, basis: str, replacement: str | None = None) -> dict[str, Any]:
        return {
            'ruleId': rule.id, 'quote': quote, 'start': start, 'end': start + len(quote),
            'reason': reason, 'level': level, 'basis': basis, 'replacement': replacement,
            'sources': [self.materials.reference(line_id) for line_id in rule.source_ids],
        }

    def check(self, visitor_id: str, request: CheckRequest) -> ReviewReport:
        text = request.text
        route = request.route
        validate_text(text, self.calls.settings.max_content_length, '外发内容')
        applicable = {} if route == 'to_hexu' else {rule.id: rule for rule in RULES}
        routing_reminder = None
        for reminder in REMINDERS:
            if reminder.id in ('old_price', 'jump') or (route != 'to_hexu' and reminder.id in ('sample', 'brand')):
                applicable[reminder.id] = reminder
            if route == 'direct_yuan' and reminder.id == 'direct':
                opening = re.match(r'[^。！？\n]+[。！？]?', text.lstrip())
                quote = opening[0].rstrip() if opening else text.strip()[:1]
                routing_reminder = self.issue(
                    reminder, quote, len(text) - len(text.lstrip()), reminder.text,
                    level='reminder', basis=reminder.basis,
                )

        keywords = []
        for rule in applicable.values():
            pattern = KEYWORDS.get(rule.id)
            if not pattern:
                continue
            for match in re.finditer(pattern, text, re.IGNORECASE):
                company = rule.id == 'company'
                keywords.append(self.issue(
                    rule, match[0], match.start(), rule.text if company else f'请人工确认：{rule.text}',
                    level='block' if company else 'confirm', basis='red_line' if company else 'keyword',
                ))

        data = {
            'route': ROUTES[route], 'text': text,
            'rules': [
                dict(id=rule.id, text=rule.text, basis=rule.basis, sources=[
                    self.materials.source(line_id, {})['quote'] for line_id in rule.source_ids
                ]) for rule in applicable.values()
            ],
            'keywordMatches': [{'ruleId': item['ruleId'], 'quote': item['quote']} for item in keywords],
        }
        reason = '模型结果未能与原文或适用规则对照'
        error_status = 503
        for attempt in range(2):
            try:
                result = self.calls.complete(visitor_id, 'pre_send_check', REVIEW, data, Candidates)
            except HTTPException as error:
                reason = str(error.detail)
                error_status = error.status_code
                break
            except ValidationError:
                data['retry'] = '上次结构不完整，请只按规定的 JSON 结构回答。'
                continue

            issues = [item for item in keywords if item['level'] == 'block']
            seen = {(item['ruleId'], item['start'], item['end']) for item in issues}
            invalid = False
            for candidate in result.issues:
                rule = applicable.get(candidate.ruleId)
                start = text.find(candidate.quote)
                if (
                    rule is None or not candidate.quote.strip() or start < 0
                    or text.find(candidate.quote, start + 1) >= 0 or not candidate.reason.strip()
                ):
                    invalid = True
                    continue
                identity = (rule.id, start, start + len(candidate.quote))
                if identity in seen:
                    continue
                seen.add(identity)
                found = self.issue(
                    rule, candidate.quote, start, candidate.reason,
                    level='block' if rule.basis == 'red_line' else 'reminder',
                    basis=rule.basis, replacement=candidate.replacement,
                )
                # 关键词已拦下同一处时只留一条：模型给了去掉关键词的改法就用它的，否则保留关键词那条
                same = [item for item in issues if item in keywords and item['ruleId'] == rule.id
                        and item['start'] < found['end'] and found['start'] < item['end']]
                if same:
                    covers = all(found['start'] <= item['start'] and item['end'] <= found['end'] for item in same)
                    fixed = candidate.replacement is not None and not re.search(
                        KEYWORDS[rule.id], candidate.replacement, re.IGNORECASE)
                    if not (covers and fixed):
                        continue
                    issues = [item for item in issues if item not in same]
                issues.append(found)

            if not invalid:
                if routing_reminder:
                    issues.append(routing_reminder)
                return ReviewReport('complete', issues)
            if attempt == 0:
                data['retry'] = '上次有不适用的规则编号，或引用无法唯一定位。请截取更完整的原文并逐条对照。'

        return ReviewReport('keywords', keywords, reason, error_status, routing_reminder)
