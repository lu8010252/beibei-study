# 贝贝学习中心

面向 **3–6 岁、零汉字基础** 儿童的简体中文识字与阅读网站。原创「方块探险 / 收集字灵」风格，不含任何第三方卡通素材。

整站是**零构建的纯静态站点**（classic script + `window.BB` 命名空间），既能直接双击 `index.html` 打开，也能放在自己的服务器上供电脑、手机、平板、投影一起使用。学习进度由你自己的服务器保管，**不经过任何第三方云服务**。

---

## 一、快速开始（服务器 Docker，7×24 常驻）

**正式部署只走 Docker 容器**：容器 `restart: unless-stopped`，随服务器上的 Docker 服务开机自启、长期常驻；不需要电脑一直开着，服务器上也不需要装 Python、不需要放源码、不需要现场构建镜像。所有设备（电脑 / 手机 / 平板 / 投影 APK）访问**同一个地址**，进度自动合并同步。

### 1. 拿到现成镜像（amd64 / arm64 双架构，不用自己构建）

GitHub Actions 会同时构建 **amd64 与 arm64** 两种架构，分别导出成可直接 `docker load` 的镜像包。**先按服务器架构选包**：

| 服务器 `uname -m` | 下载文件 | 典型设备 |
| --- | --- | --- |
| `x86_64` / `amd64` | `beibei-study-image-amd64.tar.gz` | 旧电脑、x86 迷你主机、x86 NAS |
| `aarch64` / `arm64` | `beibei-study-image-arm64.tar.gz` | 树莓派 4/5、ARM NAS、ARM 软路由 |

**两个下载入口（内容相同，任选一个）**：

- **`v1.0.1` Release**：和投影 APK 放在同一个页面，一次把 APK + 两个镜像包都下齐；
- **`image-latest` Release**：固定条目、链接长期不变，以后重建镜像仍是这个地址。

```bash
# 先在服务器上看架构
uname -m

# 下载对应包传到服务器后导入（两个包导入后的镜像名都是 beibei-study:latest）
docker load -i beibei-study-image-amd64.tar.gz     # arm64 机器换成 -arm64 那个
docker images | grep beibei-study
```

> 下错架构启动容器会报 `exec format error`，重新 `docker load` 另一个包即可。两个包**不要同时导入**（后导入的会覆盖前一个的 tag）。

用镜像包这条路**不从 docker.io / ghcr.io 拉任何镜像**，国内网络或离线服务器也能用。其他方式：

- **Actions 现出一次**：Actions →「构建 Docker 镜像」→ Run workflow，产物在 Artifacts 里两个 tar 包；
- **GHCR（联网服务器最省事）**：CI 也推 `ghcr.io/lu8010252/beibei-study:latest` 的多架构清单。2026-12-07 实测该包**已可匿名拉取**（无需 `docker login`），含 `linux/amd64` 与 `linux/arm64`，`docker pull` 自动按服务器架构选择，既不用手动选包也不用 `docker load`。服务器面板「创建编排」必须把 `image` 写成这个完整地址，见下方第 3 小节；
- **想自己编译**：`docker compose -f docker-compose.build.yml up -d --build`（需要能拉 `python:3.13-alpine`；ARM 服务器已有现成镜像包，不必本地构建）。

### 2. 启动容器

把仓库里的 `docker-compose.yml` 放到服务器一个空目录（**若用服务器面板「创建编排」，先看下方第 3 小节**），然后：

```bash
BB_PAIR_CODE="123456" docker compose up -d
```

或者不用 compose，一条命令：

```bash
docker run -d --name beibei-study --restart unless-stopped \
  -p 8787:8787 -v "$PWD/data:/app/data" \
  -e BB_PAIR_CODE="123456" beibei-study:latest
```

浏览器打开 `http://服务器IP:8787/`。查看状态用 `docker compose ps` / `docker logs beibei-study`；升级时重新 load 新镜像后 `docker compose up -d` 会重建容器，挂载卷里的进度不丢。

| 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| `BB_PORT` | `8787` | 站点端口 |
| `BB_PAIR_CODE` | 空 | 家庭配对码；设了之后新设备需输入一次 |

