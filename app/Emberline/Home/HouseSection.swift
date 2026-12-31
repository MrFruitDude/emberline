import SwiftUI

/// Everything else that belongs to the home. These cards are the page's own.
struct HouseSection: View {
    var links: [Face.Link]
    var store: HomeStore

    var body: some View {
        Card(title: "Home", aside: "") {
        } content: {
            ForEach(links) { link in
                if link.id != links.first?.id { Hairline() }
                LinkRow(name: link.name, state: link.state, tone: link.alarm ? .down : nil) { store.sheet = .page(link.id) }
                    .accessibilityIdentifier(link.id)
            }
        }
    }
}
