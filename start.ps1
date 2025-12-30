# 快速啟動腳本

Write-Host "🚀 啟動 DND 開發服務器..." -ForegroundColor Green

# 檢查 Docker
$dockerRunning = docker ps 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Docker Desktop 未運行！請先啟動 Docker Desktop" -ForegroundColor Red
    exit 1
}

# 確保 Docker 服務運行
Write-Host "`n🐳 檢查 Docker 服務..." -ForegroundColor Yellow
docker-compose up -d

# 啟動開發服務器
Write-Host "`n🎯 啟動開發服務器..." -ForegroundColor Yellow
Write-Host "   前端: http://localhost:5173" -ForegroundColor Cyan
Write-Host "   後端: http://localhost:3000" -ForegroundColor Cyan
Write-Host "`n按 Ctrl+C 停止服務`n" -ForegroundColor Yellow

pnpm dev


