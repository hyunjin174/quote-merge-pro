// 샘플: 철거·원상복구 현장의 하청 견적 3개 업체
import { uid } from './format'

const raw = [
  {
    name: '철거팀 A',
    process: '실내 철거',
    rows: [
      ['내부 마감재 철거', '벽체·천장 (석고+도배)', '㎡', 320, 9500, '2~4층 공통'],
      ['샤시·문틀 철거', '목제/알루미늄 혼합', '개소', 24, 45000, ''],
      ['위생기구 철거', '양변기·세면기 포함', '개소', 12, 28000, ''],
      ['옥상 방수층 철거', '우레탄 2겹', '㎡', 180, 12000, '하자 부위 포함']
    ]
  },
  {
    name: '폐기물 B',
    process: '폐기물 처리',
    rows: [
      ['건설폐기물 수집·운반', '5톤 카고', '㎥', 85, 78000, '왕복 3회'],
      ['폐목재 분리·반출', '재활용 처리', '톤', 12, 95000, ''],
      ['폐기물 처리 수수료', '소각/매립', '톤', 34, 145000, ''],
      ['현장 정리·청소', '인력 2인', '일', 4, 320000, '철거 완료 후']
    ]
  },
  {
    name: '설비 C',
    process: '설비·배관',
    rows: [
      ['노후 배관 교체', 'PVC 20A', 'm', 140, 12500, ''],
      ['급수 밸브 교체', '15A 게이트밸브', '개', 18, 26000, ''],
      ['배전반 정비', '220V 60A', '식', 1, 850000, '누전차단기 포함'],
      ['조명 배선 정리', 'LED 다운라이트', '개소', 26, 38000, '등기구 제외']
    ]
  }
]

export function sampleVendors() {
  return raw.map((v) => ({
    id: uid('v'),
    name: v.name,
    process: v.process,
    marginMode: 'inherit',
    marginValue: 0,
    collapsed: false,
    rows: v.rows.map(([name, spec, unit, qty, price, note]) => ({
      id: uid('r'),
      name,
      spec,
      unit,
      qty,
      price,
      note,
      marginMode: 'inherit',
      marginValue: 0
    }))
  }))
}

export const proFeatures = [
  { label: '파일 업로드·파싱', free: '엑셀·PDF·이미지·한글 모두', pro: '동일' },
  { label: '마진·단수·부가세 계산', free: '모두 제공', pro: '동일' },
  { label: 'PDF·엑셀 다운로드', free: '가능 (하단 브랜드 1줄)', pro: '브랜드 문구 제거' },
  { label: '사업자 프로필', free: '1개', pro: '최대 5개 저장·전환' },
  { label: '견적 이력', free: '미저장', pro: '최근 50건 저장·불러오기' }
]