> 觉得系统读音生硬？可开启**微软 Azure 神经语音**：家长中心 →「朗读设置」填一次 Key，全设备共用、不用重启容器，见下方「八、微软 Azure 语音」。

进度保存在挂载卷 `./data/state.json`，容器重建不丢，每次覆盖前自动留备份。健康检查 `GET /api/health`，状态接口 `GET/PUT /api/state`，配对码短链 `GET /p/123456`。

> 排障时可在电脑上临时执行 `python tools/sync_server.py`（纯标准库）验证页面，但它依赖手动保持进程，**不适合 7×24 运行**；正式使用一律用上面的 Docker 容器。

> **APK 构建和 Docker 镜像是两回事**：APK 由 GitHub Actions 在云端用 JDK 21 + Android SDK 编译，本机不需要 Docker、也不需要 Android 环境；服务器上的 Docker 容器只负责跑网站与进度同步服务，供所有设备（含 APK）访问。

> **配对码是纯字符串比较，三处写法不要混：**
>
> - **命令行 / `.env`**：写 `BB_PAIR_CODE="123456"`。纯数字不加引号也能用（环境变量本来就是字符串），但加上更稳妥：含空格、`#`、`$` 时必须加；若配对码带前导零（如 `001234`），YAML 裸写会被部分解析器当八进制数（实测 PyYAML 解析成 `668`、`000000` 变成 `0`），引号能把它锁死成字符串。
> - **`docker-compose.yml`**：`BB_PAIR_CODE: "${BB_PAIR_CODE:-}"` 的引号是特意加的，别删（变量插值 + 保证空值仍是字符串而不是 null）。
> - **网页 / 投影 APK 输入框、短链 `.../p/123456`**：直接填 `123456`，**绝对不要带引号**。服务端是纯字符串相等比较，输入 `"123456"`（含引号字符）会返回 401。

> 纯 HTTP 局域网下站点完全可用，只是没有离线缓存；PWA「添加到主屏幕」需要 HTTPS，可启用 `docker compose --profile https up -d`（Caddy 反代，配置见 `tools/Caddyfile.example`）。

不跑服务时（例如直接开 `index.html` 或放 GitHub Pages），站点自动退回**本机 localStorage** 存储，换设备需要用家长中心的「导出 / 导入 JSON 备份」。

### 3. 服务器面板「创建编排」报 `pull access denied` 怎么办

适用：1Panel、宝塔、Portainer、飞牛 / 绿联 NAS、CasaOS 等在网页里粘贴 compose 内容的面板。

**典型报错**

```
创建编排 失败: 拉取镜像超时，请调整镜像加速配置:
Error response from daemon: pull access denied for beibei-study,
repository does not exist or may require 'docker login'
```

**这既不是网络问题，也和 GitHub、服务器所在地、镜像加速无关**——面板把 Docker 的返回包装成「拉取超时 / 调整加速」是误报。真正原因：仓库自带的 `docker-compose.yml` 写的是 `image: beibei-study:latest`，这是 `docker load` 之后**只存在于本机**的镜像名，没有仓库地址；面板创建编排时会先执行 `docker pull`，Docker 便去 **Docker Hub** 找 `library/beibei-study`，那个仓库根本不存在，于是返回 `pull access denied / repository does not exist`。韩国服务器连 GitHub 再快也帮不上，因为这一步压根没访问 GitHub。

三种修法，任选其一：

**A. 联网服务器（推荐，最省事）：让面板从 GHCR 拉**

把编排里那一行改成完整地址（已实测可匿名拉取、双架构自动选择）：

```yaml
image: ghcr.io/lu8010252/beibei-study:latest
```

或者直接把 [`docker-compose.panel.yml`](docker-compose.panel.yml) 整段粘进面板：它已去掉 `${...}` 变量插值（部分面板解析不了），只保留最小配置。命令行等价：

```bash
docker pull ghcr.io/lu8010252/beibei-study:latest
docker compose -f docker-compose.panel.yml up -d
```

**B. 离线 / 国内网络：先导入本地镜像包**

