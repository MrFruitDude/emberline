/// The card that is open over the first screen.
enum Sheet: Hashable, Identifiable {
    case now
    case lamp(String), room(String), speaker(String), thermostat(String)
    /// A card of the page, by the id of the row that opens it there.
    case page(String)

    var id: Self { self }

    func card(lyrics: Bool) -> Face.Open {
        switch self {
        case .now: Face.Open(card: "now", lyrics: lyrics)
        case .lamp(let id): Face.Open(card: "lamp", id: id)
        case .room(let id): Face.Open(card: "room", id: id)
        case .speaker(let id): Face.Open(card: "speaker", id: id)
        case .thermostat(let id): Face.Open(card: "thermostat", id: id)
        case .page: Face.Open()
        }
    }
}
