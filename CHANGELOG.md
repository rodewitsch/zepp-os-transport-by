# Changelog

All notable changes to this project will be documented in this file. See [standard-version](https://github.com/conventional-changelog/standard-version) for commit guidelines.

### [1.9.2](https://github.com/rodewitsch/zepp-os-transport-by/compare/v1.9.1...v1.9.2) (2026-12-07)


### Bug Fixes

* **api:** load schedule through a JSON relay — Zepp's side service rejects NDJSON responses
* **api:** accept single-item NDJSON boards and retry 429/5xx responses

### [1.9.1](https://github.com/rodewitsch/zepp-os-transport-by/compare/v1.9.0...v1.9.1) (2026-12-06)


### Bug Fixes

* **app-side:** parse single-item NDJSON boards ([c8a5b5b](https://github.com/rodewitsch/zepp-os-transport-by/commit/c8a5b5b0f73952615a31f30e0b28512e76a72c59))

## [1.9.0](https://github.com/rodewitsch/zepp-os-transport-by/compare/v1.8.0...v1.9.0) (2026-09-22)


### Features

* **i18n:** add English localization with automatic language detection ([e094b2a](https://github.com/rodewitsch/zepp-os-transport-by/commit/e094b2a50575a3cfba096d89686ce0b1a420d2d9))


### Bug Fixes

* **i18n:** define the missing readSetting helper in the side service ([e42d9cc](https://github.com/rodewitsch/zepp-os-transport-by/commit/e42d9cc81970b6b74f7a2dd9aad9d843f0fe8794))
* **sync:** stop the watch from overwriting favourites added on the phone ([ec1d39c](https://github.com/rodewitsch/zepp-os-transport-by/commit/ec1d39c4a17eccc4979b073a3f7224ec9332d0e5))

## [1.8.0](https://github.com/rodewitsch/zepp-os-transport-by/compare/v1.7.0...v1.8.0) (2026-09-15)


### Features

* **analytics:** per-screen events, phone settings tracking and device info ([d05f375](https://github.com/rodewitsch/zepp-os-transport-by/commit/d05f375b1b4beacad3cadbac61df0e6fb5e79c50))
* choose which transport types are shown on the watch ([baef80b](https://github.com/rodewitsch/zepp-os-transport-by/commit/baef80b28bd575c725f4b7ee331c2ce66fb3f259))

## [1.7.0](https://github.com/rodewitsch/zepp-os-transport-by/compare/v1.6.0...v1.7.0) (2026-09-09)


### Features

* replace animated spinner with plain black loading screen ([e4168c0](https://github.com/rodewitsch/zepp-os-transport-by/commit/e4168c05f110eebb56e858309e42bfd94c485b0c))

## [1.6.0](https://github.com/rodewitsch/zepp-os-transport-by/compare/v1.5.0...v1.6.0) (2026-09-01)


### Features

* add donate button with QR code and phone settings link ([f9f40aa](https://github.com/rodewitsch/zepp-os-transport-by/commit/f9f40aa387eeb8f3f1ee265f0db9d04118872f91))
* make light theme default in settings page ([3ba4a4d](https://github.com/rodewitsch/zepp-os-transport-by/commit/3ba4a4d8cc8d8cedebe933226631fad1327bbd47))


### Bug Fixes

* **analytics:** route GA4 events through app-side ([a5bf024](https://github.com/rodewitsch/zepp-os-transport-by/commit/a5bf024ad6aeff33b51514ef2a810b182eaf484c))

## [1.5.0](https://github.com/rodewitsch/zepp-os-transport-by/compare/v1.4.0...v1.5.0) (2026-08-16)


### Features

* confirm favorite stop deletion in settings ([3b8ea6a](https://github.com/rodewitsch/zepp-os-transport-by/commit/3b8ea6a8a0079f07c40f1abba9ef511f8e3205ce))

## [1.4.0](https://github.com/rodewitsch/zepp-os-transport-by/compare/v1.3.0...v1.4.0) (2026-08-14)


### Features

* add expandable route details button to favorite stops ([a4ba79d](https://github.com/rodewitsch/zepp-os-transport-by/commit/a4ba79deff69ffedf763fa8889aac24049d4bf48))
* add manual dark/light theme toggle to settings ([c5b266a](https://github.com/rodewitsch/zepp-os-transport-by/commit/c5b266a4e94611e1941f9f77d2ff3479a807bd90))
* add route number badges to favorite stops in settings ([9cca98f](https://github.com/rodewitsch/zepp-os-transport-by/commit/9cca98fe16b04e9fc9d46a93e3619e6967295f1a))
* add settings page with theme toggle and refresh interval ([06a4eba](https://github.com/rodewitsch/zepp-os-transport-by/commit/06a4eba23267c7af285838d88d6ad0e5771fbf6d))
* add system-aware dark/light theme to settings page ([e0fc9ef](https://github.com/rodewitsch/zepp-os-transport-by/commit/e0fc9ef45b043352ae23efe7c5fbce7981854d41))
* split settings into general and stops sections, add refresh interval ([b167386](https://github.com/rodewitsch/zepp-os-transport-by/commit/b167386f3703ceea3b91b5cab3dd408e5fcda30f))

## [1.3.0](https://github.com/rodewitsch/zepp-os-transport-by/compare/v1.2.2...v1.3.0) (2026-08-06)

### [1.2.2](https://github.com/rodewitsch/zepp-os-transport-by/compare/v1.2.1...v1.2.2) (2026-07-30)


### Bug Fixes

* increase arrivals scrollable canvas so last row is not clipped on round screens ([488e1a1](https://github.com/rodewitsch/zepp-os-transport-by/commit/488e1a1dc1398253f0037cb6e2c871be28f3a298))

### [1.2.1](https://github.com/rodewitsch/zepp-os-transport-by/compare/v1.2.0...v1.2.1) (2026-07-23)


### Features

* add support for trex3, trex3pro, active2, bipmax ([b3f1e50](https://github.com/rodewitsch/zepp-os-transport-by/commit/b3f1e502a16a2fbca52520d3f7bfdfcead4cb711))


### Bug Fixes

* make entire stop card area tappable, not just text elements ([074922b](https://github.com/rodewitsch/zepp-os-transport-by/commit/074922b5355e744465d73a576af8560cb8a609c3))
* now favorite stop icons centering ([44e1b0e](https://github.com/rodewitsch/zepp-os-transport-by/commit/44e1b0efe5462d8cd0cfa0c4e0f892bc8b575703))
* wrap arrivals list in scrollable container ([0bf23a9](https://github.com/rodewitsch/zepp-os-transport-by/commit/0bf23a9658fdddccf0ecf4ab094617e09eb5deb8))

## [1.2.0](https://github.com/rodewitsch/zepp-os-transport-by/compare/v1.1.0...v1.2.0) (2026-07-10)


### Features

* balance 2 setup ([96a70fc](https://github.com/rodewitsch/zepp-os-transport-by/commit/96a70fc900a2e20581df43dd4156420b6080df05))
* enhancements for round screens ([f068268](https://github.com/rodewitsch/zepp-os-transport-by/commit/f0682685447e3d7d734500fb1e2c9cde365e1613))

## [1.1.0](https://github.com/rodewitsch/zepp-os-transport-by/compare/v1.0.0...v1.1.0) (2026-06-10)


### Features

* change start screen appearance ([ed1fc8a](https://github.com/rodewitsch/zepp-os-transport-by/commit/ed1fc8ae823a5f0705a9ae9fb0125d9c43b18d41))

## 1.0.0 (2026-05-02)


### Features

* add arrivals auto update ([a751965](https://github.com/rodewitsch/zepp-os-transport-by/commit/a751965e124460fe5199b18225af760ffb0f4966))
* add load spinners, add scroll ([6f70c66](https://github.com/rodewitsch/zepp-os-transport-by/commit/6f70c66275f36e8708dfc5ef410a117f3e7ba363))
* add remove favorite bus stop button ([a42fd33](https://github.com/rodewitsch/zepp-os-transport-by/commit/a42fd33498d4defaef263448e4fa58524e6e4584))
* do not turn off display in arrivals screen ([8c83f31](https://github.com/rodewitsch/zepp-os-transport-by/commit/8c83f31ed8731df40739d8350f8acaf8a295779a))
* draft of settings page ([fddfec9](https://github.com/rodewitsch/zepp-os-transport-by/commit/fddfec90979a04eff8ca336169ca35e6abbbfa3f))
* draw bus schedule ([5aa3236](https://github.com/rodewitsch/zepp-os-transport-by/commit/5aa323658878a17d1830b5a72139f05fad9940df))
* draw bus stop short schedule ([c110466](https://github.com/rodewitsch/zepp-os-transport-by/commit/c110466d38fa7006d3ae553304804ccbcfa6e22a))
* exclude minibuses from schedule ([3e4cfdc](https://github.com/rodewitsch/zepp-os-transport-by/commit/3e4cfdca443e554c69adb0183b7cfb921b84b417))
* make favorite stop texts bigger ([9223af2](https://github.com/rodewitsch/zepp-os-transport-by/commit/9223af29229af69107ae3a46af41882e6a8d1f82))
* new app name ([cecc99d](https://github.com/rodewitsch/zepp-os-transport-by/commit/cecc99d25b8f54ebc77168211fd62ed5fcf6cc84))
* new remove button ([a41138a](https://github.com/rodewitsch/zepp-os-transport-by/commit/a41138a69a3ef124e2e02950c42f29fba304ba91))
* remove header, add stop address ([5f6336c](https://github.com/rodewitsch/zepp-os-transport-by/commit/5f6336c7b8165037870b99984c457274bc922616))
* remove stops normalization ([507e65a](https://github.com/rodewitsch/zepp-os-transport-by/commit/507e65af3faf06a0150c32abf0e42fad47806674))
* search on keyboard close, move input lower ([d81af2a](https://github.com/rodewitsch/zepp-os-transport-by/commit/d81af2afc14e47964728a3d0f0c24b52294142d5))
* style settings page ([fedf3f6](https://github.com/rodewitsch/zepp-os-transport-by/commit/fedf3f68476769f7b43a9c8e59d61ecbe8d8077a))
* translate labels to russian, enhance stops sliding ([538df89](https://github.com/rodewitsch/zepp-os-transport-by/commit/538df89559da785d71a496fe42487ee29cac39a2))


### Bug Fixes

* arrivals rendering ([d80c63b](https://github.com/rodewitsch/zepp-os-transport-by/commit/d80c63b1ba397840a8678ecd3f4ae51d0d5c53e1))
* permissions ([282d917](https://github.com/rodewitsch/zepp-os-transport-by/commit/282d917daae93933647ab2f2bdd66aa20d62fdc3))
