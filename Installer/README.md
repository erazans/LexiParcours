# Installateurs autonomes LexiParcours (Windows & Android)

Ce dossier contient les deux installateurs **100 % autonomes** (embarquant l’intégralité de l’application + un serveur local interne + le proxy audio japonais `/api/tts`, sans dépendre d’une URL distante) :

- **`LexiParcours-Windows.exe`** (~1,9 Mo) — Véritable **assistant d’installation Windows (NSIS)** en français : choix *« Pour tous les utilisateurs »* ou *« Juste pour moi »*, choix du dossier d’installation, barre de progression, raccourcis Bureau / Menu Démarrer, entrée officielle dans *Paramètres → Applications* de Windows et désinstalleur `Uninstall.exe`. Une fois installé, `LexiParcours.exe` s’ouvre dans sa propre fenêtre Windows dédiée (Win32 + WebView2 intégré, sans ouvrir le navigateur Edge).
- **`LexiParcours-Android.apk`** (~1,5 Mo) — Paquet Android signé (schémas v1, v2 et v3, compatible Android 6 à 15+) embarquant toute l’application dans ses assets avec un serveur local intégré (`http://localhost:45124`). Fonctionne hors ligne et synchronise avec Windows via votre compte Google.

Les sources de compilation se trouvent dans `src-windows/` et `src-android/`.
