# 贝贝学习中心 · 投影 / 电视 APK

这是一个 **WebView 壳**：APK 里只有配置页、诊断页和一点原生胶水代码，**不含站点源码、题库或故事**。启动后从你自己服务器的 Docker 容器加载网页，因此：

- 更新网站内容**不用重装 APK**，服务器上 `docker compose up -d` 即可；
- 学习进度始终在你服务器的 `./data/state.json` 里，换投影、重装 App 都不丢；
- 电脑、手机、投影访问同一地址，进度自动合并。

工程是**纯 Android Framework 实现，零第三方依赖**（没有 AndroidX、没有 Capacitor、没有 React Native），只用系统 `android.*` / `java.*` API，APK 小、启动快、构建稳定。

---

## 一、为什么需要这个壳

安卓 8.0 投影的系统 WebView 通常是 **Chrome 62 且无法通过应用商店升级**（Chrome 139 起要求 Android 10，投影最高只能装 Chrome 138）。老内核的实际问题：

| 问题 | 表现 | 处理方式 |
| --- | --- | --- |
| 不支持 `flex gap` / `gap` | 卡片挤在一起、间距全丢 | 站点 `legacy.css` 用 `grid-gap` + margin 降级，`compat.js` 真实 DOM 测量后给 `<html>` 挂 `bb-no-gap` |
| 不支持 `:focus-visible` | 遥控器焦点框消失，不知道选中了谁 | `bb-no-focus-visible` class 下改用 `:focus` 高亮 |
| 不支持 `inset` / `aspect-ratio` / `backdrop-filter` / `env()` | 遮罩错位、卡片比例异常 | `legacy.css` 逐项补降级 |
| 确认键不触发 `click()` | 遥控器按确定「没反应」 | `tv.js` 对 BUTTON / `[role=button]` / `[tabindex]` 主动 `a.click()` |
| 遥控只给 `keyCode`（DPAD 19–23 / BACK 4），`e.key` 是 `Unidentified` | 方向键失效 | `tv.js` 的 `KC` 映射 + Java 层 `dispatchKeyEvent` 统一转发 |
| 系统缺中文语音包，`speechSynthesis` 不出声 | 拼音点读没声音 | Java 原生 `TextToSpeech` 通过 `BeibeiNative` 提供给网页，浏览器语音兜底 |
| Android 9+ 默认禁止明文 HTTP | 局域网 `http://IP:8787` 白屏 | `usesCleartextTraffic` + `network_security_config` |
| 电视启动器找不到入口 | 应用列表里看不到 | `LEANBACK_LAUNCHER` + `android:banner` + `touchscreen required=false` |

按键链路（只有一条处理路径，避免重复触发）：

```
遥控器 → MainActivity.dispatchKeyEvent
       → window.__bbKey("ArrowUp" / "Enter" / ...)
       → BB.native.key() → BB.tv.handle()
       → 移动焦点 / 主动 click() / 路由返回
```

`setup.html` 与 `error.html` 也各自实现 `window.__bbKey`，因此在配置页、诊断页同样能用遥控器操作，且只用老内核支持的 ES5 与 CSS。

---

## 二、构建

### 方式 A：GitHub Actions（推荐，本机不用装 Android 环境）

仓库 → Actions → **构建投影 APK** → Run workflow：

| 输入 | 说明 |
| --- | --- |
| `server_url` | 可选。填 `http://192.168.1.10:8787` 则**预置地址**，装到投影上首次打开直接进学习页；留空则进配置页用遥控器填一次 |
| `release_tag` | 可选。填 `v1.0.0` 之类会同时发布到 GitHub Release |

也会在 `android/**` 或工作流文件有改动并推到 `main` 时自动构建；打 `v*` 标签时自动发布 Release。

产物（Artifacts，保留 90 天）：

- `beibei-study-v1.0.0-release.apk` — **推荐安装**，体积小，已签名
- `beibei-study-v1.0.0-debug.apk` — 同上，额外开启 WebView 调试，排查白屏时可用

