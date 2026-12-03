#ifndef UNICODE
#define UNICODE
#endif
#ifndef _UNICODE
#define _UNICODE
#endif

#define WIN32_LEAN_AND_MEAN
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

static const wchar_t *WINDOW_CLASS_NAME = L"LexiParcoursNativeWindowClass_v1";
static const wchar_t *WINDOW_TITLE =
    L"LexiParcours \u2014 Japonais, Kana, Kanji & Vocabulaire";

// Authorized HTTPS Firebase Hosting domain for LexiParcours.
// Intercepted locally inside WebView2 from the embedded bundle (zero localhost
// port conflicts and 100% authorized for Firebase Google Sign-In popups).
static const wchar_t *APP_ORIGIN = L"https://supple-cascade-4pz3c.web.app";
static const wchar_t *APP_URL = L"https://supple-cascade-4pz3c.web.app/";
static const wchar_t *APP_FILTER = L"https://supple-cascade-4pz3c.web.app/*";

// ============================================================================
// Embedded Bundle Loader & WinHTTP TTS Proxy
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

static IStream *create_memory_stream(const void *data, size_t len) {
  HGLOBAL hMem = GlobalAlloc(GMEM_MOVEABLE, len > 0 ? len : 1);
  if (!hMem) return nullptr;
  if (len > 0 && data) {
    void *ptr = GlobalLock(hMem);
    if (!ptr) {
      GlobalFree(hMem);
      return nullptr;
    }
    memcpy(ptr, data, len);
    GlobalUnlock(hMem);
  }
  IStream *stream = nullptr;
  if (FAILED(CreateStreamOnHGlobal(hMem, TRUE, &stream))) {
    GlobalFree(hMem);
    return nullptr;
  }
  if (len == 0) {
    ULARGE_INTEGER zero = {};
    stream->SetSize(zero);
  }
  return stream;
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

static uint8_t *fetch_tts_audio(const char *query, size_t *out_len) {
  *out_len = 0;
  char text_utf8[512] = {0};
  char lang_raw[32] = "ja";

  if (!query ||
      !extract_query_param(query, "text", text_utf8, sizeof(text_utf8)) ||
      text_utf8[0] == '\0') {
    return nullptr;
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
    *out_len = audio_len;
    return audio;
  }
  free(audio);
  return nullptr;
}

// ============================================================================
// App Data Directory & WebView2Loader.dll Resolution
// ============================================================================

static BOOL file_exists_w(const wchar_t *path) {
  DWORD attr = GetFileAttributesW(path);
  return (attr != INVALID_FILE_ATTRIBUTES &&
          !(attr & FILE_ATTRIBUTE_DIRECTORY));
}

static void get_app_data_dir(wchar_t *dir_out, size_t dir_cap) {
  wchar_t local_app_data[MAX_PATH] = {0};
  if (FAILED(SHGetFolderPathW(nullptr, CSIDL_LOCAL_APPDATA, nullptr, 0,
                              local_app_data))) {
    return;
  }
  wchar_t data_dir[MAX_PATH] = {0};
  swprintf(data_dir, MAX_PATH, L"%ls\\LexiParcours", local_app_data);
  CreateDirectoryW(data_dir, nullptr);
  if (dir_out && dir_cap > 0) {
    wcsncpy(dir_out, data_dir, dir_cap - 1);
    dir_out[dir_cap - 1] = L'\0';
  }
}

static void get_exe_dir(wchar_t *dir_out, size_t dir_cap) {
  wchar_t exe_path[MAX_PATH] = {0};
  GetModuleFileNameW(nullptr, exe_path, MAX_PATH);
  wchar_t *slash = wcsrchr(exe_path, L'\\');
  if (slash) *slash = L'\0';
  if (dir_out && dir_cap > 0) {
    wcsncpy(dir_out, exe_path, dir_cap - 1);
    dir_out[dir_cap - 1] = L'\0';
  }
}

static BOOL resolve_webview2_loader(const wchar_t *app_data_dir,
                                    wchar_t *dll_path_out, size_t cap) {
  wchar_t exe_dir[MAX_PATH] = {0};
  get_exe_dir(exe_dir, MAX_PATH);
  if (exe_dir[0] != L'\0') {
    swprintf(dll_path_out, cap, L"%ls\\WebView2Loader.dll", exe_dir);
    if (file_exists_w(dll_path_out)) {
      return TRUE;
    }
  }

  HRSRC hRes = FindResourceW(nullptr, MAKEINTRESOURCEW(WV2LOADER_RESOURCE_ID),
                             RT_RCDATA);
  if (!hRes) return FALSE;
  DWORD size = SizeofResource(nullptr, hRes);
  HGLOBAL hData = LoadResource(nullptr, hRes);
  if (!hData || size == 0) return FALSE;
  const void *bytes = LockResource(hData);
  if (!bytes) return FALSE;

  if (app_data_dir && app_data_dir[0] != L'\0') {
    swprintf(dll_path_out, cap, L"%ls\\WebView2Loader.dll", app_data_dir);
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

  return file_exists_w(dll_path_out);
}

// ============================================================================
// Native Dedicated Win32 Window + Embedded WebView2 COM Handlers
// ============================================================================

static HWND g_hwnd = nullptr;
static ICoreWebView2Environment *g_wv_env = nullptr;
static ICoreWebView2Controller *g_wv_controller = nullptr;
static ICoreWebView2 *g_webview = nullptr;

typedef HRESULT(STDAPICALLTYPE *PFN_CreateCoreWebView2EnvironmentWithOptions)(
    PCWSTR browserExecutableFolder, PCWSTR userDataFolder,
    ICoreWebView2EnvironmentOptions *environmentOptions,
    ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler
        *environmentCreatedHandler);

class WebResourceRequestedHandler final
    : public ICoreWebView2WebResourceRequestedEventHandler {
  ULONG ref_count_ = 1;

 public:
  HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void **ppv) override {
    if (!ppv) return E_POINTER;
    if (IsEqualIID(riid, IID_IUnknown) ||
        IsEqualIID(riid, IID_ICoreWebView2WebResourceRequestedEventHandler)) {
      *ppv = static_cast<ICoreWebView2WebResourceRequestedEventHandler *>(this);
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
         ICoreWebView2WebResourceRequestedEventArgs *args) override {
    if (!g_wv_env || !args) return S_OK;

    ICoreWebView2WebResourceRequest *req = nullptr;
    if (FAILED(args->get_Request(&req)) || !req) return S_OK;

    LPWSTR uri_w = nullptr;
    if (FAILED(req->get_Uri(&uri_w)) || !uri_w) {
      req->Release();
      return S_OK;
    }

    size_t origin_len = wcslen(APP_ORIGIN);
    if (wcsncmp(uri_w, APP_ORIGIN, origin_len) != 0) {
      CoTaskMemFree(uri_w);
      req->Release();
      return S_OK;
    }

    char uri_utf8[2048] = {0};
    WideCharToMultiByte(CP_UTF8, 0, uri_w + origin_len, -1, uri_utf8,
                        sizeof(uri_utf8), nullptr, nullptr);
    CoTaskMemFree(uri_w);
    req->Release();

    char *hash = strchr(uri_utf8, '#');
    if (hash) *hash = '\0';

    char *query = strchr(uri_utf8, '?');
    if (query) {
      *query = '\0';
      query++;
    }

    // Never intercept Firebase reserved /__/ paths (e.g. /__/auth/handler)
    if (strncmp(uri_utf8, "/__/", 4) == 0) {
      return S_OK;
    }

    // Handle /api/tts natively via WinHTTP
    if (strcmp(uri_utf8, "/api/tts") == 0) {
      size_t audio_len = 0;
      uint8_t *audio = fetch_tts_audio(query, &audio_len);
      ICoreWebView2WebResourceResponse *resp = nullptr;
      if (audio && audio_len > 0) {
        IStream *stream = create_memory_stream(audio, audio_len);
        free(audio);
        if (stream) {
          g_wv_env->CreateWebResourceResponse(
              stream, 200, L"OK",
              L"Content-Type: audio/mpeg\r\nCache-Control: public, max-age=86400",
              &resp);
          stream->Release();
        }
      } else {
        IStream *empty = create_memory_stream(nullptr, 0);
        if (empty) {
          g_wv_env->CreateWebResourceResponse(empty, 503, L"Service Unavailable",
                                              L"Content-Type: text/plain", &resp);
          empty->Release();
        }
      }
      if (resp) {
        args->put_Response(resp);
        resp->Release();
      }
      return S_OK;
    }

    char clean_path[1024] = {0};
    url_decode_param(uri_utf8, strlen(uri_utf8), clean_path, sizeof(clean_path));

    const BundleEntry *entry = nullptr;
    if (clean_path[0] == '\0' || strcmp(clean_path, "/") == 0) {
      entry = find_bundle_entry("/index.html", 11);
    } else {
      entry = find_bundle_entry(clean_path, strlen(clean_path));
      if (!entry && strchr(clean_path, '.') == nullptr) {
        entry = find_bundle_entry("/index.html", 11);
      }
    }

    if (!entry) {
      IStream *empty = create_memory_stream(nullptr, 0);
      if (empty) {
        ICoreWebView2WebResourceResponse *resp = nullptr;
        if (SUCCEEDED(g_wv_env->CreateWebResourceResponse(
                empty, 404, L"Not Found", L"Content-Type: text/plain", &resp)) &&
            resp) {
          args->put_Response(resp);
          resp->Release();
        }
        empty->Release();
      }
      return S_OK;
    }

    char mime_buf[128] = {0};
    size_t mlen = entry->mime_len < sizeof(mime_buf) - 1 ? entry->mime_len
                                                         : sizeof(mime_buf) - 1;
    memcpy(mime_buf, entry->mime, mlen);

    const char *cache_hdr =
        (strcmp(mime_buf, "text/html; charset=utf-8") == 0)
            ? "no-cache"
            : "public, max-age=31536000";

    char headers_a[512] = {0};
    if (entry->is_gzip) {
      snprintf(headers_a, sizeof(headers_a),
               "Content-Type: %s\r\n"
               "Content-Encoding: gzip\r\n"
               "Cache-Control: %s",
               mime_buf, cache_hdr);
    } else {
      snprintf(headers_a, sizeof(headers_a),
               "Content-Type: %s\r\n"
               "Cache-Control: %s",
               mime_buf, cache_hdr);
    }

    wchar_t headers_w[512] = {0};
    MultiByteToWideChar(CP_UTF8, 0, headers_a, -1, headers_w, 512);

    IStream *stream = create_memory_stream(entry->data, entry->data_len);
    if (stream) {
      ICoreWebView2WebResourceResponse *resp = nullptr;
      if (SUCCEEDED(g_wv_env->CreateWebResourceResponse(
              stream, 200, L"OK", headers_w, &resp)) &&
          resp) {
        args->put_Response(resp);
        resp->Release();
      }
      stream->Release();
    }
    return S_OK;
  }
};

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

      // Intercept https://supple-cascade-4pz3c.web.app/* and serve embedded bundle
      g_webview->AddWebResourceRequestedFilter(
          APP_FILTER, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL);
      EventRegistrationToken res_token = {};
      WebResourceRequestedHandler *res_handler =
          new WebResourceRequestedHandler();
      g_webview->add_WebResourceRequested(res_handler, &res_token);
      res_handler->Release();

      EventRegistrationToken perm_token = {};
      PermissionHandler *perm_handler = new PermissionHandler();
      g_webview->add_PermissionRequested(perm_handler, &perm_token);
      perm_handler->Release();

      RECT bounds = {};
      GetClientRect(g_hwnd, &bounds);
      g_wv_controller->put_Bounds(bounds);
      g_wv_controller->put_IsVisible(TRUE);
      g_wv_controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);

      g_webview->Navigate(APP_URL);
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

    g_wv_env = env;
    g_wv_env->AddRef();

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
      HBRUSH bg = CreateSolidBrush(RGB(2, 6, 23));
      FillRect(hdc, &ps.rcPaint, bg);
      DeleteObject(bg);
      SetBkMode(hdc, TRANSPARENT);
      SetTextColor(hdc, RGB(52, 211, 153));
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
      if (g_wv_env) {
        g_wv_env->Release();
        g_wv_env = nullptr;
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
      pfn(reinterpret_cast<HANDLE>(-4));
      return;
    }
  }
  SetProcessDPIAware();
}

