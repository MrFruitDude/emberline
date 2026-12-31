import SwiftUI

struct RootView: View {
    @Environment(\.scenePhase) private var phase
    @AppStorage("address") private var address = ""
    /// For measuring only: the page itself instead of the app's own screens.
    @AppStorage("page") private var showsPage = false
    @State private var store: HomeStore?
    @State private var started: Int?

    var body: some View {
        Group {
            if let home = URL(string: address), showsPage {
                PageView(address: home) { started = Measure.sinceStart() }
            } else if let store {
                HomeView(store: store)
            } else if address.isEmpty {
                SetupView { address = $0.absoluteString }
            } else {
                Color.ground
            }
        }
        .overlay(alignment: .top) {
            if Measure.wanted, let started { Text("\(started)").font(.caption2).accessibilityIdentifier("started") }
        }
        .onChange(of: store?.screen?.known) { if store?.screen?.known == true, started == nil { started = Measure.sinceStart() } }
        .onAppear { open() }
        .onChange(of: address) { open() }
        .onChange(of: phase) {
            switch phase {
            case .active: store?.start()
            case .background: store?.stop()
            default: break
            }
        }
    }

    private func open() {
        guard !showsPage, let home = URL(string: address), home.host() != nil, store?.address != home else { return }
        HomeAddress.keep(address)
        store?.stop()
        store = HomeStore(address: home)
        store?.start()
    }
}
