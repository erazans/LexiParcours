#ifndef UNICODE
#define UNICODE
#endif
#ifndef _UNICODE
#define _UNICODE
#endif

#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <shellapi.h>
#include <winhttp.h>
#include <shlobj.h>
#include <shobjidl.h>
#include <shlwapi.h>
#include <objbase.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <wchar.h>

#include <initguid.h>
#include "WebView2.h"

#define ICON_RESOURCE_ID 1
#define BUNDLE_RESOURCE_ID 101
#define WV2LOADER_RESOURCE_ID 102
#define PREFERRED_PORT 45123

static const wchar_t *WINDOW_CLASS_NAME = L"LexiParcoursNativeWindowClass_v1";
static const wchar_t *WINDOW_TITLE =
    L"LexiParcours \u2014 Japonais, Kana, Kanji & Vocabulaire";

// ============================================================================
// Embedded Bundle & Built-in Localhost HTTP Server + WinHTTP TTS Proxy
// ============================================================================

struct BundleEntry {
  const char *path;
  uint16_t path_len;
  const char *mime;
  uint16_t mime_len;
  uint8_t is_gzip;
  const uint8_t *data;
  uint32_t data_len;
};

static BundleEntry *g_entries = nullptr;
static uint32_t g_entry_count = 0;
static volatile LONG g_server_running = 1;
static SOCKET g_listen_sock = INVALID_SOCKET;

static uint16_t read_u16_le(const uint8_t *p) {
  return static_cast<uint16_t>(p[0]) | (static_cast<uint16_t>(p[1]) << 8);
}

static uint32_t read_u32_le(const uint8_t *p) {
  return static_cast<uint32_t>(p[0]) | (static_cast<uint32_t>(p[1]) << 8) |
         (static_cast<uint32_t>(p[2]) << 16) |
         (static_cast<uint32_t>(p[3]) << 24);
}

static BOOL load_embedded_bundle() {
  HRSRC hRes =
      FindResourceW(nullptr, MAKEINTRESOURCEW(BUNDLE_RESOURCE_ID), RT_RCDATA);
  if (!hRes) return FALSE;
  DWORD total_size = SizeofResource(nullptr, hRes);
  HGLOBAL hData = LoadResource(nullptr, hRes);
  if (!hData || total_size < 4) return FALSE;
  const uint8_t *base = static_cast<const uint8_t *>(LockResource(hData));
  if (!base) return FALSE;

  uint32_t count = read_u32_le(base);
  if (count == 0 || count > 2000) return FALSE;

  BundleEntry *entries =
      static_cast<BundleEntry *>(calloc(count, sizeof(BundleEntry)));
  if (!entries) return FALSE;

  size_t off = 4;
  for (uint32_t i = 0; i < count; ++i) {
    if (off + 2 > total_size) goto fail;
    uint16_t path_len = read_u16_le(base + off);
    off += 2;
    if (off + path_len + 2 > total_size) goto fail;
    const char *path = reinterpret_cast<const char *>(base + off);
    off += path_len;

    uint16_t mime_len = read_u16_le(base + off);
    off += 2;
    if (off + mime_len + 5 > total_size) goto fail;
    const char *mime = reinterpret_cast<const char *>(base + off);
    off += mime_len;

    uint8_t is_gzip = base[off++];
    uint32_t data_len = read_u32_le(base + off);
    off += 4;
    if (off + data_len > total_size) goto fail;

    entries[i].path = path;
    entries[i].path_len = path_len;
    entries[i].mime = mime;
    entries[i].mime_len = mime_len;
    entries[i].is_gzip = is_gzip;
    entries[i].data = base + off;
    entries[i].data_len = data_len;
    off += data_len;
  }

  g_entries = entries;
  g_entry_count = count;
  return TRUE;

fail:
  free(entries);
  return FALSE;
}

static const BundleEntry *find_bundle_entry(const char *req_path,
                                            size_t req_len) {
  for (uint32_t i = 0; i < g_entry_count; ++i) {
    if (g_entries[i].path_len == req_len &&
        memcmp(g_entries[i].path, req_path, req_len) == 0) {
      return &g_entries[i];
    }
  }
  return nullptr;
}

static void send_all(SOCKET s, const void *buf, size_t len) {
  const char *p = static_cast<const char *>(buf);
  size_t sent = 0;
  while (sent < len) {
    int chunk =
        static_cast<int>((len - sent) > 65536 ? 65536 : (len - sent));
    int n = send(s, p + sent, chunk, 0);
    if (n <= 0) break;
    sent += static_cast<size_t>(n);
  }
}

static int hex_val(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'a' && c <= 'f') return 10 + (c - 'a');
  if (c >= 'A' && c <= 'F') return 10 + (c - 'A');
  return -1;
}

