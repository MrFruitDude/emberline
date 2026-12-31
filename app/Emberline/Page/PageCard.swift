import SwiftUI
import WebKit

/// One card of the page, from the home's own server, so that what is new there is here at once. It
/// opens the card as a finger would, by the id of its row, and shows nothing of the page behind it.
struct PageCard: View {
    var home: URL
    var row: String

    @Environment(\.dismiss) private var dismiss
    @State private var page: WebPage?
    @State private var ready = false

    var body: some View {
        ZStack {
            Color.card.ignoresSafeArea()
            if let page { WebView(page).opacity(ready ? 1 : 0).ignoresSafeArea(edges: .bottom) }
            if !ready { ProgressView() }
        }
        .animation(Look.touch, value: ready)
        .presentationDetents([.large])
        .presentationBackground(.card)
        .task {
            let heard = Heard { said in if said == "open" { ready = true } else { dismiss() } }
            let how = WebPage.Configuration()
            how.userContentController.add(heard, name: "emberline")
            how.userContentController.addUserScript(WKUserScript(source: Self.script(row), injectionTime: .atDocumentStart, forMainFrameOnly: true))
            let page = WebPage(configuration: how)
            page.load(URLRequest(url: home))
            self.page = page
        }
    }

    /// The rows behind which the page keeps each card, one after another.
    private static func steps(_ row: String) -> [String] {
        switch row {
        case "library": ["#open-music", "#tab-Library"]
        case "main-action", "weather": ["#\(row)"]
        default: ["#\(row) button"]
        }
    }

    private static func script(_ row: String) -> String {
        let steps = (try? String(decoding: JSONEncoder().encode(steps(row)), as: UTF8.self)) ?? "[]"
        return """
        (() => {
          // The page's policy refuses other people's style elements, and rightly so. This is no element.
          const style = new CSSStyleSheet();
          style.replaceSync(`body { visibility: hidden } dialog.sheet { visibility: visible }
            dialog.sheet > div:nth-of-type(1) { display: none !important }
            dialog.sheet > div:nth-of-type(2) { inset: 0 !important; max-width: none !important; max-height: none !important; width: 100% !important; height: 100% !important; border-radius: 0 !important; box-shadow: none !important }`);
          document.adoptedStyleSheets = [...document.adoptedStyleSheets, style];
          const say = (what) => webkit.messageHandlers.emberline.postMessage(what);
          const steps = \(steps);
          let shown = false;
          const look = () => {
            const step = steps.length && document.querySelector(steps[0]);
            if (step) { steps.shift(); step.click(); }
            const card = document.querySelector('dialog.sheet h2');
            if (card && !steps.length && !shown) { shown = true; say('open'); }
            if (shown && !card) { seen.disconnect(); say('closed'); }
          };
          const seen = new MutationObserver(look);
          seen.observe(document, { childList: true, subtree: true });
        })();
        """
    }
}
