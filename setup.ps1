# DND 專案環境設置腳本

Write-Host "🚀 開始設置 DND 專案環境..." -ForegroundColor Green

# 檢查 Docker
Write-Host "`n📦 檢查 Docker..." -ForegroundColor Yellow
$dockerRunning = docker ps 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Docker Desktop 未運行！請先啟動 Docker Desktop" -ForegroundColor Red
    Write-Host "   然後重新運行此腳本或執行: docker-compose up -d" -ForegroundColor Yellow
    exit 1
}

# 啟動 Docker 服務
Write-Host "`n🐳 啟動 Docker 服務..." -ForegroundColor Yellow
docker-compose up -d
if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Docker 服務已啟動" -ForegroundColor Green
    Start-Sleep -Seconds 3
} else {
    Write-Host "❌ Docker 服務啟動失敗" -ForegroundColor Red
    exit 1
}

# 安裝依賴
Write-Host "`n📥 安裝依賴..." -ForegroundColor Yellow
pnpm install
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ 依賴安裝失敗" -ForegroundColor Red
    exit 1
}

# 生成 Prisma Client
Write-Host "`n🔧 生成 Prisma Client..." -ForegroundColor Yellow
Set-Location apps/api
pnpm db:generate
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Prisma Client 生成失敗" -ForegroundColor Red
    Set-Location ../..
    exit 1
}

# 運行資料庫遷移
Write-Host "`n🗄️  運行資料庫遷移..." -ForegroundColor Yellow
pnpm db:migrate
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ 資料庫遷移失敗" -ForegroundColor Red
    Set-Location ../..
    exit 1
}

# 運行 Seed
Write-Host "`n🌱 運行資料庫 Seed..." -ForegroundColor Yellow
pnpm db:seed
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Seed 失敗" -ForegroundColor Red
    Set-Location ../..
    exit 1
}

Set-Location ../..

Write-Host "`n✅ 環境設置完成！" -ForegroundColor Green
Write-Host "`n📝 下一步：" -ForegroundColor Cyan
Write-Host "   執行 'pnpm dev' 啟動開發服務器" -ForegroundColor White
Write-Host "   前端: http://localhost:5173" -ForegroundColor White
Write-Host "   後端: http://localhost:3000" -ForegroundColor White


