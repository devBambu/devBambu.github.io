---
title: "[WWDC24] A Swift Tour — Swift의 특징, Actor 그리고 Package"
project: null
type: technical-notes
tags: [Swift, Actor, Concurrency, Swift Package Manager]
draftDate: 2026-12-13
publishedDate: 2026-12-13T22:55:13+09:00
status: published
publishedUrl: https://devbambu.github.io/blog/technical-notes/wwdc24-swift-tour-actors-packages/
---

# [WWDC24] A Swift Tour — Swift의 특징, Actor 그리고 Package

## 개요

WWDC24 세션 **A Swift Tour: Explore Swift’s features and design**를 시청하며 새롭게 알게 된 Swift의 활용 범위와, 이어서 궁금한 점을 공식 자료로 살펴본 내용을 정리한다. `Class`와 `Actor`, 그리고 Swift Package Manager의 구성 요소인 `Package`, `Product`, `Target`, `Module`에 초점을 맞춘다.

## Swift는 Apple 앱만을 위한 언어가 아니다

Swift는 Apple 기기용 앱을 만드는 데 널리 쓰이지만, 특정 플랫폼에만 한정된 언어는 아니다. 서버에서 동작하는 백엔드 프로그램이나 제한된 메모리와 실행 환경을 고려해야 하는 스마트 홈 기기와 같은 임베디드 장치의 펌웨어 개발도 활용 분야에 포함된다.

## 참조 타입: Class와 Actor

Swift는 값 의미론(Value Semantics)을 지향한다. 값 타입은 값을 복사해 전달하는 방식으로 인스턴스 간 상태 공유를 줄여, 코드의 동작을 추론하기 쉽게 한다. 하지만 여러 작업이 같은 상태를 함께 다뤄야 할 때는 참조 타입도 필요하다. Swift의 `Class`와 `Actor`는 모두 참조 타입이며, 각기 다른 방식으로 공유 상태를 다룬다.

### 공통점과 차이점

| 구분 | `Class` | `Actor` |
|---|---|---|
| 타입 의미 | 참조 타입 | 참조 타입 |
| 구성 | 프로퍼티와 메서드 보유 | 프로퍼티와 메서드 보유 |
| 생성 | 초기화 메서드로 인스턴스 생성 | 초기화 메서드로 인스턴스 생성 |
| 상속 | 클래스 상속 지원 | 상속 미지원 |
| 공유 가변 상태 보호 | 개발자가 Lock, Serial Queue 등으로 동기화 구현 | Actor Isolation이 격리된 상태에 대한 동시 접근을 제어 |

둘 다 프로퍼티나 메서드를 가질 수 있으며 인스턴스를 생성하여 여러 곳에서 참조할 수 있다. 차이는 공유 가변 상태를 안전하게 다루는 책임에 있다.

일반적으로 Class는 가변 프로퍼티를 여러 작업이 동시에 읽고 쓸 수 있으며, 이로 인해 데이터 레이스가 발생할 수 있다. 이를 막기 위해 개발자는 Lock이나 Serial Queue 같은 동기화 수단을 골라 일관되게 적용해야 한다.

반면 Actor는 내부 상태를 격리하고, 해당 상태에 대한 접근을 Actor Isolation 규칙으로 제어한다. 서로 다른 동시성 작업이 같은 Actor의 상태에 동시에 접근해 변경하려는 동작을 방지함으로써 **공유 가변 상태(Shared Mutable State)**를 보호한다.

### 같은 동작을 구현한 Class와 Actor

아래 두 타입은 값을 증가시키고 현재 값을 반환하는 같은 동작을 제공한다. 클래스 버전은 동시 접근을 위한 별도의 동기화 장치가 없는 간단한 예시다.

```swift
final class ClassCounter {
    private var value = 0

    func increment() {
        value += 1
    }

    func currentValue() -> Int {
        value
    }
}

actor ActorCounter {
    private var value = 0

    func increment() {
        value += 1
    }

    func currentValue() -> Int {
        value
    }
}
```

Actor 내부 메서드가 `async`로 선언되지 않았어도, Actor 바깥의 다른 격리 영역에서 호출할 때는 `await`가 필요하다.

```swift
func readCounter(_ counter: ActorCounter) async -> Int {
    await counter.currentValue()
}
```

`currentValue()` 자체는 비동기 함수로 선언되지 않았다. `await`가 필요한 이유는 호출한 쪽이 Actor의 격리 영역 밖에 있기 때문이다. Actor가 다른 작업을 처리 중이면 호출은 해당 메서드에 접근할 수 있을 때까지 기다려야 할 수 있다. 호출 문법의 `await`는 이 격리 경계 통과와 잠재적인 대기를 드러낸다.

## Actor의 실행 특성과 주의점

Actor Isolation은 격리된 상태에 대한 데이터 레이스를 막지만, 프로그램의 논리적 순서까지 자동으로 보장하지는 않는다.