按第 1 步下载对应架构的 tar 包，在服务器上 `docker load -i <包>`，用 `docker images | grep beibei-study` 确认本机已有 `beibei-study:latest`，再创建编排。注意要在**面板使用的同一个 Docker 守护进程**上导入；不少面板的「镜像 → 导入」支持直接上传 tar 包，用它最稳（也避免面板跑在 rootless Docker 里看不到镜像）。

**C. 已导入，面板仍然强制 pull**

部分面板创建堆栈时无条件 pull。此时改用 SSH 命令行即可（本地已有镜像时 Compose 不会联网）：

```bash
BB_PAIR_CODE="123456" docker compose up -d
# 或干脆不用 compose：
docker run -d --name beibei-study --restart unless-stopped \
  -p 8787:8787 -v "$PWD/data:/app/data" \
  -e BB_PAIR_CODE="123456" beibei-study:latest
```

若面板用的是 Compose v2，也可给服务加一行 `pull_policy: never` 禁止拉取；若提示「不支持该字段」说明是 Compose v1，改用上面两种命令行方式。

**创建后验证**

```bash
curl -fsS http://127.0.0.1:8787/api/health
```

返回健康信息即成功。面板里填环境变量时，`BB_PAIR_CODE` 的**值**直接写 `123456`，不要带引号字符；网页 / 投影 APK 的输入框同理（服务端是纯字符串相等比较）。

### 4. 家长中心保存配置报 `Permission denied` 怎么办

**典型报错**（家长中心「朗读设置」点「保存配置」后弹出的提示）：

```text
保存失败: [Errno 13] Permission denied: '/app/data/azure_tts.json.tmp'
```

同一原因也会让**学习进度无法同步**（写 `state.json` 失败），只是提示更隐蔽。

**原因**：镜像里的服务以非 root 的 UID 1000 运行，而面板 / compose 自动创建的 `./data` 目录属主通常是 `root:root`、权限 `755`。UID 1000 对 root 目录没有写权限，连临时文件都建不了。跟 Azure Key、区域、网络、服务器所在地都没有关系。

**立刻修好（不用更新镜像）**：SSH 到服务器，找到实际挂载目录并改属主；不用知道编排文件放在哪：

```bash
SRC=$(docker inspect beibei-study --format '{{range .Mounts}}{{if eq .Destination "/app/data"}}{{.Source}}{{end}}{{end}}')
echo "$SRC"                  # 确认是编排目录下的 data，或 Docker 卷路径
chown -R 1000:1000 "$SRC"
docker restart beibei-study
curl -fsS http://127.0.0.1:8787/api/tts/status   # 应返回 "dataWritable":true
```

不想 SSH 也行：在面板「文件管理」里把 `data` 目录权限改成 `777`（或属主设为 `1000:1000`），然后重启容器。`chmod 777` 更宽松，家庭内网可用；公网服务器建议用 `chown`。若服务器启用了 SELinux，可给挂载加 `:z` 后缀（`./data:/app/data:z`）。

**一劳永逸**：新版镜像启动时先以 root 把 `/app/data` 属主修正为 `1000:1000`，再降权运行服务（ENTRYPOINT + `su-exec`，服务本体仍是非 root），面板以后再怎么重建目录都不会复现：

```bash
docker compose -f docker-compose.panel.yml pull
docker compose -f docker-compose.panel.yml up -d --force-recreate
```

`GET /api/health` 与 `GET /api/tts/status` 都带 `dataWritable` 字段；家长中心在不可写时会直接显示警告条和修复提示，不用等保存失败才发现。

---

## 二、三种设备怎么用

| 设备 | 用法 |
| --- | --- |
| 电脑 / 手机 / 平板 | 浏览器打开同一个地址；触屏点按、鼠标点击、键盘方向键 + 回车都支持 |
| 投影 / 电视（安卓 8.0） | **推荐安装仓库里的 WebView 壳 APK**，见下一节；也可以装 Chrome 138 或以下版本后打开网页并点顶栏 `TV` |

### 为什么投影要单独装 APK

安卓 8.0 的系统 WebView 通常是 **Chrome 62 且无法升级**，而 Chrome 139 起要求 Android 10，投影能装的最高版本是 Chrome 138。老内核有三个坑：

