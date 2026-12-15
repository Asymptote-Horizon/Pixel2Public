@echo off
setlocal
cd /d "%~dp0"
python -c "import flask,cv2,numpy,PIL,requests" >nul 2>&1
if errorlevel 1 (
 echo Python with the project dependencies is required.
 echo Run python -m pip install -r requirements.txt in this folder.
 pause
 exit /b 1
)
python app.py --open
if errorlevel 1 pause
