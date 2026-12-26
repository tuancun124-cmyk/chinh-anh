"""Bấm thử app thật trên Chrome giả lập điện thoại.

  python -X utf8 scripts/thu-bam/thu.py            chạy hết, từng nhóm song song
  python -X utf8 scripts/thu-bam/thu.py giu        chạy một nhóm
  python -X utf8 scripts/thu-bam/thu.py --url https://tuancun124-cmyk.github.io/chinh-anh/

Mặc định thử bản trong dist, do "npm run preview" mở ở cổng 5179. Cần Python có
playwright, Pillow và Chrome trên máy.
"""
import os, shutil, subprocess, sys, tempfile, time
from chung import ANH, dat, hong, lech, mo


def muc(url):
    """Mọi công cụ đều mở được và mang đúng tên."""
    with mo() as m:
        m.vao_trang(url); m.chon('Chỉnh ảnh'); m.g.wait_for_selector('.phone-tabs'); m.cho(1500); m.bo_goi_y()
        n = 0
        for nhom in ('Chỉnh sửa', 'Làm đẹp', 'Trang trí', 'Làm nét'):
            m.nhom(nhom)
            for ten in [t for t in m.g.locator('.phone-tabs__tools .icon-strip__item span:last-of-type').all_inner_texts() if t != '1 chạm']:
                m.muc(ten); thay = m.g.locator('.phone-sheet__title').inner_text()
                if thay != ten: dat(f'mở {ten}', False, thay)
                w = m.g.evaluate('document.documentElement.scrollWidth')
                if w > m.rong: dat(f'không tràn ở {ten}', False, w)
                n += 1; m.huy()
        dat('mở được mọi công cụ', n >= 25, n)


def sua(url):
    """Kéo, hủy, giữ, đặt lại, hoàn tác, so trước sau."""
    with mo() as m:
        m.vao_trang(url); m.khong_tran('trang chủ'); m.chon('Trang điểm'); m.g.wait_for_selector('.phone-sheet'); m.cho(2500); m.bo_goi_y()
        dat('chọn việc ở trang chủ thì vào thẳng công cụ', m.g.locator('.phone-sheet__title').inner_text() == 'Trang điểm')
        a = m.hinh(); m.g.locator('.phone-sheet .tint').nth(1).click(); m.keo(100); x = m.doi_khac(a)
        dat('son môi đổi ảnh', lech(a, x) > 0.05, lech(a, x))
        m.huy(); m.muc('Trang điểm'); dat('✗ trả về như cũ', lech(a, m.hinh()) < 0.02)
        m.keo(100); m.xong(); m.muc('Da'); m.keo(80); m.cho(300); m.g.locator('.phone-sheet__reset').click(); m.cho(200); m.xong()
        cham = m.g.locator('.phone-tabs__tools .icon-strip__item:has(.icon-strip__dot) span:last-of-type').all_inner_texts()
        dat('đặt lại Da không mất Trang điểm', cham == ['Trang điểm'], cham)
        m.g.locator('.stage-bar__split').click(); m.cho(300); dat('so trước sau', m.g.locator('.viewport__tag').count() > 0); m.g.locator('.stage-bar__split').click()
        m.g.locator('button[aria-label="Hoàn tác"]').click(); m.cho(300); dat('hoàn tác', m.g.locator('button[aria-label="Làm lại"]').is_enabled())