- `flex gap` / `:focus-visible` / `inset` / `aspect-ratio` 等 CSS 不支持，界面会错位、遥控焦点框消失；
- 遥控器确定键不会自动触发 `click()`，按了「没反应」；
- 系统缺中文语音包时，`speechSynthesis` 不出声，拼音点读失效。

站点侧已经做了兼容层（`assets/css/legacy.css` + `assets/js/core/compat.js`），APK 侧再补齐**原生遥控器按键转发**、**系统输入法呼出**与**原生中文 TTS**。详见 [`android/README.md`](android/README.md)。

**电视端打字（首屏「连接学习服务器」为例）**：电视插着遥控器时，安卓会把设备判定成「有物理键盘」，WebView 即使聚焦输入框也**不会自动弹软键盘**；加上 APK 早先把「确定键」全部拦下来转发给网页，WebView 连原生按键都收不到，输入法更不可能出现。现在改成：输入框聚焦时按**确定**由原生层 `showSoftInput(SHOW_FORCED)` 主动呼出系统输入法；输入法接管后遥控器按键全部让给输入法（方向键选候选字、确定上屏），**返回键**收起键盘、让输入框失焦并恢复页面导航。原来自绘的九宫格软键盘已删除，只保留常用的 `192.168.1.` 等前缀按钮，配合遥控器数字键即可在不装输入法时也能填完地址。

### 拿 APK 的三种方式

1. **直接下载现成包（最省事，推荐）**：仓库 Releases → `v1.0.1` → `beibei-study-v1.0.1-release.apk`，公开可下载、不用登录；**同一个 Release 页面里还有 `amd64` / `arm64` 两个服务器 Docker 镜像包**，一次下齐。该版本已于 2026-12-07 由 CI 实测构建成功（debug 28 KB / release 25 KB，纯 Framework 零依赖所以体积很小），并核对过包含 `classes.dex`、`AndroidManifest.xml`、配置页与诊断页。以后打 `v*` 标签会自动重新出包并发布。
2. **GitHub Actions 现出一次**：进入仓库 Actions → 「构建投影 APK」→ Run workflow。出包在云端完成，跟服务器上的 Docker 容器互不影响。
   - 可选填 `server_url`（如 `http://192.168.1.10:8787`），装到投影上首次打开就直接进学习页，省得用遥控器打字；
   - 可选填 `release_tag`（如 `v1.0.1`）同时发布到 Release；
   - 构建完成后在 Artifacts 下载 `beibei-study-v1.0.1-release.apk`（Artifacts 需登录 GitHub）。
3. **本地构建**：装 JDK 21 + Android SDK 35，进 `android/` 执行 `./gradlew assembleRelease`，产物在 `android/app/build/outputs/apk/release/`。

把 APK 拷到 U 盘插到投影上（或用 adb）安装即可。首次打开填一次服务器地址，之后遥控器 **↑↓←→ 选择、确定进入、返回回上一页**；**菜单键 / 长按返回键**回到地址设置页。

---

## 三、内容与学习规则

### 内容来源（只用你自己导入的）

本站**不内置示例题库，也不带演示故事**：所有字卡与故事都来自家长在「家长中心 → 导入」里上传或粘贴的内容，界面不会把任何东西标成「已导入」除非它确实是你给的。没有内容时首页只显示导入入口，不会用假数据充数。

> 早期版本里曾内置「起步字库 / 演示数据」，现已下线；升级后会自动清理旧设备与服务端里遗留的演示故事，不需要手动删。
>
> `dhjz/hanzi-study` 只在导入页提供格式适配入口，**未直接采用其数据**（其例句大量超出零基础范围）。适配后的条目标注「待家长逐条校正」。

### 支持的导入格式（题库 / 故事）

| 入口 | 能识别的结构 | 说明 |
|---|---|---|
| ① 题库 | `volumes[].cards[]`（册 → 字卡）、纯文本行格式（`# 第1册` + `天\|tiān\|天空\|今天天气好。`）、合订本 `days[].newChars` | 合订本会把每天的新字收成一册；拼音沿用文件，**词语留空**（正文相邻双字常不是词、量词还容易注错音，不猜），例句取本课故事里的句子 |
| ② 故事 | 单个故事 `pages[]`、故事数组、历史故事 `episodes/parts/pages`、合订本 `days[].story` | 同名故事自动跳过；合订本保留课次（`第 N 课`）与本课新字，首页推荐优先选**本课配套故事** |

