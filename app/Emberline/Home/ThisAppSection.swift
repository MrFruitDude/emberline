import SwiftUI

/// What belongs to this app and not to the home.
struct ThisAppSection: View {
    var store: HomeStore
    var change: () -> Void

    @AppStorage("lockscreen") private var locks = true

    var body: some View {
        Card(title: "This app", aside: "") {
        } content: {
            LinkRow(name: "Where your home is", state: store.address.host() ?? "", open: change)
            Hairline()
            Toggle(isOn: $locks) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Music on the Lock Screen").font(.subheadline.weight(.medium)).foregroundStyle(.ink)
                    Text("While something plays").font(.footnote).foregroundStyle(.quiet)
                }
            }
            .toggleStyle(InkToggle())
            .padding(.leading, Look.row)
            .padding(.trailing, 14)
            .padding(.vertical, 12)
            .onChange(of: locks) { Task { await LockScreen.show(store.screen?.music?.song) } }
        }
    }
}
