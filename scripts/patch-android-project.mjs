/**
 * Patches the generated Tauri Android project (`src-tauri/gen/android`) after
 * `tauri android init` so release APKs support:
 *   1. Self-hosted HTTP relays (`usesCleartextTraffic = true`)
 *   2. Dark launch backdrop (`#0F0C29`) without a white flash
 *   3. Dark edge-to-edge system bars with crisp light icons, safe-area inset
 *      padding (status bar / display cutout / nav bar), and IME keyboard
 *      resizing inside modals.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const androidDir = resolve(process.argv[2] || "src-tauri/gen/android");

if (!existsSync(androidDir)) {
  console.error(`Android project directory not found: ${androidDir}`);
  process.exit(1);
}

function findFiles(dir, predicate, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      findFiles(full, predicate, out);
    } else if (predicate(entry, full)) {
      out.push(full);
    }
  }
  return out;
}

// 1. Patch app/build.gradle.kts to allow HTTP relays in release builds.
const appGradlePath = join(androidDir, "app", "build.gradle.kts");
if (existsSync(appGradlePath)) {
  const original = readFileSync(appGradlePath, "utf8");
  const patched = original.replace(
    /manifestPlaceholders\["usesCleartextTraffic"\]\s*=\s*"false"/g,
    'manifestPlaceholders["usesCleartextTraffic"] = "true"'
  );
  if (patched !== original) {
    writeFileSync(appGradlePath, patched, "utf8");
    console.log("Patched app/build.gradle.kts: enabled usesCleartextTraffic");
  } else {
    console.log("app/build.gradle.kts: usesCleartextTraffic already enabled or not matched");
  }
}

// 2. Patch MainActivity.kt for dark edge-to-edge system bars + safe insets + IME resizing.
const mainActivityFiles = findFiles(
  join(androidDir, "app", "src", "main", "java"),
  (name) => name === "MainActivity.kt"
);

for (const activityPath of mainActivityFiles) {
  const original = readFileSync(activityPath, "utf8");
  const pkgMatch = original.match(/^package\s+([^\r\n]+)/m);
  const packageLine = pkgMatch ? pkgMatch[0] : "package com.apimonitor.app";

  const next = `${packageLine}

import android.graphics.Color
import android.os.Bundle
import android.view.View
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT)
    )
    super.onCreate(savedInstanceState)

    val bgColor = Color.parseColor("#0F0C29")
    window.decorView.setBackgroundColor(bgColor)

    val contentView = findViewById<View>(android.R.id.content)
    contentView.setBackgroundColor(bgColor)
    ViewCompat.setOnApplyWindowInsetsListener(contentView) { view, insets ->
      val bars = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or
          WindowInsetsCompat.Type.displayCutout() or
          WindowInsetsCompat.Type.ime()
      )
      view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      WindowInsetsCompat.CONSUMED
    }
    ViewCompat.requestApplyInsets(contentView)
  }
}
`;
  writeFileSync(activityPath, next, "utf8");
  console.log(`Patched MainActivity.kt: ${activityPath}`);
}

// 3. Patch res/values*/themes.xml so launch splash has dark #0F0C29 backdrop.
const themeFiles = findFiles(
  join(androidDir, "app", "src", "main", "res"),
  (name) => name === "themes.xml"
);

for (const themePath of themeFiles) {
  const original = readFileSync(themePath, "utf8");
  if (original.includes("android:windowBackground")) {
    console.log(`themes.xml already customized: ${themePath}`);
    continue;
  }
  const patched = original.replace(
    /(<style\s+name="[^"]+"[^>]*>)/,
    `$1\n        <item name="android:windowBackground">#0F0C29</item>\n        <item name="android:statusBarColor">#0F0C29</item>\n        <item name="android:navigationBarColor">#14112E</item>`
  );
  if (patched !== original) {
    writeFileSync(themePath, patched, "utf8");
    console.log(`Patched themes.xml: ${themePath}`);
  }
}
