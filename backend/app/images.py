import base64
from io import BytesIO
import re
from struct import error as StructError
from typing import NamedTuple

from fastapi import HTTPException
from PIL import Image as PILImage

MAX_IMAGE_BYTES = 8 * 1024 * 1024
MAX_IMAGE_PIXELS = 40_000_000
DATA_URL = re.compile(r'data:image/[\w.+-]+;base64,')
PNG_END = b'\x00\x00\x00\x00IEND\xaeB`\x82'


class Image(NamedTuple):
    mime: str
    data: bytes

    def data_url(self) -> str:
        return f'data:{self.mime};base64,{base64.b64encode(self.data).decode()}'


def read_image(data: bytes) -> Image:
    """按实际格式校验文件和像素数据。"""
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(413, '图片最大 8 MB，请压缩后重试')
    if data.startswith(b'\xff\xd8\xff'):
        image_format = 'JPEG'
    elif data.startswith(b'\x89PNG\r\n\x1a\n'):
        image_format = 'PNG'
        # Pillow 的 verify() 在 IEND 处停止，不检查这个块的 CRC 是否存在。
        # 有些截图工具会在结尾追加数据，图片仍然完整，所以不要求 IEND 在最后。
        if PNG_END not in data:
            raise HTTPException(422, '图片无法解码，请重新选择')
    elif data[:4] == b'RIFF' and data[8:12] == b'WEBP':
        image_format = 'WEBP'
    else:
        raise HTTPException(422, '只支持 JPG、PNG、WebP 图片')

    try:
        with PILImage.open(BytesIO(data), formats=[image_format]) as image:
            if image.width * image.height > MAX_IMAGE_PIXELS:
                raise HTTPException(413, '图片像素过多，请缩小后重试')
            image.verify()
        with PILImage.open(BytesIO(data), formats=[image_format]) as image:
            image.load()
    except (PILImage.DecompressionBombError, PILImage.DecompressionBombWarning) as error:
        raise HTTPException(413, '图片像素过多，请缩小后重试') from error
    except (OSError, SyntaxError, ValueError, EOFError, StructError) as error:
        raise HTTPException(422, '图片无法解码，请重新选择') from error
    return Image(f'image/{image_format.lower()}', data)


def decode_image(data_url: str) -> Image:
    prefix = DATA_URL.match(data_url)
    if not prefix:
        raise HTTPException(422, '图片格式有误，请重新选择')
    if len(data_url) > MAX_IMAGE_BYTES * 4 // 3 + 200:
        raise HTTPException(413, '图片最大 8 MB，请压缩后重试')
    try:
        data = base64.b64decode(data_url[prefix.end():], validate=True)
    except ValueError as error:
        raise HTTPException(422, '图片格式有误，请重新选择') from error
    return read_image(data)
