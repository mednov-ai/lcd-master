# Перенос прайса lcd-master.ru

Создано `generate.py` по снимку `snapshot/prices.json`. Руками не править.

- Страниц старого сайта: 64.
- Цен в каталоге: 882, из них «от»: 670.
- Моделей с ценами: 89; без цен: 7.
- Строк старого сайта без переноса: 147.

## Страницы → модели

| Страница | Тип | Модели | Услуг с ценой |
|---|---|---|---|
| `smartfony-iphone/iphone-16-pro` | PHONE | iPhone 16 Pro | 0 |
| `smartfony-iphone/iphone-16` | PHONE | iPhone 16 | 6 |
| `smartfony-iphone/iphone-15-pro-max` | PHONE | iPhone 15 Pro Max | 7 |
| `smartfony-iphone/iphone-15-pro` | PHONE | iPhone 15 Pro | 6 |
| `smartfony-iphone/iphone-15-plus` | PHONE | iPhone 15 Plus | 0 |
| `smartfony-iphone/iphone-15` | PHONE | iPhone 15 | 6 |
| `smartfony-iphone/iphone-14-pro` | PHONE | iPhone 14 Pro | 8 |
| `smartfony-iphone/iphone-14-pro-max` | PHONE | iPhone 14 Pro Max | 8 |
| `smartfony-iphone/iphone-14-plus` | PHONE | iPhone 14 Plus | 9 |
| `smartfony-iphone/iphone-14` | PHONE | iPhone 14 | 10 |
| `smartfony-iphone/iphone-13-pro-max` | PHONE | iPhone 13 Pro Max | 10 |
| `smartfony-iphone/iphone-13-pro` | PHONE | iPhone 13 Pro | 8 |
| `smartfony-iphone/iphone-13` | PHONE | iPhone 13 | 11 |
| `smartfony-iphone/iphone-13-mini` | PHONE | iPhone 13 mini | 11 |
| `smartfony-iphone/iphone-12-pro-max` | PHONE | iPhone 12 Pro Max | 11 |
| `smartfony-iphone/iphone-12-pro` | PHONE | iPhone 12 Pro | 13 |
| `smartfony-iphone/iphone-12` | PHONE | iPhone 12 | 13 |
| `smartfony-iphone/iphone-12-mini` | PHONE | iPhone 12 mini | 12 |
| `smartfony-iphone/iphone-11-pro-max` | PHONE | iPhone 11 Pro Max | 12 |
| `smartfony-iphone/iphone-11-pro` | PHONE | iPhone 11 Pro | 11 |
| `smartfony-iphone/iphone-11` | PHONE | iPhone 11 | 12 |
| `smartfony-iphone/iphone-xr` | PHONE | iPhone XR | 15 |
| `smartfony-iphone/iphone-xs-max` | PHONE | iPhone XS Max | 13 |
| `smartfony-iphone/iphone-xs` | PHONE | iPhone XS | 13 |
| `smartfony-iphone/iphone-x` | PHONE | iPhone X | 12 |
| `smartfony-iphone/iphone-se2` | PHONE | iPhone SE (2020) | 15 |
| `smartfony-iphone/iphone-8-plus` | PHONE | iPhone 8 Plus | 16 |
| `smartfony-iphone/iphone-8` | PHONE | iPhone 8 | 16 |
| `smartfony-iphone/iphone-7-plus` | PHONE | iPhone 7 Plus | 15 |
| `smartfony-iphone/iphone-7` | PHONE | iPhone 7 | 15 |
| `smartfony-iphone/iphone-6s-plus` | PHONE | iPhone 6s Plus | 11 |
| `smartfony-iphone/iphone-6s` | PHONE | iPhone 6s | 12 |
| `smartfony-iphone/iphone-6-plus` | PHONE | iPhone 6 Plus | 10 |
| `smartfony-iphone/iphone-6` | PHONE | iPhone 6 | 11 |
| `smartfony-iphone/iphone-se` | PHONE | iPhone SE (2016) | 9 |
| `smartfony-iphone/iphone-5s` | PHONE | iPhone 5s | 11 |
| `smartfony-samsung/samsung-galaxy-note-series` | PHONE | — | 10 |
| `smartfony-samsung/samsung-galaxy-s` | PHONE | Galaxy S25 Ultra, Galaxy S25, Galaxy S24 Ultra, Galaxy S24, Galaxy S23 | 10 |
| `smartfony-samsung/samsung-galaxy-m-series` | PHONE | — | 10 |
| `smartfony-samsung/samsung-galaxy-a` | PHONE | Galaxy A56, Galaxy A55, Galaxy A35, Galaxy A25, Galaxy A15 | 10 |
| `smartfony/xiaomi` | PHONE | Xiaomi 14T, Xiaomi 14, Redmi Note 14 Pro, Redmi Note 14, Redmi Note 13 Pro, Redmi Note 13, Redmi 13, POCO X6 Pro, POCO X6 | 10 |
| `smartfony/huaweihonor` | PHONE | Honor 400, Honor 200, Honor X9c, Honor X8b, nova 13, nova 12, Pura 70 | 10 |
| `smartfony/realme` | PHONE | realme 12 Pro, realme C67, realme C55 | 5 |
| `smartfony/oneplus` | PHONE | OnePlus 12, OnePlus Nord 4 | 5 |
| `smartfony/google-pixel` | PHONE | Pixel 9, Pixel 8 | 5 |
| `smartfony/vivo` | PHONE | vivo V30, vivo Y36 | 5 |
| `planshety/ipad` | TABLET | iPad | 5 |
| `planshety/samsung` | TABLET | Galaxy Tab | 5 |
| `planshety/honor` | TABLET | Pad | 5 |
| `planshety/huawei` | TABLET | MatePad | 5 |
| `noutbuki/macbook` | LAPTOP | MacBook | 10 |
| `noutbuki/dell` | LAPTOP | Ноутбук | 14 |
| `noutbuki/asus` | LAPTOP | Ноутбук | 13 |
| `noutbuki/sony` | LAPTOP | Ноутбук | 14 |
| `noutbuki/toshiba` | LAPTOP | Ноутбук | 14 |
| `noutbuki/samsung` | LAPTOP | Ноутбук | 14 |
| `noutbuki/xiaomi` | LAPTOP | Ноутбук | 14 |
| `noutbuki/huawei` | LAPTOP | Ноутбук | 14 |
| `noutbuki/honor` | LAPTOP | Ноутбук | 14 |
| `noutbuki/msi` | LAPTOP | Ноутбук | 14 |
| `noutbuki/lenovo` | LAPTOP | Ноутбук | 13 |
| `noutbuki/hp` | LAPTOP | Ноутбук | 14 |
| `noutbuki/acer` | LAPTOP | Ноутбук | 14 |
| `chasy` | WATCH | Apple Watch | 3 |