static void url_decode_param(const char *src, size_t src_len, char *dst,
                             size_t dst_cap) {
  size_t di = 0;
  for (size_t i = 0; i < src_len && di + 1 < dst_cap; ++i) {
    if (src[i] == '%' && i + 2 < src_len) {
      int hi = hex_val(src[i + 1]);
      int lo = hex_val(src[i + 2]);
      if (hi >= 0 && lo >= 0) {
        dst[di++] = static_cast<char>((hi << 4) | lo);
        i += 2;
        continue;
      }
    } else if (src[i] == '+') {
      dst[di++] = ' ';
      continue;
    }
    dst[di++] = src[i];
  }
  dst[di] = '\0';
}

static BOOL extract_query_param(const char *query, const char *name,
                                char *out, size_t out_cap) {
  size_t name_len = strlen(name);
  const char *p = query;
  while (p && *p) {
    const char *amp = strchr(p, '&');
    size_t seg_len = amp ? static_cast<size_t>(amp - p) : strlen(p);
    if (seg_len > name_len && strncmp(p, name, name_len) == 0 &&
        p[name_len] == '=') {
      url_decode_param(p + name_len + 1, seg_len - name_len - 1, out, out_cap);
      return TRUE;
    }
    p = amp ? amp + 1 : nullptr;
  }
  return FALSE;
}

