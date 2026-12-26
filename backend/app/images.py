import base64
import binascii
import re
from typing import NamedTuple

from fastapi import HTTPException

MAX_IMAGE_BYTES = 8 * 1024 * 1024
DATA_URL = re.compile(r'data:image/[\w.+-]+;base64,')


class Image(NamedTuple):
    mime: str
    data: bytes

    def data_url(self) -> str:
        return f'data:{self.mime};base64,{base64.b64encode(self.data).decode()}'


def read_image(data: bytes) -> Image:
    """按文件头判断格式，不信任上传方声明的类型。"""
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(413, '图片最大 8 MB，请压缩后重试')
    if data.startswith(b'\xff\xd8\xff'):
        return Image('image/jpeg', data)
    if data.startswith(b'\x89PNG\r\n\x1a\n'):
        return Image('image/png', data)
    if data[:4] == b'RIFF' and data[8:12] == b'WEBP':
        return Image('image/webp', data)
    raise HTTPException(422, '只支持 JPG、PNG、WebP 图片')


def decode_image(data_url: str) -> Image:
    prefix = DATA_URL.match(data_url)
    if not prefix:
        raise HTTPException(422, '图片格式有误，请重新选择')
    if len(data_url) > MAX_IMAGE_BYTES * 4 // 3 + 200:
        raise HTTPException(413, '图片最大 8 MB，请压缩后重试')
    try:
        return read_image(base64.b64decode(data_url[prefix.end():], validate=True))
    except binascii.Error as error:
        raise HTTPException(422, '图片格式有误，请重新选择') from error
