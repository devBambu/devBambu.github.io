---
title: "SwiftUI @State로 만든 Store의 init은 정말 매번 실행될까"
project: null
type: technical-notes
tags: [SwiftUI, Observation, State, MVI]
publishedDate: 2026-12-02T23:20:12+09:00
status: published
publishedUrl: https://devbambu.github.io/blog/technical-notes/swiftui-state-store-initialization/
---

# SwiftUI @State로 만든 Store의 init은 정말 매번 실행될까

MVI 구조로 화면을 만들면서, 화면의 상태를 관리하는 Store를 View의 `@State`로 소유하고 있었다.

```swift
struct PlanView: View {
    @State private var store = PlanStore()
    // ...
}
```

코드 리뷰에서 이 코드에 대해 "`PlanView`가 새로 생성될 때마다 `PlanStore`도 하나씩 만들어졌다가 버려진다"는 지적을 받았다. 처음에는 이해가 되지 않았다. 이전에 UIKit 프로젝트에서 RxFlow로 탭별 Flow를 구성했을 때는, 각 탭의 루트 화면(`UIViewController`)을 한 번만 만들어 계속 사용했다. 그래서 SwiftUI에서도 계획 탭의 화면은 탭을 처음 눌렀을 때 한 번만 만들어진다고 생각했다.

## SwiftUI가 보관하는 화면 정보

이 지적을 이해하려면 `PlanView` 인스턴스와 실제 화면이 따로 움직인다는 점부터 알아야 했다.

부모의 `body`에서 `PlanView()`가 실행되면 `PlanView` 인스턴스가 만들어진다. SwiftUI는 이 인스턴스를 받아서, 화면을 그리고 관리하는 데 필요한 정보를 자기 내부의 자료구조에 따로 만들어 힙에 보관한다. `@State` 정보(`@State`로 선언한 프로퍼티의 값)도 `PlanView` 인스턴스가 아니라 이곳에 보관된다. 이 자료구조의 정확한 구현은 공개되어 있지 않다.

`PlanView` 인스턴스는 이 정보를 SwiftUI에 전달하고 나면 버려진다. 그리고 부모의 `body`가 다시 계산되면 `PlanView()`가 다시 실행되어 새 인스턴스가 만들어진다.

## identity: 같은 화면인지 판단하는 기준

새 `PlanView` 인스턴스가 들어오면, SwiftUI는 이것이 보관 중인 화면 정보 중 어느 것에 해당하는지 맞춰본다. 이 판단 기준을 **identity**라고 한다.

- `ForEach(..., id:)`나 `.id(...)`로 직접 지정하면 그 값이 기준이 된다.
- 지정하지 않으면 **코드상 위치와 타입**이 기준이 된다. 이를 구조적 identity라고 한다.

`PlanView`에는 id를 지정하지 않았으므로 위치와 타입으로 판단한다.

```swift
// MohaView
TabView(selection: $router.selectedTab) {
    PlanNavigationStack(router: router.planRouter)   // TabView의 첫 번째 자리
        .tag(TabItem.plan)
    ReportNavigationStack(router: router.reportRouter)
        .tag(TabItem.report)
    SettingsNavigationStack(router: router.settingsRouter)
        .tag(TabItem.settings)
}

// PlanNavigationStack
NavigationStack(path: $router.path) {
    PlanView()   // NavigationStack의 첫 화면 자리
}
```

새 `PlanView` 인스턴스가 만들어져도, 그 위치는 언제나 "`TabView`의 첫 번째 자리에 있는 `PlanNavigationStack` 안, `NavigationStack`의 첫 화면 자리"이고 타입도 `PlanView`로 같다. 그래서 SwiftUI는 "아까 보관해 둔 그 `PlanView` 화면이구나"라고 판단한다. 여기서 쓰이는 `.tag`는 어떤 탭이 선택되었는지 구분하는 용도이고, identity 판단 기준은 아니다.

## @State 정보는 처음에만 초기값으로 채워진다