def giu(url):
    """App bị đóng giữa chừng, rồi mở lại đúng ảnh và phần đã chỉnh."""
    with mo() as m:
        m.vao_trang(url); dat('chưa làm gì thì không có mục Đang làm dở', m.g.locator('.recents').count() == 0)
        m.chon('Trang điểm'); m.g.wait_for_selector('.phone-sheet'); m.cho(2500); m.bo_goi_y()
        goc = m.hinh(); m.keo(100); m.doi_khac(goc); m.xong(); m.cho(300); truoc = m.hinh()
        m.g.reload(); m.san_sang(); m.g.wait_for_selector('.recent')
        dat('mục Đang làm dở có 1 ảnh', m.g.locator('.recent').count() == 1); m.khong_tran('trang chủ có ảnh dở')
        m.g.locator('.recent').first.click(); m.g.wait_for_selector('.phone-tabs'); m.cho(1500); m.bo_goi_y(); m.nhom('Làm đẹp')
        sau = m.doi_khac(goc); sau = m.hinh() if lech(truoc, sau) > 0.05 else sau
        dat('mở lại giống hệt lúc bị đóng', lech(truoc, sau) < 0.05, lech(truoc, sau))
        # iPhone đưa lại cùng ảnh với ngày giờ khác.
        m.g.reload(); m.san_sang()
        with tempfile.TemporaryDirectory() as d:
            f = shutil.copyfile(ANH, os.path.join(d, os.path.basename(ANH))); os.utime(f, (time.time() - 9e5,) * 2)
            m.chon('Chỉnh ảnh', f); m.g.wait_for_selector('.phone-tabs'); m.cho(1500); m.bo_goi_y(); m.nhom('Làm đẹp')
            dat('chọn lại ảnh với ngày khác vẫn còn chỉnh sửa', m.g.locator('.icon-strip__dot').count() == 1)
        # Chỉnh xong rời app ngay, chưa kịp hết nhịp chờ tự lưu.
        m.muc('Nét mặt'); m.keo(70); m.g.evaluate("window.dispatchEvent(new Event('pagehide'))"); m.cho(60); m.g.reload(); m.san_sang(); m.g.wait_for_selector('.recent')
        dat('cùng một ảnh chỉ hiện một lần', m.g.locator('.recent').count() == 1, m.g.locator('.recent').count())
        m.g.locator('.recent').first.click(); m.g.wait_for_selector('.phone-tabs'); m.cho(1500); m.bo_goi_y(); m.nhom('Làm đẹp')
        dat('thao tác cuối cùng không mất', m.g.locator('.icon-strip__dot').count() == 2, m.g.locator('.icon-strip__dot').count())
        m.g.reload(); m.san_sang(); m.g.wait_for_selector('.recent'); m.g.once('dialog', lambda d: d.accept()); m.g.locator('.recent__remove').first.click(); m.cho(500)
        con = m.g.evaluate("new Promise(r=>{const q=indexedDB.open('35mm');q.onsuccess=()=>{const t=q.result.transaction(['photos','edits']);const a=t.objectStore('photos').count(),b=t.objectStore('edits').count();t.oncomplete=()=>r([a.result,b.result])}})")
        dat('bỏ khỏi danh sách thì xóa cả bản sao', con == [0, 0] and m.g.locator('.recent').count() == 0, con)


def dohoa(url):
    """Máy thu hồi đồ họa thì ảnh tự vẽ lại."""
    mat = "document.querySelector('.phone__stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()"
    with mo() as m:
        m.vao_trang(url); m.chon('Bộ lọc'); m.g.wait_for_selector('.looks-strip__row'); m.cho(2500); m.bo_goi_y()
        goc = m.hinh(); m.g.locator('.looks-strip__row .look').nth(2).click(); m.doi_khac(goc); a = m.hinh()
        m.g.evaluate(mat); m.g.wait_for_selector('.phone__stage canvas', state='detached'); m.g.wait_for_selector('.phone__stage canvas'); m.cho(800)
        dat('tự vẽ lại y như cũ', lech(a, m.hinh()) < 0.05, lech(a, m.hinh()))
        for _ in range(3):
            m.g.wait_for_selector('.phone__stage canvas'); m.cho(200); m.g.evaluate(mat); m.cho(100)
        dat('hỏng liên tiếp thì báo và có nút', m.g.locator('button:has-text("Vẽ lại ảnh")').count() == 1)
        m.g.locator('button:has-text("Vẽ lại ảnh")').click(); m.g.wait_for_selector('.phone__stage canvas'); m.cho(800)
        dat('bấm vẽ lại thì ảnh trở lại, còn bộ lọc', lech(a, m.hinh()) < 0.05)