static void percent_encode_utf8(const char *src, char *dst, size_t dst_cap) {
  static const char HEX[] = "0123456789ABCDEF";
  size_t di = 0;
  for (size_t i = 0; src[i] != '\0'; ++i) {
    unsigned char c = static_cast<unsigned char>(src[i]);
    if ((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') ||
        (c >= '0' && c <= '9') || c == '-' || c == '_' || c == '.' ||
        c == '~') {
      if (di + 1 >= dst_cap) break;
      dst[di++] = static_cast<char>(c);
    } else {
      if (di + 3 >= dst_cap) break;
      dst[di++] = '%';
      dst[di++] = HEX[(c >> 4) & 0xF];
      dst[di++] = HEX[c & 0xF];
    }
  }
  dst[di] = '\0';
}

static void handle_tts_request(SOCKET client, const char *query) {
  char text_utf8[512] = {0};
  char lang_raw[32] = "ja";

  if (!query ||
      !extract_query_param(query, "text", text_utf8, sizeof(text_utf8)) ||
      text_utf8[0] == '\0') {
    const char *resp =
        "HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
    send_all(client, resp, strlen(resp));
    return;
  }
  extract_query_param(query, "lang", lang_raw, sizeof(lang_raw));

  char lang[8] = "ja";
  if (strncmp(lang_raw, "fr", 2) == 0) strcpy(lang, "fr");
  else if (strncmp(lang_raw, "en", 2) == 0) strcpy(lang, "en");
  else if (strncmp(lang_raw, "es", 2) == 0) strcpy(lang, "es");
  else if (strncmp(lang_raw, "de", 2) == 0) strcpy(lang, "de");

  char encoded[1536] = {0};
  percent_encode_utf8(text_utf8, encoded, sizeof(encoded));

  char path_a[2048] = {0};
  snprintf(path_a, sizeof(path_a),
           "/translate_tts?ie=UTF-8&tl=%s&client=tw-ob&q=%s", lang, encoded);

  wchar_t path_w[2048] = {0};
  MultiByteToWideChar(CP_UTF8, 0, path_a, -1, path_w, 2048);

  HINTERNET hSession = WinHttpOpen(
      L"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      L"(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, WINHTTP_NO_PROXY_NAME,
      WINHTTP_NO_PROXY_BYPASS, 0);

  uint8_t *audio = nullptr;
  size_t audio_len = 0;
  size_t audio_cap = 0;

  if (hSession) {
    WinHttpSetTimeouts(hSession, 4000, 4000, 4000, 5000);
    HINTERNET hConnect = WinHttpConnect(hSession, L"translate.google.com",
                                        INTERNET_DEFAULT_HTTPS_PORT, 0);
    if (hConnect) {
      HINTERNET hRequest = WinHttpOpenRequest(
          hConnect, L"GET", path_w, nullptr, L"https://translate.google.com/",
          WINHTTP_DEFAULT_ACCEPT_TYPES, WINHTTP_FLAG_SECURE);
      if (hRequest) {
        if (WinHttpSendRequest(hRequest, WINHTTP_NO_ADDITIONAL_HEADERS, 0,
                               WINHTTP_NO_REQUEST_DATA, 0, 0, 0) &&
            WinHttpReceiveResponse(hRequest, nullptr)) {
          DWORD status = 0;
          DWORD status_size = sizeof(status);
          WinHttpQueryHeaders(hRequest,
                              WINHTTP_QUERY_STATUS_CODE |
                                  WINHTTP_QUERY_FLAG_NUMBER,
                              WINHTTP_HEADER_NAME_BY_INDEX, &status,
                              &status_size, WINHTTP_NO_HEADER_INDEX);
          if (status == 200) {
            DWORD avail = 0;
            while (WinHttpQueryDataAvailable(hRequest, &avail) && avail > 0) {
              if (audio_len + avail > 2 * 1024 * 1024) break;
              if (audio_len + avail > audio_cap) {
                size_t new_cap = (audio_cap == 0) ? 16384 : audio_cap * 2;
                while (new_cap < audio_len + avail) new_cap *= 2;
                uint8_t *tmp = static_cast<uint8_t *>(realloc(audio, new_cap));
                if (!tmp) break;
                audio = tmp;
                audio_cap = new_cap;
              }
              DWORD read_bytes = 0;
              if (!WinHttpReadData(hRequest, audio + audio_len, avail,
                                   &read_bytes) ||
                  read_bytes == 0) {
                break;
              }
              audio_len += read_bytes;
            }
          }
        }
        WinHttpCloseHandle(hRequest);
      }
      WinHttpCloseHandle(hConnect);
    }
    WinHttpCloseHandle(hSession);
  }

  if (audio && audio_len > 200) {
    char hdr[256];
    int hlen = snprintf(
        hdr, sizeof(hdr),
        "HTTP/1.1 200 OK\r\n"
        "Content-Type: audio/mpeg\r\n"
        "Cache-Control: public, max-age=86400\r\n"
        "Content-Length: %zu\r\n"
        "Connection: close\r\n\r\n",
        audio_len);
    send_all(client, hdr, static_cast<size_t>(hlen));
    send_all(client, audio, audio_len);
  } else {
    const char *resp =
        "HTTP/1.1 503 Service Unavailable\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
    send_all(client, resp, strlen(resp));
  }

  free(audio);
}

static DWORD WINAPI handle_client_thread(LPVOID param) {
  SOCKET client = static_cast<SOCKET>(reinterpret_cast<uintptr_t>(param));

  DWORD timeout_ms = 5000;
  setsockopt(client, SOL_SOCKET, SO_RCVTIMEO,
             reinterpret_cast<const char *>(&timeout_ms), sizeof(timeout_ms));

  char req_buf[4096];
  int recvd = recv(client, req_buf, sizeof(req_buf) - 1, 0);
  if (recvd <= 0) {
    closesocket(client);
    return 0;
  }
  req_buf[recvd] = '\0';

  char method[16] = {0};
  char raw_target[2048] = {0};
  if (sscanf(req_buf, "%15s %2047s", method, raw_target) < 2) {
    closesocket(client);
    return 0;
  }

  char *query = strchr(raw_target, '?');
  if (query) {
    *query = '\0';
    query++;
  }

  if (strcmp(raw_target, "/api/tts") == 0) {
    handle_tts_request(client, query);
    shutdown(client, SD_SEND);
    closesocket(client);
    return 0;
  }

  char clean_path[1024] = {0};
  url_decode_param(raw_target, strlen(raw_target), clean_path,
                   sizeof(clean_path));

  const BundleEntry *entry = nullptr;
  if (strcmp(clean_path, "/") == 0 || clean_path[0] == '\0') {
    entry = find_bundle_entry("/index.html", 11);
  } else {
    entry = find_bundle_entry(clean_path, strlen(clean_path));
    if (!entry && strchr(clean_path, '.') == nullptr) {
      entry = find_bundle_entry("/index.html", 11);
    }
  }

  if (!entry) {
    const char *not_found =
        "HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
    send_all(client, not_found, strlen(not_found));
    shutdown(client, SD_SEND);
    closesocket(client);
    return 0;
  }

  char mime_buf[128] = {0};
  size_t mlen = entry->mime_len < sizeof(mime_buf) - 1 ? entry->mime_len
                                                       : sizeof(mime_buf) - 1;
  memcpy(mime_buf, entry->mime, mlen);

  const char *cache_hdr =
      (strcmp(mime_buf, "text/html; charset=utf-8") == 0)
          ? "no-cache"
          : "public, max-age=31536000";

  char hdr[512];
  int hlen;
  if (entry->is_gzip) {
    hlen = snprintf(hdr, sizeof(hdr),
                    "HTTP/1.1 200 OK\r\n"
                    "Content-Type: %s\r\n"
                    "Content-Encoding: gzip\r\n"
                    "Cache-Control: %s\r\n"
                    "Content-Length: %u\r\n"
                    "Connection: close\r\n\r\n",
                    mime_buf, cache_hdr, entry->data_len);
  } else {
    hlen = snprintf(hdr, sizeof(hdr),
                    "HTTP/1.1 200 OK\r\n"
                    "Content-Type: %s\r\n"
                    "Cache-Control: %s\r\n"
                    "Content-Length: %u\r\n"
                    "Connection: close\r\n\r\n",
                    mime_buf, cache_hdr, entry->data_len);
  }

  send_all(client, hdr, static_cast<size_t>(hlen));
  if (strcmp(method, "HEAD") != 0) {
    send_all(client, entry->data, entry->data_len);
  }

  shutdown(client, SD_SEND);
  char drain[256];
  while (recv(client, drain, sizeof(drain), 0) > 0) {
  }
  closesocket(client);
  return 0;
}

static DWORD WINAPI server_accept_thread(LPVOID) {
  while (InterlockedCompareExchange(&g_server_running, 1, 1)) {
    SOCKET client = accept(g_listen_sock, nullptr, nullptr);
    if (client == INVALID_SOCKET) {
      if (!InterlockedCompareExchange(&g_server_running, 1, 1)) break;
      Sleep(10);
      continue;
    }
    HANDLE hThread = CreateThread(
        nullptr, 0, handle_client_thread,
        reinterpret_cast<LPVOID>(static_cast<uintptr_t>(client)), 0, nullptr);
    if (hThread) {
      CloseHandle(hThread);
    } else {
      closesocket(client);
    }
  }
  return 0;
}

static uint16_t start_local_http_server() {
  WSADATA wsa;
  if (WSAStartup(MAKEWORD(2, 2), &wsa) != 0) return 0;

  SOCKET s = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
  if (s == INVALID_SOCKET) return 0;

  int opt = 1;
  setsockopt(s, SOL_SOCKET, SO_REUSEADDR, reinterpret_cast<const char *>(&opt),
             sizeof(opt));

  struct sockaddr_in addr;
  ZeroMemory(&addr, sizeof(addr));
  addr.sin_family = AF_INET;
  addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
  addr.sin_port = htons(PREFERRED_PORT);

  if (bind(s, reinterpret_cast<struct sockaddr *>(&addr), sizeof(addr)) != 0) {
    addr.sin_port = 0;
    if (bind(s, reinterpret_cast<struct sockaddr *>(&addr), sizeof(addr)) !=
        0) {
      closesocket(s);
      return 0;
    }
  }

  if (listen(s, SOMAXCONN) != 0) {
    closesocket(s);
    return 0;
  }

  int addr_len = sizeof(addr);
  if (getsockname(s, reinterpret_cast<struct sockaddr *>(&addr), &addr_len) !=
      0) {
    closesocket(s);
    return 0;
  }

  g_listen_sock = s;
  HANDLE hAccept =
      CreateThread(nullptr, 0, server_accept_thread, nullptr, 0, nullptr);
  if (hAccept) CloseHandle(hAccept);

  return ntohs(addr.sin_port);
}

// ============================================================================
// Self-Install, Shortcuts & Embedded WebView2Loader.dll Extraction
// ============================================================================

static BOOL file_exists_w(const wchar_t *path) {
  DWORD attr = GetFileAttributesW(path);
  return (attr != INVALID_FILE_ATTRIBUTES &&
          !(attr & FILE_ATTRIBUTE_DIRECTORY));
}

static void create_shortcut_w(const wchar_t *shortcut_path,
                              const wchar_t *target_exe,
                              const wchar_t *working_dir,
                              const wchar_t *description) {
  IShellLinkW *psl = nullptr;
  HRESULT hr = CoCreateInstance(CLSID_ShellLink, nullptr, CLSCTX_INPROC_SERVER,
                                IID_IShellLinkW, reinterpret_cast<void **>(&psl));
  if (SUCCEEDED(hr) && psl != nullptr) {
    psl->SetPath(target_exe);
    psl->SetWorkingDirectory(working_dir);
    psl->SetDescription(description);
    psl->SetIconLocation(target_exe, 0);

    IPersistFile *ppf = nullptr;
    hr = psl->QueryInterface(IID_IPersistFile, reinterpret_cast<void **>(&ppf));
    if (SUCCEEDED(hr) && ppf != nullptr) {
      ppf->Save(shortcut_path, TRUE);
      ppf->Release();
    }
    psl->Release();
  }
}

static void ensure_installed_and_shortcuts(wchar_t *install_dir_out,
                                           size_t install_dir_cap) {
  wchar_t local_app_data[MAX_PATH] = {0};
  if (FAILED(SHGetFolderPathW(nullptr, CSIDL_LOCAL_APPDATA, nullptr, 0,
                              local_app_data))) {
    return;
  }

  wchar_t install_dir[MAX_PATH] = {0};
  swprintf(install_dir, MAX_PATH, L"%ls\\LexiParcours", local_app_data);
  CreateDirectoryW(install_dir, nullptr);

  if (install_dir_out && install_dir_cap > 0) {
    wcsncpy(install_dir_out, install_dir, install_dir_cap - 1);
    install_dir_out[install_dir_cap - 1] = L'\0';
  }

  wchar_t current_exe[MAX_PATH] = {0};
  GetModuleFileNameW(nullptr, current_exe, MAX_PATH);

  wchar_t target_exe[MAX_PATH] = {0};
  swprintf(target_exe, MAX_PATH, L"%ls\\LexiParcours.exe", install_dir);

  if (_wcsicmp(current_exe, target_exe) != 0) {
    CopyFileW(current_exe, target_exe, FALSE);
  }

  const wchar_t *shortcut_exe =
      file_exists_w(target_exe) ? target_exe : current_exe;

  wchar_t desktop_dir[MAX_PATH] = {0};
  if (SUCCEEDED(SHGetFolderPathW(nullptr, CSIDL_DESKTOPDIRECTORY, nullptr, 0,
                                 desktop_dir))) {
    wchar_t desktop_lnk[MAX_PATH] = {0};
    swprintf(desktop_lnk, MAX_PATH, L"%ls\\LexiParcours.lnk", desktop_dir);
    create_shortcut_w(desktop_lnk, shortcut_exe, install_dir,
                      L"LexiParcours - Apprentissage du japonais");
  }

  wchar_t start_menu[MAX_PATH] = {0};
  if (SUCCEEDED(
          SHGetFolderPathW(nullptr, CSIDL_PROGRAMS, nullptr, 0, start_menu))) {
    wchar_t start_lnk[MAX_PATH] = {0};
    swprintf(start_lnk, MAX_PATH, L"%ls\\LexiParcours.lnk", start_menu);
    create_shortcut_w(start_lnk, shortcut_exe, install_dir,
                      L"LexiParcours - Apprentissage du japonais");
  }
}

static BOOL extract_webview2_loader(const wchar_t *install_dir,
                                    wchar_t *dll_path_out, size_t cap) {
  HRSRC hRes = FindResourceW(nullptr, MAKEINTRESOURCEW(WV2LOADER_RESOURCE_ID),
                             RT_RCDATA);
  if (!hRes) return FALSE;
  DWORD size = SizeofResource(nullptr, hRes);
  HGLOBAL hData = LoadResource(nullptr, hRes);
  if (!hData || size == 0) return FALSE;
  const void *bytes = LockResource(hData);
  if (!bytes) return FALSE;

  if (install_dir && install_dir[0] != L'\0') {
    swprintf(dll_path_out, cap, L"%ls\\WebView2Loader.dll", install_dir);
  } else {
    wchar_t tmp[MAX_PATH] = {0};
    GetTempPathW(MAX_PATH, tmp);
    swprintf(dll_path_out, cap, L"%lsLexiParcours_WebView2Loader.dll", tmp);
  }

  HANDLE hFile = CreateFileW(dll_path_out, GENERIC_WRITE, FILE_SHARE_READ,
                             nullptr, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL,
                             nullptr);
  if (hFile != INVALID_HANDLE_VALUE) {
    DWORD written = 0;
    WriteFile(hFile, bytes, size, &written, nullptr);
    CloseHandle(hFile);
    return written == size;
  }

  // File might already exist and be locked by an existing handle
  return file_exists_w(dll_path_out);
}

// ============================================================================
// Native Dedicated Win32 Window + Embedded WebView2 COM Handlers (No WRL)
// ============================================================================

static HWND g_hwnd = nullptr;
static ICoreWebView2Controller *g_wv_controller = nullptr;
static ICoreWebView2 *g_webview = nullptr;
static wchar_t g_app_url[128] = {0};

typedef HRESULT(STDAPICALLTYPE *PFN_CreateCoreWebView2EnvironmentWithOptions)(
    PCWSTR browserExecutableFolder, PCWSTR userDataFolder,
    ICoreWebView2EnvironmentOptions *environmentOptions,
    ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler
        *environmentCreatedHandler);

class PermissionHandler final
    : public ICoreWebView2PermissionRequestedEventHandler {
  ULONG ref_count_ = 1;

 public:
  HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void **ppv) override {
    if (!ppv) return E_POINTER;
    if (IsEqualIID(riid, IID_IUnknown) ||
        IsEqualIID(riid, IID_ICoreWebView2PermissionRequestedEventHandler)) {
      *ppv = static_cast<ICoreWebView2PermissionRequestedEventHandler *>(this);
      AddRef();
      return S_OK;
    }
    *ppv = nullptr;
    return E_NOINTERFACE;
  }
  ULONG STDMETHODCALLTYPE AddRef() override {
    return InterlockedIncrement(&ref_count_);
  }
  ULONG STDMETHODCALLTYPE Release() override {
    ULONG c = InterlockedDecrement(&ref_count_);
    if (c == 0) delete this;
    return c;
  }
  HRESULT STDMETHODCALLTYPE
  Invoke(ICoreWebView2 *,
         ICoreWebView2PermissionRequestedEventArgs *args) override {
    COREWEBVIEW2_PERMISSION_KIND kind =
        COREWEBVIEW2_PERMISSION_KIND_UNKNOWN_PERMISSION;
    if (SUCCEEDED(args->get_PermissionKind(&kind))) {
      if (kind == COREWEBVIEW2_PERMISSION_KIND_MICROPHONE ||
          kind == COREWEBVIEW2_PERMISSION_KIND_NOTIFICATIONS ||
          kind == COREWEBVIEW2_PERMISSION_KIND_CLIPBOARD_READ) {
        args->put_State(COREWEBVIEW2_PERMISSION_STATE_ALLOW);
      }
    }
    return S_OK;
  }
};

class ControllerCompletedHandler final
    : public ICoreWebView2CreateCoreWebView2ControllerCompletedHandler {
  ULONG ref_count_ = 1;

 public:
  HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void **ppv) override {
    if (!ppv) return E_POINTER;
    if (IsEqualIID(riid, IID_IUnknown) ||
        IsEqualIID(
            riid,
            IID_ICoreWebView2CreateCoreWebView2ControllerCompletedHandler)) {
      *ppv =
          static_cast<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler
                          *>(this);
      AddRef();
      return S_OK;
    }
    *ppv = nullptr;
    return E_NOINTERFACE;
  }
  ULONG STDMETHODCALLTYPE AddRef() override {
    return InterlockedIncrement(&ref_count_);
  }
  ULONG STDMETHODCALLTYPE Release() override {
    ULONG c = InterlockedDecrement(&ref_count_);
    if (c == 0) delete this;
    return c;
  }
  HRESULT STDMETHODCALLTYPE
  Invoke(HRESULT result, ICoreWebView2Controller *controller) override {
    if (FAILED(result) || !controller) {
      MessageBoxW(
          g_hwnd,
          L"Impossible d'initialiser l'affichage interne WebView2.\n"
          L"Verifiez que Microsoft Edge WebView2 Runtime est installe.",
          L"LexiParcours", MB_OK | MB_ICONERROR);
      PostQuitMessage(1);
      return result;
    }

    g_wv_controller = controller;
    g_wv_controller->AddRef();

    if (SUCCEEDED(g_wv_controller->get_CoreWebView2(&g_webview)) && g_webview) {
      ICoreWebView2Settings *settings = nullptr;
      if (SUCCEEDED(g_webview->get_Settings(&settings)) && settings) {
        settings->put_IsScriptEnabled(TRUE);
        settings->put_AreDefaultScriptDialogsEnabled(TRUE);
        settings->put_IsWebMessageEnabled(TRUE);
        settings->put_IsStatusBarEnabled(FALSE);
        settings->put_AreDevToolsEnabled(FALSE);
        settings->put_AreDefaultContextMenusEnabled(TRUE);
        settings->put_IsZoomControlEnabled(TRUE);
        settings->Release();
      }

      EventRegistrationToken perm_token = {};
      PermissionHandler *perm_handler = new PermissionHandler();
      g_webview->add_PermissionRequested(perm_handler, &perm_token);
      perm_handler->Release();

      RECT bounds = {};
      GetClientRect(g_hwnd, &bounds);
      g_wv_controller->put_Bounds(bounds);
      g_wv_controller->put_IsVisible(TRUE);
      g_wv_controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);

      g_webview->Navigate(g_app_url);
    }

    return S_OK;
  }
};