`@State private var store = PlanStore()`에서 `= PlanStore()`는 초기값이다. `PlanView` 인스턴스가 만들어질 때 실행되므로, 새 인스턴스가 만들어지면 `PlanStore.init`도 실행된다. 그런데도 상태가 초기화되지 않는 이유는 다음과 같다.

**처음 화면이 만들어질 때**

1. `PlanView()`가 실행되고, `PlanStore()`가 실행되어 초기값 A가 만들어진다.
2. SwiftUI는 새 화면이라고 판단하고, `@State` 정보를 보관할 공간에 A를 저장한다.

**이후 같은 화면에 대해 새 인스턴스가 만들어질 때**

1. `PlanView()`가 실행되고, `PlanStore()`가 실행되어 초기값 B가 만들어진다. **이 시점에 `PlanStore.init`은 이미 실행되었다.**
2. SwiftUI는 identity로 같은 화면이라고 판단한다. 이미 보관 중인 A가 있으므로 B는 쓰지 않고 A를 계속 사용한다.
3. 아무도 쓰지 않는 B는 버려진다.

즉 화면은 계속 같은 Store를 쓰기 때문에 상태 문제는 없다. 다만 쓰이지 않을 Store를 만들기 위해 `init`이 반복 실행될 수 있다. 리뷰가 지적한 것은 이 낭비였다. 지금은 `init`이 오늘 날짜를 계산하는 정도라 괜찮지만, 나중에 `init`에서 데이터를 조회하면 그 작업이 헛되이 반복된다.

## 그럼 실제로 언제 다시 만들어질까

리뷰를 받고 나서는 "탭을 바꿀 때마다 부모의 `body`가 다시 계산되니, `PlanView`도 그때마다 새로 만들어질 것"이라고 예상했다. 탭 화면을 구성하는 `MohaView`가 현재 선택된 탭을 갖고 있었기 때문이다.

```swift
// MohaView
@State private var router = MainRouter()

var body: some View {
    TabView(selection: $router.selectedTab) {
        PlanNavigationStack(router: router.planRouter)
        // ...
    }
}

// PlanNavigationStack
@Bindable var router: PlanRouter

var body: some View {
    NavigationStack(path: $router.path) {
        PlanView()
        // ...
    }
}
```

직접 확인하기 위해 `MohaView`와 `PlanNavigationStack`의 `body` 맨 앞에 `let _ = Self._printChanges()`를 넣었다. `_printChanges()`는 `body`가 왜 다시 계산되었는지 콘솔에 출력해 주는 디버그용 API다. `PlanStore.init`에는 `print("PlanStore init")`를 넣었다.

**앱 첫 실행 (계획 탭)**

```
MohaView: @self, @identity, __router changed.
PlanNavigationStack: @self changed.
PlanStore init
```

**리포트 탭 → 설정 탭 → 계획 탭으로 전환할 때마다**

```
MohaView: \MainRouter.selectedTab changed.
```

**계획 탭에서 홈 화면으로 나갔다가 다시 돌아왔을 때**: 출력 없음

결과는 예상과 달랐다.

- 탭을 바꿀 때마다 `MohaView`의 `body`는 다시 계산되었다.
- 하지만 `PlanNavigationStack`의 `body`는 다시 계산되지 않았고, `PlanStore.init`도 첫 실행 때 한 번만 실행되었다.

## 왜 PlanNavigationStack의 body는 건너뛰었을까

1. `MohaView`의 `body`가 다시 계산되면서 새 `PlanNavigationStack` 인스턴스가 만들어진다.
2. 하지만 `MohaView`의 `@State` 정보인 `router`는 처음 만든 `MainRouter` 객체 그대로다. 따라서 `router.planRouter`도 매번 같은 `PlanRouter` 객체다.
3. 새 `PlanNavigationStack` 인스턴스가 들고 있는 값이 이전과 같은 객체이므로, SwiftUI는 바뀐 것이 없다고 보고 `body` 호출을 건너뛴다.
4. `PlanView()`는 `PlanNavigationStack`의 `body` 안에서 만들어지므로, `PlanView`도 새로 만들어지지 않고 `PlanStore()`도 실행되지 않는다.

