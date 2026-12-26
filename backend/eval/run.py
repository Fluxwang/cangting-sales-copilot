import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import statistics
from tempfile import TemporaryDirectory
from time import perf_counter

from fastapi.testclient import TestClient

from app.main import create_app
from app.model import build_client
from app.settings import Settings

MODELS = ('openai/gpt-6.2-sol', 'anthropic/claude-sonnet-5.6', 'anthropic/claude-haiku-5.5')
CHECK_URL = '/api/projects/beihui-bridge/check'


def evaluate(settings: Settings, cases: list[dict], runs: int) -> dict:
    rows = []
    with TestClient(create_app(settings)) as client:
        for run in range(1, runs + 1):
            for case in cases:
                client.cookies.clear()
                start = perf_counter()
                response = client.post(CHECK_URL, json={key: case[key] for key in ('route', 'text')})
                elapsed = round((perf_counter() - start) * 1000)
                result = response.json()
                complete = response.is_success and result['status'] == 'complete'
                blocks = {issue['ruleId'] for issue in result.get('issues', []) if issue['level'] == 'block'}
                reminders = {issue['ruleId'] for issue in result.get('issues', []) if issue['level'] == 'reminder'}
                rows.append({
                    'run': run, 'case': case['id'], 'elapsedMs': elapsed, 'completed': complete,
                    'reason': result.get('reason', result.get('detail')),
                    'blockIds': sorted(blocks), 'reminderIds': sorted(reminders),
                    'misses': sorted(set(case['blocks']) - blocks) if complete else [],
                    'falseBlocks': sorted(blocks - set(case['blocks'])) if complete else [],
                    'missedReminders': sorted(set(case.get('reminders', [])) - reminders) if complete else [],
                })
                print(settings.llm_model, run, case['id'], f'{elapsed} ms', '完成' if complete else '未完成', flush=True)

    return {
        'model': settings.llm_model,
        'runs': rows,
        'missedBlockCases': sum(bool(row['misses']) for row in rows),
        'falseBlockCases': sum(bool(row['falseBlocks']) for row in rows),
        'missedReminderCases': sum(bool(row['missedReminders']) for row in rows),
        'incompleteCases': sum(not row['completed'] for row in rows),
        'medianMs': round(statistics.median(row['elapsedMs'] for row in rows)),
    }


def main():
    parser = argparse.ArgumentParser(description='通过页面使用的把关 HTTP 接口评测真实模型')
    parser.add_argument('--models', nargs='+', default=MODELS)
    parser.add_argument('--runs', type=int, default=3)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    if args.runs <= 0:
        parser.error('--runs 需要为正数')
    settings = Settings()
    # deepseek-flash 走 DeepSeek 官方接口，其余走 LLM_*
    providers = {model: 'deepseek' if model == settings.deepseek_model else 'gpt' for model in args.models}
    if any(build_client(settings.model_copy(update={'llm_provider': p})) is None for p in providers.values()):
        parser.error('需要在环境或仓库根目录的 .env 中配置所选模型的 LLM_API_KEY 或 DEEPSEEK_API_KEY')
    cases = json.loads(Path(__file__).with_name('cases.json').read_text(encoding='utf-8'))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    report: dict = {'startedAt': datetime.now(timezone.utc).isoformat(), 'cases': cases, 'models': []}
    with TemporaryDirectory(prefix='lanxi-eval-') as temp:
        for index, model in enumerate(args.models):
            choices = settings.model_copy(update={
                'llm_model': model,
                'llm_provider': providers[model],
                'database_path': Path(temp) / f'model-{index}.sqlite3',
                'site_calls_per_day': len(cases) * args.runs * 2,
            })
            report['models'].append(evaluate(choices, cases, args.runs))
            args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
