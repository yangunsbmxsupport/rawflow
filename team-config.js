/* RAW FLOW RACING 팀 설정 — 팀마다 다른 것은 모두 여기 한 곳에 모여 있어요. (자세한 순서: TEMPLATE.md)
 * ⚠️ 이 저장소는 공개예요. 아이 이름, 팀 코드, 관리자 코드, 생일은 절대 여기에 넣지 마세요.
 * ⚠️ 이 파일을 고친 뒤에는 모든 페이지의 team-config.js?v= 숫자를 하나 올려야 폰에 바로 반영돼요. */
window.DAESE_TEAM = {
  store: 'rawflow',                  // 이 사이트의 브라우저 저장 칸 이름표 (대세와 안 섞이게)
  brand: 'RAW FLOW',                 // 도구 이름 앞에 붙는 짧은 이름 (예: RAW FLOW 페달)
  theme: 'light',                    // 흰 바탕 (사이트를 만들 때 한 번 정해요)
  accent: '#f26a00',     // 가장 중요한 숫자·1위 막대 색 (주황)
  name: 'RAW FLOW RACING',           // 팀 이름 (요약 이미지, 크레딧)
  site: 'RAW FLOW RACING',           // 첫 화면 큰 제목
  siteHome: 'RAW FLOW',             // 첫 화면 큰 제목은 짧게 (RACING은 로고에 있어요)
  logoLeft: true,                    // 첫 화면 로고를 제목 왼쪽 끝에
  subtitle: 'BMX 레이싱 훈련 도구',    // 첫 화면 제목 아래 한 줄 (비우면 안 보여요)
  copyright: 'RAW FLOW RACING',      // 첫 화면 맨 아래 저작권 줄
  logo: 'icons/logo.webp',           // 첫 화면 로고 (비우면 로고 자리가 안 보여요)
  logoAlt: 'RAW FLOW RACING 로고',
  eagle: '',                         // 숨은 재미 '황금 독수리' 그림 (비우면 꺼져요)
  api: 'https://script.google.com/macros/s/AKfycbw2kTPkLNL64gf89LpkX4R8AO5RdkYRfMUr7KQ6kj04C_bI6fHkkDtyZ_M4tQZRXXai/exec',                           // 기록장 Apps Script 웹 앱 주소 (기록장을 만든 뒤 넣어요)
  sheet: 'https://docs.google.com/spreadsheets/d/1BnesgQ9Nn5ZTUqAXD18wtoyQQaMSmfwHrApGnpufu-Q/edit',   // 기록장 구글 시트 (보드 관리자 '기록장 열기')
  emptyTabs: true,                   // 보드에 기록 없는 도구 탭도 보여 주기
  leader: '박코치님',                   // 이니셜을 넣어 주는 관리자 부르는 이름 (크레딧·안내 문구)
  leaderIcon: '',
  coach: '',
  adults: [],                        // 같이 타는 어른 이니셜 (보드 관리에서도 바꿀 수 있어요)
  coachInitials: ['PDY'],            // 코치 이니셜 (이름은 넣지 마세요). 어디서나 초록, 어른처럼 배지·포도송이는 없어요
  trackVenues: ['서울', '세종', '강화', '양양', '기타'],
  // 랩타임 일반 트랙 장소 (코스마다 기록이 따로 쌓여요). roadDefault: 장소 칸이 빈 예전 기록을 넣을 곳
  roadVenues: ['서울', '세종', '기타'],
  roadDefault: '서울',
  raceVenues: ['양양', '세종', '강화'],
  weather: [
    { id: 'sl', name: '서울', lat: 37.5653, lon: 126.8800 },   // 난지 BMX 경기장 (마포구 상암동)
    { id: 'sj', name: '세종', lat: 36.5229, lon: 127.2677 },
    { id: 'gh', name: '강화', lat: 37.7400, lon: 126.4850 },
    { id: 'yy', name: '양양', lat: 38.0622, lon: 128.6558 }
  ],
  place: '',
  official: { days: [0, 3, 6], min: 4, hours: 3 },  // 공식훈련: 요일(0 일 … 6 토), 아이 수, 시간
  birthday: '',                      // 사이트 생일 (월-일, 비우면 꺼져요)
  birthYear: 2026
};
