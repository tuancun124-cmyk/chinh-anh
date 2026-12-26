import { describe, expect, it } from 'vitest'
import { translate, translateProps } from './translate'

describe('translate', () => {
  it('dịch chữ có trong từ điển và giữ khoảng trắng hai đầu', () => {
    expect(translate('Export photo')).toBe('Xuất ảnh')
    expect(translate(' of ')).toBe(' trên ')
  })
  it('dịch mẫu có số và chữ bên trong', () => {
    expect(translate('3 photos exported')).toBe('Đã xuất 3 ảnh')
    expect(translate('Reset Exposure')).toBe('Đặt lại Phơi sáng')
  })
  it('giữ nguyên chữ chưa biết, tên file và số', () => {
    expect(translate('IMG_0001.HEIC')).toBe('IMG_0001.HEIC')
    expect(translate('1772 × 440')).toBe('1772 × 440')
  })
  it('chỉ đổi thẻ HTML, không đổi thuộc tính của component', () => {
    const Comp = () => null
    expect(translateProps('button', { title: 'Undo', children: 'Reset' })).toEqual({ title: 'Hoàn tác', children: 'Đặt lại' })
    expect(translateProps(Comp, { title: 'Undo' })).toEqual({ title: 'Undo' })
  })
  it('được JSX dùng tự động', () => {
    expect((<button>Undo</button>).props.children).toBe('Hoàn tác')
  })
})
