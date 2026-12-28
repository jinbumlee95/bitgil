// 페이지마다 다른 공유 그림(1200x630)을 만든다. 실제 화면을 열어 브레이크를 밟고, 멈춘 도로 옆에 페이지 이름을 얹는다.
// swiftc -O tools/og.swift -o /tmp/og && npm start 를 켠 채 /tmp/og public/og 0 1   (뒤의 두 수는 몇 번째 묶음 / 묶음 수)
import WebKit
import CryptoKit
let arg = CommandLine.arguments, out = arg[1], part = Int(arg[2])!, parts = Int(arg[3])!, B = "http://localhost:4176/"
let app = NSApplication.shared; app.setActivationPolicy(.prohibited)
let cfg = WKWebViewConfiguration(); cfg.websiteDataStore = .nonPersistent()
cfg.userContentController.addUserScript(WKUserScript(source: "(()=>{let q=[],T=0;window.requestAnimationFrame=f=>q.push(f);window.__step=(n,dt)=>{while(n--){T+=dt;const r=q;q=[];r.forEach(f=>f(T))}};Math.random=()=>.2})()", injectionTime: .atDocumentStart, forMainFrameOnly: true))
let web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1200, height: 630), configuration: cfg)
let win = NSWindow(contentRect: web.frame, styleMask: [.borderless], backing: .buffered, defer: false)
win.contentView = web; win.setFrameOrigin(NSPoint(x: -5000, y: -5000)); win.orderBack(nil)
func spin(_ d: () -> Bool) { while !d() { RunLoop.main.run(mode: .default, before: Date(timeIntervalSinceNow: 0.004)) } }
func js(_ s: String) -> Any? { var r: Any?, ok = false; web.evaluateJavaScript(s) { v, e in if let e = e { print("js", e) }; r = v; ok = true }; spin { ok }; return r }
let xml = try! String(contentsOf: URL(string: B + "sitemap.xml")!, encoding: .utf8)
let paths = xml.components(separatedBy: "<loc>").dropFirst().map { $0.components(separatedBy: "</loc>")[0] }.compactMap { u -> String? in for k in ["t/", "s/"] { if let r = u.range(of: "/" + k) { return String(u[u.index(after: r.lowerBound)...]) } }; return nil }
let css = "::-webkit-scrollbar{display:none}html,body{overflow:hidden;background:#ffc52e!important}.set,.why,.mode{display:none!important}.sheet{position:absolute!important;top:630px}main{display:block!important;max-width:none!important;margin:0!important;height:630px}.bar{position:absolute!important;left:64px;top:44px;right:auto;height:auto!important;color:#1a1c20}.name{font-size:30px!important;line-height:40px!important}.say{position:absolute!important;left:64px;right:auto;top:0;height:610px;padding:0!important;width:670px;display:grid;align-content:center;color:#1a1c20}h1{letter-spacing:-.04em!important;min-height:0!important;line-height:1.16!important;font-weight:800!important}#what{color:#1a1c20!important;font-size:32px!important;line-height:46px!important;font-weight:600;margin-top:26px!important}.road{position:absolute!important;right:0;top:0!important;width:440px;height:630px!important;margin:0!important;border-radius:0!important}.scene{height:630px;margin:0!important}#src{position:absolute;left:64px;bottom:40px;font-size:20px;font-weight:600}"
for (i, path) in paths.enumerated() where i % parts == part {
  autoreleasepool {
    _ = js("window.__old=1;0"); web.load(URLRequest(url: URL(string: B + path)!)); let end = Date(timeIntervalSinceNow: 15)
    spin { Date() > end || js("!window.__old&&document.querySelectorAll('#size option').length>1") as? Bool == true }
    _ = js("(()=>{const s=document.createElement('style');s.textContent=\(String(data: try! JSONEncoder().encode(css), encoding: .utf8)!);document.head.append(s);document.querySelector('.name').textContent='빗길 몇 미터';const p=document.createElement('p');p.id='src';p.textContent='출처: GenRank.com, 한국에너지공단';document.querySelector('main').append(p);__step(4,40);document.querySelector('#pedal').click();__step(1,40);__step(1,20000);__step(2,40);})();0")
    _ = js("(()=>{const h=document.querySelector('#line'),w=document.querySelector('#what'),m=(h.innerText.match(/약 (\\d+)m/)||[])[1],g=[...document.querySelectorAll('.pick .g')].map(e=>e.innerText),d=document.body.dataset;const tire=location.pathname.startsWith('/t/');h.innerHTML='';const a=document.createElement('span'),b=document.createElement('span');a.style.display=b.style.display='block';a.textContent=tire?d.a:d.size;b.textContent=m?(tire?(parseInt(g[0])>parseInt(g[1])?m+'m 더 밀려요':m+'m 먼저 서요'):m+'m 차이예요'):'빗길 '+g[0];h.append(a,b);let z=104;a.style.whiteSpace=b.style.whiteSpace='nowrap';h.style.width='fit-content';do h.style.fontSize=z--+'px';while(h.offsetWidth>650);w.textContent=tire?d.size+', '+d.b+(m?'보다':'도 같은 등급'):d.a+'와 '+d.b;if(!tire)w.textContent=d.a+' '+g[0]+', '+d.b+' '+g[1]})();0")
    guard js("document.querySelector('#ra em')!==null") as? Bool == true else { print("실패", path); return }
    var im: CGImage?; let c = WKSnapshotConfiguration(); c.snapshotWidth = NSNumber(value: 1200 / Double(NSScreen.main?.backingScaleFactor ?? 2))
    web.takeSnapshot(with: c) { v, _ in im = v?.cgImage(forProposedRect: nil, context: nil, hints: nil) }; spin { im != nil }
    let key = path.removingPercentEncoding!.precomposedStringWithCanonicalMapping, name = SHA256.hash(data: Data(key.utf8)).map { String(format: "%02x", $0) }.joined().prefix(10)
    try! NSBitmapImageRep(cgImage: im!).representation(using: .jpeg, properties: [.compressionFactor: 0.5])!.write(to: URL(fileURLWithPath: "\(out)/\(name).jpg"))
  }
}
print("끝", part)
