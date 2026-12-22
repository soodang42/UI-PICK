// A Java source-file launcher keeps the APK build independent of Gradle caches,
// PowerShell policy and cmd.exe escaping of paths passed to Android SDK tools.
export const windowsLauncher=String.raw`@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
set "JDK=%ProgramFiles%\Android\Android Studio\jbr"
if not exist "%JDK%\bin\javac.exe" set "JDK=%JAVA_HOME%"
if not exist "%JDK%\bin\javac.exe" (
  echo Install Android Studio or set JAVA_HOME to a JDK 17 or newer.
  pause
  exit /b 1
)
"%JDK%\bin\java.exe" -Dfile.encoding=UTF-8 BuildApk.java
if errorlevel 1 (
  echo APK build failed. Check the SDK and JDK requirements in README.txt.
  pause
  exit /b 1
)
echo Done. See the APK next to this script.
pause
`.replaceAll('\n','\r\n')

export const offlineBuild=(id:string)=>`// Run from the extracted project directory with JDK 17+. No downloads or installation.
import java.io.IOException;
import java.nio.file.*;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

class BuildApk {
    private static final String APP_ID = "${id}";
    private static final Path JDK = Path.of(System.getProperty("java.home"), "bin");
    private static final Path MAIN = Path.of("app", "src", "main");

    private static Path sdk() {
        for (String key : List.of("ANDROID_HOME", "ANDROID_SDK_ROOT", "LOCALAPPDATA")) {
            String value = System.getenv(key);
            if (value == null || value.isBlank()) continue;
            Path sdk = Path.of(value);
            if (key.equals("LOCALAPPDATA")) sdk = sdk.resolve("Android/sdk");
            if (Files.isRegularFile(sdk.resolve("platforms/android-35/android.jar"))
                    && Files.isRegularFile(sdk.resolve("build-tools/36.0.0/aapt2.exe"))) return sdk;
        }
        throw new IllegalStateException("Install Android SDK Platform 35 and Build-Tools 36.0.0, then set ANDROID_HOME.");
    }

    private static void run(Path program, Object... args) throws Exception {
        List<String> command = new ArrayList<>();
        command.add(program.toString());
        for (Object arg : args) command.add(arg.toString());
        if (new ProcessBuilder(command).inheritIO().start().waitFor() != 0)
            throw new IOException("Build failed at " + program.getFileName());
    }

    private static void build(Path temp) throws Exception {
        Path sdk = sdk();
        Path tools = sdk.resolve("build-tools/36.0.0");
        Path platform = sdk.resolve("platforms/android-35/android.jar");
        Path java = JDK.resolve("java.exe");
        Path aapt = tools.resolve("aapt2.exe");
        Path signer = tools.resolve("lib/apksigner.jar");
        Path manifest = temp.resolve("AndroidManifest.xml");
        Path resources = temp.resolve("resources.zip");
        Path apk = temp.resolve("unsigned.apk");
        Files.writeString(manifest, Files.readString(MAIN.resolve("AndroidManifest.xml"))
                .replace("<manifest ", "<manifest package=\\"" + APP_ID + "\\" "));

        System.out.println("[1/4] Packaging offline resources...");
        run(aapt, "compile", "--dir", MAIN.resolve("res"), "-o", resources);
        run(aapt, "link", "--debug-mode", "-I", platform, "--manifest", manifest, "-A", MAIN.resolve("assets"),
                "--min-sdk-version", 24, "--target-sdk-version", 35, "--version-code", 1,
                "--version-name", "1.0", "-o", apk, resources);

        System.out.println("[2/4] Compiling the app...");
        Path classes = Files.createDirectory(temp.resolve("classes"));
        Path archive = temp.resolve("classes.jar");
        Path dex = Files.createDirectory(temp.resolve("dex"));
        run(JDK.resolve("javac.exe"), "-encoding", "UTF-8", "--release", 11, "-classpath", platform,
                "-d", classes, MAIN.resolve("java/com/uipick/offline/MainActivity.java"));
        run(JDK.resolve("jar.exe"), "cf", archive, "-C", classes, ".");
        run(java, "-cp", tools.resolve("lib/d8.jar"), "com.android.tools.r8.D8", "--min-api", 24,
                "--lib", platform, "--output", dex, archive);
        run(JDK.resolve("jar.exe"), "uf", apk, "-C", dex, "classes.dex");

        System.out.println("[3/4] Signing with a temporary test key...");
        Path aligned = temp.resolve("aligned.apk");
        Path key = temp.resolve("temporary.p12");
        Path signed = temp.resolve("signed.apk");
        run(tools.resolve("zipalign.exe"), 4, apk, aligned);
        run(JDK.resolve("keytool.exe"), "-genkeypair", "-keystore", key, "-storetype", "PKCS12",
                "-storepass", "android", "-keypass", "android", "-alias", "preview",
                "-keyalg", "RSA", "-keysize", 2048, "-validity", 365, "-dname", "CN=UI PICK Preview");
        run(java, "-jar", signer, "sign", "--ks", key, "--ks-key-alias", "preview",
                "--ks-pass", "pass:android", "--out", signed, aligned);
        System.out.println("[4/4] Verifying signature...");
        run(java, "-jar", signer, "verify", "--verbose", signed);
        for (int n = 1; ; n++) {
            Path output = Path.of("UI-PICK-debug" + (n == 1 ? "" : "-" + n) + ".apk");
            try {
                Files.copy(signed, output);
                System.out.println("Created " + output);
                return;
            } catch (FileAlreadyExistsException ignored) {
                // Keep previous builds intact.
            }
        }
    }

    public static void main(String[] args) throws Exception {
        Path temp = Files.createTempDirectory("uipick-apk-");
        try {
            build(temp);
        } finally {
            // No existing keystore, user directory or previous build is read or replaced.
            Files.deleteIfExists(temp.resolve("temporary.p12"));
            try (var files = Files.walk(temp)) {
                for (Path file : files.sorted(Comparator.reverseOrder()).toList()) Files.deleteIfExists(file);
            }
        }
    }
}
`
