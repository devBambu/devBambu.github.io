---
title: "[의사결정기록] 식물 사진 식별에 사용할 AI 모델 선정"
project: leaflog
type: technical-decision
tags: [iOS, CoreML, MachineLearning, SwiftPackageManager]
discussionStartedAt: 2026-03-31
discussionEndedAt: 2026-03-31
publishedDate: 2026-03-31T12:00:00+09:00
status: published
publishedUrl: https://devbambu.github.io/blog/leaflog/technical-decision/plant-identification-ai-model/
---

# [의사결정기록] 식물 사진 식별에 사용할 AI 모델 선정

### 📝 식물 사진 식별에 사용할 AI 모델 선정

#### 🗓️ 2026-03-31 (화)

식물 등록 시 사진을 입력하여 해당 식물을 식별하고, 해당 식물에 대한 정보를 자동으로 입력하고자 함.

→ 식별할 때 사용할 AI 모델 선정에 관한 논의

## 의견

### 1. OnDevice CoreML 활용

- 장점: iOS 내장 AI이므로 속도가 빠르고 가벼움
- 단점: 식물 인식률 ↓
  - → '꽃', '나무' 수준으로는 인식 가능하나 우리가 원하는 '꽃의 이름' 수준까지의 판별 불가
- 인식 결과
  - → 어떤 사물인지(꽃인지 나무인지 등)로의 신뢰도 30% 수준

<p align=center><img src="/images/leaflog/plant-identification-ai-model/figure-1.png" alt="CoreML 기본 모델 인식 결과" style="max-width: 100%; height: auto;" /></p>


### 2. iNaturalist의 공개 small 모델

- iNaturalist에서 공개한 small 모델
- 장점: `.mlmodel` 파일이 제공되어 손쉬운 사용 가능
- 단점: 구분할 수 있는 식물 종류가 적음 (500개)
- 인식 결과
  - → 식물의 종류까지 판단, 비슷한 식물로의 추측 가능
  - → 신뢰도 편차 존재(20% ~ 60%), 그러나 비슷한 식물을 추측하여 결과를 도출

<p align=center><img src="/images/leaflog/plant-identification-ai-model/figure-2.png" alt="iNaturalist small 모델 인식 결과" style="max-width: 100%; height: auto;" /></p>


### 3. Google AIY Vision Classifier – Plants V1

- iNaturalist에서 제공한 dataSet 기반
- 장점: small 모델에 비해 구분할 수 있는 식물 종류가 많음 (2101개)
- 단점: CocoaPods 설치의 번거로움
- 인식 결과
  - → 식물의 종류까지 판단, 비슷한 식물로의 추측 가능
  - → 2번의 iNaturalist small 모델과 비슷함

<p align=center><img src="/images/leaflog/plant-identification-ai-model/figure-3.png" alt="Google AIY Plants V1 모델 인식 결과" style="max-width: 100%; height: auto;" /></p>


### 4. 직접 AI 모델 학습시키기

- Kaggle에 존재하는 식물 식별 학습 코드로 직접 학습시켜 사용하기
- Apple 공식 홈페이지에 소개된 방법으로 직접 학습시키기
  - → 너무 많은 시간과 리소스가 사용될 가능성이 큼

### 5. 외부 API 모델 사용

- 외부로 사용자의 정보를 보내야 한다는 문제
- 요금 발생 가능성

## 결과

3번 **Google AIY Vision Classifier – Plants V1** 사용 결정

## 선정 이유

1번 모델의 경우, '꽃'이냐, '나무'냐 정도의 큰 범주로의 결과만을 도출

→ 앱에서 원하는 기능에 적용하기 위해서는 식물의 종류가 필요하지만 너무 큰 범주로 도출되어 결과를 활용하기 어려움

⇒ 2번, 3번 모델을 고려하게 되었음

튜터님의 도움을 받아 3번 모델의 라이브러리 레포를 포크하고 패키지 설정을 수정하여, Swift Package Manager를 통해 import할 수 있도록 함

⇒ 가장 큰 걸림돌이었던 CocoaPods 사용의 번거로움을 해결하였으므로, 더 많은 식물을 구분할 수 있는 3번 모델로 결정하게 되었음

> 이후 원본 라이브러리가 업데이트되면서 SPM 문제가 해결되었음. 라이브러리의 일시적인 버그였던 것으로, 현재는 Swift Package Manager로 사용 중