class EnvironmentCompletedHandler final
    : public ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler {
  ULONG ref_count_ = 1;

 public:
  HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void **ppv) override {
    if (!ppv) return E_POINTER;
    if (IsEqualIID(riid, IID_IUnknown) ||
        IsEqualIID(
            riid,
            IID_ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler)) {
      *ppv = static_cast<
          ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler *>(this);
      AddRef();
      return S_OK;
    }
    *ppv = nullptr;
    return E_NOINTERFACE;
  }
  ULONG STDMETHODCALLTYPE AddRef() override {
    return InterlockedIncrement(&ref_count_);
  }
  ULONG STDMETHODCALLTYPE Release() override {
    ULONG c = InterlockedDecrement(&ref_count_);
    if (c == 0) delete this;
    return c;
  }
  HRESULT STDMETHODCALLTYPE
  Invoke(HRESULT result, ICoreWebView2Environment *env) override {
    if (FAILED(result) || !env) {
      int choice = MessageBoxW(
          g_hwnd,
          L"Le composant Microsoft WebView2 Runtime est requis pour ouvrir la "
          L"fenetre dediee de LexiParcours.\n\n"
          L"Voulez-vous ouvrir la page officielle de telechargement Microsoft ?",
          L"LexiParcours", MB_YESNO | MB_ICONINFORMATION);
      if (choice == IDYES) {
        ShellExecuteW(nullptr, L"open",
                      L"https://go.microsoft.com/fwlink/p/?LinkId=2124703",
                      nullptr, nullptr, SW_SHOWNORMAL);
      }
      PostQuitMessage(1);
      return result;
    }

    ControllerCompletedHandler *handler = new ControllerCompletedHandler();
    env->CreateCoreWebView2Controller(g_hwnd, handler);
    handler->Release();
    return S_OK;
  }
};

