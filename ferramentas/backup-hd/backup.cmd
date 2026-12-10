@echo off
rem Backup incremental do projeto pro HD externo "HEBERT".
rem Roda pela tarefa agendada "TNA Backup HD". Se o HD nao estiver plugado, sai sem fazer nada.
rem So copia e atualiza: nunca apaga nada do backup, entao um arquivo apagado por engano no D: continua no HD.

set "ORIGEM=D:\the new ads"
set "DESTINO="

for %%L in (E F G H I J K L M N O P Q R S T U V W X Y Z) do (
  if exist "%%L:\Backup PC\" (
    vol %%L: 2>nul | find /i "HEBERT" >nul && if not defined DESTINO set "DESTINO=%%L:\Backup PC"
  )
)

if "%DESTINO%"=="" exit /b 0

robocopy "%ORIGEM%" "%DESTINO%\the new ads" /E /XJ /R:1 /W:1 /NP /XD node_modules .wrangler /LOG+:"%DESTINO%\backup-the-new-ads.log"
if %ERRORLEVEL% GEQ 8 exit /b 1
exit /b 0