SwiftUI가 새 인스턴스와 이전 인스턴스를 정확히 어떻게 비교하는지는 공개되어 있지 않다. 위 설명은 이번 실험 결과와 맞는 해석이다.

정리하면 리뷰의 지적은 원리상 맞지만 조건이 있었다. **`PlanNavigationStack`의 `body`가 다시 계산될 때**에만 `PlanView`가 새로 만들어지고 `PlanStore.init`이 다시 실행된다. 지금 구조에서는 탭 전환이나 백그라운드 복귀로는 그런 일이 일어나지 않았다.

> 아직 화면 이동(push, pop) 기능이 없어 `router.path`가 바뀔 때 `PlanNavigationStack`의 `body`가 다시 계산되는지는 확인하지 못했다.

## Store를 한 단계 위에서 만들면 해결될까

Store를 `NavigationStack` 쪽에서 `@State`로 만들어 넘기는 방법도 생각했다. 하지만 `PlanNavigationStack` 인스턴스 역시 부모의 `body`가 다시 계산될 때 새로 만들어질 수 있으므로 같은 문제가 생긴다. 위치를 한 단계 올리는 것만으로는 해결되지 않는다.

## View 인스턴스를 상수로 만들어 두고 재사용하면 어떨까

`body` 안에서 매번 만들지 말고, 프로퍼티로 한 번 만들어 두고 계속 쓰면 되지 않을까 하는 생각도 들었다.

```swift
struct MohaView: View {
    @State private var router = MainRouter()
    let planNavigationStack = PlanNavigationStack(router: router.planRouter) // ❌ 컴파일 에러

    var body: some View {
        TabView(selection: $router.selectedTab) {
            planNavigationStack
            // ...
        }
    }
}
```

결론부터 말하면 이 방법은 원하는 효과를 내지 못한다.

**1. 그대로는 컴파일되지 않는다.** 프로퍼티 초기값에서는 다른 인스턴스 프로퍼티(`router`)를 쓸 수 없다. `lazy var`로 바꿔도 안 된다. `lazy var`는 처음 읽을 때 값을 만들어 구조체 안에 써 넣으므로, 읽는 동작 자체가 구조체를 변경(mutating)한다. 그런데 `body`의 getter 안에서는 `self`가 상수라서, `body`에서 `lazy var`를 읽으면 `Cannot use mutating getter on immutable value: 'self' is immutable` 에러가 난다. 설령 쓸 수 있더라도, `MohaView` 인스턴스가 새로 만들어지면 `lazy` 값도 새 인스턴스에서 다시 만들어진다.

**2. `init`에서 만들면 컴파일은 되지만, 서로 다른 router를 보게 될 가능성이 있다.** `init` 시점의 `router`는 아직 SwiftUI가 보관 중인 `@State` 정보와 연결되기 전이다. 앞에서 본 것처럼 `@State` 정보는 처음에만 초기값으로 채워지고, 이후 새 인스턴스의 초기값은 버려진다. 그렇다면 `MohaView` 인스턴스가 다시 만들어질 때, `init`에서 만든 `PlanNavigationStack`은 곧 버려질 새 router를 붙잡고, SwiftUI는 처음 보관한 router를 계속 쓰게 될 수 있다. 둘이 서로 다른 router를 보게 되면 화면 이동이 꼬일 수 있다.

> 이 문제는 `MohaView` 인스턴스가 두 번 이상 만들어져야 드러난다. `MohaView`는 탭 화면 전체를 감싸는 최상위 View라 실험에서도 앱 첫 실행 때 한 번만 만들어졌고, 이를 일부러 다시 만들게 하는 구조까지 짜서 확인하지는 않았다.

