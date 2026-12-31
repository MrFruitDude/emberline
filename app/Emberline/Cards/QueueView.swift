import SwiftUI

/// What comes next. A row can be played, thrown out and put elsewhere.
struct QueueView: View {
    var queue: Face.QueueCard
    var store: HomeStore

    var body: some View {
        List {
            Section {
                ForEach(queue.rows) { row in
                    Button { store.ask(.init(order: queue.ours ? "queue-go" : "queue-app", id: row.id)) } label: { line(row) }
                        .buttonStyle(.plain)
                        .deleteDisabled(row.clip || !queue.ours)
                        .moveDisabled(row.clip || !queue.ours)
                }
                .onDelete { places in for i in places { store.ask(.init(order: "queue-remove", id: queue.rows[i].id)) } }
                .onMove { places, to in
                    guard let from = places.first else { return }
                    let place = queue.first + (to > from ? to - 1 : to)
                    store.ask(.init(order: "queue-move", id: queue.rows[from].id, number: Double(place)))
                }
                .listRowBackground(Color.card)
            } header: {
                HStack {
                    Text(queue.title)
                    Spacer()
                    if queue.ours && !queue.rows.isEmpty { Button("Clear") { store.ask(.init(order: "queue-clear")) }.font(.footnote.weight(.medium)) }
                }
            } footer: {
                Text(queue.note).frame(maxWidth: .infinity).multilineTextAlignment(.center).padding(.vertical, 12)
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .overlay {
            if queue.waiting { ProgressView() }
            if queue.failed { ContentUnavailableView { Text("Your home did not answer.").font(.subheadline) } actions: { Button("Try again", action: store.again) } }
        }
    }

    @ViewBuilder
    private func line(_ row: Face.QueueRow) -> some View {
        if row.clip {
            Text(row.title).font(.footnote).foregroundStyle(.quiet)
        } else {
            HStack(spacing: 12) {
                Cover(art: row.art, home: store.address).frame(width: 44, height: 44)
                VStack(alignment: .leading, spacing: 2) {
                    Text(row.title).font(.subheadline.weight(.medium)).foregroundStyle(.ink)
                    Text(row.about).font(.footnote).foregroundStyle(.quiet)
                }
                .lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .contentShape(.rect)
        }
    }
}
