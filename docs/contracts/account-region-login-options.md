# 관심 지역과 로그인 옵션

2026-11-30 사용자 요청에 따라 기존 자유입력 관심 지역과 모든 로그인에 적용하던 영속 쿠키 정책을 개정한다.

## 관심 지역

- 가입한 이메일·Google·카카오 계정은 로그인 후 관심 지역 설정 팝업을 본다. 체험 계정은 제외한다. 기존 계정은 다시 가입 안내를 받지 않는다.
- `app_user.region_prompt_pending`은 새 계정만 true다. 선택 저장과 ‘나중에 할게요’ 모두 false로 저장한다. 미완료 가입 안내는 다음 로그인에서도 이어진다.
- 가입 후 지역 선택 팝업에는 기본 미선택인 `새 공고 알림 받기`가 있다. 선택하면 `지역·알림 함께 저장`으로 지역과 기존 알림함 수신을 한 트랜잭션에 저장한다. 실패 시 두 설정과 안내 완료값 모두 롤백하며 UI 선택을 유지해 재시도한다. 지역 없이 알림 활성화를 요청하면 400이다.
- `PUT /member/regions`의 선택적 `enableNewNoticeAlerts:true`는 기존 알림함 수신만 켠다. 누락/false, 나중에 선택, 계정 설정의 지역만 변경은 기존 수신 설정을 바꾸지 않는다. 기존 사전 알림 일수·관심 공고 포함·메일/푸시 동의는 보존한다. 반복 성공 요청은 알림 활성화 기준 시각을 재설정하지 않는다.
- 계정 설정의 체크박스로 여러 지역을 고르거나 모두 해제한다. 저장은 인증된 본인만 가능하며 임의 지역명은 400, 체험 계정은 403이다. 이메일·푸시 수신 동의는 변경하지 않는다.
- `interest_region`을 별도 중복 저장소 없이 계속 사용하되 V48에서 길이를 늘리고 정규 지역 약칭 목록을 저장한다. 옛 자유입력은 알려진 지역명만 읽어 필터에 사용한다.
- 공고 목록은 세션 확인 후 `preferredRegions`를 기본 지역 조건으로 쓴다. 미설정·로그아웃 상태는 기존 전체 목록이다. 전국 모집 포함과 지역 우선 정렬은 기존 공고 API를 따른다.
- URL의 직접 선택한 `region` 또는 `regionScope=all/custom`은 계정 기본값보다 우선한다. 지역 필터 직접 변경은 계정 설정을 덮어쓰지 않는다. 검색·정렬·페이지 이동은 기본 관심 지역을 URL에 복사하지 않아 계정 변경 후 다른 사람의 기본값이 남지 않는다.
- 사용자 응답이 늦게 도착해도 다른 계정의 세션 캐시를 덮어쓰지 않는다.

## 로그인 옵션

- 아이디 저장: 성공한 이메일 로그인에서 이메일만 `jibro.remembered-email`로 해당 브라우저에 저장한다. 해제하면 즉시 삭제한다. 저장소 차단 시 로그인은 계속 가능하다. 비밀번호·access token·refresh token은 localStorage에 저장하지 않는다.
- 로그인 유지: 기본 미선택. `POST /auth/login`의 선택적 `keepSignedIn`이 true일 때만 기존 7일 HttpOnly refresh 쿠키를 사용한다. 미선택/누락은 Max-Age 없는 세션 쿠키다. 브라우저의 세션 복원 설정에 따라 세션 쿠키가 복원될 수 있으므로 닫는 즉시 서버 로그아웃을 보장하지 않는다.
- V48 `auth_session.persistent`에 선택을 저장한다. refresh 회전은 이 값을 유지하며, 로그아웃·비밀번호 변경·탈퇴의 기존 무효화 계약은 유지한다. 서버의 7일 rolling 상한과 15분 access token은 그대로다. 기존 로그인 세션은 기존 만료 정책을 보존한다.
- 소셜 로그인은 시작 주소 `?keepSignedIn=true`를 Spring의 state 검증 요청 속성에 보관한다. 콜백 URL의 임의 매개변수는 읽지 않는다. 계정 연결(connect) 경로는 현재 로그인 쿠키를 교체하지 않는다.
- 비밀번호 보기는 입력값을 유지한 채 표시만 전환하며 버튼은 폼을 제출하지 않는다. 이메일 가입 화면의 비밀번호·비밀번호 확인에도 같은 컴포넌트를 쓴다.

## 구현 위치

- 인증/저장: `auth/AuthService`, `LoginSessions`, `RefreshCookie`, `ConnectionOAuthFlow`, `AccountService`, `PreferredRegions`. 지역 API는 `member/MemberController → RegionPreferenceService`가 소유하며 AccountService와 AlertRepository를 조율한다.
- UI: `features/member/RegionSettings`, `features/housing/preferredNoticeFilters`, `features/auth/PasswordInput`, `rememberedEmail`.
- 시연 모드는 메모리에서만 지역을 변경하며 실제 서버 쿠키 유지나 외부 로그인을 제공하지 않는다.
