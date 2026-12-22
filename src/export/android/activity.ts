// The exported page runs in its own WebView. No native Javascript interface,
// external browser, file chooser, URI intents or runtime permissions.
export const activity=`package com.uipick.offline;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
    private WebView screen;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout frame = new FrameLayout(this);
        screen = new WebView(this);
        frame.addView(screen);
        if (Build.VERSION.SDK_INT >= 35) {
            frame.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return insets;
            });
        }
        setContentView(frame);
        WebView.setWebContentsDebuggingEnabled(false);
        WebSettings options = screen.getSettings();
        options.setAllowFileAccess(false);
        options.setAllowContentAccess(false);
        options.setBlockNetworkLoads(true);
        options.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        options.setGeolocationEnabled(false);
        options.setJavaScriptCanOpenWindowsAutomatically(false);
        options.setSupportMultipleWindows(false);
        options.setDomStorageEnabled(true);
        options.setJavaScriptEnabled(true);
        screen.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return new WebResourceResponse("text/plain", "UTF-8", 403, "Offline", null,
                        new ByteArrayInputStream(new byte[0]));
            }
        });
        // This reserved origin is only a base for in-page state. No URL is fetched.
        screen.loadDataWithBaseURL("https://app.uipick.invalid/", readPage(), "text/html", "UTF-8", null);
    }

    private String readPage() {
        try (InputStream stream = getAssets().open("index.html");
             InputStreamReader reader = new InputStreamReader(stream, StandardCharsets.UTF_8)) {
            StringBuilder html = new StringBuilder();
            char[] buffer = new char[8192];
            int n;
            while ((n = reader.read(buffer)) != -1) html.append(buffer, 0, n);
            return html.toString();
        } catch (IOException e) {
            throw new IllegalStateException("Missing app/src/main/assets/index.html", e);
        }
    }

    @Override public void onBackPressed() {
        if (screen.canGoBack()) screen.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        ((FrameLayout) screen.getParent()).removeView(screen);
        screen.destroy();
        super.onDestroy();
    }
}
`