int WINAPI wWinMain(HINSTANCE hInstance, HINSTANCE, PWSTR, int nCmdShow) {
  enable_high_dpi();

  SetCurrentProcessExplicitAppUserModelID(L"LexiParcours.Desktop.App");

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

  wchar_t app_data_dir[MAX_PATH] = {0};
  get_app_data_dir(app_data_dir, MAX_PATH);

  if (!load_embedded_bundle()) {
    MessageBoxW(nullptr,
                L"Impossible de charger les ressources internes de LexiParcours.",
                L"LexiParcours", MB_OK | MB_ICONERROR);
    CoUninitialize();
    if (hMutex) CloseHandle(hMutex);
    return 1;
  }

  HICON app_icon = LoadIconW(hInstance, MAKEINTRESOURCEW(ICON_RESOURCE_ID));
  WNDCLASSEXW wc = {};
  wc.cbSize = sizeof(wc);
  wc.style = CS_HREDRAW | CS_VREDRAW;
  wc.lpfnWndProc = main_wnd_proc;
  wc.hInstance = hInstance;
  wc.hIcon = app_icon;
  wc.hIconSm = app_icon;
  wc.hCursor = LoadCursorW(nullptr, IDC_ARROW);
  wc.hbrBackground = CreateSolidBrush(RGB(2, 6, 23));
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

  // Enable dark native titlebar on Windows 10/11
  HMODULE hDwmapi = LoadLibraryW(L"dwmapi.dll");
  if (hDwmapi) {
    typedef HRESULT(WINAPI * PFN_DwmSetWindowAttribute)(HWND, DWORD, LPCVOID,
                                                        DWORD);
    PFN_DwmSetWindowAttribute pDwmSet =
        reinterpret_cast<PFN_DwmSetWindowAttribute>(
            GetProcAddress(hDwmapi, "DwmSetWindowAttribute"));
    if (pDwmSet) {
      BOOL useDark = TRUE;
      if (FAILED(pDwmSet(g_hwnd, 20, &useDark, sizeof(useDark)))) {
        pDwmSet(g_hwnd, 19, &useDark, sizeof(useDark));
      }
    }
    FreeLibrary(hDwmapi);
  }

  ShowWindow(g_hwnd, nCmdShow ? nCmdShow : SW_SHOWNORMAL);
  UpdateWindow(g_hwnd);

  wchar_t loader_dll[MAX_PATH] = {0};
  HMODULE hLoader = nullptr;
  if (resolve_webview2_loader(app_data_dir, loader_dll, MAX_PATH)) {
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
    if (app_data_dir[0] != L'\0') {
      swprintf(user_data_dir, MAX_PATH, L"%ls\\WebView2Data", app_data_dir);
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

  if (hLoader) FreeLibrary(hLoader);
  CoUninitialize();
  if (hMutex) CloseHandle(hMutex);
  return 0;
}