## Модели без цен

- iPhone 17 Pro Max (`apple-iphone-17-pro-max`)
- iPhone 17 Pro (`apple-iphone-17-pro`)
- iPhone 17 (`apple-iphone-17`)
- iPhone 16 Pro Max (`apple-iphone-16-pro-max`)
- iPhone 16e (`apple-iphone-16e`)
- Tecno Camon 30 (`tecno-tecno-camon-30`)
- Tecno Spark 20 (`tecno-tecno-spark-20`)

Причины: Tecno — на старом сайте нет страницы Tecno; Samsung Galaxy Z — на старом сайте нет Z Fold и Z Flip.

## Не перенесено

| Страница | Услуга | Цена | Причина |
|---|---|---|---|
| `smartfony-iphone/iphone-16-pro` | Замена дисплея/экрана | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-16-pro` | Замена аккумуляторной батереи | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-16-pro` | Замена стекла | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-16-pro` | Плохо заряжается, сломан разъем (Замена разъема зарядки) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-16-pro` | Замена основной камеры | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-16-pro` | Компонентный (сложный) ремонт материнской платы (Реболл процессора CPU) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-16-pro` | Замена заднего стекла | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-16-pro` | Ремонт корпуса | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-16` | Не видит Wi-Fi (Реболл/замена микросхемы Wifi-Bluetooth) | По запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-16` | Ремонт корпуса | По запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-15-pro-max` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-15-pro-max` | Ремонт корпуса | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-15-pro` | Компонентный (сложный) ремонт материнской платы (Реболл процессора CPU) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-15-pro` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-15-pro` | Ремонт корпуса | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-15-plus` | Замена дисплея/экрана | По запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-15` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-pro` | Не слышно собеседника (Замена слухового динамика) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-pro` | Замена фронтальной камеры | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-pro` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-pro` | Не видит Wi-Fi (Реболл/замена микросхемы Wifi-Bluetooth) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-pro` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-pro-max` | Не слышно собеседника (Замена слухового динамика) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-pro-max` | Замена фронтальной камеры | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-pro-max` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-pro-max` | Не видит Wi-Fi (Реболл/замена микросхемы Wifi-Bluetooth) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-pro-max` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-pro-max` | Не видит сим карту, не работает мобильный интернет, нет прошивки модема (Восстановления/ремонт модема) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-plus` | Замена основной камеры | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-plus` | Замена фронтальной камеры | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-plus` | Быстро разряжается, произвольно перезагружается (Замена контролера питания) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-plus` | Не загружается телефон, висит на логотипе | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-plus` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-plus` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14-plus` | Восстановление FaceID | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14` | Не слышно собеседника (Замена слухового динамика) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14` | Замена фронтальной камеры | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14` | Быстро разряжается, произвольно перезагружается (Замена контролера питания) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-14` | Восстановление FaceID | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-pro-max` | Замена фронтальной камеры | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-pro-max` | Быстро разряжается, произвольно перезагружается (Замена контролера питания) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-pro-max` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-pro-max` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-pro-max` | Восстановление FaceID | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-pro` | Не слышно собеседника (Замена слухового динамика) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-pro` | Замена фронтальной камеры | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-pro` | Компонентный (сложный) ремонт материнской платы (Реболл процессора CPU) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-pro` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-pro` | Не видит Wi-Fi (Реболл/замена микросхемы Wifi-Bluetooth) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-pro` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-pro` | Не видит сим карту, не работает мобильный интернет, нет прошивки модема (Восстановления/ремонт модема) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-pro` | Восстановление FaceID | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13` | Замена фронтальной камеры | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13` | Быстро разряжается, произвольно перезагружается (Замена контролера питания) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-mini` | Замена фронтальной камеры | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-mini` | Быстро разряжается, произвольно перезагружается (Замена контролера питания) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-mini` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-mini` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-13-mini` | Не видит сим карту, не работает мобильный интернет, нет прошивки модема (Восстановления/ремонт модема) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-12-pro-max` | Замена фронтальной камеры | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-12-pro-max` | Быстро разряжается, произвольно перезагружается (Замена контролера питания) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-12-pro-max` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-12-pro-max` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-12-pro-max` | Восстановление FaceID | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-12-pro` | Замена фронтальной камеры | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-12-pro` | Быстро разряжается, произвольно перезагружается (Замена контролера питания) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-12-pro` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-12` | Замена фронтальной камеры | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-12` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-12` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-12-mini` | Замена фронтальной камеры | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-12-mini` | Быстро разряжается, произвольно перезагружается (Замена контролера питания) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-12-mini` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-12-mini` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-11-pro-max` | Замена фронтальной камеры | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-11-pro-max` | Быстро разряжается, произвольно перезагружается (Замена контролера питания) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-11-pro-max` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-11-pro-max` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-11-pro` | Замена основной камеры | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-11-pro` | Быстро разряжается, произвольно перезагружается (Замена контролера питания) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-11-pro` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-11-pro` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-11-pro` | Восстановление FaceID | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-11` | Быстро разряжается, произвольно перезагружается (Замена контролера питания) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-11` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-11` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-xr` | Быстро разряжается, произвольно перезагружается (Замена контролера питания) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-xs-max` | Быстро разряжается, произвольно перезагружается (Замена контролера питания) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-xs-max` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-xs-max` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-xs` | Быстро разряжается, произвольно перезагружается (Замена контролера питания) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-xs` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-xs` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-x` | Компонентный (сложный) ремонт материнской платы (Реболл процессора CPU) | После диагностики | на старом сайте нет цены |
| `smartfony-iphone/iphone-x` | Не загружается телефон, висит на логотипе | После диагностики | на старом сайте нет цены |
| `smartfony-iphone/iphone-x` | Восстановление после залития | после диагностики | на старом сайте нет цены |
| `smartfony-iphone/iphone-x` | Не видит сим карту, не работает мобильный интернет, нет прошивки модема (Восстановления/ремонт модема) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-se2` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-8-plus` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-8` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-7-plus` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-7` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-6s-plus` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-6s-plus` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-6s-plus` | Не видит сим карту, не работает мобильный интернет, нет прошивки модема (Восстановления/ремонт модема) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-6s` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-6s` | Не видит Wi-Fi (Реболл/замена микросхемы Wifi-Bluetooth) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-6s` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-6-plus` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-6-plus` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-6-plus` | Не видит сим карту, не работает мобильный интернет, нет прошивки модема (Восстановления/ремонт модема) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-6` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-6` | Не видит Wi-Fi (Реболл/замена микросхемы Wifi-Bluetooth) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-6` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-se` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-se` | Не видит Wi-Fi (Реболл/замена микросхемы Wifi-Bluetooth) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-se` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-5s` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-5s` | Не видит Wi-Fi (Реболл/замена микросхемы Wifi-Bluetooth) | по запросу | на старом сайте нет цены |
| `smartfony-iphone/iphone-5s` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-samsung/samsung-galaxy-note-series` | Не загружается телефон, висит на логотипе | по запросу | на старом сайте нет цены |
| `smartfony-samsung/samsung-galaxy-note-series` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-samsung/samsung-galaxy-note-series` | Не видит Wi-Fi (Реболл/замена микросхемы Wifi-Bluetooth) | по запросу | на старом сайте нет цены |
| `smartfony-samsung/samsung-galaxy-note-series` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-samsung/samsung-galaxy-s` | Не загружается телефон, висит на логотипе | по запросу | на старом сайте нет цены |
| `smartfony-samsung/samsung-galaxy-s` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-samsung/samsung-galaxy-s` | Не видит Wi-Fi (Реболл/замена микросхемы Wifi-Bluetooth) | по запросу | на старом сайте нет цены |
| `smartfony-samsung/samsung-galaxy-s` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-samsung/samsung-galaxy-m-series` | Не загружается телефон, висит на логотипе | по запросу | на старом сайте нет цены |
| `smartfony-samsung/samsung-galaxy-m-series` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-samsung/samsung-galaxy-m-series` | Не видит Wi-Fi (Реболл/замена микросхемы Wifi-Bluetooth) | по запросу | на старом сайте нет цены |
| `smartfony-samsung/samsung-galaxy-m-series` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony-samsung/samsung-galaxy-a` | Не загружается телефон, висит на логотипе | по запросу | на старом сайте нет цены |
| `smartfony-samsung/samsung-galaxy-a` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony-samsung/samsung-galaxy-a` | Не видит Wi-Fi (Реболл/замена микросхемы Wifi-Bluetooth) | по запросу | на старом сайте нет цены |
| `smartfony-samsung/samsung-galaxy-a` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony/xiaomi` | Не загружается телефон, висит на логотипе | по запросу | на старом сайте нет цены |
| `smartfony/xiaomi` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony/xiaomi` | Не видит Wi-Fi (Реболл/замена микросхемы Wifi-Bluetooth) | по запросу | на старом сайте нет цены |
| `smartfony/xiaomi` | Восстановление после залития | по запросу | на старом сайте нет цены |
| `smartfony/huaweihonor` | Не загружается телефон, висит на логотипе | по запросу | на старом сайте нет цены |
| `smartfony/huaweihonor` | Плохо ловит сеть GSM, Wi-Fi / проблемы со связью (Замена Wi-Fi, GSM антенны) | по запросу | на старом сайте нет цены |
| `smartfony/huaweihonor` | Не видит Wi-Fi (Реболл/замена микросхемы Wifi-Bluetooth) | по запросу | на старом сайте нет цены |
| `smartfony/huaweihonor` | Восстановление после залития | по запросу | на старом сайте нет цены |

## Пример: iPhone 13

- Замена дисплея: от 5 490 ₽
- Замена аккумулятора: 4 490 ₽
- Замена стекла дисплея: 5 990 ₽
- Замена разъёма зарядки: 4 490 ₽
- Замена слухового динамика: от 990 ₽
- Замена основной камеры: 5 990 ₽
- Ремонт материнской платы: от 7 990 ₽
- Не включается, висит на логотипе: от 990 ₽
- Восстановление после залития: от 1 990 ₽
- Замена заднего стекла: 5 490 ₽
- Восстановление Face ID: от 7 000 ₽
