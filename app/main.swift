// Motion Studio · app macOS riêng (WKWebView) mở AI Motion Studio, không cần Chrome.
// Build: app/build.sh  →  /Applications/Motion Studio.app
import Cocoa
import WebKit

let START_URL = URL(string: "https://enbucune.github.io/checkedit/")!

final class AppDelegate: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKDownloadDelegate {
    var window: NSWindow!
    var web: WKWebView!

    func applicationDidFinishLaunching(_ n: Notification) {
        buildMenu()
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .default()                      // giữ project đã lưu (localStorage) giữa các lần mở
        cfg.preferences.javaScriptCanOpenWindowsAutomatically = true
        cfg.preferences.setValue(true, forKey: "developerExtrasEnabled")
        web = WKWebView(frame: .zero, configuration: cfg)
        web.uiDelegate = self
        web.navigationDelegate = self
        web.allowsMagnification = false
        web.customUserAgent = nil
        let frame = NSScreen.main.map { $0.visibleFrame.insetBy(dx: 40, dy: 30) } ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        window = NSWindow(contentRect: frame, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = "Motion Studio"
        window.contentView = web
        window.setFrameAutosaveName("MotionStudioMain")
        window.makeKeyAndOrderFront(nil)
        web.load(URLRequest(url: START_URL, cachePolicy: .reloadRevalidatingCacheData))
        NSApp.activate(ignoringOtherApps: true)
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }

    // ---------- menu: phím Cmd+C / V / Z / A trong trang, tải lại, phóng to ----------
    func buildMenu() {
        let main = NSMenu()
        let appItem = NSMenuItem(); main.addItem(appItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "Giới thiệu Motion Studio", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Ẩn Motion Studio", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        appMenu.addItem(withTitle: "Thoát Motion Studio", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu

        let editItem = NSMenuItem(); main.addItem(editItem)
        let edit = NSMenu(title: "Sửa")
        edit.addItem(withTitle: "Hoàn tác", action: Selector(("undo:")), keyEquivalent: "z")
        let redo = edit.addItem(withTitle: "Làm lại", action: Selector(("redo:")), keyEquivalent: "z"); redo.keyEquivalentModifierMask = [.command, .shift]
        edit.addItem(.separator())
        edit.addItem(withTitle: "Cắt", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        edit.addItem(withTitle: "Chép", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        edit.addItem(withTitle: "Dán", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        edit.addItem(withTitle: "Chọn tất cả", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editItem.submenu = edit

        let viewItem = NSMenuItem(); main.addItem(viewItem)
        let view = NSMenu(title: "Xem")
        view.addItem(withTitle: "Tải lại", action: #selector(reload), keyEquivalent: "r")
        let hard = view.addItem(withTitle: "Tải lại bản mới nhất", action: #selector(hardReload), keyEquivalent: "r"); hard.keyEquivalentModifierMask = [.command, .shift]
        view.addItem(.separator())
        let fs = view.addItem(withTitle: "Toàn màn hình", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f"); fs.keyEquivalentModifierMask = [.command, .control]
        viewItem.submenu = view

        let winItem = NSMenuItem(); main.addItem(winItem)
        let win = NSMenu(title: "Cửa sổ")
        win.addItem(withTitle: "Thu nhỏ", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        winItem.submenu = win
        NSApp.mainMenu = main
    }
    @objc func reload() { web.reload() }
    @objc func hardReload() { web.reloadFromOrigin() }

    // ---------- hộp thoại của trang (confirm "Project mới", alert, prompt) ----------
    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping () -> Void) {
        let a = NSAlert(); a.messageText = m; a.addButton(withTitle: "OK"); a.beginSheetModal(for: window) { _ in done() }
    }
    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping (Bool) -> Void) {
        let a = NSAlert(); a.messageText = m; a.addButton(withTitle: "OK"); a.addButton(withTitle: "Huỷ")
        a.beginSheetModal(for: window) { r in done(r == .alertFirstButtonReturn) }
    }
    func webView(_ w: WKWebView, runJavaScriptTextInputPanelWithPrompt m: String, defaultText d: String?, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping (String?) -> Void) {
        let a = NSAlert(); a.messageText = m; a.addButton(withTitle: "OK"); a.addButton(withTitle: "Huỷ")
        let tf = NSTextField(frame: NSRect(x: 0, y: 0, width: 280, height: 24)); tf.stringValue = d ?? ""; a.accessoryView = tf
        a.beginSheetModal(for: window) { r in done(r == .alertFirstButtonReturn ? tf.stringValue : nil) }
    }
    // ---------- chọn file (Mở project, tải ảnh / video tham chiếu) ----------
    func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel(); panel.allowsMultipleSelection = p.allowsMultipleSelection; panel.canChooseDirectories = p.allowsDirectories; panel.canChooseFiles = true
        panel.beginSheetModal(for: window) { r in done(r == .OK ? panel.urls : nil) }
    }
    // ---------- link mở cửa sổ mới (Drive, GitHub…) → trình duyệt mặc định ----------
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures wf: WKWindowFeatures) -> WKWebView? {
        if let u = a.request.url { NSWorkspace.shared.open(u) }
        return nil
    }
    // ---------- tải về (xuất JSON, GLB, BVH, video…) → thư mục Tải về ----------
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler h: @escaping (WKNavigationActionPolicy) -> Void) {
        if a.shouldPerformDownload { h(.download); return }
        if let u = a.request.url, a.targetFrame?.isMainFrame == true, let host = u.host, host != START_URL.host, ["http", "https"].contains(u.scheme ?? "") {
            NSWorkspace.shared.open(u); h(.cancel); return           // trang ngoài mở bằng trình duyệt
        }
        h(.allow)
    }
    // tự kiểm tra (MS_PROBE=1): in tình trạng trang rồi thoát — chỉ dùng khi build
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
        guard ProcessInfo.processInfo.environment["MS_PROBE"] != nil else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 8) {
            w.evaluateJavaScript("JSON.stringify({title:document.title,ready:!!globalThis.__amsEdit?.project,chars:globalThis.__amsEdit?.project?.characters?.length,webgl:!!document.createElement('canvas').getContext('webgl2'),ver:[...document.scripts].map(s=>s.textContent.match(/rc\\.21\\.\\d+/)?.[0]).find(Boolean),status:document.getElementById('status')?.textContent})") { r, e in
                print("PROBE", r ?? "nil", e.map { "\($0)" } ?? ""); fflush(stdout); exit(0)
            }
        }
    }
    func webView(_ w: WKWebView, decidePolicyFor r: WKNavigationResponse, decisionHandler h: @escaping (WKNavigationResponsePolicy) -> Void) {
        h(r.canShowMIMEType ? .allow : .download)
    }
    func webView(_ w: WKWebView, navigationAction a: WKNavigationAction, didBecome d: WKDownload) { d.delegate = self }
    func webView(_ w: WKWebView, navigationResponse r: WKNavigationResponse, didBecome d: WKDownload) { d.delegate = self }
    func download(_ d: WKDownload, decideDestinationUsing r: URLResponse, suggestedFilename name: String, completionHandler h: @escaping (URL?) -> Void) {
        let dir = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
        var url = dir.appendingPathComponent(name), i = 1
        let base = (name as NSString).deletingPathExtension, ext = (name as NSString).pathExtension
        while FileManager.default.fileExists(atPath: url.path) { url = dir.appendingPathComponent("\(base) (\(i))" + (ext.isEmpty ? "" : ".\(ext)")); i += 1 }
        h(url)
    }
    func downloadDidFinish(_ d: WKDownload) { NSSound(named: "Glass")?.play() }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
