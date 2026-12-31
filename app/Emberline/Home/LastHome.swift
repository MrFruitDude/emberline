import Foundation

/// The home as it was when somebody last looked, so that the app opens with something on its screen. It
/// stays on this device, and nothing that belongs to a sign-in is kept.
enum LastHome {
    private static var place: URL { URL.cachesDirectory.appending(path: "home.json") }

    static func keep(_ all: Data) {
        guard var home = try? JSONDecoder().decode(Face.News.self, from: all) else { return }
        home.items.removeAll { $0.id.contains("sign_in") }
        try? JSONEncoder().encode(home).write(to: place, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }

    /// None after half a day. That home would be too old to be of any use.
    static func read() -> Data? {
        guard let day = try? place.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate, day.timeIntervalSinceNow > -12 * 3600 else { return nil }
        return try? Data(contentsOf: place)
    }

    static func forget() { try? FileManager.default.removeItem(at: place) }
}