static LRESULT CALLBACK main_wnd_proc(HWND hwnd, UINT msg, WPARAM wParam,
                                      LPARAM lParam) {
  switch (msg) {
    case WM_SIZE:
      if (g_wv_controller) {
        RECT bounds = {};
        GetClientRect(hwnd, &bounds);
        g_wv_controller->put_Bounds(bounds);
      }
      return 0;

    case WM_SETFOCUS:
      if (g_wv_controller) {
        g_wv_controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
      }
      return 0;

    case WM_GETMINMAXINFO: {
      MINMAXINFO *mmi = reinterpret_cast<MINMAXINFO *>(lParam);
      mmi->ptMinTrackSize.x = 860;
      mmi->ptMinTrackSize.y = 600;
      return 0;
    }

    case WM_PAINT: {
      PAINTSTRUCT ps;
      HDC hdc = BeginPaint(hwnd, &ps);
      HBRUSH bg = CreateSolidBrush(RGB(247, 249, 251));
      FillRect(hdc, &ps.rcPaint, bg);
      DeleteObject(bg);
      SetBkMode(hdc, TRANSPARENT);
      SetTextColor(hdc, RGB(5, 150, 105));
      RECT rc = {};
      GetClientRect(hwnd, &rc);
      DrawTextW(hdc, L"Chargement de LexiParcours...", -1, &rc,
                DT_CENTER | DT_VCENTER | DT_SINGLELINE);
      EndPaint(hwnd, &ps);
      return 0;
    }

    case WM_DESTROY:
      if (g_wv_controller) {
        g_wv_controller->Close();
        g_wv_controller->Release();
        g_wv_controller = nullptr;
      }
      if (g_webview) {
        g_webview->Release();
        g_webview = nullptr;
      }
      PostQuitMessage(0);
      return 0;

    default:
      return DefWindowProcW(hwnd, msg, wParam, lParam);
  }
}

