# Build Android Test Script (temporary applicationId override)
Write-Host "Starting Android test build..." -ForegroundColor Green

$gradleFile = "android\app\build.gradle"
$originalAppId = "com.burt.app"
$testAppId = "com.burt.app.test"

# Read original content
$content = Get-Content -LiteralPath $gradleFile -Raw

function Set-ApplicationId {
    param([string]$appId)
    $newContent = [regex]::Replace($content, 'applicationId\s+"[^"]+"', "applicationId `"$appId`"")
    [System.IO.File]::WriteAllText($gradleFile, $newContent, (New-Object System.Text.UTF8Encoding $false))
    Write-Host "applicationId set to $appId" -ForegroundColor Cyan
}

function Revert-ApplicationId {
    Set-ApplicationId -appId $originalAppId
    Write-Host "applicationId reverted to $originalAppId" -ForegroundColor Cyan
}

try {
    # Step 0: Override applicationId for test build
    Write-Host "0. Overriding applicationId..." -ForegroundColor Yellow
    Set-ApplicationId -appId $testAppId

    # Step 1: Install dependencies
    Write-Host "1. Installing dependencies..." -ForegroundColor Yellow
    npm install --legacy-peer-deps
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Error installing dependencies" -ForegroundColor Red
        exit 1
    }

    # Step 2: Build web version
    Write-Host "2. Building web version..." -ForegroundColor Yellow
    npm run build
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Error building web version" -ForegroundColor Red
        exit 1
    }

    # Step 3: Sync with Android
    Write-Host "3. Syncing with Android..." -ForegroundColor Yellow
    npx cap sync android
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Error syncing with Android" -ForegroundColor Red
        exit 1
    }

    # Step 4: Build Android APK
    Write-Host "4. Building Android APK..." -ForegroundColor Yellow
    cd android
    .\gradlew clean
    .\gradlew assembleDebug
    cd ..

    if ($LASTEXITCODE -eq 0) {
        Write-Host "Test build completed successfully!" -ForegroundColor Green
        Write-Host "APK file: android\app\build\outputs\apk\debug\app-debug.apk" -ForegroundColor Cyan

        # Step 5: Open folder with APK
        Write-Host "Opening APK folder..." -ForegroundColor Yellow
        explorer.exe "android\app\build\outputs\apk\debug"
    } else {
        Write-Host "Android test build error" -ForegroundColor Red
        exit 1
    }
}
finally {
    # Always revert applicationId, even on error
    Revert-ApplicationId
}
