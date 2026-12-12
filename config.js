// 배포하는 사람(개발자)만 한 번 채우는 설정. 사용자는 건드릴 필요 없음.
module.exports = {
  // 위젯 이름 (플로팅 창, 앱 이름, 작업 표시줄에 표시)
  APP_NAME: 'Workspace',

  // (선택) 유튜브 검색용 키. 비워 두면 링크 붙여넣기만 동작.
  // Google Cloud Console → YouTube Data API v3 → API 키
  YOUTUBE_API_KEY: '',

  // (선택) 스포티파이 계정 연결용 Client ID. 비워 두면 로그인 없이 "Spotify 앱 연동"만 사용.
  // 개발 모드 앱은 등록한 사용자 5명까지만 로그인 가능 (Spotify 정책)
  SPOTIFY_CLIENT_ID: ''
};