### 方式 B：本地构建

需要 **JDK 21** 与 **Android SDK**（`platforms;android-35`、`build-tools;35.0.0`）。

```bash
cd android
./gradlew assembleRelease          # Windows: gradlew.bat assembleRelease
```

产物在 `app/build/outputs/apk/release/app-release.apk`。

预置服务器地址的三种写法（优先级从高到低）：

```bash
./gradlew assembleRelease -PbbServerUrl=http://192.168.1.10:8787
BB_SERVER_URL=http://192.168.1.10:8787 ./gradlew assembleRelease
# 或直接编辑 android/gradle.properties 的 bbServerUrl=
```

地址会写成 `BuildConfig.DEFAULT_SERVER_URL` 字符串常量。**不会把任何密钥或进度数据打进包里**。留空时 App 首次启动进入 `setup.html` 配置页，地址存在 `SharedPreferences`，之后可随时修改。

---

## 三、安装与使用

1. 服务器上先跑好 `docker compose up -d`，确认手机 / 电脑浏览器能打开 `http://服务器IP:8787/`。
2. 把 APK 拷到 U 盘插到投影，或用 `adb install -r app-release.apk` 安装。
3. 首次打开：
   - 预置过地址 → 直接进入学习页；
   - 没预置 → 进入「连接学习服务器」页。地址框聚焦时按**确定**会呼出电视自带的输入法（系统键盘）；也可以先点 `192.168.1.` / `192.168.0.` / `10.0.0.` 快捷前缀，再用遥控器 **0-9** 键补齐，不装输入法也能填完。**返回键**收起键盘、让地址框失焦，焦点回到按钮上继续用方向键。
   - 点「保存并打开」。
4. 之后遥控器：**↑↓←→** 移动焦点、**确定**进入、**返回**回上一页；连按两次返回退出 App。
5. **菜单键 / 长按返回键** → 回到地址设置页；连接失败会自动显示诊断页（访问地址、错误信息、WebView UA、检查清单）。

> App 会自动开启 TV 模式（放大界面 + 方向键导航）。家长在顶栏手动关掉后不会被覆盖。

### 电视端打字 / 输入法

电视插着遥控器时，安卓会把设备判定为「有物理键盘」，WebView 聚焦输入框也**不会自动弹软键盘**；而 APK 早期版本把「确定键」全部拦截后转发给网页，WebView 连原生按键都收不到，所以输入法永远出不来，只能靠自绘软键盘点字。

现在的处理（`MainActivity.dispatchKeyEvent`）：

- 网页把「输入框是否聚焦」通过 `BeibeiNative.setTyping(true/false)` 报给原生层（`compat.js` 统一监听 `focusin` / `focusout`，配置页自带同样的上报）；
- 输入框聚焦时按**确定** → 原生层主动 `showSoftInput(SHOW_FORCED)` 呼出系统输入法（`SHOW_FORCED` 能绕过「有物理键盘」的判断）；呼不出来时弹提示，建议去「设置 → 语言与输入法」装一个；
- 输入法接管后，遥控器按键**不再被 APK 拦截**，方向键选候选字、确定键上屏；
- **返回键** → 收起键盘 + 输入框失焦，遥控器恢复页面导航；
- 原自绘九宫格软键盘已删除，只保留快捷前缀按钮。

如果电视里一个输入法都没有（精简 ROM 常见），也可以完全不装：点快捷前缀 + 遥控器数字键就能填完 `http://192.168.1.10:8787` 这类地址。

### 中文朗读

网页 `speech.js` 的朗读优先级是：**服务器代理的微软 Azure 神经语音 → 原生 `TextToSpeech` → 浏览器 Web Speech**。Azure 在家长中心「朗读设置」里配置一次即可全设备共用，密钥只留服务器，**APK 不需要改、也不需要重新打包**；音频由 WebView 的 `<audio>` 播放（已设 `setMediaPlaybackRequiresUserGesture(false)`，逐句连读不会被拦截），老 WebView 播不了 mp3 时客户端会自动改要 WAV。

