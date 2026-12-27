# App Android

App mở busybamboo.onrender.com toàn màn hình bằng Chrome có sẵn trên máy ([Trusted Web Activity](https://developer.android.com/develop/ui/views/layout/webapps/trusted-web-activities)). Không có giao diện riêng: sửa web rồi deploy là app có bản mới, không cần build lại.

Chỉ build lại khi đổi icon, tên, địa chỉ web, quyền, hoặc khi Google Play đòi `targetSdk` mới.

## Build

Cần JDK 17 trở lên và Android SDK (cài Android Studio là có cả hai).

1. Để `keystore.properties` và file khóa `.jks` vào thư mục này. Cả hai đã nằm trong `.gitignore`, repo công khai nên không được commit.
2. Tăng `versionCode` trong `app/build.gradle`, không thì máy đã cài bản cũ không nhận bản mới.
3. Chạy `./gradlew assembleRelease` (Windows: `gradlew.bat assembleRelease`). File nằm ở `app/build/outputs/apk/release/app-release.apk`.

`keystore.properties` có bốn dòng: `storeFile`, `storePassword`, `keyAlias`, `keyPassword`.

## Nối app với web

App chỉ ẩn được thanh địa chỉ khi hai bên nhận nhau:

- **App nhận web:** `webHost` trong `gradle.properties`.
- **Web nhận app:** `public/.well-known/assetlinks.json` có package và mã SHA-256 của khóa đã ký app. Xem mã bằng `keytool -list -v -keystore <file .jks>`.

Thiếu một bên thì app vẫn chạy nhưng hiện thanh địa chỉ của Chrome, và thông báo hiện dưới tên Chrome.

**Đổi tên miền:** sửa `webHost`, tăng `versionCode`, build lại. Tên miền mới cũng phải trả về `assetlinks.json`.

## Trước khi lên Google Play

- `assetlinks.json` đang có mã của khóa **bản thử**. Thay bằng mã trong Play Console, mục App signing, và mã của khóa tải lên nếu còn cài APK trực tiếp.
- Tạo khóa tải lên mới, đừng dùng lại khóa bản thử.
- Người đang cài bản thử phải gỡ ra trước khi cài từ Play, vì hai bản ký bằng khóa khác nhau.
- `applicationId` (`com.busybamboo.app`) không đổi được sau khi đã lên store.
- Play nhận file `.aab`: chạy `./gradlew bundleRelease`.