### 1) FIFO 순서를 보장하지 않는다

Actor는 여러 작업의 요청을 받은 순서대로 반드시 실행한다고 약속하지 않는다. 특정 작업이 먼저 Actor에 도착했더라도, 그 작업이 항상 다른 작업보다 먼저 실행된다고 단정해서는 안 된다.

### 2) `await`에서 발생할 수 있는 재진입

Actor 메서드가 `await`에 도달하면 현재 작업은 일시 중단될 수 있다. 그 사이 Actor는 다른 작업을 실행할 수 있다. 첫 작업이 다시 실행될 때는 Actor 내부 상태가 중단 전과 달라져 있을 수 있다. 이처럼 Actor 내부의 비동기 작업이 일시 중단된 동안 다른 작업이 해당 Actor에 진입하여 메서드를 실행할 수 있는 특성을 **재진입성**이라고 한다.


<p align=center><img src="/images/technical-notes/wwdc24-swift-tour-actors-packages/actor-reentrancy.png" alt="await에서 Task 1이 중단된 동안 Task 2가 Actor 상태를 바꾸는 과정" style="max-width: 100%; height: auto;" /></p>

Task 1은 Actor 상태에 접근해 작업 A를 수행한 뒤 `await`에서 멈춘다. 중단된 동안 Task 2가 같은 Actor에 접근해 상태를 바꿀 수 있다. 이후 Task 1이 재개되어 작업 B를 수행할 때, 작업 A에서 확인했던 상태가 그대로라고 보장할 수 없다.

따라서 데이터 레이스가 없어도 논리적인 경쟁 상태(Race Condition)는 생길 수 있다. 예를 들어 `await` 앞에서 어떤 값이 특정 조건이라고 확인한 뒤, `await` 뒤에서 그 값이 여전히 같은 조건이라고 가정하면 중단 중 발생한 변경을 놓칠 수 있다.

## 논리적인 경쟁 상태를 방지하기 위한 방법

Actor를 설계할 때는 다음 원칙을 고려한다.

1. 상태 변경은 가능한 한 실행 중단 지점이 없는 동기 코드에서 완료한다.
2. `await` 앞에서 세운 상태 가정이 재개 후에도 유효한지 다시 확인한다.
3. 실행이 중단되기 전 Actor의 상태를 일관된 형태로 만들어 둔다.

### 구현 예시: 비동기 작업의 중복 실행 방지

위 설계 원칙을 활용한 사례로 WWDC21 Protect mutable state with Swift actors에서 소개한 이미지 다운로드 예시가 있다.

```swift
import Foundation

actor ImageLoader {
    private var inProgress: [URL: Task<Data, Error>] = [:]

    func load(_ url: URL) async throws -> Data {
        // 동일한 URL의 다운로드가 진행 중이라면
        // 기존 Task의 결과를 기다린다.
        if let task = inProgress[url] {
            return try await task.value
        }

        let task = Task {
            let (data, _) = try await URLSession.shared.data(from: url)
            return data
        }

        // 실행이 중단되기 전에 진행 중인 Task를 저장한다.
        inProgress[url] = task

        defer {
            inProgress[url] = nil
        }

        return try await task.value
    }
}
```
> 이 예시는 진행 중인 다운로드 작업의 저장과 재사용 원리를 설명하기 위한 단순화된 코드다.


처음 `load(_:)`가 호출되면 다운로드 `Task`를 만들고, `await`에 도달하기 전에 URL을 키로 Actor 내부 딕셔너리에 저장한다. 다운로드가 끝날 때까지 첫 호출은 `task.value`에서 중단될 수 있다. 그동안 같은 URL의 두 번째 호출이 들어오면 Actor가 재진입해 `inProgress`에서 기존 `Task`를 찾고, 새 다운로드를 만들지 않은 채 같은 결과를 기다린다.

이미지 다운로드 작업이 진행 중임을 Actor의 상태에 반영한 후 실행을 중단하면, 다른 작업이 Actor에 진입하더라도 현재 진행 상황을 파악할 수 있다. 이를 활용하여 동일한 URL에 대한 다운로드 요청이 들어왔을 때 새로운 Task를 생성하지 않고 기존 Task를 재사용하도록 구현할 수 있다.



## Package와 Module

Swift Package Manager(SPM)를 Xcode에서 사용할 때는 저장소 주소를 추가하고, 목록에 나타난 라이브러리를 선택해 앱에서 사용한다. 이 흐름에 등장하는 `Package`, `Product`, `Target`, `Module`은 관련되어 있지만 같은 대상을 가리키지는 않는다.