static void enable_high_dpi() {
  HMODULE user32 = GetModuleHandleW(L"user32.dll");
  if (user32) {
    typedef BOOL(WINAPI * PFN_SetDpiCtx)(HANDLE);
    PFN_SetDpiCtx pfn = reinterpret_cast<PFN_SetDpiCtx>(
        GetProcAddress(user32, "SetProcessDpiAwarenessContext"));
    if (pfn) {
      // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = (HANDLE)-4
      pfn(reinterpret_cast<HANDLE>(-4));
      return;
    }
  }
  SetProcessDPIAware();
}

int WINAPI wWinMain(HINSTANCE hInstance, HINSTANCE, PWSTR, int nCmdShow) {
  enable_high_dpi();

  // Give this app its own Windows Taskbar identity (completely separate from Edge)
  SetCurrentProcessExplicitAppUserModelID(L"LexiParcours.Desktop.App");

  // Single-instance check: focus existing native window if already open
  HANDLE hMutex =
      CreateMutexW(nullptr, TRUE, L"Local\\LexiParcoursNativeDesktop_v2");
  if (hMutex && GetLastError() == ERROR_ALREADY_EXISTS) {
    HWND existing = FindWindowW(WINDOW_CLASS_NAME, nullptr);
    if (existing) {
      if (IsIconic(existing)) ShowWindow(existing, SW_RESTORE);
      SetForegroundWindow(existing);
    }
    CloseHandle(hMutex);
    return 0;
  }

  CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);

  wchar_t install_dir[MAX_PATH] = {0};
  ensure_installed_and_shortcuts(install_dir, MAX_PATH);

  if (!load_embedded_bundle()) {
    MessageBoxW(nullptr,
                L"Impossible de charger les ressources internes de LexiParcours.",
                L"LexiParcours", MB_OK | MB_ICONERROR);
    CoUninitialize();
    if (hMutex) CloseHandle(hMutex);
    return 1;
  }

  uint16_t port = start_local_http_server();
  if (port == 0) {
    MessageBoxW(nullptr,
                L"Impossible de demarrer le serveur local LexiParcours.",
                L"LexiParcours", MB_OK | MB_ICONERROR);
    CoUninitialize();
    if (hMutex) CloseHandle(hMutex);
    return 1;
  }
  swprintf(g_app_url, 128, L"http://localhost:%u/", port);

  // Register dedicated native Win32 application window class
  HICON app_icon = LoadIconW(hInstance, MAKEINTRESOURCEW(ICON_RESOURCE_ID));
  WNDCLASSEXW wc = {};
  wc.cbSize = sizeof(wc);
  wc.style = CS_HREDRAW | CS_VREDRAW;
  wc.lpfnWndProc = main_wnd_proc;
  wc.hInstance = hInstance;
  wc.hIcon = app_icon;
  wc.hIconSm = app_icon;
  wc.hCursor = LoadCursorW(nullptr, IDC_ARROW);
  wc.hbrBackground = reinterpret_cast<HBRUSH>(COLOR_WINDOW + 1);
  wc.lpszClassName = WINDOW_CLASS_NAME;

  if (!RegisterClassExW(&wc)) {
    CoUninitialize();
    if (hMutex) CloseHandle(hMutex);
    return 1;
  }

  int screen_w = GetSystemMetrics(SM_CXSCREEN);
  int screen_h = GetSystemMetrics(SM_CYSCREEN);
  int win_w = (screen_w > 1360) ? 1280 : (screen_w - 80);
  int win_h = (screen_h > 920) ? 840 : (screen_h - 80);
  int pos_x = (screen_w - win_w) / 2;
  int pos_y = (screen_h - win_h) / 2;

  g_hwnd = CreateWindowExW(
      0, WINDOW_CLASS_NAME, WINDOW_TITLE, WS_OVERLAPPEDWINDOW, pos_x, pos_y,
      win_w, win_h, nullptr, nullptr, hInstance, nullptr);

  if (!g_hwnd) {
    CoUninitialize();
    if (hMutex) CloseHandle(hMutex);
    return 1;
  }

  ShowWindow(g_hwnd, nCmdShow ? nCmdShow : SW_SHOWNORMAL);
  UpdateWindow(g_hwnd);

  // Extract & load embedded WebView2Loader.dll
  wchar_t loader_dll[MAX_PATH] = {0};
  HMODULE hLoader = nullptr;
  if (extract_webview2_loader(install_dir, loader_dll, MAX_PATH)) {
    hLoader = LoadLibraryW(loader_dll);
  }
  if (!hLoader) {
    hLoader = LoadLibraryW(L"WebView2Loader.dll");
  }

  PFN_CreateCoreWebView2EnvironmentWithOptions create_env = nullptr;
  if (hLoader) {
    create_env = reinterpret_cast<PFN_CreateCoreWebView2EnvironmentWithOptions>(
        GetProcAddress(hLoader, "CreateCoreWebView2EnvironmentWithOptions"));
  }

  if (!create_env) {
    MessageBoxW(g_hwnd,
                L"Impossible de charger WebView2Loader.dll.",
                L"LexiParcours", MB_OK | MB_ICONERROR);
    DestroyWindow(g_hwnd);
  } else {
    wchar_t user_data_dir[MAX_PATH] = {0};
    if (install_dir[0] != L'\0') {
      swprintf(user_data_dir, MAX_PATH, L"%ls\\WebView2Data", install_dir);
      CreateDirectoryW(user_data_dir, nullptr);
    }

    EnvironmentCompletedHandler *env_handler =
        new EnvironmentCompletedHandler();
    HRESULT hr = create_env(
        nullptr, user_data_dir[0] ? user_data_dir : nullptr, nullptr,
        env_handler);
    env_handler->Release();

    if (FAILED(hr)) {
      int choice = MessageBoxW(
          g_hwnd,
          L"Le composant Microsoft WebView2 Runtime n'a pas ete detecte.\n\n"
          L"Voulez-vous ouvrir la page officielle Microsoft pour l'installer ?",
          L"LexiParcours", MB_YESNO | MB_ICONINFORMATION);
      if (choice == IDYES) {
        ShellExecuteW(nullptr, L"open",
                      L"https://go.microsoft.com/fwlink/p/?LinkId=2124703",
                      nullptr, nullptr, SW_SHOWNORMAL);
      }
      DestroyWindow(g_hwnd);
    }
  }

  MSG msg;
  while (GetMessageW(&msg, nullptr, 0, 0) > 0) {
    TranslateMessage(&msg);
    DispatchMessageW(&msg);
  }

  InterlockedExchange(&g_server_running, 0);
  if (g_listen_sock != INVALID_SOCKET) {
    closesocket(g_listen_sock);
    g_listen_sock = INVALID_SOCKET;
  }
  WSACleanup();
  if (hLoader) FreeLibrary(hLoader);
  CoUninitialize();
  if (hMutex) CloseHandle(hMutex);
  return 0;
}