**3. 애초에 View 인스턴스 생성을 줄일 필요가 없다.** 어떻게든 1, 2를 피해도 `MohaView` 인스턴스가 다시 만들어지면 그 프로퍼티도 다시 만들어진다. 생성 위치를 한 단계 위로 옮길 뿐이다. 그리고 View 인스턴스는 만드는 비용이 거의 없다. SwiftUI는 원래 View 인스턴스를 계속 새로 만들고 비교하도록 설계되어 있으므로, 이를 막으려는 것은 프레임워크의 동작 방식과 맞지 않는다.

문제는 View 인스턴스가 다시 만들어지는 것이 아니라, **그때마다 실행되는 초기값 안에 무거운 작업이 들어가는 것**이다.

## 정리한 원칙: init은 가볍게, 무거운 일은 액션으로

부모의 `body`가 언제 다시 계산될지는 화면 구조가 바뀌면 함께 바뀐다. 지금은 `PlanStore.init`이 한 번만 실행되더라도, 나중에 `PlanNavigationStack`에 자주 바뀌는 값을 넘기게 되면 달라질 수 있다. 그래서 생성 횟수를 통제하기보다, 여러 번 실행되어도 부담이 없도록 만드는 쪽을 택했다.

### 1. init에서는 준비만 한다

`init`은 의존성을 받아 저장하고, 오늘 날짜 계산 같은 가벼운 일만 한다. 데이터 조회는 하지 않는다.

```swift
init(repository: PlanRepository, now: Date = .now, calendar: Calendar = .current) {
    self.repository = repository   // 보관만
    // today 계산 정도의 가벼운 일만
}
```

### 2. 무거운 일은 .task에서 액션으로 보낸다

```swift
// PlanView
.task {
    await store.send(.viewAppeared)   // 여기서 SwiftData 조회
}
```

- `PlanView` 인스턴스가 몇 번 새로 만들어지든 `init`이 가벼우니 문제가 없다.
- `.task`는 화면이 나타날 때 실행되고, 화면이 사라지면 자동으로 취소된다.
- "화면이 나타났다"는 사건이 액션이 되므로 MVI의 흐름과도 맞는다.

### 3. 앱 전체에서 하나여야 하는 의존성은 최상단에서 만든다

`ModelContainer`나 Repository처럼 앱 전체에서 하나만 있어야 하는 것은 `@main App`에서 만들고, `.environment`나 `init` 매개변수로 내려보낸다. Store 자체는 각 화면의 `@State`에 둬도 된다. `init`이 가볍기 때문이다.

### Store 생성 자체를 한 번으로 줄이는 방법

Store를 옵셔널로 두고 `.task`에서 한 번만 만드는 방법도 있다.

```swift
@State private var store: PlanStore?

var body: some View {
    content
        .task {
            if store == nil {
                store = PlanStore(...)
            }
        }
}
```

`PlanView` 인스턴스가 다시 만들어져도 Store는 한 번만 생성된다. 다만 쓸 때마다 옵셔널을 풀어야 해서 코드가 번거로워진다. 1번과 2번 원칙을 지키면 보통은 필요하지 않다고 판단했다.

## 결론

- UIKit의 `UIViewController`는 객체가 곧 화면이지만, SwiftUI의 View 인스턴스는 화면 정보를 전달하고 버려지는 값이었다. 실제 화면 정보와 `@State` 정보는 SwiftUI가 따로 보관한다.
- `@State`는 값을 "한 번만 만든다"가 아니라 "처음 만든 값을 유지한다"는 뜻이었다. 초기값 식 자체는 View 인스턴스가 만들어질 때마다 실행된다.
- 하지만 View 인스턴스가 언제 다시 만들어지는지는 부모의 `body`가 다시 계산되는지, 그리고 SwiftUI가 그 `body` 호출을 건너뛰는지에 따라 달라진다. 직접 확인해 보니 지금 구조에서는 탭을 바꿔도 `PlanStore.init`이 다시 실행되지 않았다.
- 리뷰에는 지금 구조를 유지하고, Store가 무거워지면 생성 위치를 다시 검토하겠다고 답했다. 대신 Store의 `init`은 가볍게 두고, 데이터 조회는 `.task`에서 보내는 액션으로 처리한다는 원칙을 정했다.
