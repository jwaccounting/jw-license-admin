@echo off
echo ===================================
echo  JW License Admin Panel
echo ===================================

cd /d C:\Users\Asus\jw-license-admin

if not exist "node_modules" (
  echo [1/2] ติดตั้ง dependencies...
  npm install
)

echo [2/2] เริ่มต้น Admin Panel...
echo เปิด browser ที่ http://localhost:3002
npm run dev