原生层用 `TextToSpeech` 加载 `Locale.SIMPLIFIED_CHINESE`；网页通过 `BeibeiNative.speak()` 调用，并监听 `ttsDone()` 结束回调，另有超时兜底防止朗读序列卡住。若没启用 Azure、投影系统又确实没有中文语音数据，朗读会静默跳过，其它功能不受影响——请在「设置 → 语言与输入法 → 文字转语音」安装中文语音包，或按根目录 README 第七节启用 Azure 语音。

---

## 四、连接失败排查

诊断页会显示实际访问地址与 WebView UserAgent。按顺序检查：

1. 服务器容器是否启动（`docker compose ps`、浏览器打开 `/api/health`）；
2. 投影与服务器是否在**同一网段 / 同一 Wi-Fi**；
3. 地址里的 IP 与端口是否正确（默认 `8787`）；
4. 手机浏览器打开同一地址能否显示网页；
5. 若设了配对码，网页会弹输入框，用遥控器**直接填数字**（如 `123456`）即可，**不要带引号**；
6. 若服务器用 HTTPS，投影也必须能访问 HTTPS，且证书需被系统信任，否则会被拦截。

也可以点「重新连接」或「修改访问地址」，无需卸载重装。

---

## 五、工程结构

```
android/
├── build.gradle / settings.gradle / gradle.properties / variables.gradle
├── gradlew / gradlew.bat / gradle/wrapper/   官方 Gradle 8.14.3 wrapper
├── app/
│   ├── build.gradle          AGP 8.13.0，namespace / BuildConfig / 签名
│   ├── debug.keystore        固定调试签名（保证覆盖安装）
│   ├── proguard-rules.pro
│   └── src/main/
│       ├── AndroidManifest.xml         TV / 投影清单
│       ├── java/com/beibei/study/MainActivity.java
│       ├── assets/setup.html           地址配置页（遥控器可操作）
│       ├── assets/error.html           连接失败诊断页
│       └── res/                       strings / styles / colors / 安全配置 / banner / launcher 图标
└── .gitignore
```

关键版本：Gradle **8.14.3**、AGP **8.13.0**、JDK **21**、`compileSdk 35` / `minSdk 24` / `targetSdk 35`。`minSdk 24` 覆盖安卓 8.0（API 26），也保证 `WebResourceRequest`、`WebResourceError` 等 WebView 回调可用。

### 关于签名

`app/debug.keystore` 是仓库内固定的调试密钥（标准口令 `android` / 别名 `androiddebugkey`），debug 与 release 都用它签名。**目的只是让每次出包签名一致，能直接覆盖安装、不丢地址配置**。它是调试签名，不是发布密钥：

- 请勿用于应用商店或对外分发；
- 若要正式发布，请自建 keystore，把配置放到环境变量 / `local.properties`，**不要提交进仓库**（`.gitignore` 已排除 `*.jks` 与 release 配置）。

### 图标

`res/drawable-xhdpi/tv_banner.png`（320×180）与 `res/mipmap-xxxhdpi/ic_launcher.png`（192×192）由 `tools/make_android_assets.py` 用 Python 标准库生成，已提交二进制文件，构建时无需再生成。

---

## 六、合规说明

- 本工程为原创实现，**未复制任何第三方项目源码**。仅参考了公开项目关于电视 / 投影兼容性的通用做法（清单声明、DPAD keyCode、确认键 `click()` 兜底、老 WebView 降级、原生 TTS 桥接）。
- `gradlew` / `gradlew.bat` / `gradle-wrapper.jar` 是 Gradle 官方 Apache-2.0 引导组件。
- `debug.keystore` 由本机 `keytool` 自行生成，与任何参考项目无关。
- 站点与 APK 均不接入第三方云服务，不上传学习数据。