| 개념 | 역할 | Xcode/SPM 사용 경험과 연결하면 |
|---|---|---|
| **Package** | 소스 코드, 빌드 구성, 의존성을 담는 프로젝트 단위 | 원격 패키지를 추가할 때 입력하는 저장소 URL에 대응 |
| **Product** | 패키지가 외부에 제공하는 빌드 결과물 | 패키지를 추가한 뒤 Xcode에서 앱에 연결할 항목으로 선택 |
| **Target** | 소스 파일과 의존성, 빌드 설정을 정의하는 빌드 대상 | 라이브러리·실행 파일·테스트 등을 각각 빌드하는 단위 |
| **Module** | 컴파일 및 코드 접근의 단위 | 소스에서 `import`하는 대상 |

일반적인 Swift 소스 Target에서는 Target 이름이 Module 이름이 된다. 기본적으로 SPM은 Target 이름과 같은 디렉터리에서 소스 파일을 찾지만, `Package.swift`에서 다른 경로를 지정할 수도 있다. 이름이 같은 경우가 흔해도, Target은 빌드 구성을 정의하는 단위이고 Module은 컴파일 및 `import`의 단위라는 차이가 있다.

하나의 Product가 하나의 Target과 일대일로 대응한다고 생각하기 쉽지만, Product 하나가 여러 Target의 빌드 결과물을 묶어 제공할 수도 있다. 반대로 Package 하나가 여러 Product를 제공할 수 있다. 그러므로 Package, Product, Target, Module의 이름이 같아도 각각의 개념을 구분해야 한다.

### RxSwift 패키지 구조

아래 그림은 RxSwift 패키지의 주요 라이브러리 Product와 Target 관계를 단순화한 자료다.

<p align=center><img src="/images/technical-notes/wwdc24-swift-tour-actors-packages/figure-1.png" alt="RxSwift Package의 Product와 Target 구조" style="max-width: 100%; height: auto;" /></p>


Package의 RxSwift는 XCode에서 설치하는 패키지의 이름을 의미한다.

<p align=center><img src="/images/technical-notes/wwdc24-swift-tour-actors-packages/figure-2.png" alt="Xcode의 Swift Package 추가 화면" style="max-width: 100%; height: auto;" /></p>


### Product 선택과 의존성

Package는 여러 Product를 제공할 수 있고, 사용자는 앱에서 필요한 Product를 선택해 연결한다. 예를 들어 RxSwift를 사용하지만 테스트 보조 라이브러리인 RxTest가 필요하지 않다면 RxTest Product를 선택하지 않아도 된다.

XCode에서 패키지 설치 단계에서 설피할 Products를 선택한다.

<p align=center><img src="/images/technical-notes/wwdc24-swift-tour-actors-packages/figure-3.png" alt="Xcode에서 RxSwift Package Product를 선택하는 화면" style="max-width: 100%; height: auto;" /></p>

패키지 내부 의존성은 Target이 다른 Target을 의존하도록 정의한다. 외부 패키지의 기능을 사용해야 할 때는 Target이 외부 Package의 Product에 의존하도록 선언한다. 선택한 Product를 빌드하는 데 다른 Target이나 외부 Product가 필요하면, SPM은 선언된 의존성 그래프를 따라 필요한 요소를 가져오고 빌드한다. 따라서 Product 하나를 사용하기 위해 그 빌드에 필요한 모든 간접 의존 Product를 사용자가 일일이 선택할 필요는 없다.

예를 들어 RxCocoa의 구현이 RxSwift와 RxRelay Target에 의존한다면, RxCocoa Product를 선택했을 때 해당 의존 관계를 따라 필요한 Target들도 빌드된다. 한편 앱 코드가 어떤 라이브러리의 API를 직접 호출한다면 그 라이브러리 Product를 앱의 직접 의존성으로 명시하는 편이 의존 관계를 코드와 설정에 분명하게 드러낸다.


## 정리 및 활용

이번 학습을 통해 Swift는 Apple 플랫폼 앱 개발을 넘어 서버와 임베디드 환경에서도 사용할 수 있는 언어이며, UIKit과 SwiftUI는 Swift 언어와 구분되는 플랫폼 프레임워크라는 점을 정리했다.

또한 Actor는 특정 스레드가 아니라 공유 가변 상태를 격리해 보호한다. Actor의 격리는 데이터 레이스 방지에 도움을 주지만, FIFO 실행 순서나 `await` 전후의 논리적 조건까지 보장하지 않으므로 재진입을 고려해 상태를 검증해야 한다. SPM에서는 저장소 단위인 Package, 외부에 노출되는 Product, 빌드 대상인 Target, `import`되는 Module을 구분하면 Xcode에서 패키지를 추가하고 의존성을 선택하는 과정을 더 정확히 이해할 수 있다.

## 참고 자료

- WWDC24 — [A Swift Tour: Explore Swift’s features and design](https://developer.apple.com/videos/play/wwdc2024/10184/)
- WWDC21 — [Protect mutable state with Swift actors](https://developer.apple.com/videos/play/wwdc2021/10133/)
- RxSwift — [Package.swift](https://github.com/ReactiveX/RxSwift/blob/main/Package.swift)
