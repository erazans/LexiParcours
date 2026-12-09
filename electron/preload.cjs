const {contextBridge, ipcRenderer} = require('electron');

contextBridge.exposeInMainWorld('lexiUpdater', {
  platform: 'electron',
  getAppVersion: () => ipcRenderer.invoke('updater:get-version'),
  downloadAndInstallUpdate: (downloadUrl, fileName) =>
    ipcRenderer.invoke('updater:download-and-install', {
      downloadUrl,
      fileName,
    }),
  openExternalUrl: (url) => ipcRenderer.invoke('updater:open-external', url),
  onProgress: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, payload) => {
      callback(payload);
    };
    ipcRenderer.on('updater:progress', listener);
    return () => {
      ipcRenderer.removeListener('updater:progress', listener);
    };
  },
});

contextBridge.exposeInMainWorld('lexiFiles', {
  saveTextFile: (fileName, content, mimeType) =>
    ipcRenderer.invoke('files:save-text-file', {
      fileName,
      content,
      mimeType,
    }),
});
