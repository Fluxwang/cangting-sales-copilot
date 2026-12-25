from argparse import ArgumentParser

import uvicorn


if __name__ == '__main__':
    parser = ArgumentParser(prog='python -m backend')
    parser.add_argument('--reload', action='store_true', help='修改 Python 代码后自动重启服务')
    args = parser.parse_args()

    uvicorn.run('backend.app.main:app', host='127.0.0.1', port=8000, reload=args.reload)
