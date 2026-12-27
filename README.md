# Zashboard для роутеров

Одна статическая сборка подходит для разных архитектур. Для ARM, MIPS и MIPSel отдельные бинарники нужны ядру. Интерфейс работает в браузере. На OpenWrt и RouterOS отдельно проверяйте доступ к API, размещение файлов и источник имён устройств. Скрипт ниже предназначен для Keenetic с Entware.

## Сборка

Выполните `pnpm install --frozen-lockfile` и `pnpm build`. Внутри `dist` находятся файлы панели. При установке копируют содержимое в каталог `external-ui`, чтобы `index.html` лежал в его корне. Не размещайте там конфиг, сертификаты или список клиентов. Перед заменой сохраните предыдущую панель.

Оставлены RU и EN, локальный MiSans и системный шрифт. Если глифа нет в MiSans, браузер берёт его из системы. Это относится и к кириллице в текущем пакете. Флаги зависят от поддержки эмодзи на клиенте. Обычные настройки сохраняются. Для ранее настроенных таблиц добавьте столбец «Устройство» вручную, если он скрыт.

## Обновления

- [Панель](https://github.com/dorian6996/zashboard/releases/latest/download/dist.zip) использует тег вида `v3.31.0`. Контроллер для команды обновления берёт URL из своей конфигурации. Перед нажатием проверьте строку ниже. При старом адресе установится чужая сборка.
- [Hetz](https://github.com/dorian6996/LindenVale/releases/latest) использует тег `Hetz-ГГММДД`. При более свежем релизе открываются ссылки ARM64, MIPS и MIPSel. Для проверки релиза необходимы все три файла. Сверяйте SHA256SUMS. Для MIPS32r2 важен порядок байтов. Сборка Hetz-261226 r2 добавляет обновление из панели. Ревизию обозначает файл router-r2.json в релизе. Первую установку r2 на старое ядро выполняют вручную.
- Для обновления нужны непустой secret контроллера, curl с доверенными сертификатами, конфигурация на диске и запущенный файл mihomo в защищённом каталоге с поддержкой жёстких ссылок. Используйте HTTPS. Ядро проверяет SHA-256 из API GitHub, версию и конфиг, сохраняет предыдущую сборку рядом как mihomo.ВЕРСИЯ.rN.bak и заменяет mihomo на месте. Ошибка запуска exec возвращает прежний файл. При сбое уже запущенного процесса потребуется ручное восстановление.
- Результаты проверки GitHub кэшируются на час. Релизы публикуют вручную. Для панели соберите версию из package.json и упакуйте один каталог dist в dist.zip.

```yaml
external-ui-url: https://github.com/dorian6996/zashboard/releases/latest/download/dist.zip
```

## Конфигурация и подписки

В разделе «Настройки → Бэкенд → Конфигурация и подписки» выберите исходный YAML или вставьте текст. Список HTTP-подписок позволяет добавить HTTPS-адрес, выбрать группы и убрать провайдера вместе с его ссылками use. Новая подписка обновляется каждый час. Заголовки HWID автоматически не копируются. Параметры провайдера можно изменить в самом YAML. Поиск охватывает правила и встроенные наборы. Внешние файлы не скачиваются.

Сохраните резервную копию до правки. В поддерживаемом браузере на HTTPS можно записать изменения в выбранный файл, в том числе на подключённом диске. Safari позволяет скачать новый YAML. Не публикуйте его, он может содержать пароли и адреса подписок. Черновик не записывается в настройки браузера. Закрытие диалога сбрасывает его.

«Применить в ядре» отправляет текст активному контроллеру. Проверяйте адрес, права доступа и HTTPS. Эта команда не записывает файл на роутере. Обновите исходный файл отдельно, иначе перезапуск вернёт старый конфиг. Hetz r2 предварительно проверяет конфигурацию. При ошибке применения ядро сохраняет прежнюю конфигурацию. Проверки доступности сети после успешного применения нет.

## Диагностика

Яндекс проверяется ядром через `/proxies/DIRECT/delay` с URL `https://ya.ru/favicon.ico`. При ошибке панель не повторяет запрос через браузер. Для Cloudflare, GitHub и YouTube можно выбрать общий маршрут через браузер, DIRECT или доступную группу. GLOBAL отображается при наличии в ядре.

В «Прокси → Сцены» отметьте группы с ручным выбором и сохраните текущие узлы под одним именем. При применении панель проверит состав групп и при сбое попробует вернуть уже переключённые группы. До 20 сцен на контроллер хранятся в браузере.

В разделе правил доступен трафик открытых соединений с десятью самыми активными доменами или адресами на правило. Прогноз по подписке появляется после двух обновлений счётчиков с интервалом от часа при росте расхода. Смена квоты, срока или сброс расхода начинает историю заново.

Карточка внешнего IP запрашивает два выбранных сервиса из браузера. Каждый видит выход для своего домена. Разные адреса возможны при разных правилах маршрутизации, IPv4 и IPv6. Страна из базы GeoIP сама по себе не доказывает маршрут. Для новых настроек выбраны ipwho.is и ip.sb. Общий API ip.sb сохранён.

## Имена устройств Keenetic

В Entware нужны curl и jq. Скрипт читает локальный RCI, оставляет активные IPv4 и выбирает имя Keenetic, затем hostname. В браузере приоритет имеет ручная метка, затем имя роутера, PTR при включённой опции и IP. MAC и история активности в файл не попадают.

Для разового импорта из каталога исходников на компьютере выполните команду ниже. Замените SSH-адрес своим. Файл содержит домашние адреса и имена, храните его локально.

```sh
umask 077
ssh router 'sh -s' < scripts/keenetic-clients.sh > clients.json
```

В панели откройте «Настройки» → «Подключения» → «Метки исходного IP» и выберите JSON. Данные хранятся в памяти вкладки до 15 минут с момента выгрузки или до переключения контроллера. Часы устройств должны быть синхронизированы.

Для автоматической синхронизации нужен защищённый HTTPS-контроллер с поддержкой GET и PUT для `/storage/zashboard-clients`. Он должен возвращать 401 без авторизации. Сертификат должен соответствовать адресу. Второй аргумент скрипта указывает на закрытый файл с одной строкой заголовка `Authorization: Bearer <token>`. Токен не передавайте в аргументах. Скрипт запускается в Entware, например раз в 5 минут.

```sh
sh /opt/bin/keenetic-clients.sh https://controller.example:9090 /opt/etc/controller.header
```

В панели укажите тот же контроллер с паролем и включите «Разрешать имена исходных IP». Панель читает снимок при подключении и каждые 5 минут. В хранилище ядра остаётся последний снимок и он доступен обладателям доступа к API. Срок 15 минут ограничивает отображение, а не хранение на диске. На роутерах с флеш-памятью предпочтительнее отдавать имена из памяти ядра по запросу.

## Следующие шаги

Для постоянного управления подписками нужен контроллер с проверкой версии исходного файла, валидацией кандидата и восстановлением резервной копии при сбое. Для поиска в MRS нужен запрос к загруженному набору в ядре. Сравнение панелей и приоритеты описаны [отдельно](docs/router-comparison.md).

## **Requirement**

Browser support

- Chrome 111 (released March 2023)
- Firefox 128 (released July 2024)
- Safari 16.4 (released March 2023)
- Not supported on iOS 16.4 jailbroken version.

## Tips

1. The connection table can be dragged with the left mouse button, and right-clicking can copy cell content.
2. Right-clicking on a node / node group card will perform a speedtest for the node / node group.
3. The proxy group sorting is based on the node order in the GLOBAL group, which follows the configuration file order. If you need custom ordering, you can specify the order by overriding the GLOBAL group.
4. The dashboard supports PWA (Progressive Web App), which can provide a native app-like experience on mobile devices through "Add to Home Screen".
## URL params format

#### basic example

http://host:port/#/setup?hostname=ipordomain&port=9090&secret=123456

1. **`protocol`**
   - Determines the protocol, `http` or `https`.
   - Default: current page protocol
   - The legacy `http` / `https` flag params (e.g. `?http=1`) are still supported for backward compatibility, but `protocol` takes precedence when both are present.

2. **`hostname`**
   - The Clash API's IP or domain.

3. **`port`**
   - The Clash API port.

4. **`secondaryPath`**
   - Optional path appended to the base URL.
   - Default: An empty string.

5. **`secret`**
   - Password for authentication.

6. **`disableUpgradeCore`**
   - Set '1' to hide upgrade core button

7. **`disableTunMode`**
   - Set '1' to hide tun switch

#### Automatic backend connection

When no backends have been saved and `hostname` is not specified in the URL query, zashboard tries to connect to the Clash API at the page's origin (the same protocol, hostname, and port). This applies to pages served over HTTP or HTTPS. The `protocol` and `port` URL parameters do not change this address. URL parameters such as `secret`, `label`, `type`, `disableUpgradeCore`, and `disableTunMode` also apply to the detected backend.

For example, with this mihomo configuration on remote server `192.168.1.1`:

```yaml
external-ui: ui
external-controller: 0.0.0.0:9090
secret: ''
```

Opening `http://192.168.1.1:9090/ui` automatically connects to `http://192.168.1.1:9090` and saves the backend if the API probe succeeds. If mihomo requires authentication, pass its secret using `http://192.168.1.1:9090/ui?secret=your-secret`.

`http://127.0.0.1:9090` with an empty secret is probed at the same time as a fallback, and the same-origin backend takes priority. If a candidate rejects the secret, the form keeps that address so you only need to enter the secret. If no candidate responds, the form shows `http://127.0.0.1:9090` for manual configuration. Editing or submitting the form during detection cancels automatic connection.

Saved backends and explicit URL backend parameters retain their existing behavior. Automatic same-origin detection does not override them.

### I code just for fun, not for money. If you really want to donate, please consider donating to [UNICEF](https://www.unicef.org/) to help hungry children.