「儿童识字故事题库·第 N 册」这类**按天排课的合订本**（`type: story-library` + `days: [{ day, newChars: [{char,pinyin}], story: { pages } }]`）两个入口都能识别：

- 走**故事**入口：导入每天的故事并标「第 N 课」；当前题库为空时顺带导入新字，题库已有内容时**不动它**（避免把家长补好的词语换掉）。
- 走**题库**入口：把 `days[].newChars` 收成一册字卡。
- 识别不到时明确报「没有识别到任何故事 / 字卡」，不再静默导入 0 篇。

### 每日 / 周末

- 周一至周五每天默认 2 个新字（家长可调；**当天还没开始学时改了立即生效**，首页与学习页同步变化；已学了一部分则只补足差额、不删孩子看过的字，已完成的日子不再改动），固定顺序：**认识新字 → 配套阅读 → 单字与词语复习 → 简单句子复习**。
- 点「继续」默认会读；**明确点「不会」**才进生字表。只打开页面或中途退出不计完成。
- 周六、周日**共用一套复习**（不是每天一套），覆盖本周新字新词；每天 3 字时约 37 题（认字题全部覆盖，认词最多 8 题，另加 6 题组词 + 最多 8 题填空）。
- **四关全部判分**（都有标准答案）：听音选字（播放读音，4 选 1 选字）→ 听词选词（播放读音，4 选 1 选词）→ 选择正确词语组合 → 短句选词填空。干扰项自动排除同音字词，听到的音不会分不出；每题必须选一个才能下一题，点「我不会」记为答错并把该字词写进生字表；听不到声音可点「看拼音提示」（记为用了提示）。
- 做完给**成绩单**：总正确率、评级（全对 / 掌握良好 / 基本掌握 / 需要再练）、每关对几题、答错的字词清单；家长中心「总览」显示本周成绩与**最近 8 周正确率趋势**。老版本记录没有客观题数据时显示「无客观题成绩」，不会算成 0 分。
- 一题中不同词可分别标「不会」；周六没做完周日继续，周六完成周日显示已完成；可再练，但**整个周末只发一次奖励**。
- 基础识字量按导入题库**去重实时计算**，不写死数字。等级从 1 开始，**仅按本站新学字数**增长，基础已认识字不计入升级。

### 阅读

- 每天优先推荐含当天新字的**完整故事或连贯篇章**，不截取孤立句子；教材式合订本导入的故事会带上本课新字，**优先推荐本课配套那篇**，其次才是没读过的、命中字更多的；无匹配时安排历史类拓展阅读。
- 题库外汉字自动标拼音，可显示 / 隐藏并朗读；点单字或选中多个字加入生字表。
- 每篇配帮助理解的图片，**示意图统一标注「示意图 · 原创绘制」**，不冒充视频截图。
- 历史故事支持每集上 / 下篇、每篇 14 页；已读完的原有整集保持原样。按顺序完成才解锁后续篇章；**回看不再获得任何奖励**。
- 若提供视频：必须**先提取并校对字幕**（删脚注碎片、重复字幕、不通顺内容）再整理成正文，未经校对的识别结果不会当作正式正文。

### 诚实边界

**没有提供的题库、故事、视频，绝不声称已导入**，一律先给清晰的导入入口。拼音、数学、英语目前**只预留位置、路由与数据空间，内容尚未开放**，占位页不显示任何虚构题目或字卡。

---

## 四、家长中心

题库按册导入并完整展示全部字卡，可逐项校正汉字、拼音、词语、例句（含多音字的**词语级**读音校正）；可调整每日新字数、维护基础已认识字、校对字幕草稿、导出 / 恢复 JSON 备份、查看设备同步状态。

- 导入页与「题库与字卡」页都有 **一键清空题库**：只删字卡，故事、生字表、已学记录与等级保留，清空后可直接导入新题库。
- 调整每日字数、更换或清空题库后，**当天还没完成的学习计划会自动重排**（已完成的日子不动），首页与学习页立即跟着变；旧题库留下的字卡标记会随计划一起清理，不会残留。

「多设备同步」页里还有 Docker 部署与投影用法的站内说明。

