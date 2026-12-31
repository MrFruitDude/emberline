import SwiftUI

struct RootView: View {
    @Environment(\.scenePhase) private var phase
    @AppStorage("address") private var address = ""
    /// For measuring only: the page itself instead of the app's own screens.
    @AppStorage("page") private var showsPage = false
    @State private var store: HomeStore?
    @State private var started: Int?
    /// An address to be confirmed: from a link, or the one used until now.
    @State private var offered: String?

    var body: some View {
        Group {
            if let home = URL(string: address), showsPage {
                PageView(address: home) { started = Measure.sinceStart() }
            } else if let store {
                HomeView(store: store) { offered = address }
            } else if address.isEmpty {
                SetupView(offered: offered ?? "", done: take)
            } else {
                Color.ground.ignoresSafeArea()
            }
        }
        .sheet(isPresented: Binding { offered != nil && store != nil } set: { if !$0 { offered = nil } }) {
            SetupView(offered: offered ?? "", done: take)
        }
        .overlay(alignment: .top) {
            if Measure.wanted, let started {
                Text(verbatim: "\(Measure.ownStart)/\(started) \(store?.lateness ?? -1)").font(.caption2).accessibilityIdentifier("started")
            }
        }
        .onChange(of: store?.screen?.link) { if store?.screen?.link == "up", started == nil { started = Measure.sinceStart() } }
        .onAppear { open() }
        .onChange(of: address) { open() }
        .onChange(of: phase) {
            switch phase {
            case .active: store?.start()
            case .background: store?.stop()
            default: break
            }
        }
        // `emberline://connect?home=…`. A link only fills in the address. Whoever holds the phone decides.
        .onOpenURL { link in
            guard link.host() == "connect", let home = URLComponents(url: link, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "home" })?.value else { return }
            offered = home
        }
    }

    private func take(_ home: URL) {
        offered = nil
        address = home.absoluteString
    }

    private func open() {
        guard !showsPage, let home = HomeAddress.url(address), store?.address != home else { return }
        HomeAddress.keep(address)
        if store != nil { LastHome.forget() }
        store?.stop()
        store = HomeStore(address: home)
        store?.start()
    }
}
