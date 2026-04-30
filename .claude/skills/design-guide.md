# StrucWrite 디자인 가이드

> **참고 소스**: `stitch/` 폴더의 실제 구현 소스를 기반으로 작성된 디자인 시스템 가이드입니다.
> 새로운 UI를 구현할 때는 반드시 아래 규칙을 따르고, 필요 시 원본 소스를 직접 참고하세요.

## 참고 소스 파일

| 화면 | 소스 경로 | 스크린샷 |
|------|-----------|---------|
| 홈/랜딩 페이지 | `stitch/home_page/code.html` | `stitch/home_page/screen.png` |
| 대시보드 & 에디터 | `stitch/dashboard_&_editor/code.html` | `stitch/dashboard_&_editor/screen.png` |
| 퍼블릭 보드 & 탐색 | `stitch/public_board_explore/code.html` | `stitch/public_board_explore/screen.png` |

---

## 1. 기술 스택

```html
<!-- Tailwind CSS (필수) -->
<script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>

<!-- Material Symbols Outlined 아이콘 -->
<link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet"/>

<!-- Inter 폰트 -->
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet"/>
```

---

## 2. Tailwind 설정 (tailwind.config)

모든 화면에서 동일한 Tailwind 설정을 사용합니다. **절대 임의로 변경하지 마세요.**

```javascript
tailwind.config = {
    darkMode: "class",  // HTML 태그에 class="dark" 추가로 다크모드 활성화
    theme: {
        extend: {
            colors: {
                "primary": "#94a9ad",          // 메인 컬러 (뮤트 틸/그레이)
                "accent": "#d7ceb2",            // 포인트 컬러 (따뜻한 베이지)
                "secondary": "#d7ceb2",         // accent와 동일 (home_page에서 사용)
                "background-light": "#f7f7f7",  // 라이트 모드 배경
                "background-dark": "#181a1a",   // 다크 모드 배경
                "neutral-text": "#333333",      // 본문 텍스트
                "neutral-border": "#E0E0E0",    // 기본 보더
            },
            fontFamily: {
                "display": ["Inter", "sans-serif"]
            },
            borderRadius: {
                "DEFAULT": "0.125rem",  // 2px - 매우 미세한 라운드
                "lg": "0.25rem",        // 4px
                "xl": "0.5rem",         // 8px
                "full": "0.75rem",      // 12px
            },
        },
    },
}
```

---

## 3. 컬러 팔레트

