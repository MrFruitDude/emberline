import WebKit

/// Passes on what a script of ours says in the page.
@MainActor
final class Heard: NSObject, WKScriptMessageHandler {
    let hear: (String) -> Void
    init(hear: @escaping (String) -> Void) { self.hear = hear }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        (message.body as? String).map(hear)
    }
}
