import {activity} from './activity'
import {offlineBuild,windowsLauncher} from './offlineBuild'

// Only this fixed-format identifier enters build code. The display name is
// confined to one Android string resource, and the HTML is an opaque asset.
function applicationId(name:string){
 let hash=0xcbf29ce484222325n
 for(const byte of new TextEncoder().encode(name)){
  hash=BigInt.asUintN(64,(hash^BigInt(byte))*0x100000001b3n)
 }
 return 'com.uipick.app'+hash.toString(16).padStart(16,'0')
}

function androidLabel(name:string){
 const value=Array.from(name).slice(0,64).join('')
 return value.replace(/[\\'"]/g,char=>'\\'+char)
  .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
}

const manifest=`<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application
        android:allowBackup="false"
        android:usesCleartextTraffic="false"
        android:enableOnBackInvokedCallback="false"
        android:label="@string/app_name"
        android:icon="@drawable/app_icon"
        android:theme="@android:style/Theme.Material.Light.NoActionBar">
        <activity android:name="com.uipick.offline.MainActivity"
            android:exported="true"
            android:configChanges="orientation|screenSize|keyboardHidden"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`

const icon=`<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
    <path android:fillColor="#3249D7" android:pathData="M24,4H84Q104,4 104,24V84Q104,104 84,104H24Q4,104 4,84V24Q4,4 24,4Z"/>
    <path android:fillColor="#FFFFFF" android:pathData="M31,27H77V40H31Z M31,47H50V81H31Z"/>
    <path android:fillColor="#BFF9D5" android:pathData="M57,47H77V62H57Z M57,69H77V81H57Z"/>
</vector>
`

const gradle=(id:string)=>`plugins {
    id 'com.android.application'
}

// Keep this project's preview key separate from the user's debug and release keys.
def previewKey = layout.buildDirectory.file('preview/debug.p12').get().asFile
def prepareKey = tasks.register('preparePreviewKey', Exec) {
    onlyIf { !previewKey.exists() }
    doFirst { previewKey.parentFile.mkdirs() }
    def exe = System.getProperty('os.name').startsWith('Windows') ? 'keytool.exe' : 'keytool'
    def tool = new File(System.getProperty('java.home'), 'bin/' + exe)
    commandLine tool.absolutePath, '-genkeypair', '-keystore', previewKey.absolutePath,
        '-storetype', 'PKCS12', '-storepass', 'android', '-keypass', 'android',
        '-alias', 'preview', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '365',
        '-dname', 'CN=UI PICK Preview'
}

android {
    namespace = 'com.uipick.offline'
    compileSdk = 35
    buildToolsVersion = '36.0.0'
    defaultConfig {
        applicationId = '${id}'
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = '1.0'
    }
    signingConfigs {
        debug {
            storeFile = previewKey
            storeType = 'PKCS12'
            storePassword = 'android'
            keyAlias = 'preview'
            keyPassword = 'android'
        }
    }
}

tasks.matching { it.name == 'validateSigningDebug' }.configureEach { dependsOn prepareKey }
`

const readme=`UI PICK  |  Android 앱 만들기

편집한 화면은 app/src/main/assets/index.html 안에 있습니다. 이 파일을 교체하면
같은 앱 이름으로 새 화면을 빌드할 수 있습니다. 외부 서버나 파일이 필요 없는 HTML을 사용하세요.
완성된 앱은 Android 7.0 이상에서 시스템 WebView로 실행됩니다. 최신 WebView를 권장합니다.
인터넷, 저장소, 카메라, 마이크 권한을 요청하지 않습니다. 외부 링크나 네트워크가
필요한 기능은 동작하지 않습니다. 로그인, 결제, 서버 연동은 별도 개발이 필요합니다.

Windows에서 확인용 APK 만들기
1. ZIP을 쓰기 가능한 새 폴더에 모두 풀어 주세요. 압축 파일 안에서는 실행하지 마세요.
2. Android Studio의 SDK Manager에서 Android SDK Platform 35와
   Android SDK Build-Tools 36.0.0이 설치되어 있는지 확인하세요.
   기본 SDK 폴더가 아니면 ANDROID_HOME을 SDK 폴더로 지정하세요.
   Android Studio의 기본 JDK를 사용합니다. 없으면 JAVA_HOME을 JDK 17 이상으로 지정하세요.
3. BUILD-APK.cmd를 두 번 클릭하세요. 필요한 도구가 있으면 인터넷이나 Gradle 없이
   컴파일과 서명 검증을 진행합니다. 기기에 자동으로 설치하지 않습니다.
4. 같은 폴더의 UI-PICK-debug.apk를 확인하세요. 같은 파일이 있으면 뒤에 번호가 붙습니다.

이 APK는 테스트 전용입니다. 빌드할 때마다 새 임시 키를 만들고 사용 후 삭제합니다.
같은 이름으로 다시 내보낸 앱은 설치 ID가 같지만 서명이 달라 덮어쓸 수 없습니다.
기존 설치와 데이터를 유지하려면 앱 이름을 바꿔 내보내세요. 앱을 삭제하면 그 앱의
기기 내 데이터도 사라집니다. 배포와 업데이트에는 직접 관리하는 정식 서명 키가 필요합니다.

Android Studio에서 코드 편집하기
settings.gradle이 있는 폴더를 프로젝트로 열고 Gradle 9.1.0과 JDK 17 이상을 사용하세요.
프로젝트는 Android Gradle Plugin 9.0.1을 사용합니다. Gradle 실행 파일은 포함하지 않습니다.
처음 동기화할 때 로컬에 없는 Gradle 플러그인을 받으려면 인터넷 연결이 필요할 수 있습니다.
Build 메뉴에서 debug APK를 빌드하면 app/build/outputs/apk/debug/ 아래에 저장됩니다.
Gradle은 app/build/preview/ 안에 확인용 키를 따로 만들며 Clean 시 함께 삭제됩니다.
두 빌드 방식 모두 기존 사용자 서명 키를 사용하지 않습니다.

주요 파일
  app/src/main/assets/index.html                    화면과 동작
  app/src/main/res/values/strings.xml                앱 표시 이름
  app/src/main/res/drawable/app_icon.xml             앱 아이콘
  app/src/main/java/com/uipick/offline/MainActivity.java  앱 실행과 WebView 설정
  app/src/main/AndroidManifest.xml                   앱 구성
  app/build.gradle                                   Android Studio 빌드 설정
  BuildApk.java                                      Windows 오프라인 빌드 설정

앱에 담은 문구와 이미지는 APK에서 읽을 수 있습니다. 공유 전에 비밀 정보가 없는지 확인하세요.
`

export function androidFiles(name:string,html:string):Record<string,string>{
 const title=name.normalize('NFC').replace(/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069\ufffe\uffff]/gu,' ').trim()||'UI PICK'
 const id=applicationId(title)
 return {
  'README.txt':readme,
  'BUILD-APK.cmd':windowsLauncher,
  'BuildApk.java':offlineBuild(id),
  'gradle.properties':'# Support Korean project folders on Windows.\nandroid.overridePathCheck=true\nandroid.builtInKotlin=false\n',
  'settings.gradle':`pluginManagement { repositories { google(); mavenCentral(); gradlePluginPortal() } }
dependencyResolutionManagement { repositories { google(); mavenCentral() } }
rootProject.name = 'UiPickApp'
include ':app'
`,
  'build.gradle':"plugins { id 'com.android.application' version '9.0.1' apply false }\n",
  'app/build.gradle':gradle(id),
  'app/src/main/AndroidManifest.xml':manifest,
  'app/src/main/java/com/uipick/offline/MainActivity.java':activity,
  'app/src/main/res/drawable/app_icon.xml':icon,
  'app/src/main/res/values/strings.xml':`<resources>
    <string name="app_name" formatted="false">"${androidLabel(title)}"</string>
</resources>
`,
  'app/src/main/assets/index.html':html
 }
}