### 사용 원칙
- `primary` (#94a9ad): CTA 버튼, 활성 상태, 링크 호버, 아이콘 강조
- `accent` (#d7ceb2): 배경 보조색, 사이드바, 태그, 커스텀 스크롤바
- `background-light` (#f7f7f7): 라이트 모드 전체 배경
- `background-dark` (#181a1a): 다크 모드 전체 배경

### 투명도 활용 패턴

```html
<!-- 배경에 투명도를 주어 레이어감 표현 -->
bg-primary/10   <!-- 매우 연한 primary 배경 -->
bg-primary/20   <!-- 활성 사이드바 아이템, 태그 -->
bg-accent/10    <!-- 다크모드 사이드바 -->
bg-accent/20    <!-- 필터 버튼 비활성 상태 -->
bg-accent/30    <!-- 사이드바 배경, 태그 -->
bg-accent/40    <!-- 아바타 배경 -->

<!-- 보더에 투명도 -->
border-primary/10   <!-- 카드 기본 보더 -->
border-primary/20   <!-- 네비게이션 바 하단 보더 -->
border-primary/40   <!-- 카드 호버 시 보더 -->
border-accent/20    <!-- 사이드바 내부 구분선 -->
```

---

## 4. 타이포그래피

```html
<!-- 기본 body 설정 -->
<body class="font-display">
<style>body { font-family: 'Inter', sans-serif; }</style>

<!-- 제목 계층 -->
<h1 class="text-5xl md:text-7xl font-black tracking-tight">  <!-- 히어로 제목 -->
<h2 class="text-3xl md:text-4xl font-bold">                  <!-- 섹션 제목 -->
<h3 class="text-xl font-bold">                               <!-- 카드/컴포넌트 제목 -->
<h4 class="text-lg font-bold">                               <!-- 소제목 -->

<!-- 본문 -->
<p class="text-lg leading-relaxed text-neutral-text">         <!-- 큰 본문 -->
<p class="text-sm text-slate-600 dark:text-slate-400">        <!-- 일반 본문 -->
<p class="text-xs text-slate-500">                            <!-- 보조 텍스트 -->

<!-- 레이블/배지 (항상 uppercase + tracking-wider) -->
<span class="text-[10px] font-bold uppercase tracking-wider"> <!-- 태그/배지 텍스트 -->
<span class="text-xs font-bold uppercase tracking-widest">   <!-- 섹션 레이블 -->

<!-- 로고/브랜드 -->
<span class="font-bold text-xl tracking-tight uppercase">     <!-- 브랜드명 -->
```

---

## 5. 컴포넌트 패턴

### 5-1. 네비게이션 바

**참고**: `stitch/home_page/code.html` line 48, `stitch/public_board_explore/code.html` line 49

```html
<nav class="sticky top-0 z-50 bg-background-light/80 dark:bg-background-dark/80 backdrop-blur-md border-b border-neutral-border dark:border-white/10">
    <div class="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <!-- 로고 영역 -->
        <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-primary text-3xl">architecture</span>
            <span class="font-bold text-xl tracking-tight text-black dark:text-white uppercase">BrandName</span>
        </div>
        <!-- 메뉴 링크 -->
        <div class="hidden md:flex items-center gap-10">
            <a class="text-sm font-medium hover:text-primary transition-colors" href="#">Menu</a>
        </div>
        <!-- 액션 버튼 -->
        <div class="flex items-center gap-4">
            <button class="text-sm font-medium px-4 py-2 hover:bg-neutral-border/50 dark:hover:bg-white/5 rounded transition-colors">Log In</button>
            <button class="bg-primary hover:brightness-95 text-white text-sm font-bold px-5 py-2 rounded shadow-sm transition-all">Get Started</button>
        </div>
    </div>
</nav>
```

### 5-2. 사이드바 레이아웃

**참고**: `stitch/dashboard_&_editor/code.html` line 54

```html
<div class="flex h-screen overflow-hidden">
    <!-- 사이드바 -->
    <aside class="w-64 bg-accent/30 dark:bg-accent/10 border-r border-accent/20 flex flex-col h-full shrink-0">
        <!-- 헤더 -->
        <div class="p-6 flex flex-col gap-1">
            <h1 class="text-lg font-bold tracking-tight">Workspace Title</h1>
            <p class="text-xs font-medium uppercase tracking-widest text-slate-500">subtitle</p>
        </div>
        <!-- 네비게이션 아이템 -->
        <nav class="flex-1 px-4 py-2 space-y-1 overflow-y-auto custom-scrollbar">
            <!-- 비활성 아이템 -->
            <button class="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded hover:bg-accent/20 transition-colors">
                <span class="material-symbols-outlined text-slate-600 dark:text-slate-400">folder</span>
                <span>Label</span>
            </button>
            <!-- 활성 아이템 -->
            <button class="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded bg-primary/20 text-slate-900 dark:text-white transition-colors">
                <span class="material-symbols-outlined text-primary">folder</span>
                <span>Active Label</span>
            </button>
        </nav>
        <!-- 하단 CTA -->
        <div class="p-4 border-t border-accent/20">
            <button class="w-full bg-primary hover:bg-primary/90 text-slate-900 font-bold py-3 rounded flex items-center justify-center gap-2">
                <span class="material-symbols-outlined text-lg">add</span>
                <span class="text-sm">New Item</span>
            </button>
        </div>
    </aside>
    <!-- 메인 콘텐츠 -->
    <main class="flex-1 flex flex-col h-full bg-white dark:bg-background-dark relative">
        <!-- 콘텐츠 -->
    </main>
</div>
```

### 5-3. 카드 컴포넌트

**참고**: `stitch/public_board_explore/code.html` line 111, `stitch/home_page/code.html` line 162

```html
<!-- 이미지 카드 (public_board_explore 패턴) -->
<div class="group flex flex-col bg-white dark:bg-slate-900 border border-primary/10 rounded overflow-hidden hover:border-primary/40 transition-all hover:shadow-sm">
    <!-- 썸네일 -->
    <div class="w-full aspect-video bg-cover bg-center" style="background-image: url('...')"></div>
    <div class="p-5 flex flex-col flex-1">
        <!-- 태그 영역 -->
        <div class="flex justify-between items-start mb-2">
            <div class="flex gap-2">
                <span class="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-accent/30 text-slate-700 rounded-sm">Tag</span>
                <span class="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-primary/20 text-primary rounded-sm">Category</span>
            </div>
            <span class="material-symbols-outlined text-slate-400 text-lg cursor-pointer hover:text-primary transition-colors">bookmark</span>
        </div>
        <!-- 제목 (호버 시 primary 색상) -->
        <h3 class="text-lg font-bold mb-1 leading-snug group-hover:text-primary transition-colors">Card Title</h3>
        <!-- 메타 정보 -->
        <p class="text-xs text-slate-500 mb-4">By Author • 2 days ago</p>
        <!-- 본문 (3줄 제한) -->
        <p class="text-sm text-slate-600 dark:text-slate-400 line-clamp-3 mb-6 flex-1">Content...</p>
        <!-- 카드 푸터 -->
        <div class="flex items-center justify-between mt-auto pt-4 border-t border-slate-100 dark:border-slate-800">
            <div class="flex items-center gap-3 text-slate-400 text-xs">
                <div class="flex items-center gap-1">
                    <span class="material-symbols-outlined text-base">visibility</span>
                    <span>1.2k</span>
                </div>
            </div>
            <button class="text-primary text-sm font-bold hover:underline">Read More</button>
        </div>
    </div>
</div>

<!-- 텍스트 카드 (home_page 패턴) -->
<div class="bg-white dark:bg-neutral-800 p-6 rounded border border-neutral-border dark:border-white/5 hover:shadow-lg transition-all group">
    <!-- 작성자 정보 -->
    <div class="flex items-center gap-2 mb-4">
        <div class="w-6 h-6 rounded-full bg-secondary/30"></div>
        <span class="text-xs font-medium text-slate-500">Author Name</span>
        <span class="text-[10px] text-slate-400">• 2 days ago</span>
    </div>
    <!-- 제목 -->
    <h4 class="text-lg font-bold mb-2 group-hover:text-primary transition-colors">Title</h4>
    <!-- 본문 -->
    <p class="text-sm text-neutral-text dark:text-slate-400 mb-6 line-clamp-3">Content...</p>
    <!-- 하단 메타 -->
    <div class="flex items-center justify-between">
        <div class="flex gap-2">
            <span class="bg-background-light dark:bg-white/5 px-2 py-1 text-[10px] font-bold rounded text-slate-500 uppercase">Tag</span>
        </div>
        <span class="material-symbols-outlined text-slate-400 text-sm">bookmark</span>
    </div>
</div>
```

### 5-4. 버튼 시스템

```html
<!-- Primary 버튼 (주요 액션) -->
<button class="bg-primary hover:brightness-95 text-white font-bold px-5 py-2 rounded shadow-sm transition-all">
    Primary Action
</button>

<!-- Secondary 버튼 (보조 액션) -->
<button class="bg-secondary/20 hover:bg-secondary/30 text-slate-800 dark:text-slate-200 font-bold px-8 py-4 rounded transition-all">
    Secondary Action
</button>

<!-- Outline 버튼 -->
<button class="border-2 border-neutral-border dark:border-white/10 hover:border-primary text-sm font-bold rounded transition-colors uppercase tracking-widest px-8 py-3">
    Outline Action
</button>

<!-- Ghost 버튼 -->
<button class="text-sm font-medium px-4 py-2 hover:bg-neutral-border/50 dark:hover:bg-white/5 rounded transition-colors">
    Ghost Action
</button>

<!-- 필터 탭 버튼 - 활성 -->
<button class="flex h-9 items-center justify-center rounded bg-primary px-4 text-white text-sm font-medium">
    Active Filter
</button>

<!-- 필터 탭 버튼 - 비활성 -->
<button class="flex h-9 items-center justify-center rounded bg-accent/20 dark:bg-accent/10 px-4 text-slate-700 dark:text-slate-300 hover:bg-accent/30 text-sm font-medium transition-colors">
    Inactive Filter
</button>

<!-- 플로팅 Pill 버튼 (에디터 하단) -->
<div class="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-full px-4 py-2 z-10">
    <button class="p-2 text-slate-500 hover:text-primary hover:bg-primary/10 rounded-full transition-all">
        <span class="material-symbols-outlined">link</span>
    </button>
    <!-- 구분선 -->
    <div class="w-[1px] h-6 bg-slate-200 dark:bg-slate-700 mx-1"></div>
    <button class="bg-primary text-slate-900 font-bold px-4 py-1.5 rounded-full text-xs shadow-sm hover:brightness-95">
        Publish
    </button>
</div>
```

### 5-5. 태그/배지

```html
<!-- accent 배경 태그 (일반 카테고리) -->
<span class="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-accent/30 text-slate-700 rounded-sm">Tag</span>

<!-- primary 배경 태그 (강조 카테고리) -->
<span class="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-primary/20 text-primary rounded-sm">Category</span>

<!-- 에디터 메타 태그 -->
<span class="bg-accent/40 dark:bg-accent/20 text-slate-700 dark:text-slate-300 text-[10px] px-2 py-1 rounded font-bold">#TAG</span>

<!-- 추가 버튼 태그 -->
<button class="border border-dashed border-accent/60 text-slate-400 text-[10px] px-2 py-1 rounded font-bold hover:border-primary transition-colors">+ ADD</button>
```

### 5-6. 피처 카드 (홈 페이지)

**참고**: `stitch/home_page/code.html` line 114

```html
<div class="group">
    <!-- 아이콘 컨테이너 (호버 시 primary 배경으로 전환) -->
    <div class="w-14 h-14 bg-secondary/10 rounded flex items-center justify-center mb-6 group-hover:bg-primary transition-colors duration-300">
        <span class="material-symbols-outlined text-primary group-hover:text-white transition-colors duration-300">icon_name</span>
    </div>
    <h3 class="text-xl font-bold mb-3">Feature Title</h3>
    <p class="text-neutral-text dark:text-slate-400 leading-relaxed">Description text here.</p>
</div>
```

### 5-7. 검색 바

**참고**: `stitch/public_board_explore/code.html` line 59

```html
<label class="flex flex-col w-full h-10">
    <div class="flex w-full flex-1 items-stretch rounded border border-primary/30 bg-white dark:bg-slate-800 h-full overflow-hidden">
        <div class="text-primary flex items-center justify-center pl-3">
            <span class="material-symbols-outlined">search</span>
        </div>
        <input class="form-input flex w-full min-w-0 flex-1 border-none focus:ring-0 bg-transparent text-sm font-normal px-3" placeholder="Search..."/>
    </div>
</label>
```

### 5-8. 섹션 제목 패턴

```html
<!-- 중앙 정렬 섹션 제목 (홈 페이지 패턴) -->
<div class="text-center mb-20">
    <h2 class="text-3xl md:text-4xl font-bold text-black dark:text-white mb-4">Section Title</h2>
    <!-- 포인트 라인 (secondary 색상) -->
    <div class="w-20 h-1 bg-secondary mx-auto mb-6"></div>
    <p class="text-neutral-text dark:text-slate-400 max-w-2xl mx-auto">Description</p>
</div>

<!-- 좌측 정렬 + 필터 버튼 (공개 보드 패턴) -->
<div class="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
    <div>
        <h2 class="text-3xl font-bold text-black dark:text-white mb-4">Section Title</h2>
        <p class="text-neutral-text dark:text-slate-400">Subtitle description.</p>
    </div>
    <div class="flex gap-4">
        <button class="text-sm font-bold border-b-2 border-primary text-primary pb-1">Active Tab</button>
        <button class="text-sm font-bold border-b-2 border-transparent text-slate-400 hover:text-slate-600 pb-1 transition-colors">Inactive Tab</button>
    </div>
</div>
```

---

## 6. 레이아웃 패턴

### 그리드 레이아웃

```html
<!-- 3컬럼 피처 그리드 -->
<div class="grid md:grid-cols-3 gap-12">...</div>

<!-- 반응형 카드 그리드 -->
<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">...</div>

<!-- 2컬럼 그리드 -->
<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">...</div>
```

### 히어로 섹션

**참고**: `stitch/home_page/code.html` line 69

```html
<header class="relative overflow-hidden pt-16 pb-24 md:pt-32 md:pb-40">
    <!-- 배경 데코레이션 -->
    <div class="absolute inset-0 z-0">
        <div class="absolute top-0 right-0 w-1/2 h-full bg-secondary/10 -skew-x-12 translate-x-1/4"></div>
    </div>
    <div class="max-w-7xl mx-auto px-6 relative z-10">
        <div class="flex flex-col lg:flex-row items-center gap-16">
            <!-- 텍스트 영역 -->
            <div class="flex-1 text-center lg:text-left">
                <h1 class="text-5xl md:text-7xl font-black leading-[1.1] tracking-tight mb-6">
                    Headline with <span class="text-primary">highlight</span>
                </h1>
                <!-- CTA 버튼 그룹 -->
                <div class="flex flex-col sm:flex-row items-center gap-4">
                    <button class="bg-primary hover:brightness-90 text-white font-bold px-8 py-4 rounded text-lg">Primary CTA</button>
                    <button class="bg-secondary/20 hover:bg-secondary/30 font-bold px-8 py-4 rounded text-lg">Secondary CTA</button>
                </div>
            </div>
            <!-- 이미지/미리보기 영역 -->
            <div class="flex-1 w-full max-w-2xl">
                <div class="aspect-video bg-white dark:bg-neutral-800 rounded-lg shadow-2xl border border-neutral-border dark:border-white/10 p-2 overflow-hidden relative group">
                    <!-- 콘텐츠 -->
                    <div class="absolute inset-0 bg-gradient-to-tr from-primary/20 to-transparent pointer-events-none"></div>
                </div>
            </div>
        </div>
    </div>
</header>
```

### CTA 섹션

**참고**: `stitch/home_page/code.html` line 227

```html
<section class="py-24">
    <div class="max-w-5xl mx-auto px-6">
        <div class="bg-secondary/20 dark:bg-neutral-800/50 p-12 md:p-20 rounded-xl text-center border border-secondary/30">
            <h2 class="text-4xl font-black text-black dark:text-white mb-6">CTA Headline</h2>
            <p class="text-lg text-neutral-text dark:text-slate-300 mb-10 max-w-xl mx-auto">Supporting text.</p>
            <div class="flex flex-col sm:flex-row justify-center gap-4">
                <button class="bg-primary hover:brightness-90 text-white font-bold px-10 py-4 rounded">Primary</button>
                <button class="bg-white dark:bg-background-dark border border-neutral-border dark:border-white/10 hover:bg-neutral-50 text-black dark:text-white font-bold px-10 py-4 rounded">Secondary</button>
            </div>
        </div>
    </div>
</section>
```

---

## 7. 유틸리티

### 커스텀 스크롤바

**참고**: `stitch/dashboard_&_editor/code.html` line 39

```css
.custom-scrollbar::-webkit-scrollbar { width: 4px; }
.custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
.custom-scrollbar::-webkit-scrollbar-thumb { background: #d7ceb2; border-radius: 10px; }
```

### 아이콘 사용법

```html
<!-- 기본 설정 -->
<style>
.material-symbols-outlined {
    font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24;
}
</style>

<!-- 아이콘 사용 (텍스트처럼 취급됨) -->
<span class="material-symbols-outlined text-primary">icon_name</span>
<span class="material-symbols-outlined text-lg">settings</span>
<span class="material-symbols-outlined text-3xl">architecture</span>

<!-- 주요 아이콘 목록 -->
<!-- architecture, folder, edit_note, dashboard_customize, attach_file -->
<!-- push_pin, add, menu, chevron_right, visibility_off -->
<!-- share, settings, search, filter_list, bookmark -->
<!-- description, link, image, format_list_bulleted -->
<!-- format_size, format_quote, schedule, bar_chart -->
<!-- visibility, chat_bubble_outline, download, expand_more -->
<!-- mail, close, check -->
```

### 다크 모드 패턴

```html
<!-- HTML 태그에 class 추가로 다크모드 전환 -->
<html class="light">  <!-- 라이트 모드 -->
<html class="dark">   <!-- 다크 모드 -->

<!-- 다크 모드 클래스 패턴 -->
dark:bg-background-dark       <!-- 배경 전환 -->
dark:text-slate-100           <!-- 텍스트 전환 -->
dark:border-white/10          <!-- 보더 전환 -->
dark:bg-slate-900             <!-- 컴포넌트 배경 전환 -->
dark:text-slate-400           <!-- 서브 텍스트 전환 -->
```

### 반응형 패턴

```html
<!-- 모바일 우선, 데스크탑 확장 -->
<div class="flex flex-col lg:flex-row">    <!-- 모바일: 세로, 데스크탑: 가로 -->
<div class="hidden md:flex">              <!-- 모바일 숨김 -->
<div class="px-4 sm:px-10">              <!-- 패딩 반응형 -->
<div class="text-3xl md:text-7xl">       <!-- 텍스트 반응형 -->
<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3"> <!-- 그리드 반응형 -->
```

---

## 8. 디자인 원칙

1. **미니멀리즘**: 불필요한 장식 요소 없이 기능 중심으로 설계
2. **집중 유도**: 집중을 방해하는 시각적 노이즈 최소화
3. **일관성**: 모든 화면에서 동일한 컬러, 타이포그래피, 컴포넌트 패턴 사용
4. **다크 모드**: 모든 컴포넌트에서 `dark:` 클래스 필수 지원
5. **미세한 라운드**: `border-radius`는 최소화 (2px~8px), pill 형태는 `rounded-full` (12px)
6. **호버 효과**: `transition-all` 또는 `transition-colors`로 부드러운 인터랙션
7. **그림자 절제**: `shadow-sm` 또는 `shadow-2xl`만 사용, 중간 단계 최소화
8. **투명도 레이어링**: 단색 대신 `bg-primary/20` 같은 투명도로 깊이감 표현

---

## 9. 새 화면 구현 체크리스트

- [ ] `tailwind.config` 설정 복사 (컬러, 폰트, 보더 반경)
- [ ] Material Symbols + Inter 폰트 링크 추가
- [ ] `dark:` 클래스 모든 컴포넌트에 적용
- [ ] `transition-colors` / `transition-all` 인터랙티브 요소에 적용
- [ ] 반응형 클래스 (`sm:`, `md:`, `lg:`) 적용
- [ ] 커스텀 스크롤바 필요 시 CSS 추가
- [ ] 태그/배지는 `uppercase tracking-wider text-[10px]` 적용
- [ ] 섹션 간격: `py-24` 기준
- [ ] 최대 너비: `max-w-7xl mx-auto px-6`
