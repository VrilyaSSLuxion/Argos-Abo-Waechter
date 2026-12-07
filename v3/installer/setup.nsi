; =====================================================================================
;  Argos Abo-Wächter · Installer (NSIS) · Version 2
;  Aufbau wie bei ABEM Vault: Willkommen → Zielordner → Installieren → Fertig.
;
;  - Installiert nur für den angemeldeten Benutzer (keine Administratorrechte nötig).
;  - Standard-Ordner: C:\Argos-Abo-Waechter (im Installer änderbar).
;  - Ordner „Daten“ (verschlüsselte Tresore) und „Set-Files“ werden NIE gelöscht –
;    weder beim Update noch beim Deinstallieren.
;
;  Gebaut mit:  makensis -DSRC=<Ordner Argos-Abo-Waechter-win32-x64> -DOUT=<Zieldatei> -DVERSION=3.0.0 setup.nsi
;  (automatisch über „npm run exe“, siehe desktop/paket.cjs)
; =====================================================================================
Unicode true
!include "MUI2.nsh"
!include "LogicLib.nsh"

!define TITLE "Argos Abo-Wächter"
!define EXE "Argos-Abo-Waechter.exe"
!define UNREG "Software\Microsoft\Windows\CurrentVersion\Uninstall\Argos-Abo-Waechter"

Name "${TITLE} ${VERSION}"
OutFile "${OUT}"
InstallDir "C:\Argos-Abo-Waechter"
InstallDirRegKey HKCU "Software\Argos-Abo-Waechter" "InstallDir"
ShowInstDetails show
RequestExecutionLevel user
; v3: nicht „solid“ – sonst bricht makensis auf manchen PCs mit „error creating mmap“ ab
SetCompressor lzma
BrandingText "Argos Abo-Wächter · VrilyaSS"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Willkommen beim Argos Abo-Wächter"
!define MUI_WELCOMEPAGE_TEXT "Dieser Assistent installiert den Argos Abo-Wächter (Abos, Zahlungen und Geräte im Blick).$\r$\n$\r$\nDeine Daten bleiben verschlüsselt auf diesem PC (Ordner „Daten“) und – wenn du es einrichtest – in deinem privaten GitHub-Repo.$\r$\n$\r$\nBereits vorhandene Daten und Set-Files bleiben bei einem Update erhalten."
!define MUI_FINISHPAGE_TITLE "Installation abgeschlossen"
!define MUI_FINISHPAGE_TEXT "Der Argos Abo-Wächter ist installiert.$\r$\n$\r$\nInstalliert in: $INSTDIR$\r$\n$\r$\nStarten: Doppelklick auf „Argos Abo-Wächter“ auf dem Desktop oder im Startmenü."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Argos Abo-Wächter jetzt starten"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "German"

; ----------------------------------------------------------------------------- Installation (EIN Abschnitt, Lehre aus ABEM Vault)
Section "Argos Abo-Wächter" SecMain
  DetailPrint "Laufendes Programm wird beendet (falls offen) ..."
  ; Erst normal schließen (Daten werden gespeichert), nur falls nötig danach hart beenden.
  nsExec::Exec 'taskkill /IM ${EXE}'
  Pop $0
  Sleep 2000
  nsExec::Exec 'taskkill /IM ${EXE} /F'
  Pop $0
  Sleep 800
  SetOutPath "$INSTDIR"
  File /r "${SRC}\*.*"
  CreateDirectory "$INSTDIR\Daten"
  CreateDirectory "$INSTDIR\Set-Files"
  CreateDirectory "$SMPROGRAMS\Argos Abo-Wächter"
  CreateShortCut "$SMPROGRAMS\Argos Abo-Wächter\Argos Abo-Wächter.lnk" "$INSTDIR\${EXE}"
  CreateShortCut "$SMPROGRAMS\Argos Abo-Wächter\Ordner Set-Files.lnk" "$INSTDIR\Set-Files"
  CreateShortCut "$DESKTOP\Argos Abo-Wächter.lnk" "$INSTDIR\${EXE}"
  WriteUninstaller "$INSTDIR\Deinstallieren.exe"
  WriteRegStr HKCU "Software\Argos-Abo-Waechter" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNREG}" "DisplayName" "Argos Abo-Wächter"
  WriteRegStr HKCU "${UNREG}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNREG}" "Publisher" "VrilyaSS"
  WriteRegStr HKCU "${UNREG}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${UNREG}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNREG}" "UninstallString" '"$INSTDIR\Deinstallieren.exe"'
  WriteRegDWORD HKCU "${UNREG}" "NoModify" 1
  WriteRegDWORD HKCU "${UNREG}" "NoRepair" 1
  DetailPrint "Fertig. Installiert in: $INSTDIR"
SectionEnd

; ----------------------------------------------------------------------------- Deinstallation
; Entfernt NUR die Programmdateien. Die Ordner „Daten“ und „Set-Files“ bleiben IMMER erhalten.
Section "Uninstall"
  nsExec::Exec 'taskkill /IM ${EXE}'
  Sleep 2000
  nsExec::Exec 'taskkill /IM ${EXE} /F'
  Sleep 800
  Delete "$SMPROGRAMS\Argos Abo-Wächter\Argos Abo-Wächter.lnk"
  Delete "$SMPROGRAMS\Argos Abo-Wächter\Ordner Set-Files.lnk"
  RMDir "$SMPROGRAMS\Argos Abo-Wächter"
  Delete "$DESKTOP\Argos Abo-Wächter.lnk"
  Delete "$INSTDIR\${EXE}"
  Delete "$INSTDIR\*.dll"
  Delete "$INSTDIR\*.pak"
  Delete "$INSTDIR\*.bin"
  Delete "$INSTDIR\*.dat"
  Delete "$INSTDIR\vk_swiftshader_icd.json"
  Delete "$INSTDIR\version"
  Delete "$INSTDIR\LICENSE"
  Delete "$INSTDIR\LICENSES.chromium.html"
  RMDir /r "$INSTDIR\locales"
  RMDir /r "$INSTDIR\resources"
  Delete "$INSTDIR\Deinstallieren.exe"
  ; Nur leere Ordner werden entfernt – „Daten“ und „Set-Files“ bleiben, wenn etwas darin liegt.
  RMDir "$INSTDIR\Set-Files"
  RMDir "$INSTDIR\Daten"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${UNREG}"
  DeleteRegKey HKCU "Software\Argos-Abo-Waechter"
SectionEnd
