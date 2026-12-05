# 팜노트 모바일

약국을 방문한 영업 담당자가 판매·반품 수량을 준비하고, 앱을 다시 열어도 입력을 이어서 서명까지 마칠 수 있도록 만든 React Native·Expo 코드입니다. 운영 앱에서 이 흐름을 담당하는 모듈을 발췌했습니다.

### 중단한 방문을 어디서 이어갈까

작성 중인 방문을 저장할 때 새 세대의 데이터를 조각 단위로 먼저 쓰고 마지막에 manifest를 바꿉니다. 저장 도중 앱이 종료되면 이전 manifest가 가리키는 입력을 읽을 수 있습니다. 앱을 다시 열 때는 저장한 방문 ID와 서버 버전, 미전송 변경이 있는지를 함께 확인합니다.

- [방문 초안 저장과 복구](src/visit/visitDraftStore.ts)
- [로컬 초안과 서버 스냅샷 대조](src/visit/visitDraftSync.ts)
- [서버 상태를 바탕으로 재개 단계 선택](src/visit/visitResumeStage.ts)
- [플랫폼별 저장소 선택](src/storage/secureStorage.ts)

### 판매와 반품을 함께 입력할 때

이전 거래와 상품 목록에서 준비할 항목을 구성합니다. 판매와 반품은 같은 상품이어도 별도 행으로 다루고, 반품을 원거래에 연결할 수 있을 때는 남은 반품 가능 수량을 확인합니다.

- [준비 항목 구성과 수정](src/visit/visitPreparation.ts)
- [반품 행의 식별과 유효성 검사](src/visit/visitReturns.ts)
- [포장 단위와 수량 표시](src/visit/visitQuantities.ts)

### 화면 크기가 달라져도 서명을 보존하려면

화면에서 받은 좌표를 획 단위로 모으고, 서명 영역의 너비와 높이에 맞춰 정규화한 좌표를 저장합니다. 손가락을 움직이는 동안에는 인접한 두 점을 잇는 선분을 조금씩 겹쳐 그려, 획 중간에 틈이 보이지 않게 합니다.

- [터치 입력으로 획 만들기](src/visit/signatureCapture.ts)
- [서명 좌표 직렬화](src/visit/signatureDocument.ts)
- [서명 경로 그리기](src/visit/signatureGeometry.ts)

### 그 밖의 구현

- [택배 출고 방식별 데이터 재조회](src/courier/courierSourceRetry.ts)
- [동일 품목 수량 누적과 재고 상한](src/courier/upsertCourierLine.ts)
- [접근성과 드래그를 지원하는 하단 시트](src/components/BottomSheet.tsx)

### 로컬 확인

Node.js와 npm이 설치된 환경에서 실행합니다.

```sh
npm install
npm run typecheck
```

이 공개판의 실행 범위는 발췌한 모듈의 TypeScript 검사까지입니다. 앱 전체를 실행할 수 있는 배포 프로젝트와 운영 데이터는 포함하지 않았습니다.

[핵심 코드 짧게 보기](https://gist.github.com/ysbc1247/838e450b797f34fe6713ff37698bcb02)