---

## 五、目录结构

```
beibei-learning-center/
├── index.html                 站点入口（脚本加载顺序、PWA、兼容层）
├── manifest.webmanifest      PWA 清单（SVG 图标）
├── sw.js                     Service Worker（仅 HTTPS/localhost 注册，不缓存 /api/*）
├── assets/
│   ├── css/style.css         主视觉（原创方块字灵 / TV 模式）
│   ├── css/legacy.css        Chrome 62 老 WebView 降级样式
│   ├── js/core/compat.js     特性检测 + APK 原生桥
│   ├── js/core/tv.js         遥控器方向键 / 确认 / 返回
│   ├── js/core/speech.js     Azure 调度 + Web Speech / 原生中文 TTS 回退
│   ├── js/core/azure.js      微软 Azure 语音客户端（同源代理，不接触密钥）
│   ├── js/core/sync.js       字段级合并同步
│   ├── js/data/schema.js     题库 / 故事归一化与派生查询
│   ├── js/data/subjects.js   学科扩展注册表
│   └── js/data/pinyin-data.js 离线拼音词典（约 2 万字）
├── tools/sync_server.py      静态托管 + 版本化状态接口（仅 Python 标准库）
├── tools/make_icons.py       PWA PNG 图标生成（Docker 构建时）
├── tools/make_android_assets.py  TV banner / launcher 图标生成
├── tools/check_image_tar.py    镜像包架构校验（CI 内运行，纯标准库）
├── Dockerfile / docker-compose.yml / docker-compose.panel.yml / tools/Caddyfile.example
├── android/                  投影 WebView 壳工程（见 android/README.md）
├── .github/workflows/android-apk.yml    APK 自动出包
└── .github/workflows/docker-image.yml   amd64 + arm64 镜像自动出包
```

---

## 六、隐私与合规

- 学习进度只存在**你自己的服务器**（Docker 挂载卷）；没有官方云服务、没有第三方统计或上报。
- APK 内**不含站点源码、题库或故事**，运行时从你自己的服务器加载。
- 所有角色、字灵、插画均为原创 SVG / 程序绘制，**未使用宝可梦或其它第三方素材**。
- 参考了公开项目的**兼容性思路**（`LEANBACK_LAUNCHER`、DPAD keyCode、`click()` 兜底、老 WebView shim 等），**未复制任何第三方项目源码**；Gradle wrapper 引导文件为 Gradle 官方 Apache-2.0 组件。
- `android/app/debug.keystore` 是仓库内固定的**调试签名**（标准口令），仅用于家庭自用与覆盖安装，请勿用于应用商店或对外分发。

---

## 七、微软 Azure 语音（可选，改善读音）

### 为什么

系统自带 TTS（尤其安卓 8.0 投影的老 WebView）常出现**读音生硬**，或干脆没有中文语音包、按了不出声。启用后改由 **Azure 神经语音（Neural TTS）** 合成，声音自然，可挑童声 / 女声 / 男声，语速沿用「学习设置 → 朗读语速」（幼儿跟读建议 0.8~0.9，0.85 对应 SSML `rate="-15%"`）。

参考项目 `lu8010252/baby-study` 的做法是**每台设备把 Key 存进浏览器、前端直连 Azure**（电视上要用遥控器逐台输入）。本项目有 7×24 常驻服务器，改成**服务器代理**：

| | 参考项目 | 本项目 |
| --- | --- | --- |
| Key 存放 | 每台设备浏览器 localStorage | 只存服务器 `./data/azure_tts.json`（Docker 挂载卷） |
| 配置次数 | 每台设备各填一次 | 家长中心填一次，全设备生效 |
| 网页 / APK | 带着 Key 直连 Azure | 只请求同源 `/api/tts`，不接触 Key |
| 重复点读 | 单设备内缓存 | 服务器缓存，跨设备复用、不重复计费 |

### 准备 Key

1. 在 Azure 门户创建「语音服务 / Speech」资源，定价层选免费 **F0**（免费额度以门户当前显示为准）。
2. 记下资源的**区域**（如 `koreacentral` / `japaneast` / `eastasia`）——韩国服务器建的资源通常就是 `koreacentral`；区域必须和 Key 配对，填错会返回 401/403。
3. 在「密钥和终结点」里复制 **Key 1**（或 Key 2）。

