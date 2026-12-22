import { cp, readFile, writeFile } from 'node:fs/promises'

async function insert(path, marker, anchor, replacement) {
  const file = 'android/' + path
  const source = await readFile(file, 'utf8')
  if (source.includes(marker)) return
  if (!source.includes(anchor)) throw new Error('Plantilla de Capacitor incompatible en ' + file)
  await writeFile(file, source.replace(anchor, replacement))
}

export async function installHabits() {
  for (const folder of ['main', 'test']) {
    await cp('native/habits/' + folder, 'android/app/src/' + folder + '/java/com/dailypulse/lift', { recursive: true })
  }
  await insert('build.gradle', 'kotlin-gradle-plugin', 'dependencies {', `dependencies {
        classpath "org.jetbrains.kotlin:kotlin-gradle-plugin:2.0.21"`)
  await insert('app/build.gradle', 'org.jetbrains.kotlin.android', 'android {', `apply plugin: 'org.jetbrains.kotlin.android'
android {
    kotlinOptions { jvmTarget = '21' }
    compileOptions { coreLibraryDesugaringEnabled true }`)
  await insert('app/build.gradle', 'desugar_jdk_libs', 'dependencies {', `dependencies {
    coreLibraryDesugaring 'com.android.tools:desugar_jdk_libs:2.1.5'`)
  await insert('app/src/main/java/com/dailypulse/lift/MainActivity.java', 'HabitPlugin.class', 'extends BridgeActivity {}',
    `extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle state) {
        registerPlugin(HabitPlugin.class);
        super.onCreate(state);
    }
}`)
  const manifest = 'app/src/main/AndroidManifest.xml'
  for (const permission of ['POST_NOTIFICATIONS', 'RECEIVE_BOOT_COMPLETED']) {
    await insert(manifest, 'android.permission.' + permission, '<application',
      `<uses-permission android:name="android.permission.${permission}" />\n    <application`)
  }
  await insert(manifest, '.HabitReceiver', '</application>', `    <receiver android:name=".HabitReceiver" android:exported="false">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.TIME_SET" />
                <action android:name="android.intent.action.TIMEZONE_CHANGED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>
    </application>`)
}
