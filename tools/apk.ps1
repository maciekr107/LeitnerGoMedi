# Buduje samodzielna aplikacje na Androida: powershell -ExecutionPolicy Bypass -File tools\apk.ps1
# Narzedzia (JDK 17, Android SDK, NDK) leza w $Narzedzia. Budowa idzie w kopii projektu w $Kopia:
# kompilator C++ nie radzi sobie ze sciezkami dluzszymi niz 260 znakow, wiec folder musi byc krotki.
param([string]$Narzedzia = "$HOME\Android", [string]$Kopia = 'C:\lgm', [string]$Procesory = 'arm64-v8a')
$projekt = (Resolve-Path "$PSScriptRoot\..").Path
$env:JAVA_HOME = "$Narzedzia\jdk-17"
$env:ANDROID_HOME = "$Narzedzia\sdk"
$env:GRADLE_USER_HOME = "$Narzedzia\gradle"
$env:NODE_ENV = 'production'
$env:CI = '1'

# Lustro usuwa z kopii to, czego nie ma w projekcie, wiec nie moze trafic na cudzy folder.
if ((Test-Path $Kopia) -and -not (Test-Path "$Kopia\.kopia-leitnergomedi")) { throw "$Kopia istnieje i nie jest kopia projektu. Podaj inny folder: -Kopia" }
New-Item -ItemType Directory -Force $Kopia | Out-Null
New-Item -ItemType File -Force "$Kopia\.kopia-leitnergomedi" | Out-Null
robocopy $projekt $Kopia /MIR /MT:16 /XD "$projekt\.git" "$projekt\android" "$Kopia\android" "$projekt\dist" "$projekt\.expo" "$projekt\.claude" .cxx /XF .kopia-leitnergomedi '.env*' /NFL /NDL /NJH /NP
if ($LASTEXITCODE -ge 8) { throw 'Nie udalo sie skopiowac projektu.' }

Push-Location $Kopia
try {
  npx expo prebuild --platform android --no-install
  if ($LASTEXITCODE) { throw 'prebuild sie nie udal.' }
  Set-Location android
  # Expo podnosi limit CMake do 1024 znakow; 240 kaze CMake skracac zbyt dlugie sciezki.
  .\gradlew.bat :app:assembleRelease '-Pexpo.android.cmakeObjectPathMax=240' "-PreactNativeArchitectures=$Procesory" '-Dorg.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1g' --build-cache --console=plain
  if ($LASTEXITCODE) { throw 'Budowa sie nie udala.' }
} finally { Pop-Location }
New-Item -ItemType Directory -Force "$projekt\dist" | Out-Null
Copy-Item "$Kopia\android\app\build\outputs\apk\release\app-release.apk" "$projekt\dist\LeitnerGoMedi.apk"
Write-Host "Gotowe: $projekt\dist\LeitnerGoMedi.apk"
