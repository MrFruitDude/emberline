import SwiftUI
import WebKit

/// The page itself, from the home's own server. Only for comparing the app with it.
struct PageView: View {
    var address: URL
    /// The page shows the home.
    var there: () -> Void

    @State private var page: WebPage?

    var body: some View {
        ZStack {
            Color.ground.ignoresSafeArea()
            if let page { WebView(page).ignoresSafeArea() }
        }
        .task {
            let how = WebPage.Configuration()
            how.userContentController.add(Heard { _ in there() }, name: "emberline")
            how.userContentController.addUserScript(WKUserScript(source: """
            new MutationObserver((_, seen) => {
              if (!document.querySelector('main > section')) return;
              seen.disconnect();
              requestAnimationFrame(() => webkit.messageHandlers.emberline.postMessage('there'));
            }).observe(document, { childList: true, subtree: true });
            """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
            let page = WebPage(configuration: how)
            page.load(URLRequest(url: address))
            self.page = page
        }
    }
}