### 配置方式 A：家长中心（推荐，不用重启容器）

任意设备打开站点 → 家长中心 → **朗读设置** → 填区域与 Key → **保存配置** → **测试朗读**。配置落在服务器 `./data/azure_tts.json`，容器重建不丢；其它设备刷新页面即生效。Key 输入框在已配置时**留空 = 不修改**，只改音色 / 区域不用再贴一遍密钥；想彻底删除点「清除服务器上的 Key」。

### 配置方式 B：环境变量（适合运维统一托管）

在 compose 的 `environment` 里加（服务器面板里就是加环境变量）：

```yaml
environment:
  AZURE_SPEECH_KEY: "你的 Key 1"
  AZURE_SPEECH_REGION: "koreacentral"           # 必须和语音资源区域一致
  AZURE_SPEECH_VOICE: "zh-CN-XiaoxiaoNeural"   # 可选，默认晓晓
  # AZURE_TTS_TIMEOUT: "10"                    # 可选，请求 Azure 的超时秒数
```

> 用环境变量提供 Key 时，家长中心的密钥栏会变成**只读**（避免两份配置打架）；区域与音色仍可在页面调整。
> 安全：Key 只留在服务器环境变量 / 挂载卷，**不会**下发到网页、投影 APK，也不会写进导出的 JSON 备份。公网服务器建议开 HTTPS（见第一节的 Caddy 反代）并设置 `BB_PAIR_CODE`。

### 音色

| 音色 | 说明 |
| --- | --- |
| `zh-CN-XiaoxiaoNeural` | 晓晓 · 温和女声（默认，推荐） |
| `zh-CN-XiaoyiNeural` | 晓伊 · 亲切女声 |
| `zh-CN-XiaoshuangNeural` | 晓双 · 童声（低龄更亲切） |
| `zh-CN-YunxiNeural` | 云希 · 活泼男声 |
| `zh-CN-YunyangNeural` | 云扬 · 播音男声 |
| `zh-CN-YunjianNeural` | 云健 · 沉稳男声 |

在「朗读设置」下拉里选，或直接填自定义音色名。多音字仍沿用家长中心的**词语级朗读替代文本（sayAs）**校正，Azure 合成的就是校正后的文本。

### 回退与排障

优先级：**Azure → 投影 APK 原生中文 TTS → 浏览器 Web Speech**。未配置、请求失败、旧 WebView 播不了 mp3 都会自动回退，学习流程不会卡住；连续失败后 60 秒内直接用系统语音，家长中心点「重试」可立刻恢复。

| 现象 | 原因 / 处理 |
| --- | --- |
| `Azure 密钥或区域不对（401/403）` | Key 与资源区域不匹配，或复制时带了空格；核对后重新保存 |
| `Azure 请求太频繁或免费额度已用完（429）` | F0 额度耗尽或短时间请求过多，等一会儿或换 Key 2 |
| `连接 Azure 超时` | 服务器到 `*.tts.speech.microsoft.com` 不通；检查出站防火墙 / DNS |
| `HTTPS 证书校验失败` | 服务器时间不对；镜像已内置 `ca-certificates` |
| 投影上没声音 | 老 WebView 播不了 mp3，客户端自动改要 `raw-16khz-16bit-mono-pcm` 并补 44 字节 WAV 头；仍无声则回退原生 TTS |
| `Azure 拒绝了请求（400）` | 音色名在该区域不可用，换回 `zh-CN-XiaoxiaoNeural` |
| 保存配置报 `Permission denied: /app/data/azure_tts.json.tmp` | 服务器 `data` 目录属主是 root，容器内 UID 1000 无写权限；按上面「一、部署 → 第 4 步」`chown -R 1000:1000` 后重启容器，或更新到会自动修正属主的新版镜像 |

服务端接口：`GET /api/tts/status`（状态，**不返回密钥**，含 `dataWritable` / `dataHint`）、`POST /api/tts/config`（保存 / 清除，需配对码）、`GET /api/tts?text=...&rate=...&format=mp3|wav`（返回音频二进制）。单句上限 200 字、每分钟最多 240 次合成、音频缓存 200 条；`GET /api/health` 也带 `tts` 与 `dataWritable` 字段便于巡检。

