"""Phần dùng chung: mở Chrome như điện thoại, chọn ảnh, so hình."""
import io, os
from contextlib import contextmanager
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright

ANH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mat-ve.png')
CO = {'dt': (390, 844), 'nho': (320, 568), 'ngang': (844, 390), 'pc': (1440, 900)}
# iPhone không có hộp chọn file kiểu Chrome, nên tắt đi để đi đúng đường của iPhone.
NHU_IPHONE = "for (const k of ['showOpenFilePicker','showSaveFilePicker']) { delete window[k]; delete Window.prototype[k] }"
hong = []


def dat(ten, dung, them=''):
    print(('DAT ' if dung else 'HONG'), ten, them)
    if not dung: hong.append(ten)


class May:
    def __init__(self, g, rong): self.g, self.rong = g, rong
    def cho(self, ms): self.g.wait_for_timeout(ms)
    def vao_trang(self, url):
        self.g.goto(url); self.san_sang()
    def san_sang(self):
        self.g.wait_for_selector('.home'); self.cho(700)
        for _ in range(8):
            if not self.g.locator('.tour').count(): break
            self.g.keyboard.press('Escape'); self.cho(250)
    def chon(self, nut, file=ANH):
        with self.g.expect_file_chooser() as fc: self.g.locator(f'.home button:has-text("{nut}")').first.click()
        fc.value.set_files(file)
    def bo_goi_y(self):
        q = self.g.locator('button:has-text("Để sau")')
        if q.count(): q.first.click()
    def nhom(self, ten): self.g.locator(f'.phone-tabs__group:text-is("{ten}")').click(); self.cho(150)
    def muc(self, ten): self.g.locator(f'.phone-tabs__tools .icon-strip__item:has(span:text-is("{ten}"))').click(); self.cho(400)
    def huy(self): self.g.locator('.phone-sheet__end').first.click(); self.cho(300)
    def xong(self): self.g.locator('.phone-sheet__end').nth(1).click(); self.cho(300)
    def keo(self, v): self.g.locator('.phone-sheet input[type=range]').first.evaluate("(e,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,v);e.dispatchEvent(new Event('input',{bubbles:true}))}", str(v))
    def hinh(self):
        """Chờ hình đứng yên rồi chụp phần giữa khung ảnh."""
        truoc = None
        for _ in range(20):
            self.cho(350); b = Image.open(io.BytesIO(self.g.locator('.phone__stage').screenshot())).convert('RGB')
            if truoc and truoc.size == b.size and lech(truoc, b) == 0: break
            truoc = b
        w, h = b.size
        return b.crop((40, 40, w - 40, h - 60))
    def doi_khac(self, goc, lan=12):
        for _ in range(lan):
            x = self.hinh()
            if x.size != goc.size or lech(goc, x) > 0.05: return x
        return x
    def khong_tran(self, ten):
        w = self.g.evaluate('document.documentElement.scrollWidth'); dat(f'không tràn ngang: {ten}', w <= self.rong, w)


def lech(a, b): return 999 if a.size != b.size else round(sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3, 3)


@contextmanager
def mo(co='dt', them=''):
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome', args=['--enable-unsafe-webgpu'])
        w, h = CO[co]; cham = co != 'pc'
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=cham, is_mobile=cham)
        c.add_init_script(NHU_IPHONE + them)
        g = c.new_page(); g.set_default_timeout(9000); loi = []
        g.on('pageerror', lambda e: loi.append(str(e)[:200]))
        g.on('console', lambda m: loi.append(m.text[:200]) if m.type == 'error' else None)
        yield May(g, w)
        dat(f'không có lỗi trong nhật ký ({co})', not loi, loi[:3])
        b.close()
