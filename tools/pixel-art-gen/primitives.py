"""Integer pixel-exact drawing primitives (zero anti-aliasing, zero blur)."""

from __future__ import annotations

from pathlib import Path
from PIL import Image
import palette as P


class PixelCanvas:
    def __init__(self, width: int, height: int, fill: P.RGBA = P.TRANSPARENT) -> None:
        self.w = width
        self.h = height
        self.img = Image.new("RGBA", (width, height), fill)
        self.px = self.img.load()

    def clone(self) -> "PixelCanvas":
        c = PixelCanvas(self.w, self.h)
        c.img = self.img.copy()
        c.px = c.img.load()
        return c

    def get(self, x: int, y: int) -> P.RGBA:
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.px[x, y]
        return P.TRANSPARENT

    def set(self, x: int, y: int, color: P.RGBA) -> None:
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[x, y] = color

    def fill_rect(self, x: int, y: int, w: int, h: int, color: P.RGBA) -> None:
        x0 = max(0, x)
        y0 = max(0, y)
        x1 = min(self.w, x + w)
        y1 = min(self.h, y + h)
        for yy in range(y0, y1):
            for xx in range(x0, x1):
                self.px[xx, yy] = color

    def stroke_rect(self, x: int, y: int, w: int, h: int, color: P.RGBA) -> None:
        self.hline(x, y, w, color)
        self.hline(x, y + h - 1, w, color)
        self.vline(x, y, h, color)
        self.vline(x + w - 1, y, h, color)

    def hline(self, x: int, y: int, length: int, color: P.RGBA) -> None:
        if 0 <= y < self.h:
            for xx in range(max(0, x), min(self.w, x + length)):
                self.px[xx, y] = color

    def vline(self, x: int, y: int, length: int, color: P.RGBA) -> None:
        if 0 <= x < self.w:
            for yy in range(max(0, y), min(self.h, y + length)):
                self.px[x, yy] = color

    def line(self, x0: int, y0: int, x1: int, y1: int, color: P.RGBA) -> None:
        dx = abs(x1 - x0)
        dy = -abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx + dy
        while True:
            self.set(x0, y0, color)
            if x0 == x1 and y0 == y1:
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x0 += sx
            if e2 <= dx:
                err += dx
                y0 += sy

    def fill_ellipse(self, cx: int, cy: int, rx: int, ry: int, color: P.RGBA) -> None:
        if rx <= 0 or ry <= 0:
            return
        for yy in range(cy - ry, cy + ry + 1):
            for xx in range(cx - rx, cx + rx + 1):
                nx = (xx - cx) / rx
                ny = (yy - cy) / ry
                if nx * nx + ny * ny <= 1.0:
                    self.set(xx, yy, color)

    def dither_rect(
        self,
        x: int,
        y: int,
        w: int,
        h: int,
        c1: P.RGBA,
        c2: P.RGBA,
        phase: int = 0,
    ) -> None:
        for yy in range(max(0, y), min(self.h, y + h)):
            for xx in range(max(0, x), min(self.w, x + w)):
                self.px[xx, yy] = c1 if ((xx + yy + phase) & 1) == 0 else c2

    def beveled_roof(
        self,
        x: int,
        y: int,
        w: int,
        h: int,
        base: P.RGBA,
        hi: P.RGBA,
        shadow: P.RGBA,
        trim: P.RGBA | None = None,
    ) -> None:
        self.fill_rect(x, y, w, h, base)
        self.hline(x, y, w, hi)
        self.vline(x, y, h, hi)
        self.hline(x, y + h - 1, w, shadow)
        self.vline(x + w - 1, y, h, shadow)
        if trim is not None and w > 4 and h > 4:
            self.stroke_rect(x + 2, y + 2, w - 4, h - 4, trim)

    def glass_window(
        self,
        x: int,
        y: int,
        w: int,
        h: int,
        lit: bool = True,
    ) -> None:
        if lit:
            self.fill_rect(x, y, w, h, P.CYAN_MID)
            self.hline(x, y, w, P.CYAN_DARK)
            self.vline(x, y, h, P.CYAN_DARK)
            # Diagonal pixel reflection
            for i in range(min(w - 2, h - 1)):
                self.set(x + 1 + i, y + 1 + i, P.ICE_WHITE if i == 0 else P.CYAN_LIGHT)
            if w >= 5 and h >= 4:
                self.set(x + w - 2, y + h - 2, P.CYAN_LIGHT)
        else:
            self.fill_rect(x, y, w, h, P.STEEL_DARK)
            self.hline(x, y, w, P.NAVY)
            self.vline(x, y, h, P.NAVY)

    def add_selective_outline(
        self,
        outline_color: P.RGBA = P.NAVY,
        margin: int = 2,
    ) -> None:
        """Wraps non-transparent silhouette in a 1px crisp outline respecting outer margin."""
        to_draw: list[tuple[int, int]] = []
        for y in range(margin, self.h - margin):
            for x in range(margin, self.w - margin):
                if self.px[x, y][3] == 0:
                    if (
                        self.get(x - 1, y)[3] > 0
                        or self.get(x + 1, y)[3] > 0
                        or self.get(x, y - 1)[3] > 0
                        or self.get(x, y + 1)[3] > 0
                    ):
                        to_draw.append((x, y))
        for x, y in to_draw:
            self.px[x, y] = outline_color

    def blit(self, src: "PixelCanvas", dx: int = 0, dy: int = 0) -> None:
        for y in range(src.h):
            for x in range(src.w):
                c = src.px[x, y]
                if c[3] > 0:
                    self.set(dx + x, dy + y, c)

    def remap(self, table: dict[P.RGBA, P.RGBA]) -> None:
        for y in range(self.h):
            for x in range(self.w):
                c = self.px[x, y]
                if c in table:
                    self.px[x, y] = table[c]

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        self.img.save(path, format="PNG")


def pack_strip(frames: list[PixelCanvas]) -> PixelCanvas:
    fw = frames[0].w
    fh = frames[0].h
    strip = PixelCanvas(fw * len(frames), fh)
    for i, frame in enumerate(frames):
        strip.blit(frame, i * fw, 0)
    return strip