---

## 八、验证情况

- 前端：jsdom 冒烟 63 + 76 + 63、配置页遥控器交互 35、Azure 语音调度 / 回退 / 朗读设置页 28、同步轮询「版本没变不重绘 / 弹窗不打断 / 内容变了才刷新」9、合订本导入 40、电视端输入法桥接 19、Android / 镜像工作流交叉引用 150、配对码字符串实验 7、Python 服务端端到端 58（含 Azure 代理 28 项、挂载卷权限 10 项），共 **548 项全通过、零运行时错误**；新增「输入框聚焦上报 / 输入法接管后遥控器让路 / 返回键收键盘」、合订本（`days[]`）双入口识别 / 同名去重 / 本课故事优先推荐、复习客观题判分 / 同音干扰项排除 / 成绩单与家长趋势、题库更换 / 一键清空 / 学科卡入口的回归断言。另用真实《儿童识字故事题库·第1册》（67 课 / 200 字 / 536 页）做了导入到首页、故事详情、阅读器、每日学习、周末复习的端到端验收（本地存储 126 KB）。无头 Chrome 桌面 / 500px 窄屏 / 同步页 / 学科占位页截图验收无裁切。
  - 每日字数：覆盖「未开始学改成 3 个立即重排并同步到首页文案」「已开始学调大只补足不丢字」「已开始学调小不删已看过的字」「已完成的日子不再改动」四种情况；同步合并取更完整的一份新字计划，避免刚重排好被服务端旧值覆盖。
  - 示例下线：断言 `BB.demo` / `BB.starter` 与相关按钮不再存在、`sw.js` 不再缓存这两个文件；旧设备与服务端里遗留的演示故事会在加载 / 合并时自动清掉（含指向它的阅读进度与每日推荐）。
  - Azure 语音：服务端用假合成函数端到端验证 SSML 转义、语速映射、WAV 头、跨设备缓存、限流、401/429 中文诊断、配对码、配置落盘与清除、环境变量只读；前端用假 `Audio` 验证 mp3→WAV 自动切换、彻底失败回退本地引擎、家长中心朗读设置页渲染。5 个 YAML 严格解析通过，全部 JS / Python 语法检查通过。
  - 面板权限：本地用 `mock` 模拟 `PermissionError(13)`，验证 `data_diagnostics` 自检、`/api/health` 与 `/api/tts/status` 的 `dataWritable` 字段、保存配置 / 进度失败时的中文修复提示、家长中心不可写警告条；CI 另在 amd64 上真实创建 `root:root 755` 挂载目录，验证入口脚本自动 chown 后 `dataWritable=true`。
- Android / Docker：CI 实测（2026-12-07）「构建投影 APK」与「构建 Docker 镜像」两条工作流**均 success**。
  - APK 发布在 Release `v1.0.1`（debug / release 各一个，已核对含 `classes.dex`、`AndroidManifest.xml`、配置页与 v2 签名）。
  - 镜像在 commit `4aa460a` 的 CI 中经 **QEMU + buildx** 分别构建 `linux/amd64` 与 `linux/arm64`，各做 `/api/health` 冒烟自检，并用 `tools/check_image_tar.py` 解析两个完整包内的 `manifest.json` / config，确证架构、`RepoTags=beibei-study:latest`、镜像层与启动命令，全部通过。两个包同时发布在 `v1.0.1` 与 `image-latest`（amd64 16.5 MB / arm64 49.9 MB），旧的单架构包名已清理。
  - 2026-12-07 另对 `ghcr.io/lu8010252/beibei-study:latest` 做匿名 Registry v2 探测：401 → 匿名 token → manifest 200（OCI index，含 `amd64` / `arm64` 两个平台），amd64 子清单与首个 layer blob 均 200，确证可匿名 `docker pull`、无需 `docker login`。
  - 本机无 Android SDK / Docker，且本地代理对大于 10 MB 的 Release 资产限速，故本地只做静态交叉引用、JS/HTML 语法与 Release 资产清单校验；镜像架构以 CI 内对完整包的校验为准。
