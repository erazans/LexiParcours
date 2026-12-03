# Installateurs autonomes LexiParcours (Windows & Android)

Ce dossier contient les deux exécutables **100 % autonomes** (embarquant l’intégralité de l’application web + un serveur local intégré + le proxy audio japonais `/api/tts`, sans dépendre d’une URL distante) :

- **`LexiParcours-Windows.exe`** (~2,0 Mo) — Véritable programme Windows 64 bits à **fenêtre native dédiée** (Win32 + composant intégré WebView2, sans ouvrir le navigateur Edge), avec sa propre icône dans la barre des tâches, ses raccourcis Bureau / Menu Démarrer, son serveur local interne (`http://localhost:45123`), son proxy audio japonais et la synchronisation Google en ligne.
- **`LexiParcours-Android.apk`** (~1,5 Mo) — Paquet Android signé (schémas v1, v2 et v3, compatible Android 6 à 15+) embarquant toute l’application dans ses assets avec un serveur local intégré (`http://localhost:45124`). Fonctionne hors ligne et synchronise avec Windows via votre compte Google.

Les sources de compilation se trouvent dans `src-windows/` et `src-android/`.