def mang(url):
    """File AI đã có thì không tải lại; bản cũ được dọn; mất mạng vẫn mở được."""
    os.environ['PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS'] = '1'
    lay = "fetch('models/yunet.onnx').then(r=>r.arrayBuffer()).then(b=>b.byteLength)"
    with mo() as m:
        goi = []; m.g.context.on('request', lambda r: goi.append(r.url) if 'yunet' in r.url and r.service_worker else None)
        m.vao_trang(url); m.g.evaluate('navigator.serviceWorker.ready.then(()=>1)'); m.g.reload(); m.san_sang()
        m.g.evaluate(lay); m.cho(800); dau = len(goi); m.g.evaluate(lay); m.g.evaluate(lay); m.cho(1000)
        dat('lần đầu có tải', dau >= 1, dau); dat('các lần sau không gọi mạng', len(goi) == dau, len(goi) - dau)
        m.g.evaluate("caches.open('35mm-assets').then(c=>c.put('assets/ban-cu-abc.js',new Response('x')))")
        m.g.evaluate('navigator.serviceWorker.getRegistration().then(r=>r.unregister())'); m.g.reload(); m.san_sang()
        m.g.evaluate('navigator.serviceWorker.ready.then(()=>1)'); m.cho(2000)
        con = m.g.evaluate("caches.open('35mm-assets').then(c=>c.keys()).then(k=>k.map(r=>r.url))")
        dat('dọn file của bản cũ, giữ file AI', not any('ban-cu' in u for u in con) and any('yunet' in u for u in con), len(con))
        m.g.context.set_offline(True); m.g.reload(); m.san_sang(); dat('mất mạng vẫn mở được', m.g.locator('.home').count() == 1)
        m.g.context.set_offline(False)


def co(url):
    """Màn hình nhỏ, cầm ngang và máy tính."""
    for c in ('nho', 'ngang', 'pc'):
        with mo(c) as m:
            m.vao_trang(url); m.khong_tran(f'trang chủ {c}')
            if c == 'pc':
                m.chon('Nắn dáng'); m.g.wait_for_selector('button:has-text("Kéo chân")'); dat('máy tính vào thẳng công cụ', True); continue
            nho = m.g.evaluate("[...document.querySelectorAll('button')].filter(e=>e.offsetWidth&&(e.offsetHeight<40||e.offsetWidth<40)).length"); dat(f'nút đủ to {c}', nho == 0, nho)
            m.chon('Trang điểm'); m.g.wait_for_selector('.phone-sheet'); m.cho(2000); m.bo_goi_y(); m.khong_tran(f'trang điểm {c}')
            t = m.g.locator('.phone-sheet .slider__track').first.bounding_box(); k = m.g.locator('.phone-sheet__body').bounding_box()
            dat(f'thấy được thanh kéo {c}', k['y'] <= t['y'] <= k['y'] + k['height'])


def ai(url):
    """Khử nhiễu chạy tới cùng và nhớ tốc độ của máy này."""
    with mo() as m:
        m.vao_trang(url); m.chon('Khử nhiễu'); m.g.wait_for_selector('.phone-sheet'); m.cho(1500); m.bo_goi_y()
        dat('chưa chạy thì không hứa thời gian', 'Mất khoảng' not in m.g.locator('.phone-sheet__body').inner_text(), m.g.locator('.phone-sheet__body').inner_text()[-150:])
        nut = m.g.locator('button:has-text("Khử nhiễu ảnh này")')
        if not nut.count(): print('BO QUA máy này không có WebGPU phù hợp'); return
        nut.click(); m.g.wait_for_function("localStorage.getItem('chinh-anh.speed.denoise')", timeout=90000); m.cho(500)
        dat('khử nhiễu xong', m.g.locator('.ai-denoise__error').count() == 0, m.g.evaluate("localStorage.getItem('chinh-anh.speed.denoise')") + ' giây/MP')


NHOM = {f.__name__: f for f in (muc, sua, giu, dohoa, mang, co, ai)}

if __name__ == '__main__':
    a = sys.argv[1:]; url = 'http://127.0.0.1:5179/'
    if '--url' in a: i = a.index('--url'); url = a[i + 1]; del a[i:i + 2]
    if len(a) == 1:
        NHOM[a[0]](url); sys.exit(1 if hong else 0)
    # Hai nhóm một lúc: nhanh hơn mà máy vẫn đủ bộ nhớ.
    cho_, chay, loi = list(a or NHOM), [], []
    while cho_ or chay:
        while cho_ and len(chay) < 2:
            t = cho_.pop(0); chay.append((t, subprocess.Popen([sys.executable, '-X', 'utf8', __file__, t, '--url', url], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf8')))
        for t, p in list(chay):
            if p.poll() is None: continue
            print(f'== {t}\n{p.stdout.read().strip()[-2600:]}'); chay.remove((t, p))
            if p.returncode: loi.append(t)
        time.sleep(0.2)
    print('TẤT CẢ ĐẠT' if not loi else f'HỎNG: {loi}'); sys.exit(1 if loi else 0)
