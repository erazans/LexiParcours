; LexiParcours — Installateur Windows natif NSIS (MUI2 + MultiUser)
Unicode True

!define APP_NAME "LexiParcours"
!define APP_VERSION "1.2.0"
!define APP_PUBLISHER "LexiParcours"
!define APP_EXE "LexiParcours.exe"
!define APP_UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_NAME}"
!define APP_REG_KEY "Software\${APP_NAME}"

; Options MultiUser : "Pour tous les utilisateurs" ou "Juste pour moi"
!define MULTIUSER_EXECUTIONLEVEL Highest
!define MULTIUSER_MUI
!define MULTIUSER_INSTALLMODE_COMMANDLINE
!define MULTIUSER_INSTALLMODE_DEFAULT_CURRENTUSER
!define MULTIUSER_INSTALLMODE_INSTDIR "${APP_NAME}"
!define MULTIUSER_INSTALLMODE_INSTDIR_REGISTRY_KEY "${APP_REG_KEY}"
!define MULTIUSER_INSTALLMODE_INSTDIR_REGISTRY_VALUENAME "InstallDir"

; Personnalisation de la page d'options d'installation (style assistant Windows)
!define MULTIUSER_INSTALLMODEPAGE_TEXT_TOP "Choisissez pour qui ce logiciel doit être accessible : pour tous les utilisateurs ou juste pour vous ?"
!define MULTIUSER_INSTALLMODEPAGE_TEXT_ALLUSERS "Pour tous ceux qui utilisent cet ordinateur (tous les utilisateurs)"
!define MULTIUSER_INSTALLMODEPAGE_TEXT_CURRENTUSER "Juste pour moi (utilisateur actuel)"

!include "MultiUser.nsh"
!include "MUI2.nsh"
!include "FileFunc.nsh"

Name "${APP_NAME}"
Caption "Installation de ${APP_NAME}"
UninstallCaption "Désinstallation de ${APP_NAME}"
BrandingText "${APP_NAME} ${APP_VERSION}"
OutFile "..\LexiParcours-Windows.exe"
SetCompressor /SOLID lzma
ShowInstDetails show
ShowUninstDetails show

; Icônes et bannière d'en-tête MUI2
!define MUI_ICON "setup.ico"
!define MUI_UNICON "setup.ico"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_ABORTWARNING

; En-tête de la page des options d'installation
!define MUI_PAGE_HEADER_TEXT "Choisissez les options d'installation"
!define MUI_PAGE_HEADER_SUBTEXT "Pour qui cette application doit-elle être installée ?"
!insertmacro MULTIUSER_PAGE_INSTALLMODE

; Choix du dossier d'installation
!define MUI_DIRECTORYPAGE_TEXT_TOP "L'assistant va installer ${APP_NAME} dans le dossier suivant. Pour installer dans un autre dossier, cliquez sur Parcourir et sélectionnez un autre emplacement."
!insertmacro MUI_PAGE_DIRECTORY

; Barre de progression de l'installation
!insertmacro MUI_PAGE_INSTFILES

; Écran de fin avec option pour lancer LexiParcours
!define MUI_FINISHPAGE_TITLE "Installation de ${APP_NAME} terminée"
!define MUI_FINISHPAGE_TEXT "${APP_NAME} a été installé sur votre ordinateur.$\r$\n$\r$\nCliquez sur Fermer pour quitter l'assistant d'installation."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP_EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Lancer ${APP_NAME}"
!insertmacro MUI_PAGE_FINISH

; Pages de désinstallation
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

; Langue française
!insertmacro MUI_LANGUAGE "French"

; Métadonnées Windows de l'installateur
VIProductVersion "1.2.0.0"
VIAddVersionKey /LANG=${LANG_FRENCH} "ProductName" "${APP_NAME}"
VIAddVersionKey /LANG=${LANG_FRENCH} "CompanyName" "${APP_PUBLISHER}"
VIAddVersionKey /LANG=${LANG_FRENCH} "FileDescription" "Assistant d'installation de ${APP_NAME}"
VIAddVersionKey /LANG=${LANG_FRENCH} "FileVersion" "${APP_VERSION}"
VIAddVersionKey /LANG=${LANG_FRENCH} "ProductVersion" "${APP_VERSION}"

Function .onInit
  !insertmacro MULTIUSER_INIT
FunctionEnd

Function un.onInit
  !insertmacro MULTIUSER_UNINIT
FunctionEnd

Section "LexiParcours" SecMain
  SectionIn RO

  ; Ferme proprement une éventuelle instance en cours avant mise à jour
  nsExec::ExecToLog 'taskkill /F /IM "${APP_EXE}"'

  SetOutPath "$INSTDIR"
  File "payload\${APP_EXE}"
  File "payload\WebView2Loader.dll"

  ; Créer le désinstalleur Windows
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  ; Raccourcis Menu Démarrer & Bureau
  CreateDirectory "$SMPROGRAMS\${APP_NAME}"
  CreateShortcut "$SMPROGRAMS\${APP_NAME}\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0
  CreateShortcut "$SMPROGRAMS\${APP_NAME}\Désinstaller ${APP_NAME}.lnk" "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0

  ; Enregistrement dans le registre (détection réinstallation + Ajout/Suppression de programmes)
  WriteRegStr SHCTX "${APP_REG_KEY}" "InstallDir" "$INSTDIR"
  WriteRegStr SHCTX "${APP_UNINSTALL_KEY}" "DisplayName" "${APP_NAME}"
  WriteRegStr SHCTX "${APP_UNINSTALL_KEY}" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr SHCTX "${APP_UNINSTALL_KEY}" "Publisher" "${APP_PUBLISHER}"
  WriteRegStr SHCTX "${APP_UNINSTALL_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr SHCTX "${APP_UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\${APP_EXE},0"
  WriteRegStr SHCTX "${APP_UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe" /$MultiUser.InstallMode'
  WriteRegStr SHCTX "${APP_UNINSTALL_KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /$MultiUser.InstallMode /S'
  WriteRegDWORD SHCTX "${APP_UNINSTALL_KEY}" "NoModify" 1
  WriteRegDWORD SHCTX "${APP_UNINSTALL_KEY}" "NoRepair" 1

  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD SHCTX "${APP_UNINSTALL_KEY}" "EstimatedSize" "$0"
SectionEnd

Section "Uninstall"
  nsExec::ExecToLog 'taskkill /F /IM "${APP_EXE}"'

  Delete "$INSTDIR\${APP_EXE}"
  Delete "$INSTDIR\WebView2Loader.dll"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"

  Delete "$DESKTOP\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\${APP_NAME}\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\${APP_NAME}\Désinstaller ${APP_NAME}.lnk"
  RMDir "$SMPROGRAMS\${APP_NAME}"

  DeleteRegKey SHCTX "${APP_UNINSTALL_KEY}"
  DeleteRegKey SHCTX "${APP_REG_KEY}"
SectionEnd
