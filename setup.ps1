# DND Project Setup Script

Write-Host "Starting DND project setup..." -ForegroundColor Green

# Check Docker
Write-Host "`nChecking Docker..." -ForegroundColor Yellow
$dockerCheck = docker info 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "Docker Desktop is not running!" -ForegroundColor Red
    Write-Host "`nPlease follow these steps:" -ForegroundColor Yellow
    Write-Host "   1. Start Docker Desktop application" -ForegroundColor White
    Write-Host "   2. Wait for Docker Desktop to fully start" -ForegroundColor White
    Write-Host "   3. Run this script again: .\setup.ps1" -ForegroundColor White
    Write-Host "`nOr manually run: docker-compose up -d" -ForegroundColor Cyan
    exit 1
}
Write-Host "Docker is running" -ForegroundColor Green

# Start Docker services
Write-Host "`nStarting Docker services..." -ForegroundColor Yellow
docker-compose up -d
if ($LASTEXITCODE -eq 0) {
    Write-Host "Docker services started" -ForegroundColor Green
    Start-Sleep -Seconds 3
} else {
    Write-Host "Failed to start Docker services" -ForegroundColor Red
    exit 1
}

# Install dependencies
Write-Host "`nInstalling dependencies..." -ForegroundColor Yellow
pnpm install
if ($LASTEXITCODE -ne 0) {
    Write-Host "Failed to install dependencies" -ForegroundColor Red
    exit 1
}

# Generate Prisma Client
Write-Host "`nGenerating Prisma Client..." -ForegroundColor Yellow
Set-Location apps/api
pnpm db:generate
if ($LASTEXITCODE -ne 0) {
    Write-Host "Failed to generate Prisma Client" -ForegroundColor Red
    Set-Location ../..
    exit 1
}

# Run database migrations
Write-Host "`nRunning database migrations..." -ForegroundColor Yellow
pnpm db:migrate
if ($LASTEXITCODE -ne 0) {
    Write-Host "Failed to run database migrations" -ForegroundColor Red
    Set-Location ../..
    exit 1
}

# Run database seed
Write-Host "`nRunning database seed..." -ForegroundColor Yellow
pnpm db:seed
if ($LASTEXITCODE -ne 0) {
    Write-Host "Failed to run seed" -ForegroundColor Red
    Set-Location ../..
    exit 1
}

Set-Location ../..

Write-Host "`nSetup completed!" -ForegroundColor Green
Write-Host "`nNext steps:" -ForegroundColor Cyan
Write-Host "   Run 'pnpm dev' to start the development server" -ForegroundColor White
Write-Host "   Frontend: http://localhost:5173" -ForegroundColor White
Write-Host "   Backend: http://localhost:3000" -ForegroundColor White
